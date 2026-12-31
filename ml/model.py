"""PhasorNet: an unrolled, physics-guided MRI reconstruction network.

Each cascade alternates a small residual CNN (learned prior) with a soft
data-consistency step that re-imposes the measured k-space samples, following
MoDL (Aggarwal et al. 2019) and variational networks (Hammernik et al. 2018).
"""
import torch
import torch.nn as nn
import torch.nn.functional as F


def fft2c(x):
    return torch.fft.fftshift(torch.fft.fft2(torch.fft.ifftshift(x, dim=(-2, -1)), norm="ortho"), dim=(-2, -1))


def ifft2c(k):
    return torch.fft.fftshift(torch.fft.ifft2(torch.fft.ifftshift(k, dim=(-2, -1)), norm="ortho"), dim=(-2, -1))


class Prior(nn.Module):
    def __init__(self, ch: int):
        super().__init__()
        self.layers = nn.ModuleList([nn.Conv2d(9, ch, 3, padding=1), nn.Conv2d(ch, ch, 3, padding=1),
                                     nn.Conv2d(ch, ch, 3, padding=1), nn.Conv2d(ch, 8, 3, padding=1)])
        nn.init.zeros_(self.layers[-1].weight)
        nn.init.zeros_(self.layers[-1].bias)

    def forward(self, x, sigma):
        h = F.pixel_unshuffle(torch.view_as_real(x).permute(0, 3, 1, 2), 2)
        h = torch.cat([h, (10 * sigma).view(-1, 1, 1, 1).expand(-1, 1, *h.shape[-2:])], 1)
        for i, layer in enumerate(self.layers):
            h = layer(h)
            if i < 3:
                h = F.relu(h)
        h = F.pixel_shuffle(h, 2).permute(0, 2, 3, 1).contiguous()
        return x + torch.view_as_complex(h)


class PhasorNet(nn.Module):
    def __init__(self, cascades: int = 6, ch: int = 24):
        super().__init__()
        self.priors = nn.ModuleList(Prior(ch) for _ in range(cascades))
        self.a = nn.Parameter(torch.zeros(cascades))      # noise-dependent trust in the prior
        self.b = nn.Parameter(torch.full((cascades,), -6.0))

    def dc_weight(self, i, sigma):
        return torch.exp(self.a[i]) * 100 * sigma**2 + torch.exp(self.b[i])

    def forward(self, y, mask, sigma):
        """y: measured k-space (B,H,W) complex; mask: bool; sigma: noise std in units of y."""
        x = ifft2c(y)
        s = torch.quantile(x.abs().flatten(1), 0.995, dim=1).clamp_min(1e-9)
        x, y, sigma = x / s.view(-1, 1, 1), y / s.view(-1, 1, 1), sigma / s
        for i, prior in enumerate(self.priors):
            k = fft2c(prior(x, sigma))
            lam = self.dc_weight(i, sigma).view(-1, 1, 1)
            x = ifft2c(torch.where(mask, (y + lam * k) / (1 + lam), k))
        return x * s.view(-1, 1, 1)
