#!/usr/bin/env python3
"""Transforme une image en pointillé (halftone de points) pour la carte.

Chaque point est un cercle : plus la zone est claire, plus le point est
gros et opaque. Les zones sombres restent vides, ce qui donne un dessin
en pointillé sur fond noir.

    python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg
    python scripts/halftone.py assets/art-head.webp --edges --preview apercu.png

Le fichier de sortie est un fragment SVG (`<g>` avec width/height) que
scripts/generate.mjs insère dans la carte et redimensionne.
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


def crop(img: Image.Image, box) -> Image.Image:
    left, top, width, height = box
    return img.crop(
        (
            int(left * img.width),
            int(top * img.height),
            int((left + width) * img.width),
            int((top + height) * img.height),
        )
    )


def dots(img: Image.Image, cols: int, options):
    rows = max(1, round(cols * img.height / img.width))
    small = img.resize((cols, rows), Image.LANCZOS)
    pixels = small.load()
    points = []
    for y in range(rows):
        for x in range(cols):
            value = (pixels[x, y] / 255) ** options.gamma
            value = max(0.0, min(1.0, (value - options.minimum) / max(1e-6, 1 - options.minimum)))
            value = max(0.0, min(1.0, value * options.contrast))
            if value <= 0.02:
                continue
            radius = options.max_radius * (0.42 + 0.58 * value)
            points.append((x, y, radius, 0.5 + 0.5 * value))
    return points, rows


def to_svg(points, cols, rows, spacing, twinkle=False):
    width = round(cols * spacing, 2)
    height = round(rows * spacing, 2)
    circles = []
    for index, (x, y, radius, opacity) in enumerate(points):
        pulse = ""
        if twinkle and index % 3 == 0:
            delay = round((index * 0.37) % 5.5, 2)
            pulse = (
                f'<animate attributeName="opacity" values="{round(opacity, 2)};'
                f'{round(opacity * 0.45, 2)};{round(opacity, 2)}" dur="5.5s" '
                f'begin="-{delay}s" repeatCount="indefinite"/>'
            )
        circles.append(
            f'    <circle cx="{round((x + 0.5) * spacing, 2)}" cy="{round((y + 0.5) * spacing, 2)}" '
            f'r="{round(radius, 2)}" fill="#e9eeff" opacity="{round(opacity, 2)}">{pulse}</circle>'
        )
    return f'<g width="{width}" height="{height}">\n' + "\n".join(circles) + "\n</g>"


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
    parser.add_argument("--cols", type=int, default=52, help="nombre de points par ligne")
    parser.add_argument("--spacing", type=float, default=7.0, help="espacement en pixels SVG")
    parser.add_argument("--max-radius", type=float, default=3.6, help="rayon du plus gros point")
    parser.add_argument("--gamma", type=float, default=0.8, help="< 1 éclaircit les petits points")
    parser.add_argument("--min", dest="minimum", type=float, default=0.14, help="seuil de suppression")
    parser.add_argument("--contrast", type=float, default=1.7, help="gain de contraste")
    parser.add_argument("--crop", type=parse_crop, default=(0.11, 0.06, 0.82, 0.86))
    parser.add_argument("--edges", action="store_true", help="suivre les contours")
    parser.add_argument("--blur", type=float, default=1.0, help="flou avant les contours")
    parser.add_argument("--twinkle", action="store_true", help="faire scintiller un point sur trois")
    parser.add_argument("--preview", help="écrire aussi un PNG de contrôle")
    parser.add_argument("--scale", type=int, default=4, help="agrandissement du PNG de contrôle")
    options = parser.parse_args()

    source = Image.open(options.image).convert("L")
    if options.edges:
        source = source.filter(ImageFilter.GaussianBlur(options.blur))
        source = ImageOps.autocontrast(source.filter(ImageFilter.FIND_EDGES), cutoff=1)

    points, rows = dots(crop(source, options.crop), options.cols, options)
    Path(options.out).write_text(
        to_svg(points, options.cols, rows, options.spacing, options.twinkle) + "\n", "utf-8"
    )
    if options.preview:
        preview(points, options.cols, rows, options.spacing, options.scale, options.preview)

    print(
        f"{options.out} : {len(points)} points, {round(options.cols * options.spacing)}×"
        f"{round(rows * options.spacing)} px",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()
