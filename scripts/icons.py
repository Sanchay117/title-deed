"""Render web/public/mark.svg into the favicon and touch icons (macOS).

Quick Look (qlmanage) draws the SVG at 1024 px on white; the mark is a disc of
radius 19 on a 40 grid, so a matching round mask gives a clean transparent
edge. Run: python3 scripts/icons.py
"""
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "web" / "public"
COPPER = (176, 88, 47, 255)


def render(svg: Path, size: int = 1024) -> Image.Image:
    with tempfile.TemporaryDirectory() as out:
        subprocess.run(["qlmanage", "-t", "-s", str(size), "-o", out, str(svg)], check=True, capture_output=True)
        return Image.open(Path(out) / f"{svg.name}.png").convert("RGBA").copy()


def disc_mask(size: int, r_frac: float = 19 / 40) -> Image.Image:
    big = size * 4
    m = Image.new("L", (big, big), 0)
    r = big * r_frac
    c = big / 2
    ImageDraw.Draw(m).ellipse([c - r, c - r, c + r, c + r], fill=255)
    return m.resize((size, size), Image.LANCZOS)


def main():
    art = render(PUBLIC / "mark.svg")
    n = art.width
    art.putalpha(disc_mask(n))

    def save(size: int, name: str):
        art.resize((size, size), Image.LANCZOS).save(PUBLIC / name)
        print(PUBLIC / name)

    save(32, "favicon-32.png")
    save(192, "favicon-192.png")
    save(512, "favicon-512.png")
    art.resize((48, 48), Image.LANCZOS).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print(PUBLIC / "favicon.ico")

    # iOS draws its own rounded corners, so the touch icon is a full copper square
    touch = Image.new("RGBA", (n, n), COPPER)
    touch.alpha_composite(art)
    touch.resize((180, 180), Image.LANCZOS).convert("RGB").save(PUBLIC / "apple-touch-icon.png")
    print(PUBLIC / "apple-touch-icon.png")


if __name__ == "__main__":
    main()
