"""Piccoli accessori di Cinema 3.0 (D-110): cravatte, collane, catene, chiavi, bigodini, bolla di vetro, braccia in più.

    blender -b --factory-startup -P scripts/personaggi/accessori.py -- [nomi…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ornamenti import *
ACC = {}
def acc(f): ACC[f.__name__.replace('_', '-').strip('-')] = f; return f
def petto(fuori=.016, giu=.9): return albero(dal_corpo(np.minimum(np.where(sul > .45, -.1, .1), Y - giu)).liscia(14).sposta(fuori))
def avanti(su, x, y, fuori=0.): h = su.ray_cast(Vector((x, y, .5)), Vector((0, 0, -1))); return np.array(h[0]) + np.array(h[1]) * fuori
def rosario(su, punti, giu, largo, alto=1.505, dietro=True):
    """Linea di una collana: gira intorno al collo e scende davanti a V morbida."""
    a = np.linspace(-1, 1, punti); P = []
    for u in a:
        if abs(u) < .62: x = u / .62 * largo; y = alto - giu * (1 - abs(u / .62) ** 1.7); P.append(avanti(su, x, y))
        else: t = (abs(u) - .62) / .38; g = math.radians(70 + 110 * t); q = V(np.sign(u) * math.sin(g) * .088, alto + .035 * math.sin(t * 1.57), .004 + math.cos(g) * .085); n = su.find_nearest(Vector(q)); P.append(np.array(n[0]))
    return P
@acc
def cravatta():
    """Cravatta annodata sopra la camicia."""
    c = Capo('veste-cravatta', morbido=True); su = petto(.019); z = avanti(su, 0, 1.478, .004); f = lastra([(-.019, .016), (.019, .016), (.011, -.017), (-.011, -.017)], .019, tondo=.004); c.volume('a', lambda p: f(p - z) - .002, z - .045, z + .045, .0035, fino=2)
    appoggia(c, 'a', [(-.0105, 1.463), (.0105, 1.463), (.026, 1.19), (.029, 1.10), (0, 1.055), (-.029, 1.10), (-.026, 1.19)], su, .0055, tondo=.004, rialzo=.001); appoggia(c, 'b', [(-.014, 1.305), (.014, 1.305), (.0145, 1.296), (-.0145, 1.296)], petto(.0262), .002, rialzo=.0005, fino=1); return c
@acc
def papillon():
    """Papillon."""
    c = Capo('veste-papillon', morbido=True); su = petto(.016); z = avanti(su, 0, 1.492, .012)
    f = unisci(*[lastra([(s * .006, .006), (s * .052, .024), (s * .057, 0), (s * .052, -.024), (s * .006, -.006)], .013, tondo=.006) for s in (1, -1)], k=.004); c.volume('a', lambda p: mosso(f, .0016, 90)(p - z), z - .075, z + .075, .0036); c.volume('b', lambda p: scatola((0, 0, .003), (.0095, .011, .009), .004)(p - z), z - .03, z + .03, .0035, fino=1); return c
@acc
def collana():
    """Catenina con una pietra."""
    c = Capo('veste-collana', morbido=True); su = petto(.011); P = rosario(su, 47, .115, .062); c.volume('a', tubo(np.array(P) + V(0, 0, .002), .0026), (-.13, 1.36, -.12), (.13, 1.57, .2), .0034, fino=2); z = avanti(su, 0, 1.378, .008)
    c.volume('a', lambda p: toro((0, 0, 0), .0165, .0042, (0, 0, 1))(p - z), z - .035, z + .035, .0035, fino=2); c.volume('luce', lambda p: ellisse((0, 0, .002), (.0145, .0145, .0085))(p - z), z - .035, z + .035, .0035, fino=2); return c
@acc
def perle():
    """Filo di grani, grossi davanti."""
    c = Capo('veste-perle', morbido=True); su = petto(.015); P = rosario(su, 39, .16, .075); s = np.abs(np.linspace(-1, 1, 39)); f = unisci(*[sfera(q + V(0, 0, .003 * (1 - a)), .0098 - .003 * a) for q, a in zip(P, s)]); c.volume('a', f, (-.14, 1.31, -.13), (.14, 1.57, .21), .0036); z = avanti(su, 0, 1.325, .008); c.volume('b', lambda p: ellisse((0, 0, 0), (.0145, .019, .011))(p - z), z - .03, z + .03, .0036, fino=2); return c
@acc
def catena():
    """Catena pesante messa a tracolla."""
    c = Capo('veste-catena', morbido=True); su = petto(.024); q = [(-.115, 1.47, .05), (-.08, 1.42, .16), (0, 1.3, .2), (.09, 1.16, .18), (.15, 1.06, .08), (.16, 1.03, -.02), (.11, 1.1, -.14), (0, 1.25, -.18), (-.07, 1.38, -.17), (-.11, 1.47, -.07), (-.12, 1.5, .0)]
    L = curva(q + [q[0]], 14); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]); n = int(l[-1] / .033); s = np.linspace(0, l[-1], n + 1)[:-1]; C = np.stack([np.interp(s, l, L[:, i]) for i in range(3)], 1); C = np.array([np.array(su.find_nearest(Vector(x))[0]) for x in C]); N = np.array([np.array(su.find_nearest(Vector(x))[1]) for x in C]); T = unit(np.roll(C, -1, 0) - np.roll(C, 1, 0))
    for i in range(n):
        t, m = T[i], unit(N[i] - T[i] * (N[i] @ T[i])); b = np.cross(t, m); w = b if i % 2 else unit(m * .8 + b * .6); a = np.linspace(0, 2 * math.pi, 15)[:-1]; E = C[i] + np.cos(a)[:, None] * t * .0225 + np.sin(a)[:, None] * w * .0125; c.volume('a', tubo(E, .0048, chiuso=True), C[i] - .035, C[i] + .035, .0044, fino=3)
    return c
@acc
def chiavi():
    """Mazzo di chiavi appeso alla cintura."""
    c = Capo('veste-chiavi', morbido=True); o = V(.168, 1.0, .055); c.volume('a', tubo(o + V(.01, -.02, 0) + np.stack([np.zeros(18), np.sin(np.linspace(0, 6.11, 18)) * .024, np.cos(np.linspace(0, 6.11, 18)) * .024], 1), .0028, chiuso=True), o - .06, o + .06, .0036, fino=2)
    for i, (a, L) in enumerate(((-.42, .07), (-.12, .085), (.18, .075), (.46, .062))):
        d = V(.06, -math.cos(a), math.sin(a)); b = o + V(.014 + .004 * i, -.038, 0); e = b + unit(d) * L; f = unisci(tubo(b + np.stack([np.zeros(14), np.sin(np.linspace(0, 5.9, 14)) * .0105, np.cos(np.linspace(0, 5.9, 14)) * .0105], 1), .003, chiuso=True), capsula(b + unit(d) * .01, e, .0032), scatola(tuple(e + V(0, .006, .006)), (.0022, .008, .007), .001)); c.volume('b' if i % 2 else 'a', f, np.minimum(b, e) - .03, np.maximum(b, e) + .03, .0033, fino=2)
    return appeso(c, o + V(.01, 0, 0), o + V(.01, -.1, 0))
@acc
def bigodini():
    """Bigodini fra i capelli."""
    c = Capo('orna-bigodini')
    for az, el in [(0, 52), (0, 78), (180, 74), (180, 48), (-48, 50), (48, 50), (-70, 26), (70, 26), (-112, 44), (112, 44), (-145, 20), (145, 20)]:
        q, n = capo_(az, el, .03); t = unit(np.cross(n, V(0, 1, .02))) if el < 70 else V(1, 0, 0); f = togli(mosso(cilindro(q - t * .03, q + t * .03, .0185, .0185, .004), .0016, 230), cilindro(q - t * .05, q + t * .05, .0115, .0115)); c.volume('a', f, q - .05, q + .05, .004, fino=3); c.volume('b', cilindro(q - t * .034, q + t * .034, .0045, .0045, .002), q - .05, q + .05, .004, fino=1)
    return c
@acc
def bolla():
    """Casco a bolla di vetro con il collare."""
    c = Capo('copri-bolla'); o = V(0, 1.708, .034); r = .172; el, az = np.radians(np.linspace(-65, 90, 34)), np.linspace(0, 2 * math.pi, 65)  # un foglio solo: due pareti trasparenti si coprirebbero a caso
    P = np.array([[math.cos(e) * math.sin(a) * r, math.sin(e) * r, math.cos(e) * math.cos(a) * r] for e in el for a in az]) + o; i, j = np.meshgrid(np.arange(33), np.arange(64), indexing='ij'); q = (i * 65 + j).ravel(); c.aggiungi('b', P, np.concatenate([np.stack([q, q + 1, q + 66], 1), np.stack([q, q + 66, q + 65], 1)]), uv=P[:, :2], ombra=np.ones(len(P))); c.fino.append(3); c.volume('a', unisci(toro((0, 1.55, .03), .098, .014), cilindro((0, 1.515, .024), (0, 1.55, .03), .118, .098, .006), k=.008), (-.15, 1.49, -.13), (.15, 1.58, .18), .0055); return c
@acc
def gambero():
    """Mezzo carapace di gambero sul lato destro della testa, con le antenne."""
    c = Capo('orna-gambero')
    for i in range(7):
        a = [capo_(-90 + x, 74 - i * 17 + 4 * math.sin(i), .004)[0] for x in np.linspace(-62, 74, 11)]; A = np.array(a); c.volume('a' if i % 2 else 'b', mosso(tubo(A, .0165 - .0008 * i), .002, 130), A.min(0) - .03, A.max(0) + .03, .0052)
    for s, d in ((0, V(-.16, .30, .05)), (1, V(-.24, .18, .10))): q = capo_(-58, 52 - s * 14, 0)[0]; C = curva([q, q + d * .5 + V(0, .05, 0), q + d + V(-.05, .02, -.06)], 9); c.volume('b', tubo(C, interpola([.0055, .0035, .0012], len(C))), C.min(0) - .02, C.max(0) + .02, .0048, fino=2)
    for k in range(4): q = capo_(-66 + k * 9, -6 - k * 9, 0)[0]; C = curva([q, q + V(-.02, -.02, .03), q + V(-.012, -.05, .04)], 5); c.volume('b', tubo(C, interpola([.006, .004, .0012], len(C))), C.min(0) - .015, C.max(0) + .015, .0042, fino=2)
    return c
@acc
def respingenti():
    """Due respingenti da treno sulle spalle: seguono un punto solo, così su un gigante restano tondi."""
    c = Capo('arma-respingenti', morbido=True)
    def rigido(col, f, lo, hi, passo, fino=3):
        P, t = superficie(f, lo, hi, passo); a, w, W = lega(np.array([[s * .17, 1.49, .0]])); c.aggiungi(col, P, t, lega=tuple(np.repeat(x, len(P), 0) for x in (a, w, W))); c.fino.append(fino)
    for s in (1, -1):
        o = V(s * .215, 1.625, .035); rigido('b', unisci(cilindro(o + V(0, 0, -.07), o + V(0, 0, .10), .045, .045, .01), cilindro(o + V(0, 0, .09), o + V(0, 0, .135), .032, .032, .004), scatola(tuple(o + V(0, -.045, -.01)), (.045, .03, .06), .01), k=.008), o - .17, o + .17, .007); rigido('a', unisci(cilindro(o + V(0, 0, .135), o + V(0, 0, .157), .098, .09, .01), k=.004), o + V(-.12, -.12, .11), o + V(.12, .12, .18), .0065); rigido('metallo', toro(tuple(o + V(0, 0, .158)), .058, .006, (0, 0, 1)), o + V(-.08, -.08, .14), o + V(.08, .08, .18), .005, fino=2)
    return c
@acc
def braccia():
    """Un secondo paio di braccia, sotto le prime: si muovono con loro."""
    c = Capo('corpo-braccia'); p = dal_corpo(np.minimum(np.where(sul > .5, .1, -.1), brac - .012)); s = np.sign(p.P[:, 0]); k = sm(.10, .0, p.c['brac']); p.P[:, 0] -= s * (.028 + .06 * k); p.P[:, 1] -= .175 + .01 * k; p.P[:, 2] -= .012; p.metti(c, 'a'); c.extra['ricco'] = 1; return c
@acc
def ghianda():
    """Spilla a ghianda che chiude un mantello sul petto, con due lembi annodati."""
    c = Capo('veste-ghianda', morbido=True); o = V(0, 1.425, .152)
    c.volume('a', ellisse(o - V(0, .014, 0), (.0165, .024, .0165)), o - .05, o + .05, .0032); c.volume('a', capsula(o - V(0, .034, 0), o - V(0, .046, 0), .004, .001), o - .06, o + .03, .0026, fino=2)
    c.volume('b', lambda p: interseca(ellisse(o + V(0, .006, 0), (.0215, .018, .0215)), lambda q: o[1] - .002 - q[..., 1], k=.002)(p) + .0012 * np.sin(p[..., 0] * 900) * np.sin(p[..., 1] * 900), o - .05, o + .05, .0028); c.volume('b', capsula(o + V(0, .022, 0), o + V(.004, .034, -.002), .0035, .0028), o - .05, o + .05, .0026, fino=2)
    for s in (1, -1): C = curva([o + V(s * .010, .008, -.012), o + V(s * .045, .018, -.014), o + V(s * .085, .045, -.040)], 7); c.volume('c', tubo(C, interpola([.011, .014, .010], len(C))), C.min(0) - .03, C.max(0) + .03, .0045); D = curva([o + V(s * .008, -.004, -.014), o + V(s * .022, -.06, -.016), o + V(s * .018, -.125, -.020)], 7); c.volume('c', tubo(D, interpola([.009, .014, .016], len(D))), D.min(0) - .03, D.max(0) + .03, .0048, fino=2)
    return c
@acc
def zampe():
    """Zampe d'uccello al posto dei piedi: tre dita davanti e una dietro, con gli artigli."""
    c = Capo('corpo-zampe', morbido=True)
    for s in (1, -1):
        q = V(s * .190, .075, .012); g = unisci(capsula(V(s * .183, .20, -.004), q, .030, .024), ellisse(q - V(0, .022, -.012), (.034, .026, .038)), k=.02); un = []
        for a, l in ((.0, .135), (.52, .118), (-.52, .118), (math.pi, .075)):
            d = V(s * .10 + math.sin(a), 0, math.cos(a)); d = d / np.linalg.norm(d); D = curva([q - V(0, .025, 0) + d * .01, q + d * l * .45 + V(0, -.022, 0), q + d * l * .8 + V(0, -.048, 0), q + d * l + V(0, -.060, 0)], 6); g = unisci(g, tubo(D, interpola([.021, .0175, .0165, .0125], len(D))), k=.012); e = D[-1]; un.append(tubo(curva([e - d * .004, e + d * .022 + V(0, .006, 0), e + d * .044 + V(0, -.010, 0)], 5), interpola([.0095, .0065, .0012], 11)))
        c.volume('a', lambda p, g=g: g(p) + .0014 * np.sin(p[..., 1] * 420 + p[..., 2] * 260), (min(s * .03, s * .37), -.02, -.14), (max(s * .03, s * .37), .22, .20), .0062); c.volume('b', unisci(*un, k=0), (min(s * .0, s * .40), -.02, -.17), (max(s * .0, s * .40), .09, .24), .0050)
    c.copri(.105 - Y, .0); c.extra['ricco'] = 1; return c
