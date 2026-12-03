"""Génère le logo Tek3D (SVG) et les icônes PWA (PNG) dans web/public/.

    bridge/.venv/bin/python web/scripts/make_icons.py

Logo épuré, aligné sur la charte Epitech (noir en couleur principale) :
un cube isométrique plat en niveaux de gris sur fond noir, suivi de
l'underscore vert « Tech » de la charte. Aucun dégradé, aucune ombre.

Une seule géométrie (repère 512×512) sert au SVG et aux PNG (Pillow, rendu 4×
puis réduit pour l'anticrénelage). La variante maskable réduit le dessin pour
qu'il tienne dans la zone sûre (cercle de 40 % du côté).
"""

from math import cos, radians
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public"

BG = "#181818"         # noir Drift
TOP = "#F2F3F7"        # face du dessus (Drift clair)
LEFT = "#B9BCC5"       # face gauche
RIGHT = "#6F737D"      # face droite
UNDERSCORE = "#00FF97" # vert Tech

RADIUS = 104           # coins du fond (icône non maskable)
C = (208, 256)         # arête avant du cube (sommet du milieu)
A = 140                # longueur d'arête
DX, DY = A * cos(radians(30)), A / 2
# Underscore : bloc plein posé sur la ligne de base du cube, à sa droite
BAR = (C[0] + DX + 14, C[1] + A - 28, C[0] + DX + 14 + 82, C[1] + A)

MASKABLE_SCALE = 0.8   # dessin réduit autour du centre pour la zone sûre


def _faces():
    cx, cy = C
    top = [(cx, cy - A), (cx + DX, cy - DY), (cx, cy), (cx - DX, cy - DY)]
    left = [(cx - DX, cy - DY), (cx, cy), (cx, cy + A), (cx - DX, cy + A - DY)]
    right = [(cx, cy), (cx + DX, cy - DY), (cx + DX, cy + A - DY), (cx, cy + A)]
    return top, left, right


def _bar_poly():
    x0, y0, x1, y1 = BAR
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def _shapes():
    top, left, right = _faces()
    return [(left, LEFT), (right, RIGHT), (top, TOP), (_bar_poly(), UNDERSCORE)]


def _scaled(poly, k):
    return [(256 + (x - 256) * k, 256 + (y - 256) * k) for x, y in poly]


# ── SVG ──────────────────────────────────────────────────────────────────────

def _pts(poly):
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in poly)


def svg(maskable: bool = False) -> str:
    k = MASKABLE_SCALE if maskable else 1
    radius = 0 if maskable else RADIUS
    shapes = "\n".join(
        f'  <polygon points="{_pts(_scaled(poly, k))}" fill="{color}"/>' for poly, color in _shapes()
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="{radius}" fill="{BG}"/>
{shapes}
</svg>
'''


# ── PNG ──────────────────────────────────────────────────────────────────────

def png(size: int, *, maskable: bool = False) -> Image.Image:
    s = 4 * size / 512
    full = round(512 * s)
    k = MASKABLE_SCALE if maskable else 1

    img = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, full - 1, full - 1), radius=0 if maskable else RADIUS * s, fill=BG)
    for poly, color in _shapes():
        d.polygon([(x * s, y * s) for x, y in _scaled(poly, k)], fill=color)
    return img.resize((size, size), Image.LANCZOS)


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
