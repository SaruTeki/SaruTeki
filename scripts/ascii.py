#!/usr/bin/env python3
"""Transforme une photo en art ASCII (pour assets/ascii.txt).

Usage :
    python scripts/ascii.py photo.jpg -o assets/ascii.txt
    python scripts/ascii.py photo.jpg --width 46 --invert

Sans argument, écrit un motif de remplacement (sphère tramée).
"""

import argparse
import sys

from PIL import Image

RAMP = " .:-=+*#%@"


def image_to_ascii(img: Image.Image, width: int, invert: bool) -> str:
    img = img.convert("L")
    # Un caractère est environ 2x plus haut que large : on compense.
    height = max(1, int(width * img.height / img.width * 0.45))
    img = img.resize((width, height), Image.LANCZOS)

    lines = []
    for y in range(img.height):
        row = []
        for x in range(img.width):
            lum = img.getpixel((x, y))
            if invert:
                lum = 255 - lum
            if lum < 18:
                row.append(" ")
                continue
            index = int(lum / 255 * (len(RAMP) - 1))
            row.append(RAMP[index])
        lines.append("".join(row).rstrip())
    return "\n".join(lines)


def fallback(width: int = 42) -> str:
    """Motif de remplacement : sphère éclairée en haut à gauche."""
    size = 256
    img = Image.new("L", (size, size), 0)
    pixels = img.load()
    center = size / 2
    light = (0.32, 0.28)  # position relative de la lumière
    for y in range(size):
        for x in range(size):
            dx = (x - center) / center
            dy = (y - center) / center
            distance = min(1.0, (dx * dx + dy * dy) ** 0.5)
            if distance >= 1.0:
                continue
            facing = max(0.0, 1.0 - ((dx - light[0]) ** 2 + (dy - light[1]) ** 2) ** 0.5)
            shade = (1.0 - distance) ** 0.7 * (0.25 + 0.95 * facing)
            pixels[x, y] = int(255 * min(1.0, shade))
    return image_to_ascii(img, width, False)


def main() -> None:
    parser = argparse.ArgumentParser(description="Photo -> art ASCII monospace")
    parser.add_argument("photo", nargs="?", help="image source (jpg, png, webp)")
    parser.add_argument("-o", "--out", default="assets/ascii.txt")
    parser.add_argument("-w", "--width", type=int, default=44, help="largeur en caractères")
    parser.add_argument("--invert", action="store_true", help="inverser les tons")
    args = parser.parse_args()

    if args.photo:
        art = image_to_ascii(Image.open(args.photo), args.width, args.invert)
    else:
        art = fallback(args.width)

    with open(args.out, "w", encoding="utf-8") as handle:
        handle.write(art + "\n")
    print(f"{args.out} : {len(art.splitlines())} lignes, {args.width} colonnes")


if __name__ == "__main__":
    sys.exit(main())
