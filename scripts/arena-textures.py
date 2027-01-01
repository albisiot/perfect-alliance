"""Texture dell'arena per la grafica Cinema 2.0 (D-108).

    python scripts/arena-textures.py <cartella con i materiali scaricati>

Ogni materiale diventa due immagini WebP quadrate, a 1024 e a 512 pixel, in src/arena/assets/tex:
    <nome>-c   colore, con l'ombra delle fessure già dentro
    <nome>-s   superficie: rosso e verde sono la normale (x, y), blu è la ruvidità
Le fonti sono le cartelle `<ID>_1K` di ambientCG (licenza CC0): si scaricano da https://ambientcg.com/view?id=<ID>, formato
1K-JPG, una cartella per materiale. I materiali senza fonte sono calcolati qui sotto. Elenco e licenze in docs/RISORSE_GRAFICHE.md.
Serve Python con Pillow e numpy.
"""
import os
import sys

import numpy as np
from PIL import Image

SIZE = 1024
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'arena', 'assets', 'tex')

# nome: (ID, quanto pesa l'ombra delle fessure, luminosità media voluta o None, quanto resta del colore)
SOURCES = {
    'erba': ('Grass004', 0.9, None, 1),
    'muschio': ('Ground037', 0.7, None, 0.9),
    'terra': ('Ground103', 0.8, None, 1),
    'ghiaia': ('Ground110', 0.9, None, 0.9),
    'roccia': ('Rock051', 0.9, None, 0.85),
    'basalto': ('Rock035', 0.8, 0.35, 0.25),
    'lava-fredda': ('Rock030', 0.9, 0.36, 0.5),
    'lastre': ('PavingStones138', 0.9, None, 0.8),
    'assi': ('Planks023A', 0.9, 0.42, 1),
    'tavolato': ('Planks037A', 0.9, None, 1),
    'corteccia': ('Bark014', 0.9, None, 0.8),
    'asfalto': ('Road012B', 0.8, 0.27, 0.8),
    'rattoppi': ('Road015C', 0.8, 0.26, 0.8),
    'neve': ('Snow010A', 0.8, None, 0.8),
    'ghiaccio': ('Ice003', 0.3, 0.6, 0.9),
    'cemento': ('Concrete031', 0.8, 0.46, 0.8),
    'intonaco': ('Concrete036', 0.8, 0.6, 0.7),
    'acciaio': ('Metal055A', 0.5, 0.78, 0.6),
    'ferro': ('Metal046B', 0.5, None, 0.8),
    'ruggine': ('Metal041B', 0.5, 0.62, 1),
    'lamiera': ('MetalPlates013', 0.7, None, 0.9),
    'ondulata': ('CorrugatedSteel009', 0.9, 0.62, 0.5),
    'mandorlata': ('DiamondPlate009', 0.9, 0.5, 0.35),
}


def grey(path):
    return np.asarray(Image.open(path).convert('L').resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float32) / 255


def packed(folder, crack, mean, colour):
    files = {f.rsplit('_', 1)[-1].split('.')[0]: os.path.join(folder, f) for f in os.listdir(folder) if '_' in f}

    def square(image):
        # Le immagini alte il doppio (lastre) si affiancano a sé stesse: restano senza giunte.
        w, h = image.size
        if w != h:
            side = max(w, h)
            whole = Image.new(image.mode, (side, side))
            for x in range(0, side, w):
                for y in range(0, side, h):
                    whole.paste(image, (x, y))
            image = whole
        return image.resize((SIZE, SIZE), Image.LANCZOS)

    c = np.asarray(square(Image.open(files['Color']).convert('RGB')), dtype=np.float32) / 255
    if 'AmbientOcclusion' in files:
        ao = np.asarray(square(Image.open(files['AmbientOcclusion']).convert('L')), dtype=np.float32)[..., None] / 255
        c = c * (1 - crack + crack * ao)
    light = c.mean(axis=2, keepdims=True)
    c = light + (c - light) * colour
    if mean:
        c = c * (mean / c.mean())
    n = np.asarray(square(Image.open(files['NormalGL']).convert('RGB')), dtype=np.float32) / 255
    r = np.asarray(square(Image.open(files['Roughness']).convert('L')), dtype=np.float32) / 255
    return np.clip(c, 0, 1), np.dstack([n[..., 0], n[..., 1], r])


