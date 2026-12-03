"""Génère le logo Tek3D (SVG) et les icônes PWA (PNG) dans web/public/.

    bridge/.venv/bin/python web/scripts/make_icons.py

Une seule géométrie (repère 512×512) sert au SVG et aux PNG (Pillow, rendu 4×
puis réduit pour l'anticrénelage).
"""

from math import cos, radians
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public"

BG_TOP, BG_BOTTOM = "#26214A", "#0C0B16"
TOP = ("#FFD29A", "#FFAE6B")    # face du dessus (dégradé)
LEFT = ("#FF7A8E", "#E0436B")   # face gauche
RIGHT = ("#8E6BFF", "#5B3FD9")  # face droite
NOZZLE = ("#F4F4FA", "#B9B9CC")
HOT = "#FFB15C"
LAYERS = 6

C = (256, 322)      # centre du cube (arête avant, en haut)
A = 128             # longueur d'arête
DX, DY = A * cos(radians(30)), A / 2


def _faces():
    cx, cy = C
    top = [(cx, cy - A), (cx + DX, cy - DY), (cx, cy), (cx - DX, cy - DY)]
    left = [(cx - DX, cy - DY), (cx, cy), (cx, cy + A), (cx - DX, cy + A - DY)]
    right = [(cx, cy), (cx + DX, cy - DY), (cx + DX, cy + A - DY), (cx, cy + A)]
    return top, left, right


def _layer_lines():
    """Lignes de couche sur les faces latérales (segments parallèles aux arêtes du haut)."""
    cx, cy = C
    lines = []
    for i in range(1, LAYERS):
        y = A * i / LAYERS
        lines.append(((cx - DX, cy - DY + y), (cx, cy + y)))
        lines.append(((cx, cy + y), (cx + DX, cy - DY + y)))
    return lines


NOZZLE_BODY = [(218, 58), (294, 58), (294, 104), (218, 104)]
NOZZLE_TIP = [(232, 104), (280, 104), (264, 136), (248, 136)]
BEAD = (256, 158, 9)  # goutte de filament (cx, cy, r)


# ── SVG ──────────────────────────────────────────────────────────────────────

def _pts(poly):
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in poly)


def svg(maskable: bool = False) -> str:
    top, left, right = _faces()
    radius = 0 if maskable else 112
    lines = "".join(
        f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}"/>' for a, b in _layer_lines()
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{BG_TOP}"/><stop offset="1" stop-color="{BG_BOTTOM}"/></linearGradient>
    <linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{TOP[0]}"/><stop offset="1" stop-color="{TOP[1]}"/></linearGradient>
    <linearGradient id="left" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{LEFT[0]}"/><stop offset="1" stop-color="{LEFT[1]}"/></linearGradient>
    <linearGradient id="right" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{RIGHT[0]}"/><stop offset="1" stop-color="{RIGHT[1]}"/></linearGradient>
    <linearGradient id="noz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{NOZZLE[0]}"/><stop offset="1" stop-color="{NOZZLE[1]}"/></linearGradient>
  </defs>
  <rect width="512" height="512" rx="{radius}" fill="url(#bg)"/>
  <polygon points="{_pts(left)}" fill="url(#left)"/>
  <polygon points="{_pts(right)}" fill="url(#right)"/>
  <polygon points="{_pts(top)}" fill="url(#top)"/>
  <g stroke="#000" stroke-opacity="0.16" stroke-width="3" stroke-linecap="round">{lines}</g>
  <rect x="218" y="58" width="76" height="46" rx="10" fill="url(#noz)"/>
  <polygon points="{_pts(NOZZLE_TIP)}" fill="url(#noz)"/>
  <circle cx="{BEAD[0]}" cy="{BEAD[1]}" r="{BEAD[2]}" fill="{HOT}"/>
</svg>
'''


# ── PNG ──────────────────────────────────────────────────────────────────────

def _hex(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def _gradient(size, c0, c1, diagonal=False):
    w, h = size
    a, b = _hex(c0), _hex(c1)
    img = Image.new("RGB", size)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = ((x / w + y / h) / 2) if diagonal else y / h
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    return img


def _fill(base, poly, colors, s):
    xs, ys = [p[0] * s for p in poly], [p[1] * s for p in poly]
    box = (int(min(xs)), int(min(ys)), int(max(xs)) + 1, int(max(ys)) + 1)
    grad = _gradient((box[2] - box[0], box[3] - box[1]), *colors)
    mask = Image.new("L", base.size, 0)
    ImageDraw.Draw(mask).polygon([(x * s, y * s) for x, y in poly], fill=255)
    layer = Image.new("RGB", base.size)
    layer.paste(grad, box[:2])
    base.paste(layer, (0, 0), mask)


def png(size: int, *, maskable: bool = False, padding: float = 0.0) -> Image.Image:
    s = 4 * size / 512
    full = int(512 * s)
    bg = _gradient((64, 64), BG_TOP, BG_BOTTOM, diagonal=True).resize((full, full), Image.BILINEAR)
    img = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    mask = Image.new("L", (full, full), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, full - 1, full - 1), radius=0 if maskable else 112 * s, fill=255)
    img.paste(bg, (0, 0), mask)

    art = img.convert("RGB")
    top, left, right = _faces()
    _fill(art, left, LEFT, s)
    _fill(art, right, RIGHT, s)
    _fill(art, top, TOP, s)
    d = ImageDraw.Draw(art, "RGBA")
    for a, b in _layer_lines():
        d.line([(a[0] * s, a[1] * s), (b[0] * s, b[1] * s)], fill=(0, 0, 0, 41), width=round(3 * s))
    _fill(art, NOZZLE_BODY, NOZZLE, s)
    _fill(art, NOZZLE_TIP, NOZZLE, s)
    cx, cy, r = BEAD
    d.ellipse(((cx - r) * s, (cy - r) * s, (cx + r) * s, (cy + r) * s), fill=_hex(HOT))
    art.putalpha(mask)

    out = art.resize((size, size), Image.LANCZOS)
    if padding:
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        inner = round(size * (1 - 2 * padding))
        canvas.paste(out.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2,) * 2)
        out = canvas
    return out


def main():
    OUT.mkdir(exist_ok=True)
    (OUT / "icon.svg").write_text(svg(), encoding="utf-8")
    png(192).save(OUT / "icon-192.png", optimize=True)
    png(512).save(OUT / "icon-512.png", optimize=True)
    png(512, maskable=True).save(OUT / "icon-maskable-512.png", optimize=True)
    # iOS ajoute lui-même les coins arrondis : fond plein.
    png(180, maskable=True).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
    png(32).save(OUT / "favicon-32.png", optimize=True)
    print("Icônes écrites dans", OUT)


if __name__ == "__main__":
    main()
