"""Lifts a photo off its white studio background: near-white turns transparent, soft shadows stay
as partial alpha. usage: cutout.py <src> <out.webp>"""
import sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
px = im.load()
rgba = Image.new("RGBA", im.size)
dst = rgba.load()
for y in range(im.height):
    for x in range(im.width):
        r, g, b = px[x, y]
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        a = max(0.0, min(1.0, (247 - lum) / 55))
        dst[x, y] = (r, g, b, round(a * 255))
rgba.save(out, quality=90, method=6)
print(out)
