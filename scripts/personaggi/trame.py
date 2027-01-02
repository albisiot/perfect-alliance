"""Trame dei materiali dei personaggi (D-110): rilievi che si ripetono senza giunte, disegnati con formule.

Ogni quadrato di 256 punti porta nel rosso e nel verde la pendenza, nel blu quanto è in luce (fessure scure). Scrive
`src/arena/assets/p3/trame.webp`, una colonna con tutti i quadrati nell'ordine di TRAME.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comune import *
from PIL import Image

N = 256
y, x = np.mgrid[0:N, 0:N] / N
rng = np.random.default_rng(7)
PI2 = 2 * np.pi

def rumore(f0=2, giri=6, calo=.5, seme=1, sx=1, sy=1):
    """Rumore a più ottave che si ripete: somma di griglie casuali interpolate."""
    r = np.random.default_rng(seme); out = np.zeros((N, N)); k = 1.
    for o in range(giri):
        fx, fy = int(f0 * sx * 2 ** o), int(f0 * sy * 2 ** o)
        if max(fx, fy) > N // 2: break
        g = r.random((fy, fx)) * 2 - 1
        u, v = x * fx, y * fy; i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        G = lambda q, p: g[q % fy, p % fx]
        out += k * ((G(j, i) * (1 - a) + G(j, i + 1) * a) * (1 - b) + (G(j + 1, i) * (1 - a) + G(j + 1, i + 1) * a) * b); k *= calo
    return out

def celle(n, seme=1, sx=1., sy=1., regolare=0.):
    """Celle di Voronoi che si ripetono: distanza dal centro più vicino, dal secondo, e numero della cella."""
    r = np.random.default_rng(seme); m = int(round(n ** .5))
    q = (np.stack(np.meshgrid(np.arange(m), np.arange(m)), -1).reshape(-1, 2) + .5 + (r.random((m * m, 2)) - .5) * (1 - regolare)) / m
    if regolare: q[:, 0] += (np.repeat(np.arange(m), m) % 2) * .5 / m
    d = np.full((N, N, 2), 9.); chi = np.zeros((N, N), int)
    for i, (cx, cy) in enumerate(q):
        dx, dy = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5
        e = np.hypot(dx * sx, dy * sy) * m
        vince = e < d[..., 0]
        d[..., 1] = np.where(vince, d[..., 0], np.minimum(d[..., 1], e)); chi = np.where(vince, i, chi); d[..., 0] = np.minimum(d[..., 0], e)
    return d[..., 0], d[..., 1], chi

def soglia(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def sfoca(h, s):
    f = np.fft.fft2(h); k = np.fft.fftfreq(N) ; g = np.exp(-2 * (np.pi * s) ** 2 * (k[:, None] ** 2 + k[None] ** 2)); return np.real(np.fft.ifft2(f * g))

def pelle():
    a, b, _ = celle(1600, 3); c, d, _ = celle(400, 4)
    return .6 * soglia(0, .5, b - a) + .5 * soglia(0, .35, d - c) + .25 * rumore(8, 4, seme=5) - .8 * soglia(.28, .05, c)
def tela(n=32):
    u, v = x * n, y * n; su = (u.astype(int) + v.astype(int)) % 2
    f = lambda t: np.sqrt(np.clip(1 - (2 * (t % 1) - 1) ** 2 * .9, 0, 1))
    return np.where(su == 0, f(u) * (.65 + .35 * f(v)), f(v) * (.65 + .35 * f(u))) + .08 * rumore(32, 3, seme=2)
def saia(n=32):
    u, v = x * n, y * n; t = (u + v) % 4; f = np.sqrt(np.clip(1 - (2 * ((v - u) % 1) - 1) ** 2 * .85, 0, 1))
    return f * (.7 + .3 * np.sin(t * np.pi / 2)) + .12 * rumore(32, 3, seme=8)
def esagoni(n=14):
    u, v = x * n, y * n * 1; best = np.full((2, N, N), 9.)
    for ox, oy in ((0, 0), (.5, .5)):
        for sx in (-1, 0, 1):
            for sy in (-1, 0, 1):
                dx, dy = u - (np.floor(u) + ox + sx), (v - (np.floor(v) + oy + sy)); d = np.maximum(np.abs(dx) * 1., np.abs(dx) * .5 + np.abs(dy) * .866)
                best[1] = np.where(d < best[0], best[0], np.minimum(best[1], d)); best[0] = np.minimum(best[0], d)
    return soglia(0, .12, best[1] - best[0]) * .9 + .1 * tela(64)
def maglia(n=12):
    u, v = x * n, y * n * 1.; a = (u % 1) * 2 - 1; w = (v + np.abs(a) * .55) % 1
    return np.sqrt(np.clip(1 - (2 * w - 1) ** 2, 0, 1)) * (1 - .55 * np.abs(a) ** 3) * soglia(0, .18, np.abs(a)) + .1 * rumore(32, 3, seme=3)
def cuoio():
    a, b, _ = celle(900, 11); c, d, _ = celle(196, 12); return .7 * soglia(0, .3, b - a) + .5 * soglia(0, .2, d - c) + .35 * rumore(3, 5, seme=13)
def spazzolato(): return .8 * rumore(2, 7, .8, 21, sx=1, sy=32) + .2 * rumore(4, 4, seme=22)
def graffiato():
    h = .35 * rumore(3, 4, seme=31); r = np.random.default_rng(32)
    for _ in range(70):
        cx, cy, t, l = r.random(), r.random(), r.random() * np.pi, r.random() * .22 + .03; dx, dy = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5
        p, q = dx * np.cos(t) + dy * np.sin(t), -dx * np.sin(t) + dy * np.cos(t); h -= .5 * r.random() * np.exp(-(q / .0025) ** 2) * (np.abs(p) < l)
    a, _, _ = celle(64, 33); return h - .25 * soglia(.25, 0, a)
def carbonio(n=16):
    u, v = (x * n), (y * n); k = (u.astype(int) + v.astype(int)) % 4 < 2; f = lambda t: np.sqrt(np.clip(1 - (2 * (t % 1) - 1) ** 2, 0, 1)); g = .12 * np.sin(PI2 * x * n * 8), .12 * np.sin(PI2 * y * n * 8)
    return np.where(k, f(u) + g[0], f(v) + g[1])
def squame(n=10):
    h = np.zeros((N, N)); best = np.full((N, N), -1.)
    for riga in range(-1, n + 2):
        cy = riga / n; cx = ((x * n + (riga % 2) * .5) % 1) - .5; dy = (y - cy) * n
        d = np.hypot(cx * 1.05, dy * .78); dentro = (d < .62) & (dy > -.2)
        z = riga + 1 - d * 1.1 - .2 * dy; prendi = dentro & (z > best - 0); h = np.where(prendi, 1 - .9 * d ** 2 + .35 * dy, h); best = np.where(prendi, z, best)
    return h + .05 * rumore(16, 3, seme=6)
def roccia():
    a, b, _ = celle(25, 41); q = rumore(2, 7, .58, 42); return q + .7 * soglia(0, .1, b - a + .12 * rumore(8, 4, seme=43)) - .15 * np.abs(rumore(8, 5, .6, 44))
def capelli(): return .75 * rumore(2, 6, .85, 51, sx=24, sy=1) + .35 * np.sin(PI2 * (x * 20 + .35 * rumore(1, 3, seme=52, sx=2)))
def pelo():
    d = .03 * rumore(4, 3, seme=61); u = x + d; h = np.zeros((N, N))
    for k, s in enumerate((62, 63, 64)):
        a, b, c = celle(144, s, 2.2, .62); h = np.maximum(h, (1 - a) + .2 * np.sin(u * PI2 * 60 + c))
    return h + .35 * rumore(2, 5, .8, 65, sx=16, sy=2)
def piume(n=6):
    h = np.zeros((N, N)); best = np.full((N, N), -99.)
    for riga in range(-2, n + 3):
        cy = riga / n; cx = ((x * n + (riga % 2) * .5) % 1) - .5; dy = (y - cy) * n * .5; punta = np.abs(cx) * (1 + .5 * np.clip(dy, 0, 1)); d = np.hypot(punta * 1.25, dy * .72)
        p = (d < .62) & (dy > -.5) & (riga - .3 * d >= best); barbe = .05 * np.sin((dy * 5 - np.abs(cx) * 9) * 2 * np.pi)
        h = np.where(p, .9 - 1.1 * d ** 2 + barbe + .22 * np.exp(-(cx / .03) ** 2), h); best = np.where(p, riga - .3 * d, best)
    return h
def corteccia(): w = .06 * rumore(3, 4, seme=71); a, b, _ = celle(49, 72, 1.9, .55); return .8 * soglia(0, .3, b - a + .2 * rumore(6, 4, seme=73)) + .5 * rumore(2, 6, .7, 74, sx=8, sy=1) + w
def cristallo():
    r = np.random.default_rng(81); q = r.random((30, 2)); g = r.random((30, 2)) * 2 - 1; d = np.full((N, N), 9.); e = d.copy(); h = np.zeros((N, N))
    for i, (cx, cy) in enumerate(q):
        dx, dy = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5; l = np.hypot(dx, dy); m = l < d
        e = np.where(m, d, np.minimum(e, l)); h = np.where(m, (g[i, 0] * dx + g[i, 1] * dy) * 5, h); d = np.minimum(d, l)
    return h + .9 * soglia(0, .02, e - d) + .04 * rumore(16, 3, seme=83)
def ruvida(): a, b, _ = celle(196, 91); c, d, _ = celle(1024, 92); return soglia(0, .45, b - a) * .9 + .35 * soglia(0, .4, d - c) + .35 * rumore(3, 5, seme=93)
def panno(): return .7 * rumore(16, 4, .75, 101) + .3 * rumore(4, 5, .6, 102) + .25 * tela(40)
def piastre(n=4):
    u, v = x * n, y * n; r = np.random.default_rng(111).random((n, n)); a = np.minimum(np.minimum(u % 1, 1 - u % 1), np.minimum(v % 1, 1 - v % 1)); i, j = u.astype(int), v.astype(int)
    vite = np.minimum.reduce([np.hypot((u % 1) - cx, (v % 1) - cy) for cx in (.12, .88) for cy in (.12, .88)])
    return soglia(.01, .045, a) * (.8 + .2 * r[j, i]) - .5 * soglia(.045, .03, vite) + .6 * soglia(.03, .015, vite) + .06 * spazzolato()

# nome: (rilievo, forza della pendenza, quanto scuriscono le fessure)
TRAME = {
    'liscio': (lambda: .12 * rumore(4, 5, seme=1), .5, .1), 'pelle': (pelle, .55, .16), 'tela': (tela, 1., .45), 'saia': (saia, 1., .5), 'esagoni': (esagoni, .9, .4), 'maglia': (maglia, 1.5, .6), 'cuoio': (cuoio, .9, .4),
    'spazzolato': (spazzolato, .35, .15), 'graffiato': (graffiato, .6, .25), 'carbonio': (carbonio, .8, .45), 'squame': (squame, 1.7, .6), 'roccia': (roccia, 1.8, .6), 'capelli': (capelli, 1.1, .45), 'pelo': (pelo, 1.5, .55),
    'piume': (piume, 1.4, .55), 'corteccia': (corteccia, 1.9, .65), 'cristallo': (cristallo, 1.4, .2), 'ruvida': (ruvida, 1.2, .45), 'panno': (panno, .7, .3), 'piastre': (piastre, 1.4, .5),
}
if __name__ == '__main__':
    fogli = []
    for nome, (f, forza, buio) in TRAME.items():
        h = f(); h = (h - h.mean()) / (h.std() + 1e-9)
        h = np.clip(h, -3, 3)
        gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * forza * .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * forza * .5
        l = np.sqrt(gx ** 2 + gy ** 2 + 1); luce = np.clip(1 - buio * (.5 - .5 * np.clip(sfoca(h, .7) / 1.6, -1, 1)), 0, 1)
        fogli.append(np.stack([-gx / l * .5 + .5, -gy / l * .5 + .5, luce], -1))
    im = Image.fromarray((np.concatenate(fogli) * 255).round().astype('u1'))
    dove = os.path.join(RADICE, 'src', 'arena', 'assets', 'p3', 'trame.webp')
    im.save(dove, quality=88, method=6)
    print('trame', len(TRAME), os.path.getsize(dove) // 1024, 'KB', list(TRAME))
    m = Image.new('RGB', (5 * 300, 4 * 300))
    for i, f in enumerate(fogli):
        n = f[..., :2] * 2 - 1; nz = np.sqrt(np.clip(1 - (n ** 2).sum(-1), 0, 1)); s = np.clip(n[..., 0] * -.5 + n[..., 1] * -.5 + nz * .7, 0, 1) * f[..., 2]
        m.paste(Image.fromarray((s * 255).astype('u1')).resize((296, 296)), ((i % 5) * 300, (i // 5) * 300))
    if len(sys.argv) > 1: m.save(sys.argv[1])
