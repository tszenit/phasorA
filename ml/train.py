"""Train PhasorNet on digital phantoms. CPU-friendly.

python ml/train.py --brain /path/to/KomaMRI.jl/KomaMRIBase/src/datatypes/phantom/brain3D.mat --minutes 40
"""
import argparse, math, time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import torch

import phantoms, sampling
from model import PhasorNet, fft2c, ifft2c

_brain = None


def _init(path):
    global _brain
    _brain = phantoms.load_brain(path)


def _make(seed):
    return phantoms.random_image(_brain, np.random.default_rng(seed))


def psnr(x, ref):
    x, ref = x.abs(), ref.abs()
    return 20 * torch.log10(ref.amax((-2, -1)) / (x - ref).pow(2).mean((-2, -1)).sqrt())


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--brain", required=True)
    p.add_argument("--images", type=int, default=2400)
    p.add_argument("--minutes", type=float, default=40)
    p.add_argument("--batch", type=int, default=4)
    p.add_argument("--lr", type=float, default=1.5e-3)
    p.add_argument("--out", default="ml/phasornet.pt")
    a = p.parse_args()
    torch.manual_seed(0)
    rng = np.random.default_rng(0)

    with ProcessPoolExecutor(4, initializer=_init, initargs=(a.brain,)) as ex:
        data = np.stack(list(ex.map(_make, range(a.images), chunksize=16)))
    data, val = torch.from_numpy(data[64:]), torch.from_numpy(data[:64])
    masks = torch.from_numpy(np.stack([sampling.random_mask(rng) for _ in range(1500)]))
    print("data ready", data.shape, flush=True)

    def measure(x, m, sig, gen=None):
        n = torch.view_as_complex(torch.randn(*x.shape, 2, generator=gen)) * sig.view(-1, 1, 1)
        return (fft2c(x) + n) * m

    g = torch.Generator().manual_seed(1)
    vm = masks[:64]
    vs = torch.exp(torch.empty(64).uniform_(math.log(0.003), math.log(0.12), generator=g))
    vy = measure(val, vm, vs, g)
    print("zero-filled PSNR", psnr(ifft2c(vy), val).mean().item(), flush=True)

    net = PhasorNet()
    print("parameters", sum(q.numel() for q in net.parameters()), flush=True)
    opt = torch.optim.Adam(net.parameters(), lr=a.lr)
    t0, step, budget = time.time(), 0, a.minutes * 60
    while (el := time.time() - t0) < budget:
        frac = el / budget
        for grp in opt.param_groups:
            grp["lr"] = a.lr * min(1, step / 100 + 0.02) * (0.5 + 0.5 * math.cos(math.pi * frac)) + 1e-6
        x = data[torch.randint(len(data), (a.batch,))]
        for d in (-1, -2):
            if torch.rand(()) < 0.5:
                x = x.flip(d)
        m = masks[torch.randint(64, len(masks), (a.batch,))]
        sig = torch.exp(torch.empty(a.batch).uniform_(math.log(0.002), math.log(0.15)))
        out = net(measure(x, m, sig), m, sig)
        loss = ((out - x).abs().pow(2) + 1e-6).sqrt().mean() + (out.abs() - x.abs()).abs().mean()
        opt.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        opt.step()
        step += 1
        if step % 200 == 0:
            with torch.no_grad():
                v = torch.cat([psnr(net(vy[i:i + 8], vm[i:i + 8], vs[i:i + 8]), val[i:i + 8]) for i in range(0, 64, 8)])
            print(f"step {step} t {el/60:.1f}m loss {loss.item():.4f} val PSNR {v.mean():.2f}", flush=True)
            torch.save({"state": net.state_dict(), "step": step, "val_psnr": v.mean().item()}, a.out)


if __name__ == "__main__":
    main()
