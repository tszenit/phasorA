import type { BioParams } from "../biomech/types";

const n = (v: number, d = 4) => String(Number(v.toFixed(d)));

const header = (p: BioParams) => `# Parameters
E_KPA     = ${n(p.modulus)}      # small-strain Young modulus
LOAD_KPA  = ${n(p.load)}       # cavity pressure
NU        = ${n(p.nu)}    # Poisson ratio
ETA       = ${n(p.viscosity)}       # Kelvin-Voigt viscosity [kPa s]
FIBER_DEG = ${n(p.fiber)}      # helix angle, +endocardium / -epicardium
LAMBDA    = ${n(10 ** p.logLambda, 6)}     # physics-loss weight
RI, RO    = 22.5, 32.1   # inner / outer radius [mm]
`;

/** Physics-informed network recovering wall stiffness from noisy displacements. */
export function pinnScript(p: BioParams): string {
  return `import numpy as np
import torch

${header(p)}torch.manual_seed(3)
torch.set_default_dtype(torch.float64)
rng = np.random.default_rng(31)

# Measurements: 14 noisy radial displacements of a pressurised tube (Lame, plane strain)
k = (1 + NU) * LOAD_KPA * RI**2 / (E_KPA * (RO**2 - RI**2))
truth = lambda r: k * ((1 - 2 * NU) * r + RO**2 / r)
r_obs = RI + (RO - RI) * (np.arange(14) + .5) / 14
scale = truth(RI)
u_obs = truth(r_obs) + .04 * scale * rng.normal(size=14)

to_x = lambda r: 2 * (r - RI) / (RO - RI) - 1
r_obs, u_obs = (torch.tensor(a).view(-1, 1) for a in (r_obs, u_obs / scale))
r_col = torch.linspace(RI, RO, 24).view(-1, 1).requires_grad_()

net = torch.nn.Sequential(
    torch.nn.Linear(1, 16), torch.nn.Tanh(),
    torch.nn.Linear(16, 16), torch.nn.Tanh(),
    torch.nn.Linear(16, 1),
)
optimiser = torch.optim.Adam(net.parameters(), lr=8e-3)
schedule = torch.optim.lr_scheduler.CosineAnnealingLR(optimiser, 3000)
d = lambda y, r: torch.autograd.grad(y.sum(), r, create_graph=True)[0]

for step in range(3000):
    u = net(to_x(r_col))
    du = d(u, r_col)
    # Radial equilibrium of a linear elastic tube: u'' + u'/r - u/r^2 = 0
    residual = (RO - RI) ** 2 * (d(du, r_col) + du / r_col - u / r_col**2)
    data = (net(to_x(r_obs)) - u_obs).pow(2).mean()
    physics = residual.pow(2).mean()
    loss = (data + LAMBDA * physics) / (1 + LAMBDA)
    optimiser.zero_grad()
    loss.backward()
    optimiser.step()
    schedule.step()
    if step % 500 == 0:
        print(f"{step:5d}  data {data.item():.2e}  physics {physics.item():.2e}")

# Stiffness from integrated equilibrium: p = int (sigma_theta - sigma_r) / r dr
r = torch.linspace(RI, RO, 200).view(-1, 1).requires_grad_()
u = net(to_x(r)) * scale
integral = torch.trapezoid(((u / r - d(u, r)) / r).flatten(), r.flatten()).item()
print(f"E estimated {LOAD_KPA * (1 + NU) / integral:.1f} kPa   true {E_KPA} kPa")
`;
}

