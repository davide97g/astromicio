# /// script
# dependencies = ["pillow", "numpy"]
# ///
"""Pavimento e soffitto: ritaglia la fascia dal fondo verde e la riduce (il gioco la ripete specchiata); sfondi dei settori in JPEG 1280x720."""
import numpy as np
from PIL import Image

def band(src, out, h):
    im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    dom = g - np.maximum(r, b)
    alpha = np.clip(1.0 - (dom - 40) / 110, 0, 1)
    rows = np.nonzero(alpha.mean(axis=1) > 0.5)[0]
    y0, y1 = rows.min(), rows.max() + 1
    rgb = im[y0:y1].copy()
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + 12)
    a = alpha[y0:y1]
    # ripetibile: mescola gli ultimi n px con i primi (dissolvenza), poi taglia
    # niente dissolvenza (lasciava immagini doppie): il gioco la ripete specchiata
    img = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), "RGBA")
    img = img.resize((round(img.width * h / img.height), h), Image.LANCZOS)
    img.save(out, optimize=True)
    print(out, img.size)

band("art/raw/floor.png", "art/game/floor.png", 160)
band("art/raw/ceiling.png", "art/game/ceiling.png", 140)
for k, n in enumerate(["orbita", "asteroidi", "nebulosa", "luna", "buconero"]):
    im = Image.open(f"art/raw/bg-{n}.png").convert("RGB").resize((1280, 720), Image.LANCZOS)
    im.save(f"art/game/bg-{k}.jpg", quality=84, optimize=True)
