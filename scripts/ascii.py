#!/usr/bin/env python3
"""Transforme une image en art ASCII monospace (assets/ascii.txt).

Exemples :
    python scripts/ascii.py assets/art-source.webp -o assets/ascii.txt
    python scripts/ascii.py photo.jpg --width 60 --crop 0.1,0.05,0.8,0.9 --gamma 0.7
    python scripts/ascii.py photo.jpg --invert --levels 2,98

Options utiles pour une image sombre : --gamma plus petit (0.6-0.8) éclaircit
les tons moyens, --levels resserre la plage de contraste.
"""

import argparse
import sys

from PIL import Image

# Du plus sombre (espace) au plus clair (caractère dense).
RAMP = " .`'^\",:;Il!i~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"


def percentiles(img: Image.Image, low: float, high: float) -> tuple[int, int]:
    hist = img.histogram()[:256]
    total = sum(hist) or 1
    low_target = total * low / 100
    high_target = total * high / 100
    seen = 0
    lo = 0
    hi = 255
    for value, count in enumerate(hist):
        seen += count
        if seen >= low_target:
            lo = value
            break
    seen = 0
    for value, count in enumerate(hist):
        seen += count
        if seen >= high_target:
            hi = value
            break
    return lo, max(hi, lo + 1)


def to_ascii(
    img: Image.Image,
    width: int,
    crop: tuple[float, float, float, float] | None,
    gamma: float,
    levels: tuple[float, float],
    invert: bool,
    ramp: str = RAMP,
) -> str:
    img = img.convert("L")

    if crop:
        left, top, w, h = crop
        img = img.crop(
            (
                int(left * img.width),
                int(top * img.height),
                int((left + w) * img.width),
                int((top + h) * img.height),
            )
        )

    rows = max(1, round(width * img.height / img.width * 0.46))
    img = img.resize((width, rows), Image.LANCZOS)

    lo, hi = percentiles(img, *levels)
    pixels = [
        [
            max(0.0, min(1.0, (img.getpixel((x, y)) - lo) / (hi - lo))) ** gamma
            for x in range(img.width)
        ]
        for y in range(img.height)
    ]

    if invert:
        pixels = [[1.0 - value for value in row] for row in pixels]

    lines = []
    for row in pixels:
        lines.append(
            "".join(ramp[min(len(ramp) - 1, int(value * (len(ramp) - 1)))] for value in row).rstrip()
        )
    return "\n".join(lines)


def fallback(width: int = 42) -> str:
    """Motif de remplacement : sphère éclairée en haut à gauche."""
    size = 256
    img = Image.new("L", (size, size), 0)
    pixel = img.load()
    center = size / 2
    for y in range(size):
        for x in range(size):
            dx = (x - center) / center
            dy = (y - center) / center
            distance = min(1.0, (dx * dx + dy * dy) ** 0.5)
            if distance >= 1.0:
                continue
            facing = max(0.0, 1.0 - ((dx - 0.32) ** 2 + (dy - 0.28) ** 2) ** 0.5)
            pixel[x, y] = int(255 * min(1.0, (1.0 - distance) ** 0.7 * (0.25 + 0.95 * facing)))
    return to_ascii(img, width, None, 0.75, (1, 99), False, " .:-+x#")


def parse_crop(value: str) -> tuple[float, float, float, float]:
    parts = [float(part) for part in value.split(",")]
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("format attendu : gauche,haut,largeur,hauteur (0 à 1)")
    return parts[0], parts[1], parts[2], parts[3]


def parse_levels(value: str) -> tuple[float, float]:
    parts = [float(part) for part in value.split(",")]
    if len(parts) != 2:
        raise argparse.ArgumentTypeError("format attendu : 2,99")
    return parts[0], parts[1]


def main() -> None:
    parser = argparse.ArgumentParser(description="Image -> art ASCII monospace")
    parser.add_argument("image", nargs="?", help="image source (jpg, png, webp)")
    parser.add_argument("-o", "--out", default="assets/ascii.txt")
    parser.add_argument("-w", "--width", type=int, default=54, help="largeur en caractères")
    parser.add_argument("--crop", type=parse_crop, help="cadrage : gauche,haut,largeur,hauteur")
    parser.add_argument("--gamma", type=float, default=0.8, help="< 1 éclaircit, > 1 assombrit")
    parser.add_argument("--levels", type=parse_levels, default=(1.0, 99.0), help="contraste : bas,haut")
    parser.add_argument("--invert", action="store_true", help="inverser les tons")
    parser.add_argument(
        "--chars",
        default=RAMP,
        help="jeu de caractères, du plus sombre au plus clair (ex. « .:-+x# »)",
    )
    parser.add_argument("--print", dest="show", action="store_true", help="afficher le résultat")
    args = parser.parse_args()

    if args.image:
        if len(args.chars) < 2:
            raise SystemExit("--chars demande au moins deux caractères")
        art = to_ascii(
            Image.open(args.image),
            args.width,
            args.crop,
            args.gamma,
            args.levels,
            args.invert,
            args.chars,
        )
    else:
        art = fallback(args.width)

    with open(args.out, "w", encoding="utf-8") as handle:
        handle.write(art + "\n")

    if args.show:
        print(art)
    print(
        f"{args.out} : {len(art.splitlines())} lignes, "
        f"{max((len(line) for line in art.splitlines()), default=0)} colonnes",
        file=sys.stderr,
    )


if __name__ == "__main__":
    sys.exit(main())
