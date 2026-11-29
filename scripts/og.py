"""Draw the share card (web/public/og.png, 1200x630) and the featured image
(docs/featured.png, 1600x900) from the hero scene, in the site's fonts.

Run from the repo root after `pnpm install`: python3 scripts/og.py
"""
import io
from pathlib import Path
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FS = ROOT / "web" / "node_modules" / "@fontsource"
PATRA = (242, 233, 218)
KANSA = (43, 30, 23)
TAMRA_DEEP = (138, 64, 34)


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    tt = TTFont(str(path))
    tt.flavor = None
    buf = io.BytesIO()
    tt.save(buf)
    buf.seek(0)
    return ImageFont.truetype(buf, size)


def gradient(size, stops, horizontal=True):
    """stops: list of (t, (r,g,b,a)); returns an RGBA layer."""
    w, h = size
    n = w if horizontal else h
    line = Image.new("RGBA", (n, 1))
    px = line.load()
    for i in range(n):
        t = i / max(1, n - 1)
        for (t0, a), (t1, b) in zip(stops, stops[1:]):
            if t0 <= t <= t1:
                u = (t - t0) / (t1 - t0) if t1 > t0 else 0
                px[i, 0] = tuple(round(a[c] + (b[c] - a[c]) * u) for c in range(4))
                break
    if horizontal:
        return line.resize((w, h))
    return line.resize((h, 1)).rotate(-90, expand=True).resize((w, h))


def seal(size: int) -> Image.Image:
    s = size * 8
    k = s / 40
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cream, copper, ink = (241, 226, 196, 255), (176, 88, 47, 255), (43, 30, 23, 255)
    d.ellipse([1 * k, 1 * k, 39 * k, 39 * k], fill=copper)
    w = round(2.2 * k)
    d.rounded_rectangle([13 * k, 8 * k, 32 * k, 21 * k], radius=2.5 * k, outline=cream, width=w)
    d.rounded_rectangle([8 * k, 16.5 * k, 29 * k, 30.5 * k], radius=2.5 * k, fill=cream)
    d.line([15.5 * k, 21.5 * k, 26 * k, 21.5 * k], fill=copper, width=round(1.7 * k))
    d.line([15.5 * k, 25.5 * k, 23.5 * k, 25.5 * k], fill=copper, width=round(1.7 * k))
    d.ellipse([8.9 * k, 10.5 * k, 14.3 * k, 28.5 * k], outline=ink, width=w)
    return im.resize((size, size), Image.LANCZOS)


def card(w: int, h: int, out: Path):
    u = w / 1200  # layout unit
    bg = Image.open(ROOT / "web" / "public" / "img" / "helmet-2400.webp").convert("RGBA")
    # zoom in a little and keep the left edge, so the helmet sits right of the headline
    scale = max(w / bg.width, h / bg.height) * 1.16
    bg = bg.resize((round(bg.width * scale), round(bg.height * scale)), Image.LANCZOS)
    x0 = round((bg.width - w) * 0.1)
    y0 = round((bg.height - h) * 0.45)
    im = bg.crop((x0, y0, x0 + w, y0 + h))
    im = Image.alpha_composite(im, gradient((w, h), [(0, (*PATRA, 205)), (0.36, (*PATRA, 120)), (0.62, (*PATRA, 0)), (1, (*PATRA, 0))]))
    im = Image.alpha_composite(im, gradient((w, h), [(0, (30, 18, 12, 0)), (0.7, (30, 18, 12, 0)), (1, (30, 18, 12, 215))], horizontal=False))
    d = ImageDraw.Draw(im)

    display = font(FS / "rozha-one" / "files" / "rozha-one-latin-400-normal.woff2", round(76 * u))
    brand = font(FS / "rozha-one" / "files" / "rozha-one-latin-400-normal.woff2", round(30 * u))
    mono = font(FS / "ibm-plex-mono" / "files" / "ibm-plex-mono-latin-500-normal.woff2", round(17 * u))

    m = round(64 * u)
    im.alpha_composite(seal(round(44 * u)), (m, round(44 * u)))
    d.text((m + round(56 * u), round(48 * u)), "Title Deed", font=brand, fill=KANSA)
    d.text((m, round(150 * u)), "QORECHAIN TESTNET · CROSS-VM", font=mono, fill=TAMRA_DEEP)
    y = round(186 * u)
    for line in ("Land that moves", "only with the", "money."):
        d.text((m, y), line, font=display, fill=KANSA)
        y += round(84 * u)
    d.text(
        (m, h - round(62 * u)),
        "Money, title and a public receipt in one transaction, or nothing.  7 of 7 stolen-key attacks blocked.",
        font=mono,
        fill=PATRA,
    )
    im.convert("RGB").save(out, optimize=True)
    print(out)


card(1200, 630, ROOT / "web" / "public" / "og.png")
(ROOT / "docs").mkdir(exist_ok=True)
card(1600, 900, ROOT / "docs" / "featured.png")
