"""Re-tone a monochrome engraving wallpaper onto a colour ramp and export WebP sizes.

usage: tone.py <src.jpg> <out-prefix> <ramp-name>
"""
import sys
from PIL import Image, ImageOps

RAMPS = {
    # shadow -> mid -> highlight, all from the Title Deed palette
    "copper": [(0.0, (34, 22, 16)), (0.45, (128, 62, 33)), (0.75, (206, 140, 96)), (1.0, (246, 236, 220))],
    "patina": [(0.0, (14, 32, 29)), (0.45, (38, 94, 80)), (0.78, (150, 186, 168)), (1.0, (240, 236, 224))],
    "lac": [(0.0, (36, 12, 12)), (0.45, (122, 30, 33)), (0.78, (214, 150, 128)), (1.0, (246, 234, 220))],
    # kansa ink -> bronze -> the seal's gold (#e2c08a) -> patra
    "bronze": [(0.0, (20, 13, 9)), (0.5, (104, 68, 38)), (0.82, (226, 192, 138)), (1.0, (246, 236, 218))],
}


def lut(stops):
    out = []
    for c in range(3):
        ch = []
        for i in range(256):
            t = i / 255
            for (t0, a), (t1, b) in zip(stops, stops[1:]):
                if t0 <= t <= t1:
                    u = (t - t0) / (t1 - t0) if t1 > t0 else 0
                    ch.append(round(a[c] + (b[c] - a[c]) * u))
                    break
        out.extend(ch)
    return out


src, prefix, ramp = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert("L")
im = ImageOps.autocontrast(im, cutoff=0.5)
rgb = Image.merge("RGB", (im, im, im)).point(lut(RAMPS[ramp]))
for w, q in ((2400, 72), (1200, 70)):
    h = round(rgb.height * w / rgb.width)
    rgb.resize((w, h), Image.LANCZOS).save(f"{prefix}-{w}.webp", quality=q, method=6)
    print(f"{prefix}-{w}.webp")
