#!/usr/bin/env python3
"""Regenerates the link-preview images in public/og/.

    python3 scripts/generate-og.py        (needs Pillow; macOS system fonts)

Run it after a product photo changes or a product is added. The images are
JPEG on purpose: WhatsApp, Telegram, Facebook and LinkedIn do not render SVG
previews, and a transparent image gets a black background in some of them.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "og"
PHOTOS = ROOT / "public" / "products"
W, H = 1200, 630

FONTS = "/System/Library/Fonts/Supplemental/"
serif = lambda size: ImageFont.truetype(FONTS + "Georgia.ttf", size)
sans = lambda size: ImageFont.truetype(FONTS + "Arial.ttf", size)
sans_bold = lambda size: ImageFont.truetype(FONTS + "Arial Bold.ttf", size)

INK, MUTED, FAINT, PAPER, CARD, LINE = "#0f172a", "#64748b", "#94a3b8", "#f8fafc", "#ffffff", "#e2e8f0"

# slug → (title, subtitle, photos)
PAGES = {
    "home": ("Dental bone grafts & barrier membranes", "Allografts · Xenografts · Collagen & pericardium membranes",
             ["renew-oss", "titan-x", "titan-gide"]),
    "products": ("Products", "Bone graft materials and barrier membranes",
                 ["do-bone", "titan-x", "diaderm-m"]),
    "bone-graft-material": ("Bone Graft Materials", "Human allografts and bovine xenograft",
                            ["renew-oss", "titan-bone", "titan-x"]),
    "membrane": ("Barrier Membranes", "Collagen and pericardium, resorbable",
                 ["diaderm-m", "titan-gide"]),
    "renew-oss": ("Renew Oss™", "Allograft · Particulate", ["renew-oss"]),
    "do-bone": ("Do Bone™", "Allograft · Syringe", ["do-bone"]),
    "bone-us-allo": ("Bone Us Allo", "Allograft · Particulate", ["bone-us-allo"]),
    "titan-bone": ("Titan Bone™", "Allograft · 100% cortical", ["titan-bone"]),
    "titan-x": ("Titan-X® / Titan-B™", "Xenograft · Bovine", ["titan-x"]),
    "diaderm-m": ("Diaderm® M", "Collagen membrane", ["diaderm-m"]),
    "titan-gide": ("Titan Gide®", "Pericardium membrane", ["titan-gide"]),
}


def wrap(draw, text, font, max_width):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=font) <= max_width or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    return lines + [line]


def photo(slug):
    """A product photo trimmed to its visible pixels."""
    im = Image.open(PHOTOS / f"{slug}.webp").convert("RGBA")
    return im.crop(im.getbbox())


def place(canvas, im, box):
    """Fits `im` inside box=(x, y, w, h), centred."""
    x, y, w, h = box
    scale = min(w / im.width, h / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    canvas.alpha_composite(im, (x + (w - im.width) // 2, y + (h - im.height) // 2))


def render(slug, title, subtitle, photos):
    canvas = Image.new("RGBA", (W, H), PAPER)
    draw = ImageDraw.Draw(canvas)

    # Right: the product card.
    card = (620, 56, 1144, 574)
    draw.rounded_rectangle(card, radius=28, fill=CARD, outline=LINE, width=2)
    cx, cy, cw, ch = card[0] + 36, card[1] + 36, card[2] - card[0] - 72, card[3] - card[1] - 72
    images = [photo(p) for p in photos]
    if len(images) == 1:
        place(canvas, images[0], (cx, cy, cw, ch))
    else:
        # Stacked, each with an equal share of the height.
        share = ch // len(images)
        for i, im in enumerate(images):
            place(canvas, im, (cx, cy + i * share + 8, cw, share - 16))

    # Left: brand mark, title, subtitle, address.
    x = 72
    draw.rounded_rectangle((x, 64, x + 44, 108), radius=6, fill=INK)
    draw.rounded_rectangle((x + 14, 78, x + 30, 94), radius=3, fill=CARD)
    draw.text((x + 60, 62), "Medistan", font=sans_bold(26), fill=INK)
    draw.text((x + 60, 93), "DENTAL  ·  SEOUL", font=sans(13), fill=MUTED)

    size = 64 if len(title) <= 22 else 52
    font = serif(size)
    lines = wrap(draw, title, font, 500)
    y = 250 - (len(lines) - 1) * size // 2
    for line in lines:
        draw.text((x, y), line, font=font, fill=INK)
        y += round(size * 1.14)
    y += 14
    for line in wrap(draw, subtitle, sans(25), 500):
        draw.text((x, y), line, font=sans(25), fill=MUTED)
        y += 34

    draw.text((x, 548), "medistan.co.kr", font=sans(20), fill=FAINT)

    OUT.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(OUT / f"{slug}.jpg", "JPEG", quality=86, optimize=True, progressive=True)


if __name__ == "__main__":
    for slug, (title, subtitle, photos) in PAGES.items():
        render(slug, title, subtitle, photos)
        print(f"{slug}.jpg  {(OUT / f'{slug}.jpg').stat().st_size // 1024} KB")