@acc
def rivolo():
    """Acqua viva che scende dalla spalla sinistra lungo il petto, con la schiuma."""
    c = Capo('sparsi-rivolo', morbido=True); su = albero(dal_corpo(np.where(Y > .8, .1, -.1)).sposta(.030)); L = curva([(.165, 1.52, -.075), (.155, 1.50, .01), (.120, 1.42, .11), (.085, 1.33, .16), (.090, 1.24, .17), (.060, 1.14, .16), (.065, 1.02, .15), (.085, .92, .14)], 9); r = np.random.default_rng(4); Q = sulla(su, L, .006); w = interpola([.016, .024, .028, .024, .030, .026, .024, .010], len(Q))
    c.volume('a', lambda p: tubo(Q, w * .62)(p) + .0035 * np.sin(p[..., 1] * 210 + 30 * p[..., 0]) * np.sin(p[..., 0] * 330), Q.min(0) - .05, Q.max(0) + .05, .0060)
    for k in range(5): o = (k - 2) * .0075; F = np.array([q + V(o * (1 + .3 * math.sin(i * .35 + k)), 0, .0035 + w[i] * .55 * (1 - (k - 2) ** 2 / 9.)) for i, q in enumerate(Q)]); F = F[k * 2:len(F) - (k * 7) % 9]; c.volume('b', tubo(F, .0026 + .0012 * np.abs(np.sin(np.arange(len(F)) * .9 + k))), F.min(0) - .01, F.max(0) + .01, .0036, fino=2)
    for i in range(26): q = Q[r.integers(8, len(Q))] + r.normal(size=3) * [.022, .02, .006] + [0, 0, .016]; c.volume('b', ellisse(q, (.0035, .0048, .0035)), q - .012, q + .012, .0026, fino=1)
    return c
if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in ACC.items():
        if voglio and n not in voglio: continue
        c = f(); r = c.extra.pop('ricco', 0); c.salva(tri=(9000, 4000, 1500, 400) if r else (4200, 1500, 420, 90), medie=4)
