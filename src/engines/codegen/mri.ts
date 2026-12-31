import { relaxation, type Tissue } from "../mri/tissue";
import { noiseSigma } from "../mri/signal";
import { FOV_MM, type MriParams } from "../mri/types";

const n = (v: number, d = 4) => String(Number(v.toFixed(d)));

/** KomaMRI.jl script (v0.15 API): Bloch simulation, gridded undersampling, TV reconstruction. */
export function juliaScript(p: MriParams): string {
  const s = (t: Tissue) => {
    const r = relaxation(t, p.b0);
    return `[${n(r.pd, 2)}, ${n(r.t1 / 1000)}, ${n(r.t2 / 1000)}, ${n(r.t2s / 1000)}, 0.0]`;
  };
  const phantom =
    p.anatomy === "brain"
      ? `# BrainWeb anatomy with relaxation times at B0
tissue = Dict(
    #                 rho   T1[s]   T2[s]   T2*[s]  dw
    "CSF"         => ${s("csf")},
    "DURA"        => ${s("csf")},
    "GM"          => ${s("gm")},
    "WM"          => ${s("wm")},
    "MUSCLE"      => ${s("muscle")},
    "SKIN/MUSCLE" => ${s("skin")},
    "FAT1"        => ${s("fat")},
    "FAT2"        => ${s("fat")},
    "MARROW"      => ${s("marrow")},
)
obj = brain_phantom2D(; ss=4, tissue_properties=tissue)`
      : `# Beating left ventricle; relaxation times at B0
obj = heart_phantom(; spins_per_voxel=60)
isblood = obj.T2 .> 0.1
obj.T1 .= ifelse.(isblood, ${n(relaxation("blood", p.b0).t1 / 1000)}, ${n(relaxation("myocardium", p.b0).t1 / 1000)})
obj.T2 .= ifelse.(isblood, ${n(relaxation("blood", p.b0).t2 / 1000)}, ${n(relaxation("myocardium", p.b0).t2 / 1000)})`;

  const motion =
    p.motion === "respiratory"
      ? `
# Free breathing: ${n(p.motionAmp, 1)} mm periodic translation
obj.motion = translate(0.0, MOTION_MM * 1e-3, 0.0, Periodic(; period=4.0, asymmetry=0.5))
`
      : p.motion === "rigid"
        ? `
# Head pose changes halfway through the scan
t_move = 0.5 * MATRIX * TR
obj.motion = MotionList(
    translate(0.0, MOTION_MM * 1e-3, 0.0, TimeRange(t_move, t_move + 0.5)),
    rotate(0.0, 0.0, 0.45 * MOTION_MM, TimeRange(t_move, t_move + 0.5)),
)
`
        : "";

  const block =
    p.sequence === "se"
      ? `@addblock for (i, ky) in enumerate(ky_steps)
    seq += rf90
    seq += (x=gx_pre, y=ky * gy_pre)
    seq += Delay(TE / 2 - dur(rf90) / 2 - dur(gx_pre) - dur(rf180) / 2)
    seq += rf180
    seq += Delay(TE / 2 - dur(rf180) / 2 - dur(gx) / 2)
    seq += (adc, x=gx)
    seq += Delay(TR - TE - dur(rf90) / 2 - dur(gx) / 2)
end`
      : p.sequence === "gre"
        ? `@addblock for (i, ky) in enumerate(ky_steps)
    seq += rf(i)
    seq += (x=-gx_pre, y=ky * gy_pre)
    seq += Delay(TE - dur(rf(i)) / 2 - dur(gx_pre) - dur(gx) / 2)
    seq += (i > DUMMIES ? adc : adc_off, x=gx)
    seq += (y=-ky * gy_pre, z=gz_spoil)
    seq += Delay(TR - TE - dur(rf(i)) / 2 - dur(gx) / 2 - dur(gz_spoil))
end`
        : `@addblock for (i, ky) in enumerate(ky_steps)
    seq += rf(i)
    seq += (x=-gx_pre, y=ky * gy_pre)
    seq += Delay(TR / 2 - dur(rf(i)) / 2 - dur(gx_pre) - dur(gx) / 2)
    seq += (i > DUMMIES ? adc : adc_off, x=gx)
    seq += Delay(TR / 2 - dur(rf(i)) / 2 - dur(gx_pre) - dur(gx) / 2)
    seq += (x=-gx_pre, y=-ky * gy_pre)
end`;

  const pulses =
    p.sequence === "se"
      ? `rf90 = make_block_pulse(π / 2; duration=0.5e-3, sys)
rf180 = make_block_pulse(π; duration=1e-3, phase_offset=π / 2, sys)`
      : p.sequence === "gre"
        ? `DUMMIES = 100                                           # approach to steady state
adc_off = Delay(0.0)
rf_phase(i) = mod(deg2rad(117) * i^2 / 2, 2π)            # RF spoiling
rf(i) = make_block_pulse(deg2rad(FLIP); duration=0.5e-3, phase_offset=rf_phase(i), sys)
gz_spoil = make_trapezoid(; area=4 / 5e-3, duration=2e-3, sys)`
        : `DUMMIES = 40                                            # approach to steady state
rf(i) = make_block_pulse(deg2rad(i == 1 ? FLIP / 2 : FLIP); duration=0.5e-3, phase_offset=π * (i % 2), sys)
adc_off = Delay(0.0)`;

  const mask = {
    cartesian: `# Uniform lines plus a small calibration block
function sampling_mask()
    m = falses(MATRIX, MATRIX)
    m[:, [k for k in 1:MATRIX if floor((k - 1) / R) != floor((k - 2) / R)]] .= true
    acs = round(Int, 0.04 * MATRIX)
    m[:, (MATRIX ÷ 2 - acs + 1):(MATRIX ÷ 2 + acs)] .= true
    return m
end`,
    poisson: `# Variable-density random sampling with a fully sampled centre
function sampling_mask()
    c = MATRIX ÷ 2 + 1
    r = [hypot(i - c, j - c) / (MATRIX / 2) for i in 1:MATRIX, j in 1:MATRIX]
    p = (1 .- min.(r, 1)) .^ 2.2 .+ 0.02
    lo, hi = 0.0, 1e4
    for _ in 1:40
        mid = (lo + hi) / 2
        sum(min.(p .* mid, 1)) < MATRIX^2 / R ? (lo = mid) : (hi = mid)
    end
    return (rand(rng, MATRIX, MATRIX) .< p .* hi) .| (r .< 0.08)
end`,
    radial: `# Golden-angle spokes rounded to the Cartesian grid
function sampling_mask()
    m = falses(MATRIX, MATRIX); c = MATRIX ÷ 2 + 1; s = 0
    while sum(m) < min(MATRIX^2 / R, 0.96π * (MATRIX / 2)^2)
        for t in (-MATRIX / 2):0.5:(MATRIX / 2 - 1)
            i, j = round.(Int, c .+ t .* (cos(s * π * 0.618034), sin(s * π * 0.618034)))
            checkbounds(Bool, m, i, j) && (m[i, j] = true)
        end
        s += 1
    end
    return m
end`,
    spiral: `# Variable-density spiral interleaves rounded to the Cartesian grid
function sampling_mask()
    c = MATRIX ÷ 2 + 1
    function draw(turns)
        m = [hypot(i - c, j - c) < 0.08 * MATRIX / 2 for i in 1:MATRIX, j in 1:MATRIX]
        for a in 0:15, u in range(0, 1, 400 + round(Int, 5 * turns * MATRIX))
            θ = 2π * (a / 16 + turns * u); r = MATRIX / 2 * u^1.5
            i, j = round(Int, c + r * cos(θ)), round(Int, c + r * sin(θ))
            checkbounds(Bool, m, i, j) && (m[i, j] = true)
        end
        return m
    end
    lo, hi = 0.2, 17.0
    for _ in 1:9
        mid = (lo + hi) / 2
        sum(draw(mid)) < min(MATRIX^2 / R, 0.96π * (MATRIX / 2)^2) ? (lo = mid) : (hi = mid)
    end
    return draw(hi)
end`,
  }[p.trajectory];

  return `using KomaMRI, FFTW, Random
using KomaMRI.PulseDesigner

# Protocol
B0        = ${p.b0}        # T
TR        = ${n(p.tr / 1000, 5)}      # s
TE        = ${n((p.sequence === "bssfp" ? p.tr / 2 : p.te) / 1000, 5)}      # s
FLIP      = ${p.flip}         # deg
SLICE_MM  = ${p.slice}
AVERAGES  = ${p.averages}
MATRIX    = ${p.matrix}
R         = ${n(p.r, 2)}        # acceleration (${p.trajectory})
MOTION_MM = ${n(p.motion === "none" ? 0 : p.motionAmp, 1)}
LAMBDA    = ${p.lambda}     # TV weight, relative
FOV       = ${p.anatomy === "brain" ? 0.23 : 0.12}       # m
rng       = MersenneTwister(1)

sys = Scanner(; limits=HardwareLimits(; B0, B1=30e-6, Gmax=60e-3, Smax=300.0))

${phantom}
obj.Δw .= 0
${motion}
# ${p.sequence === "se" ? "Spin echo" : p.sequence === "gre" ? "RF-spoiled gradient echo" : "Balanced SSFP"}, Cartesian readout
t_adc = ${p.sequence === "bssfp" ? "min(1.6e-3, TR - 2.2e-3)" : "5.12e-3"}
gx = make_trapezoid(; flat_area=MATRIX / FOV, flat_time=t_adc, sys)
adc = make_adc(MATRIX; duration=gx.T, delay=gx.rise, sys)
t_pre = ${p.sequence === "bssfp" ? "0.6e-3" : "1.6e-3"}
gx_pre = make_trapezoid(; area=area(gx) * γ / 2, duration=t_pre, sys)
gy_pre = make_trapezoid(; area=MATRIX / 2 / FOV, duration=t_pre, sys)
${pulses}
ky_steps = ${p.sequence !== "se" ? "[zeros(DUMMIES); ((0:(MATRIX - 1)) .- MATRIX / 2) ./ (MATRIX / 2)]" : "((0:(MATRIX - 1)) .- MATRIX / 2) ./ (MATRIX / 2)"}

seq = Sequence(sys)
${block}

# Bloch simulation (uses the GPU when one is loaded)
signal = simulate(obj, seq, sys; sim_params=Dict{String,Any}("return_type" => "mat"))
kspace = reshape(ComplexF64.(signal[:, 1]), MATRIX, MATRIX)

fft2c(x) = fftshift(fft(ifftshift(x))) ./ sqrt(length(x))
ifft2c(k) = fftshift(ifft(ifftshift(k))) .* sqrt(length(k))

${mask}

mask = sampling_mask()
sigma = ${n(noiseSigma(p) / (0.012 * 5), 5)} * 0.012 * 5 * maximum(abs, ifft2c(kspace))
y = mask .* (kspace .+ sigma .* (randn(rng, size(kspace)) .+ im .* randn(rng, size(kspace))))

# FISTA with a Chambolle proximal step: 1/2 |MFx - y|^2 + lambda TV(x)
grad(u) = (cat(diff(u; dims=1), zero(u[1:1, :]); dims=1), cat(diff(u; dims=2), zero(u[:, 1:1]); dims=2))
function div2(p, q)
    d = copy(p) .+ q
    d[2:end, :] .-= p[1:(end - 1), :]
    d[:, 2:end] .-= q[:, 1:(end - 1)]
    return d
end
function tv_recon(y, mask, λ; iterations=60)
    x = ifft2c(y); λ *= maximum(abs, x)
    z, x_old, t = copy(x), copy(x), 1.0
    p, q = zero(x), zero(x)
    for _ in 1:iterations
        g = ifft2c(ifelse.(mask, y, fft2c(z)))
        for _ in 1:4
            a, b = grad(div2(p, q) .- g ./ λ)
            w = 1 .+ 0.248 .* sqrt.(abs2.(a) .+ abs2.(b))
            p, q = (p .+ 0.248 .* a) ./ w, (q .+ 0.248 .* b) ./ w
        end
        x = g .- λ .* div2(p, q)
        t_new = (1 + sqrt(1 + 4t^2)) / 2
        z = x .+ (t - 1) / t_new .* (x .- x_old)
        x_old, t = x, t_new
    end
    return x
end

reference = abs.(ifft2c(kspace))
zero_filled = abs.(ifft2c(y))
recon = abs.(tv_recon(y, mask, LAMBDA))
nrmse(a) = sqrt(sum(abs2, a .- reference) / sum(abs2, reference))
println("R = ", round(length(mask) / sum(mask); digits=2),
    "  NRMSE zero-filled = ", round(nrmse(zero_filled); digits=4),
    "  TV = ", round(nrmse(recon); digits=4))
plot_image(recon; title="B0 = $B0 T, R = $R")
`;
}

