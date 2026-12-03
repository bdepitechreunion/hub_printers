"""Génère le logo Tek3D (SVG) et les icônes PWA (PNG) dans web/public/.

    bridge/.venv/bin/python web/scripts/make_icons.py

Logo épuré, aligné sur la charte Epitech (noir en couleur principale) :
la silhouette d'une imprimante type A1 Mini vue de face (socle, plateau,
colonne Z à gauche, bras X, tête d'impression) en niveaux de gris sur fond
noir, avec la pièce en cours d'impression en vert « Tech ». Aucun dégradé.

Une seule géométrie (repère 512×512) sert au SVG et aux PNG (Pillow, rendu 4×
puis réduit pour l'anticrénelage). La variante maskable réduit le dessin pour
qu'il tienne dans la zone sûre (cercle de 40 % du côté).
"""

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public"

BG = "#181818"         # noir Drift
LIGHT = "#F2F3F7"      # structure (colonne, bras)
MID = "#B9BCC5"        # plateau, tête d'impression
DARK = "#6F737D"       # socle, buse
PRINT = "#00FF97"      # pièce imprimée (vert Tech)

RADIUS = 104           # coins du fond (icône non maskable)


def _rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# Silhouette A1 Mini, vue de face (repère 512×512), dans l'ordre de dessin.
SHAPES = [
    (_rect(112, 372, 400, 408), DARK),                        # socle
    (_rect(176, 352, 400, 372), MID),                         # plateau
    (_rect(112, 104, 158, 408), LIGHT),                       # colonne Z
    (_rect(112, 146, 392, 186), LIGHT),                       # bras X
    (_rect(236, 186, 304, 262), MID),                         # tête d'impression
    ([(256, 262), (284, 262), (276, 282), (264, 282)], DARK), # buse
    (_rect(240, 300, 300, 352), PRINT),                       # pièce en cours
]

MASKABLE_SCALE = 0.8   # dessin réduit autour du centre pour la zone sûre


def _shapes():
    return SHAPES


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