# --- Materiali calcolati: nessuna fonte esterna --------------------------------------------------------------------------

rng = np.random.default_rng(20)


def smooth(cells, seed):
    """Rumore morbido che si ripete senza giunte."""
    g = np.random.default_rng(seed).random((cells, cells), dtype=np.float32)
    at = np.arange(SIZE) / SIZE * cells
    i = at.astype(int)
    f = at - i
    f = f * f * (3 - 2 * f)
    j = (i + 1) % cells
    a = g[i][:, i] * (1 - f) + g[i][:, j] * f
    b = g[j][:, i] * (1 - f) + g[j][:, j] * f
    return a * (1 - f[:, None]) + b * f[:, None]


def cloud(cells, seed, steps=5):
    total, weight, out = 0, 1, 0
    for k in range(steps):
        out = out + smooth(min(cells * 2 ** k, SIZE), seed + k) * weight
        total += weight
        weight *= 0.55
    return out / total


def normals(height, strong):
    """Dalle altezze (in pixel) alle normali, con i bordi che combaciano."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strong
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * strong
    z = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return np.dstack([-dx * z * 0.5 + 0.5, dy * z * 0.5 + 0.5])


def scratches(count, long, seed):
    """Graffi sottili in ogni verso."""
    r = np.random.default_rng(seed)
    out = np.zeros((SIZE, SIZE), dtype=np.float32)
    for _ in range(count):
        x, y, a = r.random() * SIZE, r.random() * SIZE, r.random() * np.pi
        n = int(long * (0.3 + r.random()))
        t = np.arange(n)
        bend = (r.random() - 0.5) * 0.002
        xs = (x + np.cos(a + t * bend) * t).astype(int) % SIZE
        ys = (y + np.sin(a + t * bend) * t).astype(int) % SIZE
        out[ys, xs] = np.maximum(out[ys, xs], np.sin(t / n * np.pi) * (0.3 + 0.7 * r.random()))
    return out


def smoothstep(a, b, v):
    k = np.clip((v - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def painted():
    """Vernice neutra con graffi, polvere e piccole ammaccature: il colore lo dà l'oggetto."""
    dirt, dents, marks = cloud(4, 1), cloud(9, 11, 3), scratches(420, 150, 3)
    c = 0.86 - smoothstep(0.52, 0.75, dirt) * 0.11 - marks * 0.1 + (rng.random((SIZE, SIZE)) - 0.5) * 0.03
    rough = 0.4 + smoothstep(0.45, 0.75, dirt) * 0.4 + marks * 0.25
    return np.dstack([c, c * 0.995, c * 0.985]), np.dstack([normals(dents * 9 + marks * 0.5, 1), rough])