/** scikit-fem finite-strain solution of the ventricular ring. */
export function femScript(p: BioParams): string {
  return `import numpy as np
from skfem import (Basis, BilinearForm, ElementQuad1, ElementVector, FacetBasis, LinearForm, MeshQuad, solve)
from skfem.helpers import ddot, grad

${header(p)}N_THETA, N_R, STEPS = 64, 8, 12

# Short-axis ring; the seam of the structured grid is merged into a closed wall
m = MeshQuad.init_tensor(np.linspace(0, 1, N_R + 1), np.linspace(0, 1, N_THETA + 1))
s, th = m.p[0], 2 * np.pi * m.p[1]
radius = RI * (1 + .05 * np.cos(2 * th)) + s * (9.6 + 1.1 * np.cos(th) + .5 * np.sin(2 * th))
points = np.stack([radius * np.cos(th), radius * np.sin(th)])
_, keep, inverse = np.unique(np.round(points, 6), axis=1, return_index=True, return_inverse=True)
mesh = MeshQuad(points[:, keep], inverse.ravel()[m.t])

element = ElementVector(ElementQuad1())
basis = Basis(mesh, element)
# One-point rule on the volumetric term avoids locking near NU = 0.5
volume = Basis(mesh, element, quadrature=(np.array([[.5], [.5]]), np.array([1.])))
inner = mesh.facets_satisfying(lambda x: np.hypot(*x) < RI * (1 + .05 * np.cos(2 * np.arctan2(x[1], x[0]))) + .3, boundaries_only=True)
wall = FacetBasis(mesh, element, facets=inner)
outer = mesh.facets_satisfying(lambda x: np.hypot(*x) > RI + 6, boundaries_only=True)
support = FacetBasis(mesh, element, facets=outer)

# W = a/2b (exp b(I1-3) - 1) - a ln J + k/2 (J-1)^2 + af/2bf (exp bf(I4-1)^2 - 1)
a, b = E_KPA / (2 * (1 + NU)), 5.
af, bf, kappa = 1.6 * a, 9., E_KPA / (3 * (1 - 2 * NU))


def fibre(x):
    r, c = np.hypot(x[0], x[1]), np.arctan2(x[1], x[0])
    depth = np.clip((r - RI * (1 + .05 * np.cos(2 * c))) / (9.6 + 1.1 * np.cos(c) + .5 * np.sin(2 * c)), 0, 1)
    h = np.deg2rad(FIBER_DEG * (1 - 2 * depth))
    return np.stack([-np.cos(h) * x[1] / r, np.cos(h) * x[0] / r]), np.sin(h) ** 2


def deformation(w):
    F = grad(w["u"]).copy()
    F[0, 0] += 1
    F[1, 1] += 1
    J = F[0, 0] * F[1, 1] - F[0, 1] * F[1, 0]
    return F, J, np.array([[F[1, 1], -F[1, 0]], [-F[0, 1], F[0, 0]]])


def iso_fibre(F, J, cof, x):
    f0, fz2 = fibre(x)
    g = a * np.exp(np.minimum(b * ((F**2).sum((0, 1)) - 2), 30))
    v = np.einsum("ij...,j...->i...", F, f0)
    e = np.maximum((v**2).sum(0) + fz2 - 1, 0)
    return g, e, 2 * af * e * np.exp(np.minimum(bf * e**2, 30)), v, f0


@LinearForm
def internal(v, w):
    F, J, cof = deformation(w)
    g, e, s, fv, f0 = iso_fibre(F, J, cof, w.x)
    return ddot(g * F - a / J * cof + s * np.einsum("i...,j...->ij...", fv, f0), grad(v))


@BilinearForm
def tangent(u, v, w):
    F, J, cof = deformation(w)
    g, e, s, fv, f0 = iso_fibre(F, J, cof, w.x)
    H, dv = grad(u), grad(v)
    dcof = np.array([[H[1, 1], -H[1, 0]], [-H[0, 1], H[0, 0]]])
    dJ = ddot(cof, H)
    dfv = np.einsum("ij...,j...->i...", H, f0)
    de = 2 * (fv * dfv).sum(0) * (e > 0)
    ds = 2 * af * np.exp(np.minimum(bf * e**2, 30)) * (1 + 2 * bf * e**2) * de
    dP = (g * H + 2 * b * g * ddot(F, H) * F - a / J * dcof + a / J**2 * dJ * cof
          + ds * np.einsum("i...,j...->ij...", fv, f0) + s * np.einsum("i...,j...->ij...", dfv, f0))
    return ddot(dP, dv)


@LinearForm
def internal_vol(v, w):
    F, J, cof = deformation(w)
    return kappa * (J - 1) * ddot(cof, grad(v))


@BilinearForm
def tangent_vol(u, v, w):
    F, J, cof = deformation(w)
    H = grad(u)
    dcof = np.array([[H[1, 1], -H[1, 0]], [-H[0, 1], H[0, 0]]])
    return kappa * (ddot(cof, H) * ddot(cof, grad(v)) + (J - 1) * ddot(dcof, grad(v)))


@LinearForm
def pressure(v, w):                              # follower load on the endocardium
    F, J, cof = deformation(w)
    return -w["p"] * (np.einsum("ij...,j...->i...", cof, w.n) * v).sum(0)


@BilinearForm
def pressure_tangent(u, v, w):
    H = grad(u)
    dcof = np.array([[H[1, 1], -H[1, 0]], [-H[0, 1], H[0, 0]]])
    return -w["p"] * (np.einsum("ij...,j...->i...", dcof, w.n) * v).sum(0)


@BilinearForm
def spring(u, v, w):                             # pericardial support, kPa/mm
    return .18 * (u * v).sum(0)


u = basis.zeros()
K_s = spring.assemble(support)
for step in range(1, STEPS + 1):
    p = LOAD_KPA * step / STEPS
    for it in range(25):
        ub, uv, uw = basis.interpolate(u), volume.interpolate(u), wall.interpolate(u)
        res = (internal.assemble(basis, u=ub) + internal_vol.assemble(volume, u=uv) + K_s @ u
               - pressure.assemble(wall, u=uw, p=p))
        K = (tangent.assemble(basis, u=ub) + tangent_vol.assemble(volume, u=uv) + K_s
             - pressure_tangent.assemble(wall, u=uw, p=p))
        du = solve(K, -res)
        u += du
        if np.abs(du).max() < 1e-8:
            break
    print(f"p = {p:5.2f} kPa  Newton iterations {it + 1}")

x = mesh.p + u[basis.nodal_dofs]
r0, r1 = np.hypot(*mesh.p), np.hypot(*x)
on_inner = np.unique(mesh.facets[:, inner])
print(f"largest displacement {np.hypot(*u[basis.nodal_dofs]).max():.2f} mm")
print(f"mean cavity radius   {r0[on_inner].mean():.2f} -> {r1[on_inner].mean():.2f} mm")
`;
}

