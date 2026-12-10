#!/usr/bin/env python3
"""Transforme une image en pointillé (halftone de points) pour la carte.

Chaque point est un cercle : plus la zone est claire, plus le point est
gros et opaque. Les zones sombres restent vides, ce qui donne un dessin
en pointillé sur fond noir.

    python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg
    python scripts/halftone.py assets/art-head.webp --preview apercu-points.png

Le fichier de sortie est un fragment SVG (`<g>…</g>`) que
scripts/generate.mjs insère dans la carte.
"""

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps


def parse_crop(value: str) -> tuple[float, float, float, float]:
    parts = [float(part) for part in value.split(",")]
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("format attendu : gauche,haut,largeur,hauteur (0 à 1)")
    return parts[0], parts[1], parts[2], parts[3]


def grid(img: Image.Image, cols: int, crop):
    l, t, w, h = crop
    box = (int(l * img.width), int(t * img.height), int((l + w) * img.width), int((t + h) * img.height))
    return img.crop(box)


def dots(
    img: Image.Image,
    cols: int,
    gamma: float,
    minimum: float,
    max_radius: float,
    contrast: float,
):
    rows = max(1, round(cols * img.height / img.width))
    small = img.resize((cols, rows), Image.LANCZOS)
    px = small.load()
    out = []
    for y in range(rows):
        for x in range(cols):
            value = (px[x, y] / 255) ** gamma
            value = max(0.0, min(1.0, (value - minimum) / max(1e-6, 1 - minimum)))
            value = max(0.0, min(1.0, value * contrast))
            if value <= 0.02:
                continue
            radius = max_radius * (0.42 + 0.58 * value)
            out.append((x, y, radius, 0.5 + 0.5 * value))
    return out, rows


def to_svg(points, cols, rows, spacing, size):
    circles = "\n".join(
        f'    <circle cx="{round((x + 0.5) * spacing, 2)}" cy="{round((y + 0.5) * spacing, 2)}" '
        f'r="{round(radius, 2)}" fill="#e9eeff" opacity="{round(opacity, 2)}"/>'
        for x, y, radius, opacity in points
    )
    return (
        f'<g width="{size[0]}" height="{size[1]}" '
        f'aria-hidden="true">\n{circles}\n</g>'
    )


def preview(points, cols, rows, spacing, scale, path):
    canvas = Image.new(
        "RGB",
        (int(cols * spacing * scale), int(rows * spacing * scale)),
        "#0a0a0e",
    )
    draw = ImageDraw.Draw(canvas)
    for x, y, radius, opacity in points:
        cx = (x + 0.5) * spacing * scale
        cy = (y + 0.5) * spacing * scale
        r = radius * scale
        shade = int(255 * min(1.0, 0.35 + opacity * 0.65))
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(shade, shade, min(255, shade + 12)))
    canvas.save(path)


def main() -> None:
    parser = argparse.ArgumentParser(description="Image -> pointillé SVG")
    parser.add_argument("image", help="image source")
    parser.add_argument("-o", "--out", default="assets/art-dots.svg")
    parser.add_argument("--cols", type=int, default=56, help="nombre de points par ligne")
    parser.add_argument("--spacing", type=float, default=7.0, help="espacement en pixels SVG")
    parser.add_argument("--max-radius", type=float, default=2.6, help="rayon du plus gros point")
    parser.add_argument("--gamma", type=float, default=1.0, help="< 1 éclaircit les petits points")
    parser.add_argument("--min", dest="minimum", type=float, default=0.18, help="seuil de suppression")
    parser.add_argument("--contrast", type=float, default=1.15, help="gain de contraste")
    parser.add_argument("--crop", type=parse_crop, default=(0.06, 0.06, 0.88, 0.86))
    parser.add_argument(
        "--edges",
        action="store_true",
        help="dessiner les contours au lieu des zones claires",
    )
    parser.add_argument("--blur", type=float, default=1.2, help="flou avant détection des contours")
    parser.add_argument("--preview", help="écrire aussi un PNG de contrôle")
    parser.add_argument("--scale", type=int, default=4, help="agrandissement du PNG de contrôle")
    args = parser.parse_args()

    source = Image.open(args.image).convert("L")
    if args.edges:
        source = source.filter(ImageFilter.GaussianBlur(args.blur))
        source = ImageOps.autocontrast(source.filter(ImageFilter.FIND_EDGES), cutoff=1)
    cropped = grid(source, args.cols, args.crop)
    points, rows = dots(cropped, args.cols, args.gamma, args.minimum, args.max_radius, args.contrast)

    size = (round(args.cols * args.spacing), round(rows * args.spacing))
    Path(args.out).write_text(
        to_svg(points, args.cols, rows, args.spacing, size) + "\n", encoding="utf-8"
    )
    if args.preview:
        preview(points, args.cols, rows, args.spacing, args.scale, args.preview)

    print(
        f"{args.out} : {len(points)} points, {size[0]}×{size[1]} px",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()