def panels():
    """Lastre tecnologiche: una griglia divisa a caso, con giunture, bulloni, feritoie e spigoli consumati."""
    r = np.random.default_rng(7)
    edge = np.full((SIZE, SIZE), 99.0, dtype=np.float32)
    height = np.zeros((SIZE, SIZE), dtype=np.float32)
    tone = np.zeros((SIZE, SIZE), dtype=np.float32)
    bolts = np.zeros((SIZE, SIZE), dtype=np.float32)
    slots = np.zeros((SIZE, SIZE), dtype=np.float32)

    def plate(x0, y0, w, h, deep):
        if deep < 3 and max(w, h) > 128 and r.random() < [1, 0.85, 0.5][deep]:
            if w > h or (w == h and r.random() < 0.5):
                k = w // 2 if r.random() < 0.7 else w // 4
                plate(x0, y0, k, h, deep + 1)
                plate(x0 + k, y0, w - k, h, deep + 1)
            else:
                k = h // 2 if r.random() < 0.7 else h // 4
                plate(x0, y0, w, k, deep + 1)
                plate(x0, y0 + k, w, h - k, deep + 1)
            return
        ys, xs = np.mgrid[0:h, 0:w]
        near = np.minimum(np.minimum(xs, w - 1 - xs), np.minimum(ys, h - 1 - ys)).astype(np.float32)
        box = (slice(y0, y0 + h), slice(x0, x0 + w))
        edge[box] = near
        tone[box] = r.random()
        height[box] = (r.random() < 0.3) * -3.0
        if min(w, h) > 100:
            for bx in (17, w - 18):
                for by in (17, h - 18):
                    d = np.hypot(xs - bx, ys - by)
                    bolts[box] = np.maximum(bolts[box], np.clip(7 - d, 0, 2.5))
        if r.random() < 0.3 and w > 200 and h > 110:
            inner = (xs > w * 0.25) & (xs < w * 0.75) & (ys > h * 0.3) & (ys < h * 0.7)
            slots[box] = np.where(inner, smoothstep(0.35, 0.5, np.abs(((ys % 18) / 18) - 0.5) * 2), 0)

    for x in range(0, SIZE, 512):
        for y in range(0, SIZE, 512):
            plate(x, y, 512, 512, 0)
    groove = 1 - smoothstep(1.5, 5, edge)
    wear = smoothstep(0.5, 0.7, cloud(14, 31)) * (1 - smoothstep(4, 16, edge)) * smoothstep(3, 6, edge)
    dirt = cloud(5, 41)
    c = 0.6 + (tone - 0.5) * 0.14 + wear * 0.25 - groove * 0.45 - slots * 0.34 - smoothstep(0.5, 0.8, dirt) * 0.12 + bolts * 0.03
    rough = 0.42 + (tone - 0.5) * 0.14 + smoothstep(0.45, 0.8, dirt) * 0.3 + groove * 0.3 - wear * 0.12 + scratches(260, 120, 5) * 0.2
    lift = height + smoothstep(0, 6, edge) * 6 + bolts * 1.6 - slots * 5 + cloud(40, 51, 2) * 0.8
    return np.dstack([c * 0.985, c, c * 1.01]), np.dstack([normals(lift, 0.9), rough])


def grating():
    """Griglia di passerella: barre in piedi, più fitte in un verso, e buio in mezzo."""
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    thin = smoothstep(0.3, 0.42, np.abs((xs % 32) / 32 - 0.5))
    wide = smoothstep(0.42, 0.47, np.abs((ys % 128) / 128 - 0.5))
    bar = np.maximum(thin, wide)
    wear = cloud(8, 61)
    c = 0.05 + bar * (0.42 + wear * 0.25)
    return np.dstack([c, c, c * 1.03]), np.dstack([normals(bar * 9, 1), 0.85 - bar * (0.3 + wear * 0.25)])


def cloth():
    """Telone: trama incrociata, pieghe larghe, polvere."""
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    u, v = xs / SIZE * 2 * np.pi * 128, ys / SIZE * 2 * np.pi * 128
    over = np.sin(u / 2) * np.sin(v / 2) > 0
    weave = np.where(over, np.abs(np.sin(u)), np.abs(np.sin(v)))
    folds, dirt = cloud(3, 71, 3), cloud(5, 75)
    c = 0.8 + weave * 0.08 - smoothstep(0.5, 0.8, dirt) * 0.09
    return np.dstack([c, c * 0.995, c * 0.98]), np.dstack([normals(weave * 1.2 + folds * 46, 1), 0.82 + dirt * 0.15])


MADE = {'vernice': painted, 'pannelli': panels, 'griglia': grating, 'telo': cloth}


def save(name, c, s):
    for kind, data, quality in (('c', c, 78), ('s', s, 82)):
        whole = Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')
        for side in (1024, 512):
            image = whole if side == SIZE else whole.resize((side, side), Image.LANCZOS)
            image.save(os.path.join(OUT, f'{name}-{kind}-{side}.webp'), quality=quality, method=6)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (source, *how) in SOURCES.items():
        save(name, *packed(os.path.join(sys.argv[1], f'{source}_1K'), *how))
    for name, make in MADE.items():
        save(name, *make())
    for side in (1024, 512):
        print(side, sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.endswith(f'-{side}.webp')) // 1024, 'KB')