/** Volume-controlled ventilation of a baby lung with constant specific elastance. */
export function ventilatorScript(p: BioParams): string {
  return `import numpy as np
from scipy.optimize import brentq

# Parameters
VT_ML_KG = ${n(p.vt)}      # tidal volume per kg predicted body weight
PEEP     = ${n(p.peep)}      # cmH2O
RR       = ${n(p.rr)}     # breaths per minute
AERATION = ${n(p.aeration)}      # aerated fraction of the resting volume
PBW, FRC = 70, 2.4     # kg, L
E_SPEC   = 13.5        # cmH2O, specific lung elastance
E_CW     = 5.0         # cmH2O/L, chest wall
R_AW     = 10.0        # cmH2O s/L
FLOW     = 0.8         # L/s

v0 = FRC * AERATION
lung = lambda v: E_SPEC * (v / v0) * (1 + (v / v0 / 2.2) ** 4)
static = lambda v: lung(v) + E_CW * v

vt = VT_ML_KG * PBW / 1000
v_ee = brentq(lambda v: static(v) - PEEP, 0, 6) if PEEP > 0 else 0.0
plateau = static(v_ee + vt)
peak = plateau + R_AW * FLOW
driving = plateau - PEEP
stress, strain = lung(v_ee + vt), (v_ee + vt) / v0
power = 0.098 * RR * vt * (peak - driving / 2)

print(f"plateau {plateau:.1f}  driving {driving:.1f} cmH2O  compliance {vt * 1000 / driving:.0f} mL/cmH2O")
print(f"lung stress {stress:.1f} cmH2O  strain {strain:.2f}  mechanical power {power:.1f} J/min")

# Protective targets: which tidal volume keeps driving pressure below 15 cmH2O?
for ml_kg in np.arange(4, 10.5, 1):
    dp = static(v_ee + ml_kg * PBW / 1000) - PEEP
    print(f"{ml_kg:4.0f} mL/kg  driving pressure {dp:5.1f} cmH2O {'' if dp < 15 else '  above target'}")
`;
}