/** Self-contained PyTorch script: signal model, masked FFT, FISTA-TV and an unrolled network step. */
export function pythonScript(p: MriParams): string {
  const row = (name: string, t: Tissue) => {
    const r = relaxation(t, p.b0);
    return `    "${name}": (${n(r.pd, 2)}, ${n(r.t1, 0)}, ${n(r.t2, 0)}, ${n(r.t2s, 1)}),`;
  };
  const tissues =
    p.anatomy === "brain"
      ? [row("fat", "fat"), row("csf", "csf"), row("gm", "gm"), row("wm", "wm")]
      : [row("fat", "fat"), row("lung", "lung"), row("myo", "myocardium"), row("blood", "blood")];
  const shapes =
    p.anatomy === "brain"
      ? `SHAPES = [("fat", 0, 0, .92, .74), ("csf", 0, 0, .84, .66), ("gm", 0, 0, .80, .62), ("wm", 0, 0, .66, .50),
          ("csf", -.12, -.12, .24, .07), ("csf", -.12, .12, .24, .07), ("gm", .16, -.24, .13, .09), ("gm", .16, .24, .13, .09)]`
      : `SHAPES = [("fat", 0, 0, .64, .92), ("lung", 0, -.42, .46, .33), ("lung", 0, .46, .44, .29), ("myo", -.05, -.09, .24, .28),
          ("blood", -.05, -.09, .21, .26), ("myo", -.07, .14, .23, .23), ("blood", -.07, .14, .16, .16)]`;
  const signal = {
    se: `    return pd * (1 - e1) * np.exp(-TE / t2)`,
    gre: `    return pd * np.sin(a) * (1 - e1) * np.exp(-TE / t2s) / (1 - np.cos(a) * e1)`,
    bssfp: `    e2 = np.exp(-TR / t2)
    return pd * np.sin(a) * (1 - e1) * np.exp(-TE / t2) / (1 - (e1 - e2) * np.cos(a) - e1 * e2)`,
  }[p.sequence];
  const mask = {
    cartesian: `    k = np.arange(MATRIX)
    lines = (np.floor(k / R) != np.floor((k - 1) / R)) | (np.abs(k - MATRIX / 2 + .5) < round(.04 * MATRIX))
    m = np.repeat(lines[:, None], MATRIX, 1)`,
    poisson: `    p = (1 - np.clip(rad, 0, 1)) ** 2.2 + .02
    lo, hi = 0., 1e4
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if np.minimum(p * mid, 1).sum() < MATRIX**2 / R else (lo, mid)
    m = (rng.random((MATRIX, MATRIX)) < p * hi) | (rad < .08)`,
    radial: `    m, s = np.zeros((MATRIX, MATRIX), bool), 0
    t = np.arange(-MATRIX / 2, MATRIX / 2, .5)
    while m.sum() < min(MATRIX**2 / R, .96 * np.pi * (MATRIX / 2) ** 2):
        th = s * np.pi * .618034
        ij = np.clip(np.round(MATRIX / 2 + np.outer([np.sin(th), np.cos(th)], t)), 0, MATRIX - 1).astype(int)
        m[ij[0], ij[1]] = True
        s += 1`,
    spiral: `    def draw(turns):
        m, u = rad < .08, np.linspace(0, 1, int(5 * turns * MATRIX) + 400)
        for a in range(16):
            th, r = 2 * np.pi * (a / 16 + turns * u), MATRIX / 2 * u**1.5
            ij = np.clip(np.round(MATRIX / 2 + r * np.stack([np.sin(th), np.cos(th)])), 0, MATRIX - 1).astype(int)
            m[ij[0], ij[1]] = True
        return m
    lo, hi = .2, 17.
    for _ in range(9):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if draw(mid).sum() < min(MATRIX**2 / R, .96 * np.pi * (MATRIX / 2) ** 2) else (lo, mid)
    m = draw(hi)`,
  }[p.trajectory];
  const motion =
    p.motion === "none"
      ? ""
      : `
# ${p.motion === "respiratory" ? "Breathing" : "Head"} motion: a translation is a linear phase that changes along the scan
t = ${p.trajectory === "cartesian" ? "np.repeat(np.linspace(0, 1, MATRIX)[:, None], MATRIX, 1)" : "rng.random((8, 8)).repeat(MATRIX // 8, 0).repeat(MATRIX // 8, 1)"}
shift = MOTION_MM / FOV_MM * ${p.motion === "respiratory" ? "np.sin(np.pi * 12 * t) ** 4" : "np.select([t < .34, t < .62], [-.4, 0.], .7)"}
ky = (np.arange(MATRIX) - MATRIX / 2)[:, None]
${p.trajectory === "cartesian" ? "" : `shift = np.where(np.hypot(ky, ky.T) < .08 * MATRIX / 2, 0., shift)   # every shot re-samples the centre
`}phase = torch.tensor(np.exp(-2j * np.pi * ky * shift))
k_full = k_full * phase
`;
  const correction =
    p.motion !== "none" && p.correction !== "off"
      ? p.correction === "gated"
        ? `mask = mask & torch.tensor(np.abs(shift) <= .25 * np.abs(shift).max())   # self-gating: drop displaced data
`
        : ""
      : "";
  const undo =
    p.motion !== "none" && p.correction === "nonrigid"
      ? `y = y * phase.conj()                                    # motion-corrected k-space
`
      : "";

  return `import numpy as np
import torch

# Protocol
B0        = ${p.b0}        # T
TR        = ${n(p.tr, 2)}       # ms
TE        = ${n(p.sequence === "bssfp" ? p.tr / 2 : p.te, 2)}       # ms
FLIP      = ${p.flip}         # deg
SLICE_MM  = ${p.slice}
AVERAGES  = ${p.averages}
MATRIX    = ${p.matrix}
R         = ${n(p.r, 2)}        # acceleration (${p.trajectory})
MOTION_MM = ${n(p.motion === "none" ? 0 : p.motionAmp, 1)}
LAMBDA    = ${p.lambda}     # TV weight, relative
FOV_MM    = ${FOV_MM[p.anatomy]}
rng = np.random.default_rng(1)
torch.manual_seed(1)

# Relaxation at B0: proton density, T1, T2, T2* [ms]
TISSUE = {
${tissues.join("\n")}
}
${shapes}


def signal(pd, t1, t2, t2s):
    e1, a = np.exp(-TR / t1), np.deg2rad(FLIP)
${signal}


g = (np.arange(MATRIX) + .5) / MATRIX * 2 - 1
yy, xx = np.meshgrid(g, g, indexing="ij")
image = np.zeros((MATRIX, MATRIX))
for name, cy, cx, ry, rx in SHAPES:
    image[((yy - cy) / ry) ** 2 + ((xx - cx) / rx) ** 2 < 1] = signal(*TISSUE[name])
truth = torch.tensor(image, dtype=torch.complex128)


def F(x):
    return torch.fft.fftshift(torch.fft.fft2(torch.fft.ifftshift(x), norm="ortho"))


def Fh(k):
    return torch.fft.fftshift(torch.fft.ifft2(torch.fft.ifftshift(k), norm="ortho"))


def sampling_mask():
    c = np.arange(MATRIX) - MATRIX / 2
    rad = np.hypot(*np.meshgrid(c, c, indexing="ij")) / (MATRIX / 2)
${mask}
    return torch.tensor(m)


# Noise per k-space sample (Hoult-Lauterbur field scaling)
snr_rel = lambda b: b**2 / np.sqrt(.25**1.5 * np.sqrt(b) + b**2)
sigma = .012 * (5 / SLICE_MM) / (np.sqrt(AVERAGES) * snr_rel(B0) / snr_rel(1.5))
mask = sampling_mask()
k_full = F(truth)
${motion}${correction}y = mask * (k_full + sigma * (torch.randn(MATRIX, MATRIX) + 1j * torch.randn(MATRIX, MATRIX)))
${undo}

def grad(u):
    return torch.diff(u, dim=0, append=u[-1:]), torch.diff(u, dim=1, append=u[:, -1:])


def div(p, q):
    d = p + q
    d[1:] -= p[:-1]
    d[:, 1:] -= q[:, :-1]
    return d


def tv_recon(y, mask, lam, iterations=60):
    """FISTA for 1/2 |MFx - y|^2 + lam TV(x)."""
    x = Fh(y)
    lam = lam * x.abs().max()
    z, x_old, t = x.clone(), x.clone(), 1.
    p, q = torch.zeros_like(x), torch.zeros_like(x)
    for _ in range(iterations):
        g = Fh(torch.where(mask, y, F(z)))
        for _ in range(4):
            a, b = grad(div(p, q) - g / lam)
            w = 1 + .248 * torch.sqrt(a.abs() ** 2 + b.abs() ** 2)
            p, q = (p + .248 * a) / w, (q + .248 * b) / w
        x = g - lam * div(p, q)
        t_new = (1 + np.sqrt(1 + 4 * t**2)) / 2
        z = x + (t - 1) / t_new * (x - x_old)
        x_old, t = x, t_new
    return x


def nrmse(x):
    return (torch.linalg.norm(x.abs() - truth.abs()) / torch.linalg.norm(truth.abs())).item()


recon = tv_recon(y, mask, LAMBDA)
print(f"R = {mask.numel() / mask.sum().item():.2f}  sigma = {sigma:.4f}")
print(f"NRMSE  zero-filled {nrmse(Fh(y)):.4f}  TV {nrmse(recon):.4f}")
`;
}
