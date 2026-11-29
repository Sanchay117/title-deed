"""Draw the Title Deed seal (web/public/mark.svg) as PNG icons.

Two copper plates on one ring, inside a copper seal. Drawn at 8x and scaled
down so small sizes stay crisp. Run: python3 scripts/icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "web" / "public"
COPPER = (176, 88, 47, 255)
CREAM = (241, 226, 196, 255)
RING = (241, 226, 196, 102)
INK = (43, 30, 23, 255)


def seal(size: int, full_bleed: bool = False) -> Image.Image:
    s = size * 8
    k = s / 40  # the SVG is drawn on a 40 x 40 grid
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if full_bleed:
        d.rectangle([0, 0, s, s], fill=COPPER)
    else:
        d.ellipse([1 * k, 1 * k, 39 * k, 39 * k], fill=COPPER)
    d.ellipse([3.6 * k, 3.6 * k, 36.4 * k, 36.4 * k], outline=RING, width=max(1, round(1 * k)))
    w = round(2.2 * k)
    # back plate (outline), front plate (solid, with two engraved lines), the ring through both
    d.rounded_rectangle([13 * k, 8 * k, 32 * k, 21 * k], radius=2.5 * k, outline=CREAM, width=w)
    d.rounded_rectangle([8 * k, 16.5 * k, 29 * k, 30.5 * k], radius=2.5 * k, fill=CREAM)
    lw = round(1.7 * k)
    d.line([15.5 * k, 21.5 * k, 26 * k, 21.5 * k], fill=COPPER, width=lw)
    d.line([15.5 * k, 25.5 * k, 23.5 * k, 25.5 * k], fill=COPPER, width=lw)
    d.ellipse([8.9 * k, 10.5 * k, 14.3 * k, 28.5 * k], outline=INK, width=w)
    return im.resize((size, size), Image.LANCZOS)


for name, size, bleed in (
    ("favicon-32.png", 32, False),
    ("favicon-192.png", 192, False),
    ("favicon-512.png", 512, False),
    ("apple-touch-icon.png", 180, True),
):
    seal(size, bleed).save(OUT / name)
    print(OUT / name)

seal(48).save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print(OUT / "favicon.ico")
