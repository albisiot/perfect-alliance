"""Pezzi dei superboss di Cinema 3.0 (D-110): teste, corazze, zampe, tentacoli. Ogni boss ha una sagoma che nessun altro ha,
ripresa dal suo emblema (`BossSigil.tsx`) e dalla figura delle grafiche precedenti (`foe-looks.ts`).

    blender -b --factory-startup -P scripts/personaggi/boss.py -- [nomi con il prefisso…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from natura import *
from teste import TESTE, occhi, denti, cavo, cono, due, vol, orecchio
from ornamenti import striscia, chioma
BOSS = {}
def pezzo(nome, come='corpo', tri=(14000, 5200, 1700, 480), **k):
    """`come`: «testa» segue la testa, «corpo» la pelle più vicina, «libero» l'osso scritto in `osso`."""
    def d(f):
        def fai():
            c = Capo(nome, **k); f(c)
            if come == 'corpo': c.salva(tri=tri, raggi=20)
            else:
                if c.copre is not None: c.extra['_copre'] = np.flatnonzero(c.copre)
                salva(c, tri=tri, segui=come, fino=c.fino, raggi=20, medie=5, buio=.12)
        BOSS[nome] = fai; return f
    return d
def tocca(f, o, d, fuori=0.):
    """Dove un raggio incontra il volume `f`."""
    o, d = V(*o), unit(V(*d)); t = 0.
    for _ in range(90):
        v = float(f((o + d * t)[None])[0])
        if v < .0004: break
        t += max(v * .75, .0005)
    return o + d * (t - fuori)
def lati(f):
    for s, l in ((1, 'l'), (-1, 'r')): f(s, l)
def entro(*q, r=.05): return np.min(q, 0) - r, np.max(q, 0) + r
def terna(o, z, su=(0, 1, 0)):
    """Assi locali: z in avanti, y in su. Con `M` si va da locale a mondo: o + M @ q."""
    z = unit(V(*z)); x = unit(np.cross(V(*su), z)); y = np.cross(z, x); return V(*o), np.stack([x, y, z], 1)
def locale(f, o, M, k=1.): return lambda p: f(((p - o) @ M) / k) * k
def masso(o, r, seme, facce=26, smussa=.009, rumore=.005, giro=None):
    g = np.random.default_rng(seme); P, t = solido(unit(g.normal(size=(70, 3))) * g.uniform(.86, 1.0, (70, 1)) * V(*r), facce, g, smussa); P = P + unit(P) * (rumore * rumore3(P, 8, seme))[:, None]
    if giro is not None: P = P @ ruota3(*giro).T
    return P + V(*o), t
def gruppo_massi(c, col, lista, osso):
    k = 0; PP, TT, TI = [], [], []
    for i, (P, t) in enumerate(lista): PP.append(P); TT.append(t + k); k += len(P); TI.append(np.full(len(P), .84 + .32 * ((i * 7) % 5) / 4))
    c.aggiungi(col, np.concatenate(PP), np.concatenate(TT), osso=osso, tinta=np.concatenate(TI)); c.fino.append(3)
def catena(c, nome, parent, punti, kind, finale=None):
    """Aggiunge una fila di ossa mobili e restituisce i loro indici."""
    ossa = c.extra.setdefault('ossa', list(OSSA)); ids = []
    for i, q in enumerate(punti[:-1]):
        n = f'{nome}{i + 1}' if nome[-1] not in 'lr' or '_' not in nome else f'{nome[:-2]}{i + 1}{nome[-2:]}'
        c.extra.setdefault('catene', []).append({'name': n, 'parent': parent, 'at': [float(x) for x in q], 'kind': kind, 'along': [round(float(x), 4) for x in np.array(punti[i + 1]) - np.array(q)]}); ids.append(len(ossa)); ossa.append(n); parent = n
    return ids
def lungo_curva(P, punti):
    """Posizione di ogni punto lungo una spezzata: 0 all'inizio, 1, 2… a ogni nodo."""
    q = np.array(punti, float); best = np.full(len(P), 9.); out = np.zeros(len(P))
    for i in range(len(q) - 1): d = q[i + 1] - q[i]; u = np.clip((P - q[i]) @ d / (d @ d), 0, 1); e = np.linalg.norm(P - q[i] - u[:, None] * d, axis=1); m = e < best; best[m] = e[m]; out[m] = (i + u)[m]
    return out
def pesi_catena(P, punti, ids, radice, n):
    u = lungo_curva(P, punti); W = np.zeros((len(P), n)); nomi = [radice] + list(ids); v = np.clip(u + .35, 0, len(ids) - 1e-4); i = v.astype(int); f = v - i; r = np.arange(len(P)); W[r, np.array(nomi)[i]] += 1 - f; W[r, np.array(nomi)[i + 1]] += f; return W

# --- Tiranno: la fornace in armatura ----------------------------------------------------------------------------------------------
@pezzo('testa-tiranno', 'testa', (17000, 6200, 2000, 520))
def _(c):
    """Grande elmo chiuso a spigolo, con le corna, la cresta di punte e il fuoco dietro le feritoie."""
    g = unisci(capsula((0, 1.59, .03), (0, 1.775, .03), .124, .114), ellisse((0, 1.812, .025), (.115, .092, .120)), k=.03); g = interseca(g, lambda p: np.abs(p[..., 0]) * .60 + (p[..., 2] - .03) * .80 - .110, lambda p: 1.548 - p[..., 1], k=.007)
    vis = due(gira(scatola((.046, 1.742, .12), (.041, .0115, .09), .003), z=.24, intorno=(.046, 1.742, .12))); gr = unisci(*[due(scatola((x, 1.640 - x * .2, .13), (.0048, .046 - x * .35, .08), .002)) for x in (.012, .034, .056)], k=0)
    lo, hi = V(-.16, 1.53, -.13), V(.16, 1.93, .18); vol(c, 'a', togli(g, vis, gr, k=.0025), lo, hi, .0056); vol(c, 'luce', interseca(gonfia(g, -.014), lambda p: .05 - p[..., 2], lambda p: np.abs(p[..., 1] - 1.68) - .10), lo, hi, .008, fino=3)
    bordo = unisci(interseca(gonfia(g, .0075), lambda p: np.abs(p[..., 1] - 1.787 - .32 * np.abs(p[..., 0])) - .0125, k=.003), interseca(gonfia(g, .0085), lambda p: np.abs(p[..., 1] - 1.566) - .016, k=.003), interseca(gonfia(g, .0105), lambda p: np.abs(p[..., 0]) - .0095, lambda p: 1.775 - p[..., 1], k=.003), k=.002); vol(c, 'b', bordo, V(-.17, 1.53, -.14), V(.17, 1.95, .19), .0056)
    for (q, r) in ((((0, 1.895, .045), (0, 2.01, .035), (0, 2.16, -.015)), (.034, .022, .002)), (((0, 1.895, -.03), (0, 1.97, -.075), (0, 2.06, -.15)), (.030, .018, .002)), (((0, 1.845, -.085), (0, 1.89, -.15), (0, 1.93, -.235)), (.026, .016, .002))): striscia(c, 'b', q, r, .0058)
    for s in (1, -1):
        q = [(s * .095, 1.790, .025), (s * .165, 1.802, .022), (s * .232, 1.85, .035), (s * .262, 1.955, .065), (s * .245, 2.085, .115)]; r = [.038, .037, .030, .018, .002]; striscia(c, 'scuro', q, r, .0064); w = curva(q, 6); rr = interpola(r, len(w)); T = unit(np.gradient(w, axis=0)); vol(c, 'metallo', unisci(*[toro(w[i], rr[i] * .98, rr[i] * .15, T[i]) for i in (3, 6, 9, 12, 15)], k=0), *entro(w.min(0), w.max(0), r=.045), .0055, fino=2)
    P = [tocca(g, (s * math.sin(a) * .5, y(s, a), .03 + math.cos(a) * .5), (-s * math.sin(a), 0, -math.cos(a)), .006) for s in (1, -1) for a in np.radians([28, 52, 78, 104, 130]) for y in (lambda s, a: 1.787 + .32 * min(.11, abs(math.sin(a)) * .115), lambda s, a: 1.566)]; vol(c, 'metallo', unisci(*[sfera(q, .0062) for q in P], k=0), V(-.17, 1.53, -.14), V(.17, 1.95, .19), .0048, fino=1)
@pezzo('arma-tiranno', tri=(20000, 7200, 2300, 640), morbido=True)
def _(c):
    """Fornace nel petto, ciminiere sulla schiena e spallacci a cupola con le punte."""
    o = V(0, 1.352, .130); cornice = togli(scatola(o, (.128, .098, .040), .016), scatola(o + V(0, 0, .035), (.098, .068, .040), .008), k=.004); barre = unisci(*[scatola(o + V(0, y, .022), (.104, .0085, .012), .004) for y in (-.045, -.015, .015, .045)], k=0); lo, hi = o - V(.15, .12, .07), o + V(.15, .12, .07)
    c.volume('a', cornice, lo, hi, .0062, osso='spine_03'); c.volume('b', unisci(barre, *[scatola(o + V(x, 0, .030), (.007, .075, .010), .003) for x in (-.05, .05)], k=.002), lo, hi, .0052, osso='spine_03'); c.volume('luce', mosso(scatola(o + V(0, 0, -.006), (.1, .07, .018), .006), .005, 22, 3), lo, hi, .0075, osso='spine_03'); c.volume('metallo', unisci(*[sfera(o + V(x, y, .040), .0085) for x in (-.112, -.04, .04, .112) for y in (-.083, .083)], k=0), lo, hi, .006, osso='spine_03', fino=2)
    c.volume('a', unisci(scatola((0, 1.40, -.145), (.135, .10, .05), .025), k=.01), (-.16, 1.28, -.22), (.16, 1.52, -.08), .0085, osso='spine_03')
    for s in (1, -1):
        a, b = V(s * .082, 1.44, -.165), V(s * .125, 1.735, -.205); c.volume('b', togli(unisci(cilindro(a, b, .036, .030), cilindro(a + (b - a) * .86, a + (b - a) * 1.0, .041, .041), toro(a + (b - a) * .45, .034, .006, b - a), k=.004), cilindro(a + (b - a) * .7, a + (b - a) * 1.1, .023, .023), k=.002), *entro(a, b, r=.07), .0062, osso='spine_03'); c.volume('luce', cilindro(a + (b - a) * .74, a + (b - a) * .93, .0235, .0235), *entro(a, b, r=.05), .0065, osso='spine_03', fino=2)
    def spalla(s, l):
        A = V(s * .232, 1.455, .004); n = unit(V(s * .52, .86, .0)); t = unit(V(s * .86, -.52, 0)); cup = lambda p, k=1.: lung((p - A) / V(.150, .135, .152) / k) * .14 - .14; alto = lambda p: -((p - A) @ n); lo, hi = A - .24, A + .26; f = 'clavicle_' + l
        c.volume('a', interseca(guscio(cup, .010), lambda p: alto(p) - .012, k=.006), lo, hi, .0066, osso=f); c.volume('a', interseca(guscio(lambda p: cup(p, 1.085), .008), lambda p: np.abs(alto(p) - .012 + .0) - .030, k=.005), lo, hi, .0066, osso=f); c.volume('luce', lambda p: np.hypot(cup(p, 1.04), alto(p) - .046) - .0115, lo, hi, .0072, osso=f)
        c.volume('b', interseca(gonfia(cup, .019), lambda p: np.abs((p - A) @ V(0, 0, 1)) - .020, lambda p: alto(p), k=.004), lo, hi, .0066, osso=f); P = []
        for dx, dz, h in ((.0, 0., .20), (.085, .062, .135), (.085, -.062, .135), (-.055, .07, .12), (-.055, -.07, .12)): d = unit(n + t * dx * 7 + V(0, 0, dz * 7)); q = A + d * .136; P.append(cono(q - d * .01, q + d * h, .030 if h > .15 else .023, .001))
        c.volume('scuro', unisci(*P, k=0), A - .28, A + .36, .0068, osso=f)
        R = V(*J['lowerarm_' + l]); M = V(*J['hand_' + l]); y = unit(M - R); z = unit(V(s, 0, .3) - y * (V(s, 0, .3) @ y)); x = np.cross(y, z); K = np.stack([x, y, z], 1); w = R + (M - R) * .5; c.volume('a', lambda p: togli(scatola((0, 0, .012), (.068, .105, .070), .022), scatola((0, 0, .09), (.044, .075, .018), .005), k=.004)((p - w) @ K), w - .19, w + .19, .0072, osso='lowerarm_' + l); c.volume('luce', lambda p: unisci(*[scatola((0, v, .070), (.036, .007, .008), .003) for v in (-.045, -.015, .015, .045)], k=0)((p - w) @ K), w - .15, w + .15, .0055, osso='lowerarm_' + l, fino=2)
        c.volume('scuro', lambda p: unisci(*[cono((0, v, .075), (0, v + .03, .155), .020, .001) for v in (-.082, .086)], k=0)((p - w) @ K), w - .24, w + .24, .0062, osso='lowerarm_' + l, fino=2)
    lati(spalla)

# --- Regina degli Incubi: un occhio incoronato ------------------------------------------------------------------------------------
@pezzo('testa-regina-incubi', 'testa', (20000, 7500, 2300, 560))
def _(c):
    O = V(0, 1.745, .035); R = .130; y_ = lambda p: p[..., 1] - O[1]; x_ = lambda p: p[..., 0]; su = lambda x: .083 - 4.1 * x ** 2; giu = lambda x: -.060 + 2.6 * x ** 2; lo, hi = O - .20, O + .20
    vol(c, 'occhi', sfera(O, R), lo, hi, .0068); mandorla = lambda p: np.maximum(np.maximum(y_(p) - su(x_(p)) - .0, giu(x_(p)) - y_(p)), O[2] - p[..., 2]); vol(c, 'a', togli(lambda p: np.abs(lung(p - O) - R * 1.085) - .0125, mandorla, k=.006), lo, hi, .0062)
    vol(c, 'luce', interseca(sfera(O, R * 1.014), lambda p: lung(p[..., :2] - O[:2]) - .060, lambda p: O[2] - p[..., 2]), lo, hi, .0055); vol(c, 'pupilla', interseca(sfera(O, R * 1.032), lambda p: np.hypot(x_(p) / .27, y_(p)) * .5 - .0265, lambda p: O[2] - p[..., 2]), lo, hi, .0042); vol(c, 'scuro', interseca(guscio(sfera(O, R), .0055), lambda p: np.abs(lung(p[..., :2] - O[:2]) - .0615) - .0042, lambda p: O[2] - p[..., 2]), lo, hi, .0048, fino=2)
    r = np.random.default_rng(3); ve = []
    for a in np.radians([12, 38, 150, 172, 196, 222, 318, 345]): q = []; aa = a; [q.append(O + unit(V(math.cos(aa := aa + r.uniform(-.16, .16)) * k, math.sin(aa) * k, math.sqrt(max(0, 1 - k * k)))) * (R + .0006)) for k in (.94, .84, .74, .64, .54)]; ve.append(tubo(curva(q, 4), .0017))
    vol(c, 'c', unisci(*ve, k=0), lo, hi, .0042, fino=1); cig = []
    for t in np.linspace(-1, 1, 11): x = .112 * t; n = unit(V(x * 1.5, su(x) * 1.0, math.sqrt(max(.0005, (R * 1.08) ** 2 - x * x - su(x) ** 2)))); q = O + n * R * 1.08; d = unit(n + V(t * .6, .75, 0)); cig.append(cono(q, q + d * (.060 - .018 * abs(t)), .0065, .0006))
    vol(c, 'b', unisci(*cig, k=0), O - .26, O + .26, .0046, fino=2); vol(c, 'a', togli(unisci(ellisse((0, 1.760, -.008), (.149, .148, .130)), capsula((0, 1.455, -.006), (0, 1.65, -.01), .055, .050), ellisse((0, 1.478, -.006), (.105, .045, .09)), k=.03), lambda p: np.maximum(.030 - p[..., 2], 1.60 - p[..., 1]), k=.01), (-.18, 1.42, -.17), (.18, 1.93, .12), .0066)
    C = V(0, 1.862, .012); vol(c, 'b', unisci(lambda p: np.maximum(np.abs(lung((p - C)[..., [0, 2]]) - .104 - .25 * (p[..., 1] - C[1])) - .0085, np.abs(p[..., 1] - C[1]) - .020), toro(C - V(0, .018, 0), .102, .0085), toro(C + V(0, .020, 0), .110, .0085), k=.003), C - .15, C + .15, .0058)
    for i in range(13):
        a = i / 13 * 2 * math.pi; d = V(math.sin(a), 0, math.cos(a)); h = (.225 if i % 2 == 0 else .135) + .07 * max(0, math.cos(a)) ** 2; q = [C + d * .107, C + d * .125 + V(0, h * .5, 0), C + d * (.128 if i % 2 else .150) + V(0, h, 0)]; striscia(c, 'b', q, [.0165, .0115, .0012], .0056)
        if i % 2 == 0: vol(c, 'luce', ellisse(C + d * .113, (.0095, .0125, .0095)), C + d * .113 - .02, C + d * .113 + .02, .0042, fino=2)
    for i, az in enumerate(range(72, 290, 15)):
        a = math.radians(az); d = V(math.sin(a), 0, math.cos(a)); L = r.uniform(.55, .85); p = V(0, 1.79, .0) + d * V(.145, 0, .125); w = r.uniform(-.03, .03, 3); striscia(c, 'a', [p + V(0, .05, 0) - d * .03, p + d * .008, p + d * .032 + V(0, -L * .30, 0) + w * .5, p + d * .040 + V(0, -L * .65, 0) + w, p + d * .030 + V(0, -L, 0) - w], [.020, .027, .025, .016, .0015], .0074, fino=3 if i % 2 == 0 else 2)
    chioma(c, [(0, 1.70, -.06), (0, 1.52, -.11), (0, 1.33, -.14), (0, 1.12, -.15), (0, .95, -.15)], lambda P: sm(1.68, 1.55, P[:, 1]) * sm(.02, -.05, P[:, 2] + .6 * np.maximum(np.abs(P[:, 0]) - .09, 0) * -1))
@pezzo('boss-raggiera', 'libero', (9000, 3400, 900, 240), osso='spine_03', ossa=['spine_03'])
def _(c):
    """Colletto a raggiera: lame di stoffa rigida dietro la testa."""
    for i in range(11):
        a = (i - 5) / 5 * 1.72; d = V(math.sin(a), math.cos(a), -.28); o = V(math.sin(a) * .11, 1.465 + math.cos(a) * .05, -.085); L = (.42 if i % 2 else .54) * (1 - .12 * abs(math.sin(a))); O_, M = terna(o, d, (0, 0, 1)); v = np.array([(-.030, -.02), (-.046, .10), (-.032, L * .6), (0, L), (.032, L * .6), (.046, .10), (.030, -.02)])
        def f(p, O_=O_, M=M, v=v, L=L): q = (p - O_) @ M; b = .05 * (q[..., 2] / L) ** 2; return np.maximum(poligono2(q[..., [0, 2]], v), np.abs(q[..., 1] - b) - .0055 - .006 * np.exp(-(q[..., 0] / .008) ** 2))
        fine = o + unit(d) * L; c.volume('a' if i % 2 == 0 else 'b', f, *entro(o, fine, r=.07), .0068, osso='spine_03')
        if i % 2 == 0: q = o + unit(d) * L * .30 + M @ V(0, .012, 0); c.volume('luce', ellisse(q, (.011, .011, .008)), q - .02, q + .02, .005, osso='spine_03', fino=2)

# --- Sovrano: il teschio cornuto ---------------------------------------------------------------------------------------------------
def teschio(c, dx=0.):
    cr = unisci(ellisse((0, 1.775, .005), (.100, .096, .114)), due(ellisse((.040, 1.762, .098), (.036, .013, .020))), due(ellisse((.064, 1.700, .078), (.026, .015, .034))), ellisse((0, 1.690, .095), (.046, .050, .050)), k=.018); cr = togli(cr, due(gira(ellisse((.040, 1.732, .115), (.028, .0215, .040)), z=-.25, intorno=(.040, 1.732, .115))), unisci(due(ellisse((.0085, 1.692, .145), (.0075, .012, .020))), ellisse((0, 1.706, .145), (.006, .010, .020)), k=.004), due(ellisse((.112, 1.730, .055), (.022, .034, .042))), lambda p: p[..., 1] - 1.652, k=.006)
    vol(c, 'a', mosso(cr, .0022, 18, 2), (-.13, 1.63, -.13), (.13, 1.89, .17), .0050); man = unisci(due(capsula((.074, 1.705, .012), (.062, 1.618, .040), .015, .015)), due(capsula((.062, 1.618, .040), (.018, 1.592, .116), .0155, .0165)), capsula((-.018, 1.592, .116), (.018, 1.592, .116), .0185), k=.012); vol(c, 'a', man, (-.11, 1.55, -.02), (.11, 1.74, .16), .0050)
    vol(c, 'scuro', ellisse((0, 1.690, .040), (.072, .085, .075)), (-.1, 1.58, -.06), (.1, 1.8, .14), .0085, fino=3); vol(c, 'luce', due(ellisse((.040, 1.732, .098), (.0135, .0125, .0115))), (-.07, 1.70, .07), (.07, 1.76, .125), .0042)
    den = []
    for i in range(6): a = (i + .5) * .20; x, z = math.sin(a) * .047, .098 + math.cos(a) * .042; den += [(s * x, 1.660, z) for s in (1, -1)]
    denti(c, den, l=.020, r=.0062, col='osso', fino=3); denti(c, [(x, 1.607, z + .004) for x, _, z in den], False, .020, .0058, col='osso', fino=3)
    return cr
@pezzo('testa-teschio', 'testa', (9000, 3600, 1200, 380))
def _(c): teschio(c); vol(c, 'scuro', unisci(capsula((0, 1.47, -.006), (0, 1.62, -.01), .048, .042), ellisse((0, 1.48, -.006), (.10, .045, .085)), *[toro((0, 1.50 + i * .024, -.008), .046, .0075) for i in range(5)], k=.006), (-.13, 1.42, -.12), (.13, 1.68, .1), .0062)
@pezzo('testa-sovrano', 'testa', (20000, 7500, 2300, 560))
def _(c):
    teschio(c); vol(c, 'c', mosso(unisci(capsula((0, 1.44, -.01), (0, 1.66, -.02), .088, .070), ellisse((0, 1.47, -.006), (.135, .055, .11)), due(capsula((.05, 1.49, .03), (.058, 1.63, .0), .028, .022)), k=.03), .004, 16, 5, 'sassi'), (-.17, 1.40, -.15), (.17, 1.74, .12), .0066)
    for s in (1, -1):
        q = [(s * .070, 1.815, .02), (s * .155, 1.825, .0), (s * .250, 1.865, -.015), (s * .315, 1.975, .01), (s * .310, 2.110, .065), (s * .235, 2.215, .125)]; rr = [.050, .050, .042, .032, .019, .002]; w = curva(q, 7); R = interpola(rr, len(w)); k = int(len(w) * .80); T = unit(np.gradient(w, axis=0)); lo, hi = entro(w.min(0), w.max(0), r=.06)
        vol(c, 'b', unisci(tubo(w[:k + 1], R[:k + 1] * (1 + .07 * np.sin(np.arange(k + 1) * 2.1))), *[toro(w[i], R[i] * .97, R[i] * .13, T[i]) for i in range(2, k - 1, 3)], k=.004), lo, hi, .0066); vol(c, 'luce', tubo(w[k - 1:], R[k - 1:] * 1.02), lo, hi, .0058)
        for x, y, z, h in ((.088, 1.72, -.01, .07), (.080, 1.665, .01, .055)): o = V(s * x, y, z); vol(c, 'b', cono(o, o + V(s * .9, .1, -.5) * h, .016, .001), o - .09, o + .09, .0052, fino=2)
    r = np.random.default_rng(8); fs = []
    for i in range(20): a = r.uniform(-1.9, 1.9) + math.pi; k = r.uniform(.15, 1.); b = V(math.sin(a) * .07 * k, 1.845 - .05 * (1 - k), -.02 + math.cos(a) * .085 * k); h = r.uniform(.13, .25); w = r.normal(size=3) * .02; fs.append(tubo(curva([b, b + V(0, h * .35, -.025) + w, b + V(0, h * .75, -.065) - w, b + V(0, h, -.10)], 4), interpola([.019, .021, .012, .0008], 13)))
    vol(c, 'luce', unisci(*fs[:11], k=.008), (-.16, 1.72, -.32), (.16, 2.13, .12), .0072); vol(c, 'occhi', unisci(*fs[11:], k=.006), (-.16, 1.72, -.32), (.16, 2.13, .12), .0072, fino=2)
@pezzo('arma-sovrano', tri=(16000, 6000, 1900, 520), morbido=True)
def _(c):
    """Petto di roccia spaccato dalla lava, spalle e avambracci di ossidiana."""
    g = np.random.default_rng(4); c.volume('luce', ellisse((0, 1.345, .035), (.185, .135, .112)), (-.22, 1.18, -.1), (.22, 1.5, .17), .011, osso='spine_03'); L = []
    for (x, y, rx, ry) in ((.075, 1.405, .082, .058), (.150, 1.330, .060, .066), (.055, 1.290, .060, .060), (.128, 1.235, .060, .050), (.0, 1.235, .050, .045), (.165, 1.425, .055, .050)):
        for s in ((1, -1) if x else (1,)): z = .035 + .112 * math.sqrt(max(0, 1 - (x / .2) ** 2 - ((y - 1.345) / .16) ** 2)) * 1.0; L.append(masso((s * x, y, z - .012), (rx * .97, ry * .97, .040), int(x * 1000 + y * 100 + s), 22, .008, .004, (-.2 * (y - 1.345) * 5, s * x * 4.2, 0)))
    gruppo_massi(c, 'a', L, 'spine_03')
    def spalla(s, l):
        o = V(s * .235, 1.475, -.005); gruppo_massi(c, 'a', [masso(o, (.105, .088, .105), 31, 26), masso(o + V(s * .065, -.075, .02), (.066, .060, .075), 32, 22), masso(o + V(-s * .075, .045, -.02), (.068, .050, .075), 33, 22)], 'clavicle_' + l); P = []
        for dx, dz, h in ((.0, .03, .17), (.055, -.03, .15), (-.055, -.035, .15), (.095, .03, .11)): q = o + V(s * dx, .065 - abs(dx) * .35, dz); P.append(tubo(curva([q, q + V(s * .035, h * .55, -.01), q + V(s * .05, h, -.05)], 5), interpola([.029, .023, .0105, .0015], 11)))
        c.volume('b', unisci(*P, k=0), o - .22, o + .30, .0054, osso='clavicle_' + l)
        R = V(*J['lowerarm_' + l]); M = V(*J['hand_' + l]); y = unit(M - R); e = unit(V(s, .1, .2) - y * (V(s, .1, .2) @ y)); gruppo_massi(c, 'a', [masso(R + (M - R) * t + e * .028, (.058 + .01 * k, .058, .058), 40 + k, 20) for k, t in enumerate((.12, .42, .72))], 'lowerarm_' + l); c.volume('b', unisci(*[cono(R + (M - R) * t + e * .07, R + (M - R) * (t - .12) + e * .165, .020, .001) for t in (.2, .5, .78)], k=0), *entro(R, M, r=.2), .006, osso='lowerarm_' + l)
        T, K, A = V(*J['thigh_' + l]), V(*J['calf_' + l]), V(*J['foot_' + l]); gruppo_massi(c, 'a', [masso(T + (K - T) * .62 + V(s * .035, 0, .030), (.070, .105, .068), 50 + s, 22)], 'thigh_' + l); gruppo_massi(c, 'a', [masso(K + V(0, .0, .048), (.056, .062, .045), 52 + s, 20), masso(K + (A - K) * .36 + V(0, 0, .030), (.060, .100, .058), 54 + s, 22), masso(K + (A - K) * .72 + V(0, 0, .020), (.052, .080, .052), 56 + s, 20)], 'calf_' + l); c.volume('b', cono(K + V(0, -.01, .07), K + V(0, .09, .175), .026, .001), K - .15, K + .25, .006, osso='calf_' + l, fino=2)
    lati(spalla)

# --- Idra: tre colli ---------------------------------------------------------------------------------------------------------------
def serpe(c, nome, base, nodi, verso, k=1., inclina=.0):
    """Collo di serpente con la testa a fauci aperte; `nodi` sono anche le ossa."""
    q = [V(*base)] + [V(*n) for n in nodi]; w = curva(q, 7); R = interpola([.098 * k, .090 * k, .076 * k, .064 * k, .054 * k][:len(q)], len(w)); T = unit(np.gradient(w, axis=0)); ids = catena(c, nome, 'spine_03', q, 'collo'); n = 1 + len(c.extra['ossa']); fw = unit(V(*verso)); ven = []
    for i in range(len(w)): v = fw - T[i] * (fw @ T[i]); ven.append(unit(v + V(0, -.2, 0)))
    ven = np.array(ven); qui = len(c.parti); s = np.arange(len(w)); lo, hi = entro(w.min(0), w.max(0), r=.13); c.volume('a', mosso(tubo(w, R), .0035, 26, 3, 'sassi'), lo, hi, .0074); c.volume('b', tubo(w + ven * (R * .34)[:, None], R * (.76 + .05 * np.sin(s * 3.14159))), lo, hi, .0074)
    c.volume('c', unisci(*[cono(w[i] - ven[i] * R[i] * .8, w[i] - ven[i] * (R[i] + .060 * k) - T[i] * .03, .021 * k, .001) for i in range(3, len(w) - 1, 3)], k=0), lo - .05, hi + .05, .0062, fino=2)
    O_, M = terna(w[-1] - T[-1] * .01, V(*verso) + V(0, -inclina, 0)); h = 1.18 * k; F = lambda f: locale(f, O_, M, h); alto = tubo(curva([(0, .006, -.045), (0, .020, .045), (0, .008, .135), (0, .004, .182)], 6), interpola([.060, .057, .041, .027], 19)); basso = tubo(curva([(0, -.025, -.03), (0, -.060, .05), (0, -.098, .140)], 6), interpola([.046, .031, .018], 13)); cr = togli(unisci(alto, due(capsula((.038, .052, .055), (.046, .046, -.015), .012, .019)), due(ellisse((.018, .026, .172), (.012, .010, .014))), basso, k=.018), due(ellisse((.049, .036, .062), (.016, .013, .018))), due(ellisse((.019, .030, .186), (.005, .005, .007))), k=.005)
    lo, hi = O_ - .27 * k, O_ + .27 * k; c.volume('a', F(mosso(cr, .0022, 30, 5, 'sassi')), lo, hi, .0064); c.volume('scuro', F(capsula((0, -.022, .0), (0, -.048, .115), .030, .014)), lo, hi, .0062, fino=3); c.volume('luce', F(due(sfera((.045, .036, .058), .0135))), lo, hi, .0045); c.volume('pupilla', F(due(ellisse((.0545, .038, .0655), (.0045, .011, .0045)))), lo, hi, .0034, fino=2)
    den = []
    for x, z, l in ((.020, .178, .034), (.030, .150, .026), (.035, .120, .022), (.038, .092, .018)): den += [cono((e * x, -.010, z), (e * x * .95, -.010 - l, z + .002), .0062, .0005) for e in (1, -1)]
    for x, z, l in ((.010, .136, .028), (.017, .112, .020), (.021, .088, .016)): den += [cono((e * x, -.088 + (.14 - z) * .42, z), (e * x, -.088 + (.14 - z) * .42 + l, z + .004), .0055, .0005) for e in (1, -1)]
    c.volume('osso', F(unisci(*den, k=0)), lo, hi, .0042, fino=2); lin = [(0, -.055, .07), (0, -.060, .14), (0, -.052, .20)]; c.volume('metallo', F(unisci(tubo(curva(lin, 5), interpola([.010, .008, .005], 11)), *[tubo(curva([(0, -.052, .20), (e * .014, -.040, .225), (e * .022, -.046, .255)], 4), interpola([.005, .0035, .0008], 9)) for e in (1, -1)], k=.002)), lo - .06, hi + .06, .0046, fino=2)
    for e in (1, -1): r_ = [(e * .034, .055, .0), (e * .046, .100, -.055), (e * .050, .120, -.120)]; c.volume('c', F(tubo(curva(r_, 5), interpola([.017, .011, .001], 11))), lo, hi, .0054)
    for j, p in enumerate(c.parti[qui:]):
        W = pesi_catena(p['P'], q, ids, OSSA.index('spine_03'), len(c.extra['ossa']))
        if j >= 3: W[:] = 0; W[:, ids[-1]] = 1
        p['pesi'] = W
@pezzo('testa-idra', 'corpo', (30000, 11000, 3400, 900), morbido=True)
def _(c):
    c.extra['ossa'] = list(OSSA); serpe(c, 'collo', (0, 1.42, -.02), ((0, 1.56, -.07), (0, 1.73, -.10), (0, 1.89, -.045), (0, 1.985, .055)), (0, -.05, 1), 1.0, .05)
    for s, l in ((1, 'l'), (-1, 'r')): serpe(c, f'collo_{l}', (s * .095, 1.41, -.03), ((s * .215, 1.53, -.085), (s * .345, 1.66, -.095), (s * .445, 1.79 - .05 * (s < 0), -.01), (s * .500, 1.865 - .07 * (s < 0), .095)), (s * .38, -.1, 1), .90, .10)
    for p in c.parti: p['pesi'] = np.pad(p['pesi'], ((0, 0), (0, len(c.extra['ossa']) - p['pesi'].shape[1])))

@pezzo('arma-idra', tri=(16000, 6000, 1900, 520), morbido=True)
def _(c):
    """Tronco da rettile: pancia a scudi sovrapposti, fianchi larghi, cresta sulla schiena."""
    lo, hi = V(-.30, .78, -.28), V(.30, 1.52, .30); tronco = unisci(ellisse((0, 1.18, -.005), (.222, .330, .178)), ellisse((0, 1.365, .012), (.205, .135, .152)), ellisse((0, .955, -.030), (.205, .150, .175)), due(ellisse((.135, 1.395, -.005), (.105, .080, .105))), k=.06); c.volume('a', mosso(tronco, .0035, 20, 4, 'sassi'), lo, hi, .0092); pancia = ellisse((0, 1.165, .045), (.176, .362, .190))
    def scudi(p): y = p[..., 1] + .35 * np.abs(p[..., 0]) ** 1.4; k = np.mod(y / .058, 1.); return pancia(p) + .011 - .015 * np.exp(-((k - .05) % 1.) * 2.2) + .008 * np.exp(-(np.minimum(k, 1 - k) / .05) ** 2)
    c.volume('b', interseca(scudi, lambda p: .035 - p[..., 2], lambda p: np.abs(p[..., 0]) - .150 - .02 * np.sin(p[..., 1] * 54), k=.012), lo, hi, .0072); P = []
    for i, y in enumerate(np.linspace(1.44, .90, 9)): h = CORPO.ray_cast(Vector((0, y, -.6)), Vector((0, 0, 1)))[0]; z = -.010 - .165 * math.sqrt(max(0, 1 - ((y - 1.18) / .33) ** 2)); z = min(z, (h[2] if h is not None else 0)); P.append(tubo(curva([(0, y, z + .02), (0, y + .012, z - .050), (0, y - .020, z - .105 + .004 * i)], 4), interpola([.030, .020, .001], 9)))
    c.volume('c', unisci(*P, k=0), V(-.05, .82, -.36), V(.05, 1.50, -.04), .0062)
    def lato(s, l):
        for a, b, n, r in (('upperarm_', 'lowerarm_', 3, .030), ('thigh_', 'calf_', 3, .038)):
            A, B2 = V(*J[a + l]), V(*J[b + l]); e = unit(V(s, .15, -.25)); c.volume('c', unisci(*[cono(A + (B2 - A) * t + e * (.050 if a[0] == 'u' else .085), A + (B2 - A) * (t - .10) + e * (.125 if a[0] == 'u' else .175), r * .75, .001) for t in np.linspace(.18, .75, n)], k=0), *entro(A, B2, r=.22), .0068, osso=a + l, fino=2)
    lati(lato)
@pezzo('coda-idra', 'libero', (9000, 3400, 1000, 260), osso='pelvis', ossa=['pelvis'])
def _(c):
    q = [(0, .985, -.060), (0, .90, -.28), (0, .70, -.50), (0, .45, -.72), (0, .24, -.98), (0, .16, -1.26), (0, .24, -1.52)]; w = curva(q, 8); R = interpola([.165, .135, .108, .082, .056, .030, .002], len(w)); T = unit(np.gradient(w, axis=0)); su_ = unit(np.cross(T, V(1, 0, 0))); su_ = su_ * np.sign(su_[:, 1:2] + 1e-9); ids = catena(c, 'coda', 'pelvis', q, 'coda'); lo, hi = entro(w.min(0), w.max(0), r=.18); k = np.arange(len(w))
    c.volume('a', mosso(tubo(w, R), .003, 22, 4, 'sassi'), lo, hi, .0095); c.volume('b', tubo(w - su_ * (R * .36)[:, None], R * (.74 + .05 * np.cos(k * 3.14159))), lo, hi, .0095, fino=2); c.volume('c', unisci(*[cono(w[i] + su_[i] * R[i] * .8, w[i] + su_[i] * (R[i] + .030 + .55 * R[i]) + T[i] * .035, .010 + R[i] * .16, .001) for i in range(4, len(w) - 2, 3)], k=0), lo - .05, hi + .08, .0070, fino=2)
    for p in c.parti: p['pesi'] = pesi_catena(p['P'], q, ids, 0, len(c.extra['ossa']))

# --- Eclissi: disco nero e corona di luce ----------------------------------------------------------------------------------------------
@pezzo('testa-eclissi', 'testa', (17000, 6200, 1900, 480))
def _(c):
    O = V(0, 1.765, .0); R = .158; lo, hi = O - .22, O + .22; vol(c, 'a', sfera(O, R), lo, hi, .0085); vol(c, 'luce', toro(O, R * 1.085, .0125, (0, 0, 1)), lo, hi, .0068); vol(c, 'b', toro(O, R * 1.205, .0052, (0, 0, 1)), lo, hi, .0062, fino=2)
    for i in range(28):
        a = i / 28 * 2 * math.pi; d = V(math.sin(a), math.cos(a), 0); t = V(math.cos(a), -math.sin(a), 0); L = (.215 if i % 4 == 0 else .135 if i % 2 == 0 else .075); w = .022 * (1 if i % 2 else -1); striscia(c, 'luce' if i % 2 == 0 else 'b', [O + d * R * 1.06, O + d * (R * 1.06 + L * .4) + t * w, O + d * (R * 1.06 + L * .75) - t * w * .6, O + d * (R * 1.06 + L) + t * w * .2], [.0135 if i % 2 == 0 else .009, .0125 if i % 2 == 0 else .008, .0065, .0006], .0056, fino=3 if i % 2 == 0 else 2)
    vol(c, 'occhi', lambda p: np.maximum(np.maximum(lung(p - O) - R * 1.022, -(lung(p - O - V(.040, -.030, .035)) - R * 1.03)), -p[..., 2] + .0), lo, hi, .0055)
    for k, (a, e) in enumerate(((.5, .62), (2.6, .45), (4.3, .55))): d = V(math.sin(a), math.cos(a), 0); d2 = V(math.sin(a + e), math.cos(a + e), 0); m = unit(d + d2); q = curva([O + d * R * 1.07, O + unit(d + m) * R * 1.55, O + unit(d2 + m) * R * 1.55, O + d2 * R * 1.07], 7); vol(c, 'luce', tubo(q, .0045), q.min(0) - .02, q.max(0) + .02, .0045, fino=1)
    vol(c, 'a', unisci(capsula((0, 1.45, -.006), (0, 1.62, .0), .060, .042), ellisse((0, 1.475, -.006), (.112, .045, .092)), k=.03), (-.14, 1.41, -.12), (.14, 1.66, .1), .008); vol(c, 'luce', unisci(toro((0, 1.525, -.004), .062, .0065), toro((0, 1.555, -.002), .054, .005), k=0), (-.09, 1.5, -.09), (.09, 1.58, .09), .0052, fino=2)
@pezzo('boss-anelli', tri=(6000, 2300, 700, 200), morbido=True)
def _(c):
    """Anelli d'oro alle spalle e ai polsi, e un sole sul petto."""
    def lato(s, l):
        S = V(*J['upperarm_' + l]); E = V(*J['lowerarm_' + l]); H = V(*J['hand_' + l]); d = unit(E - S); o = S + d * .035; c.volume('a', unisci(toro(o, .108, .0125, d), toro(o + d * .035, .090, .008, d), k=0), o - .15, o + .15, .0066, osso='upperarm_' + l); c.volume('luce', unisci(*[sfera(o + (unit(np.cross(d, V(0, 0, 1))) * math.cos(a) + unit(np.cross(d, np.cross(d, V(0, 0, 1)))) * math.sin(a)) * .108, .0155) for a in np.arange(6) * 1.0472], k=0), o - .15, o + .15, .0062, osso='upperarm_' + l, fino=2)
        e = unit(H - E); o = E + (H - E) * .72; c.volume('a', unisci(toro(o, .066, .009, e), toro(o + e * .034, .060, .006, e), k=0), o - .1, o + .1, .0056, osso='lowerarm_' + l)
    lati(lato); o = V(0, 1.375, .125); c.volume('a', unisci(toro(o, .050, .0075, (0, .15, 1)), *[cono(o + V(math.sin(a), math.cos(a), 0) * .054, o + V(math.sin(a), math.cos(a), -.1) * (.092 if i % 2 else .115), .009, .001) for i, a in enumerate(np.arange(12) * math.pi / 6)], k=.002), o - .14, o + .14, .0054, osso='spine_03'); c.volume('scuro', ellisse(o, (.046, .046, .018)), o - .06, o + .06, .006, osso='spine_03')

# --- Matrona: la regina insetto ------------------------------------------------------------------------------------------------------------
@pezzo('testa-matrona', 'testa', (17000, 6200, 1900, 480))
def _(c):
    d = TESTE['mantide'](); c.parti, c.fino = d.parti, d.fino
    for i in range(9):
        a = (i - 4) / 4 * 1.25; b = V(math.sin(a) * .060, 1.800 + math.cos(a) * .022, -.030); L = .30 if i % 2 == 0 else .20; u = V(math.sin(a), math.cos(a), -.28); striscia(c, 'a' if i % 2 == 0 else 'luce', [b, b + u * L * .5 + V(0, 0, -.015), b + u * L], [.019, .012, .0012], .0056)
    for s in (1, -1): striscia(c, 'osso', [(s * .024, 1.645, .088), (s * .055, 1.610, .125), (s * .045, 1.565, .150), (s * .012, 1.552, .150)], [.0125, .0115, .0075, .0008], .0046)
    vol(c, 'b', unisci(*[toro((0, 1.50 + i * .030, -.018 + i * .002), .060 - i * .003, .010) for i in range(7)], k=.004), (-.09, 1.46, -.11), (.09, 1.72, .07), .0062, fino=2); vol(c, 'a', unisci(due(ellisse((.050, 1.50, -.02), (.06, .018, .07))), ellisse((0, 1.49, -.006), (.115, .045, .10)), k=.02), (-.14, 1.43, -.13), (.14, 1.56, .12), .0075)
@pezzo('boss-addome', 'libero', (16000, 6000, 1700, 420), osso='pelvis', ossa=['pelvis'])
def _(c):
    """Addome a fasce pieno di uova, con il pungiglione."""
    q = [(0, 1.00, -.085), (0, 1.005, -.27), (0, .925, -.50), (0, .76, -.71), (0, .56, -.86), (0, .42, -.92)]; w = curva(q, 8); R = interpola([.060, .135, .205, .205, .145, .045], len(w)); T = unit(np.gradient(w, axis=0)); ids = catena(c, 'addome', 'pelvis', q[:5], 'addome'); lo, hi = entro(w.min(0), w.max(0), r=.24); f = tubo(w, R); c.volume('b', f, lo, hi, .0125); passi = np.linspace(2, len(w) - 4, 8).astype(int); L = []
    for j, i in enumerate(passi): L.append(interseca(gonfia(f, .013), lambda p, i=i: np.abs((p - w[i]) @ T[i]) - .030 - .010 * np.clip((p[..., 1] - w[i][1]) / .2, -1, 1), lambda p, i=i: lung(p - w[i]) - R[i] * 1.5, k=.010))
    c.volume('a', unisci(*L, k=0), lo, hi, .0095); r = np.random.default_rng(5); U = []
    for j in range(len(passi) - 1):
        i = (passi[j] + passi[j + 1]) // 2
        for a in np.linspace(-2.4, 2.4, 7) + r.uniform(-.15, .15): x = unit(np.cross(T[i], V(1, 0, 0))); n = V(1, 0, 0) * math.sin(a) - x * math.cos(a); U.append(ellisse(w[i] + n * (R[i] - .004), (.019, .019, .019)))
    c.volume('luce', unisci(*U, k=0), lo, hi, .0088, fino=2); striscia(c, 'scuro', [w[-1] + V(0, .02, .01), w[-1] + V(0, -.07, -.02), w[-1] + V(0, -.17, .03)], [.036, .022, .001], .0062); S = [cono(w[i] + V(0, 1, 0) * 0 - unit(np.cross(T[i], V(1, 0, 0))) * -(R[i] * .95), w[i] + unit(np.cross(T[i], V(1, 0, 0))) * (R[i] + .075) + T[i] * .035, .020, .001) for i in passi[1:-1]]; c.volume('scuro', unisci(*S, k=0), lo - .06, hi + .06, .0078, fino=2)
    for p in c.parti: p['pesi'] = pesi_catena(p['P'], q[:5], ids, 0, len(c.extra['ossa']))
def zampa(c, s, punti, r, col=('a', 'b'), osso='pelvis', spine=True):
    """Zampa d'insetto a segmenti, con le giunture chiare e le spine."""
    q = [V(s * p[0], p[1], p[2]) for p in punti]; fs = []
    for i in range(len(q) - 1): a, b = q[i], q[i + 1]; k0, k1 = r[i], r[i + 1]; m = (a + b) / 2; fs.append(tubo(np.array([a + (b - a) * t for t in np.linspace(.04, .96, 7)]), interpola([k0 * .62, k0 * 1.05, k0 * .9, k1 * .75, k1 * .62], 7)))
    lo, hi = entro(np.min(q, 0), np.max(q, 0), r=.07); c.volume(col[0], unisci(*fs, k=.002), lo, hi, .0068, osso=osso); c.volume(col[1], unisci(*[sfera(x, k * .80) for x, k in zip(q[:-1], r)], k=0), lo, hi, .0068, osso=osso, fino=2)
    if spine: S = [cono(q[i] + (q[i + 1] - q[i]) * t, q[i] + (q[i + 1] - q[i]) * (t + .10) + V(s * .05, .012, 0), r[i + 1] * .38, .0005) for i in range(1, len(q) - 1) for t in (.25, .45, .65)]; c.volume(col[0], unisci(*S, k=0), lo, hi, .0056, osso=osso, fino=1)
@pezzo('boss-zampe', 'libero', (12000, 4400, 1300, 360), osso='pelvis', ossa=['pelvis'])
def _(c):
    for s in (1, -1): zampa(c, s, ((.07, .985, .035), (.20, 1.06, .10), (.50, 1.18, .24), (.66, .50, .36), (.72, .02, .42)), (.040, .037, .033, .024, .007)); zampa(c, s, ((.07, .985, -.05), (.21, 1.05, -.13), (.54, 1.14, -.27), (.72, .48, -.36), (.79, .02, -.40)), (.040, .037, .033, .024, .007))
@pezzo('boss-falci', tri=(7000, 2600, 800, 240), morbido=True)
def _(c):
    """Lame da mantide lungo gli avambracci, e spalle a punta."""
    def lato(s, l):
        E, H = V(*J['lowerarm_' + l]), V(*J['hand_' + l]); y = unit(H - E); z = unit(V(s, .25, -.35) - y * (V(s, .25, -.35) @ y)); M = np.stack([np.cross(y, z), y, z], 1); v = arrotonda(np.array([(.018, -.02), (.085, .02), (.150, .12), (.175, .26), (.150, .44), (.118, .27), (.075, .17), (.022, .14)]), .03); o = E
        c.volume('a', lambda p: (lambda q: np.maximum(poligono2(q[..., [2, 1]], v), np.abs(q[..., 0]) - .0115))((p - o) @ M), *entro(E, H, r=.30), .0062, osso='lowerarm_' + l); v2 = np.array([(.100, .03), (.165, .12), (.192, .27), (.152, .455), (.170, .27), (.142, .125)]); c.volume('luce', lambda p: (lambda q: np.maximum(poligono2(q[..., [2, 1]], v2), np.abs(q[..., 0]) - .0055))((p - o) @ M), *entro(E, H, r=.32), .0052, osso='lowerarm_' + l); c.volume('b', lambda p: unisci(*[cono((0, t, .1 - .02 * i), (0, t + .04, .135 - .02 * i), .009, .0005) for i, t in enumerate((.17, .21, .25))], k=0)((p - o) @ M), *entro(E, H, r=.3), .005, osso='lowerarm_' + l, fino=1)
        A = V(s * .205, 1.455, -.005); q = [A + V(-s * .07, .02, 0), A + V(s * .055, .050, -.01), A + V(s * .175, .115, -.045), A + V(s * .27, .215, -.10)]; c.volume('a', unisci(tubo(curva(q, 6), interpola([.075, .088, .050, .002], 19)), *[cono(A + V(s * x, .085, zz), A + V(s * (x + .03), .165, zz * 1.8), .018, .001) for x, zz in ((.02, .035), (.02, -.05), (.09, .0))], k=.006), A - .19, A + .31, .0072, osso='clavicle_' + l); c.volume('luce', toro(A + V(s * .08, .035, -.008), .076, .0075, (s * .9, .42, -.15)), A - .15, A + .2, .0060, osso='clavicle_' + l, fino=2)
    lati(lato)

# --- Re spettrale: la corona sul cappuccio vuoto -----------------------------------------------------------------------------------------
@pezzo('testa-re-spettrale', 'testa', (19000, 7000, 2200, 540))
def _(c):
    est = unisci(ellisse((0, 1.735, .010), (.130, .140, .138)), ellisse((0, 1.79, -.085), (.080, .075, .085)), capsula((0, 1.66, .0), (0, 1.50, -.01), .105, .135), k=.05); dentro = unisci(ellisse((0, 1.725, .045), (.100, .122, .125)), capsula((0, 1.66, .03), (0, 1.46, .02), .080, .085), k=.04); bocca = unisci(ellisse((0, 1.712, .18), (.082, .112, .11)), capsula((0, 1.64, .19), (0, 1.57, .19), .066, .030), k=.03)
    brandelli = lambda p: p[..., 1] - 1.462 - .020 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 9) - .014 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 23 + 1); h = togli(mosso(est, .005, 11, 4), interseca(dentro, lambda p: -p[..., 2] - .02, k=.01), bocca, brandelli, k=.007); vol(c, 'a', h, (-.2, 1.41, -.2), (.2, 1.9, .18), .0064)
    vol(c, 'scuro', ellisse((0, 1.715, .030), (.104, .122, .078)), (-.12, 1.58, -.06), (.12, 1.85, .13), .0085); vol(c, 'luce', due(gira(ellisse((.038, 1.735, .112), (.021, .0155, .012)), z=.35, intorno=(.038, 1.735, .112))), (-.07, 1.7, .09), (.07, 1.77, .135), .0042)
    vol(c, 'osso', unisci(due(capsula((.060, 1.690, .085), (.044, 1.632, .098), .0095, .0095)), due(capsula((.044, 1.632, .098), (.014, 1.612, .130), .0105, .0115)), capsula((-.014, 1.612, .130), (.014, 1.612, .130), .0125), due(capsula((.060, 1.700, .090), (.030, 1.682, .118), .0085, .0070)), ellisse((0, 1.676, .118), (.030, .014, .018)), k=.008), (-.09, 1.58, .05), (.09, 1.73, .16), .0046); den = [(s * x, 1.664, z) for s in (1, -1) for x, z in ((.006, .136), (.017, .133), (.027, .126))]; denti(c, den, l=.016, r=.0048, fino=2); denti(c, [(x, 1.626, z + .003) for x, _, z in den], False, .014, .0046, fino=2)
    C = V(0, 1.850, -.008); anello = lambda p: np.maximum(np.abs(lung((p - C)[..., [0, 2]] * V(1, .96)) - .116 - .18 * (p[..., 1] - C[1])) - .0075, np.abs(p[..., 1] - C[1]) - .030); vol(c, 'b', unisci(anello, toro(C - V(0, .028, 0), .112, .0095), toro(C + V(0, .030, 0), .122, .0085), k=.003), C - .16, C + .16, .0060)
    for i in range(11):
        a = i / 11 * 2 * math.pi; d = V(math.sin(a), 0, math.cos(a)); H = .30 if i == 0 else (.24 if i % 3 == 0 else .155 if i % 2 else .195); b = C + d * .120 + V(0, .025, 0); q = [b, b + d * .008 + V(0, H * .5, 0), b + d * .022 + V(0, H, 0)]; striscia(c, 'b', q, [.0145, .0105, .0010], .0055)
        if i % 2 == 0: o = C + d * .124; vol(c, 'luce', ellisse(o, (.0105, .0145, .0105)), o - .022, o + .022, .0044, fino=2)
@pezzo('boss-brandelli', 'libero', (9000, 3400, 900, 220), osso='pelvis', ossa=['pelvis'])
def _(c):
    """Lembi di nebbia che salgono dall'orlo della veste."""
    r = np.random.default_rng(11); ids = [catena(c, f'lembo{k}', 'pelvis', [(math.sin(a) * .26, .62, math.cos(a) * .22), (math.sin(a) * .38, .34, math.cos(a) * .33), (math.sin(a) * .46, .08, math.cos(a) * .42)], 'falda') for k, a in enumerate(np.arange(4) * math.pi / 2 + .785)]
    c.copri(np.where((Y < .55) & np.isin(DOM, [OSSA.index(b) for b in OSSA if b.split('_')[0] in ('calf', 'foot', 'ball')]), 1., 0.))
    for i in range(18):
        a = i / 18 * 2 * math.pi + r.uniform(-.1, .1); d = V(math.sin(a), 0, math.cos(a) * .9); t = V(math.cos(a), 0, -math.sin(a)); w = r.uniform(-.07, .07); y = r.uniform(.50, .70); q = curva([d * .25 + V(0, y, 0), d * .345 + V(0, y * .55, 0) + t * w, d * .45 + V(0, .10, 0) - t * w, d * .56 + V(0, r.uniform(.05, .20), 0), d * .60 + V(0, r.uniform(.2, .34), 0)], 6); R = interpola([.030, .062, .058, .034, .0010], len(q)); n = unit(d); P = []; W_ = R[:, None]
        for v, g in ((-1., 0), (-.5, .010), (0, .016), (.5, .010), (1., 0)): P.append(q + t * W_ * v + n * g)
        m = len(q); G = np.concatenate(P); u, v_ = np.meshgrid(np.arange(4), np.arange(m - 1), indexing='ij'); k = (u * m + v_).ravel(); tri = np.concatenate([np.stack([k, k + m, k + m + 1], 1), np.stack([k, k + m + 1, k + 1], 1)]); z = ids[int(((a - .785) / (math.pi / 2)) % 4 + .5) % 4]; W = np.zeros((len(G), len(c.extra['ossa']))); e = sm(.60, .34, G[:, 1]); W[:, 0] = 1 - e; g2 = sm(.34, .1, G[:, 1]); W[:, z[0]] = e * (1 - g2); W[:, z[1]] = e * g2; c.aggiungi('a' if i % 3 else 'luce', G, tri, pesi=W); c.fino.append(3 if i % 2 == 0 else 2)

# --- Colosso: cemento, ferro e una testa liscia ---------------------------------------------------------------------------------------------
@pezzo('testa-colosso', 'testa', (7000, 2700, 900, 300))
def _(c):
    f = togli(unisci(ellisse((0, 1.735, .018), (.090, .124, .102)), ellisse((0, 1.680, .035), (.066, .085, .078)), k=.03), due(ellisse((.040, 1.738, .155), (.030, .020, .050))), k=.022); vol(c, 'a', f, (-.12, 1.56, -.11), (.12, 1.88, .15), .0062); vol(c, 'b', interseca(gonfia(f, .0012), lambda p: np.abs(p[..., 0]) - .0016, lambda p: -p[..., 2] - .2), (-.02, 1.58, -.11), (.02, 1.88, .15), .0046, fino=1)
    P = [masso((math.sin(a) * .075, 1.515 + .02 * (i % 2), -.01 + math.cos(a) * .07), (.050, .046, .048), 60 + i, 18) for i, a in enumerate(np.arange(8) * math.pi / 4)]; gruppo_massi(c, 'b', P + [masso((0, 1.56, -.005), (.072, .05, .07), 70, 22)], None); cr = [V(.030, 1.90, .05), V(.046, 1.83, .11), V(.022, 1.79, .12), V(.040, 1.745, .12), V(.018, 1.70, .12), V(.030, 1.655, .11)]; vol(c, 'luce', interseca(tubo([tocca(f, (q[0], q[1], .5), (0, 0, -1)) for q in np.concatenate([np.linspace(cr[i], cr[i + 1], 5)[:-1] for i in range(len(cr) - 1)] + [[cr[-1]]])], .0050), lambda p: -p[..., 2], k=.001), (-.03, 1.6, 0), (.09, 1.9, .2), .0040, fino=3); cr2 = [V(.046, 1.83, .11), V(.066, 1.81, .1), V(.075, 1.775, .1)]; vol(c, 'luce', tubo([tocca(f, (q[0], q[1], .5), (0, 0, -1)) for q in curva(cr2, 4)], .0042), (.03, 1.74, 0), (.11, 1.86, .2), .0038, fino=2)
@pezzo('arma-colosso', tri=(24000, 9000, 2800, 760), morbido=True)
def _(c):
    """Spalle immense con i tondini di ferro, petto spaccato sul nucleo acceso, pugni come macigni."""
    r = np.random.default_rng(9); c.volume('luce', ellisse((0, 1.335, .030), (.215, .165, .145)), (-.25, 1.14, -.15), (.25, 1.53, .2), .013, osso='spine_03'); L, B_ = [], []
    for (x, y, rx, ry) in ((.090, 1.430, .105, .070), (.195, 1.345, .078, .090), (.068, 1.300, .074, .072), (.150, 1.220, .080, .062), (.0, 1.215, .062, .060), (.205, 1.455, .070, .060)):
        for s in ((1, -1) if x else (1,)): z = .030 + .150 * math.sqrt(max(.05, 1 - (x / .25) ** 2 - ((y - 1.335) / .2) ** 2)); (L if int(x * 1000) % 2 == 0 else B_).append(masso((s * x, y, z - .020), (rx * .96, ry * .96, .060), int(x * 999 + y * 77 + s * 3), 20, .010, .005, (-(y - 1.335) * 1.2, s * x * 3.4, 0))); (B_ if int(x * 1000) % 2 == 0 else L).append(masso((s * x, y, -.095), (rx * 1.05, ry * 1.05, .075), int(x * 777 + y * 55 + s * 5), 20, .010, .005))
    gruppo_massi(c, 'a', L, 'spine_03'); gruppo_massi(c, 'b', B_, 'spine_03')
    def lato(s, l):
        o = V(s * .330, 1.505, -.010); f = 'clavicle_' + l; gruppo_massi(c, 'a', [masso(o, (.185, .150, .175), 80 + s, 30, .014, .008), masso(o + V(s * .08, -.125, .03), (.115, .085, .120), 82 + s, 24, .011), masso(o + V(-s * .13, .05, .05), (.095, .080, .095), 84 + s, 22, .010)], f); gruppo_massi(c, 'b', [masso(o + V(s * .01, .155, -.01), (.180, .046, .160), 86 + s, 20, .012, .003, (.10, .3 * s, -.30 * s)), masso(o + V(-s * .06, -.06, -.14), (.11, .10, .07), 88 + s, 22, .010)], f); F = []
        for i in range(6): a = o + V(s * (-.10 + .045 * i), .13, r.uniform(-.10, .10)); u = V(s * r.uniform(-.1, .35), 1, r.uniform(-.35, .35)); h = r.uniform(.15, .25); F.append(tubo(curva([a - u * .03, a + u * h * .55, a + u * h * .85 + V(s * r.uniform(.0, .03), 0, 0), a + u * h + V(s * r.uniform(.03, .07), -.01, r.uniform(-.03, .03))], 5), .0105))
        c.volume('metallo', unisci(*F, k=0), o - V(.30, -.08, .26), o + V(.34, .48, .26), .0050, osso=f, fino=3)
        E, H = V(*J['lowerarm_' + l]), V(*J['hand_' + l]); e = unit(V(s, .1, .0)); gruppo_massi(c, 'a', [masso(E + (H - E) * .18 + e * .010, (.100, .100, .100), 90 + s, 24, .010), masso(E + (H - E) * .58 + e * .014, (.115, .112, .112), 92 + s, 26, .011)], 'lowerarm_' + l); gruppo_massi(c, 'b', [masso(H + unit(H - E) * .055, (.100, .098, .100), 94 + s, 26, .010), *[masso(H + unit(H - E) * .125 + V(s * (k * .9), .03 - abs(k) * .2, .035), (.036, .046, .044), 97 + i, 16, .006) for i, k in enumerate((-.066, -.022, .022, .066))]], 'hand_' + l); m = E + (H - E) * .38; c.volume('luce', toro(m, .088, .018, H - E), m - .13, m + .13, .009, osso='lowerarm_' + l)
        T, K = V(*J['thigh_' + l]), V(*J['calf_' + l]); gruppo_massi(c, 'a', [masso(T + (K - T) * .42 + V(s * .022, 0, .01), (.108, .150, .112), 104 + s, 26, .011)], 'thigh_' + l); A = V(*J['foot_' + l]); gruppo_massi(c, 'b', [masso(K + (A - K) * .45 + V(0, 0, .0), (.092, .150, .096), 108 + s, 26, .010)], 'calf_' + l)
    lati(lato)

# --- Mente Prima: il cervello -----------------------------------------------------------------------------------------------------------------
def cervello(C, R, seme=2, righe=9, r=.0215, onde=7.):
    """Due emisferi coperti di circonvoluzioni: file di pieghe che serpeggiano dalla fronte alla nuca."""
    C, R = V(*C), V(*R); g = np.random.default_rng(seme); fs = []; passo = 2.35 / righe
    for s in (1, -1):
        for j in range(righe):
            t = np.linspace(.16, math.pi - .16, 84); al = .14 + j * passo + passo * .50 * np.sin(t * onde * (1 + .10 * g.uniform(-1, 1)) + j * math.pi * .93 + g.uniform(-.3, .3)) * np.sin(t) + .05 * np.sin(t * 2.3 + g.uniform(0, 6)); q = np.stack([s * np.sin(t) * np.sin(al) * .955 + s * .055, np.sin(t) * np.cos(al), np.cos(t)], 1) * .93; fs.append(tubo(C + q * R, r * (.92 + .16 * np.sin(t * 9 + j)) * (.55 + .45 * np.sin(t) ** .5)))
    return unisci(due(ellisse(C + V(R[0] * .44, 0, 0), R * V(.42, .80, .83))), *fs, k=r * .22)
def occhio_solo(c, O, r, lo, hi, pal=True, p=.0052):
    vol(c, 'occhi', sfera(O, r), lo, hi, p * 1.1); vol(c, 'luce', interseca(sfera(O, r * 1.034), lambda q: lung((q - O)[..., :2]) - r * .52, lambda q: O[2] - q[..., 2]), lo, hi, p); vol(c, 'pupilla', interseca(sfera(O, r * 1.062), lambda q: lung((q - O)[..., :2]) - r * .235, lambda q: O[2] - q[..., 2]), lo, hi, p * .8)
    if pal: vol(c, 'b', togli(lambda q: np.abs(lung(q - O) - r * 1.13) - r * .11, lambda q: np.maximum(np.maximum((q - O)[..., 1] - r * (.52 - .5 * ((q - O)[..., 0] / r) ** 2), -(q - O)[..., 1] - r * (.66 - .5 * ((q - O)[..., 0] / r) ** 2)), O[2] - q[..., 2]), k=r * .05), lo, hi, p * 1.1)
@pezzo('testa-mente', 'testa', (32000, 11000, 2900, 640))
def _(c):
    C = V(0, 1.815, -.020); R = V(.215, .170, .205); O = V(0, 1.745, .150); g = cervello(C, R); cav = sfera(O, .100); vol(c, 'a', togli(unisci(g, ellisse((0, 1.67, -.07), (.13, .085, .115)), k=.02), cav, k=.014), (-.25, 1.56, -.26), (.25, 2.02, .22), .0066); occhio_solo(c, O, .092, O - .125, O + .125)
    vol(c, 'b', unisci(capsula((0, 1.50, -.02), (0, 1.70, -.04), .062, .078), *[tubo(curva([(math.sin(a) * .050, 1.47, -.02 + math.cos(a) * .045), (math.sin(a + .7) * .075, 1.57, -.03 + math.cos(a + .7) * .065), (math.sin(a + 1.3) * .095, 1.66, -.04 + math.cos(a + 1.3) * .08)], 5), .017) for a in np.arange(7) * .8976], k=.010), (-.14, 1.42, -.16), (.14, 1.74, .1), .0066); N = []
    for a in np.radians([62, 100, 140, 220, 260, 298]): d = V(math.sin(a), 0, math.cos(a)); q = [tocca(g, C + V(0, y, 0) + d * .45, -d, .002) for y in (-.05, .02, .085)] ; N.append(tubo(curva(q, 5), interpola([.0055, .0045, .0015], 11)))
    vol(c, 'c', unisci(*N, k=0), (-.25, 1.56, -.26), (.25, 2.02, .22), .0050, fino=1); vol(c, 'luce', gira(toro((0, 1.90, -.02), .285, .0065), x=.20, z=.06, intorno=(0, 1.90, -.02)), (-.32, 1.78, -.34), (.32, 2.02, .30), .0062)
@pezzo('testa-servo', 'testa', (10000, 3800, 1200, 360))
def _(c):
    C = V(0, 1.765, -.006); O = V(0, 1.725, .098); g = cervello(C, V(.128, .105, .125), 5, 7, .0165, 6.); vol(c, 'a', togli(unisci(g, ellisse((0, 1.67, -.03), (.080, .055, .075)), k=.015), sfera(O, .062), k=.010), (-.15, 1.58, -.16), (.15, 1.9, .14), .0058); occhio_solo(c, O, .0565, O - .08, O + .08, p=.0042)
    vol(c, 'b', unisci(capsula((0, 1.47, -.006), (0, 1.66, -.015), .046, .046), ellisse((0, 1.48, -.006), (.10, .042, .085)), *[toro((0, 1.50 + i * .026, -.009), .046, .009) for i in range(5)], k=.008), (-.13, 1.42, -.12), (.13, 1.7, .1), .0064)
@pezzo('corpo-nervi', tri=(26000, 9800, 3000, 800), morbido=True)
def _(c):
    """Fascio di nervi al posto del corpo: tronco intrecciato, due tentacoli per braccia e dieci che pendono."""
    c.extra['ossa'] = list(OSSA); tr = []
    for i in range(7): a0 = i * .8976; tr.append(tubo(curva([(math.sin(a0 + k * .75) * r_, 1.50 - k * .105, -.012 + math.cos(a0 + k * .75) * r_ * .85) for k, r_ in enumerate((.055, .085, .090, .078, .060, .050))], 5), interpola([.030, .036, .034, .030, .026, .020], 26)))
    c.volume('b', unisci(*tr, ellisse((0, 1.22, -.012), (.065, .26, .055)), k=.012), (-.16, .92, -.15), (.16, 1.54, .13), .0085)
    for s, l in ((1, 'l'), (-1, 'r')):
        S, E, H = V(*J['upperarm_' + l]), V(*J['lowerarm_' + l]), V(*J['hand_' + l]); F = H + unit(H - E) * .07; w = curva([(s * .03, 1.40, -.01), S + V(-s * .05, -.01, 0), S + (E - S) * .5, E, E + (H - E) * .5, H], 6); lo, hi = entro(w.min(0), w.max(0), r=.08); c.volume('a', unisci(tubo(w, interpola([.060, .056, .050, .044, .038, .034], len(w))), *[toro(w[i], .047 - .0005 * i, .006, w[i + 1] - w[i - 1]) for i in range(9, len(w) - 2, 3)], k=.010), lo, hi, .0080); V2 = []
        for d in (.0, 1.9, 3.8): q = [w[i] + (unit(np.cross(w[i + 1] - w[i], V(0, 0, 1))) * math.cos(d + i * .25) + V(0, 0, 1) * math.sin(d + i * .25)) * (.050 - .0006 * i) for i in range(4, len(w) - 2, 2)]; V2.append(tubo(np.array(q), .0085))
        c.volume('c', unisci(*V2, k=.003), lo, hi, .0068, fino=2); y = unit(H - E); x = unit(np.cross(y, V(0, 0, 1))); D = []
        for k in range(4): a = k * 1.5708 + .6; d = x * math.cos(a) + np.cross(x, y) * math.sin(a); D.append(tubo(curva([H - y * .01, H + y * .06 + d * .055, H + y * .14 + d * .060, H + y * .20 + d * .018], 5), interpola([.022, .016, .010, .0008], 16)))
        c.volume('a', unisci(*D, k=.008), H - .27, H + .27, .0062, osso='hand_' + l); c.volume('luce', sfera(H + y * .065, .026), H - .12, H + .12, .0065, osso='hand_' + l, fino=2)
    r = np.random.default_rng(6)
    for i in range(10):
        a = i / 10 * 2 * math.pi + .31; d = V(math.sin(a), 0, math.cos(a)); t = V(math.cos(a), 0, -math.sin(a)); lungo_ = r.uniform(.10, .38); w = r.uniform(-.06, .06); q = [d * .052 + V(0, 1.14, -.012), d * .115 + V(0, .92, -.01) + t * w, d * .185 + V(0, .66, -.01) - t * w, d * .25 + V(0, .42, 0) + t * w, d * .30 + V(0, lungo_, 0)]; ids = catena(c, f'nervo{i}x', 'spine_01', q[:4] if i % 2 == 0 else q[:3], 'nervo'); z = curva(q, 7); R = interpola([.036, .033, .026, .017, .0012], len(z)); k0 = len(c.parti); c.volume('a' if i % 2 == 0 else 'b', tubo(z, R), *entro(z.min(0), z.max(0), r=.05), .0076); g = unit(-d); c.volume('c', unisci(*[sfera(z[j] + g * R[j] * .85, R[j] * .38) for j in range(6, len(z) - 4, 2)], k=0), *entro(z.min(0), z.max(0), r=.05), .0062, fino=1); nodi = q[:4] if i % 2 == 0 else q[:3]
        for p in c.parti[k0:]: p['pesi'] = pesi_catena(p['P'], nodi, ids, OSSA.index('spine_01'), len(c.extra['ossa']))

# --- Tessitore: l'orologio -----------------------------------------------------------------------------------------------------------------------
@pezzo('testa-tessitore', 'testa', (19000, 7000, 2100, 520))
def _(c):
    O = V(0, 1.765, .025); R = .172; cil = lambda r_, z0, z1, t=.003: cilindro(O + V(0, 0, z0), O + V(0, 0, z1), r_, r_, t); lo, hi = O - V(.23, .23, .10), O + V(.23, .23, .10); dente = []
    for i in range(12): a = i * math.pi / 6; d = V(math.sin(a), math.cos(a), 0); o = O + d * (R + .014); dente.append(gira(scatola(o, (.020, .022, .021), .004), z=-a, intorno=o))
    vol(c, 'a', togli(unisci(cil(R, -.034, .038, .010), *dente, k=.003), cil(R - .018, .020, .08, .002), cil(R - .030, -.09, -.016, .002), k=.003), lo, hi, .0062); vol(c, 'b', cil(R - .016, -.010, .022, .002), lo, hi, .0078); vol(c, 'a', unisci(toro(O + V(0, 0, .024), R - .038, .0026, (0, 0, 1)), toro(O + V(0, 0, .024), .030, .0035, (0, 0, 1)), k=0), lo, hi, .0044, fino=2)
    T = []
    for i in range(12): a = i * math.pi / 6; d = V(math.sin(a), math.cos(a), 0); o = O + d * (R - .047) + V(0, 0, .0235); T.append(gira(scatola(o, (.0042, .0165 if i % 3 == 0 else .0095, .0032), .001), z=-a, intorno=o))
    def lancetta(a, L, w, z): d = V(math.sin(a), math.cos(a), 0); o = O + d * L * .42 + V(0, 0, z); return unisci(gira(scatola(o, (w, L * .58, .0030), .0015), z=-a, intorno=o), gira(scatola(O + d * L * .80 + V(0, 0, z), (w * 2.4, w * 2.4, .003), .001), z=-a + .785, intorno=O + d * L * .80 + V(0, 0, z)), k=.001)
    vol(c, 'scuro', unisci(*T, lancetta(-.95, .085, .0052, .032), lancetta(.75, .122, .0038, .038), k=0), lo, hi, .0036); vol(c, 'luce', ellisse(O + V(0, 0, .040), (.0185, .0185, .012)), O - V(.03, .03, -.02), O + V(.03, .03, .07), .0042)
    def ruota(o, r_, n, z): o = V(*o); return unisci(togli(cilindro(o - V(0, 0, z), o + V(0, 0, z), r_, r_, .002), *[cilindro(o + V(math.sin(b), math.cos(b), 0) * r_ * .55 - V(0, 0, .03), o + V(math.sin(b), math.cos(b), 0) * r_ * .55 + V(0, 0, .03), r_ * .20) for b in np.arange(5) * 1.2566], k=.001), *[gira(scatola(o + V(math.sin(b), math.cos(b), 0) * r_ * 1.04, (r_ * .09, r_ * .10, z), .001), z=-b, intorno=o + V(math.sin(b), math.cos(b), 0) * r_ * 1.04) for b in np.linspace(0, 2 * math.pi, n, endpoint=False)], k=.001)
    vol(c, 'metallo', unisci(ruota(O + V(-.045, .04, -.024), .070, 16, .006), ruota(O + V(.060, -.015, -.030), .052, 12, .005), ruota(O + V(-.030, -.072, -.027), .044, 11, .005), k=0), lo, hi, .0048, fino=2); vol(c, 'a', unisci(*[toro((0, 1.50 + i * .022, -.006 + i * .004), .040 - .002 * i, .0105) for i in range(5)], capsula((0, 1.46, -.006), (0, 1.60, .010), .030, .028), ellisse((0, 1.478, -.006), (.100, .032, .084)), k=.003), (-.13, 1.43, -.12), (.13, 1.63, .1), .0060)
    for s in (1, -1): q = [(s * .085, 1.915, .02), (s * .125, 1.985, .0), (s * .105, 2.055, -.03), (s * .060, 2.060, -.035), (s * .062, 2.020, -.02)]; striscia(c, 'a', q, [.0125, .0105, .0085, .0060, .0025], .0048, fino=2)
@pezzo('boss-clessidra', 'libero', (8000, 3000, 900, 260), osso='spine_03', ossa=['spine_03'])
def _(c):
    """Clessidra d'oro incastonata nel petto, con la sabbia accesa."""
    o = V(0, 1.330, .205); pr = [(.0, -.085), (.052, -.085), (.056, -.060), (.030, -.022), (.0095, .0), (.030, .022), (.056, .060), (.052, .085), (.0, .085)]; lo, hi = o - .14, o + .14; c.volume('b', togli(profilo(o, pr), profilo(o, [(max(0, a - .005), b * .97) for a, b in pr])), lo, hi, .0052, osso='spine_03'); c.volume('luce', unisci(profilo(o, [(.0, -.080), (.047, -.080), (.046, -.052), (.0, -.030)]), profilo(o, [(.0, .006), (.022, .024), (.036, .040), (.0, .046)]), capsula(o - V(0, .05, 0), o + V(0, .01, 0), .0028), k=0), lo, hi, .0048, osso='spine_03')
    c.volume('a', unisci(*[cilindro(o + V(0, y - .009, 0), o + V(0, y + .009, 0), .070, .070, .004) for y in (-.095, .095)], *[toro(o + V(0, y, 0), .066, .005) for y in (-.108, .108)], *[capsula(o + V(math.sin(a) * .062, -.09, math.cos(a) * .062), o + V(math.sin(a) * .062, .09, math.cos(a) * .062), .0062) for a in (1.5708, 3.1416, 4.7124)], toro(o, .018, .0055), k=.001), lo, hi, .0054, osso='spine_03'); c.volume('a', togli(ellisse((0, 1.33, .100), (.122, .150, .070)), ellisse(o, (.088, .118, .085)), k=.006), (-.15, 1.16, .0), (.15, 1.50, .19), .0070, osso='spine_03'); c.volume('scuro', ellisse((0, 1.33, .105), (.095, .125, .040)), (-.15, 1.17, .0), (.15, 1.49, .19), .0080, osso='spine_03')
@pezzo('boss-zampe-ragno', 'libero', (15000, 5600, 1600, 420), osso='spine_03', ossa=['spine_03'])
def _(c):
    """Sei zampe da ragno che escono dalla schiena e si piegano in avanti."""
    for s in (1, -1):
        for q in (((.05, 1.42, -.115), (.16, 1.60, -.25), (.50, 1.98, -.22), (.86, 1.70, .05), (1.00, 1.36, .24)), ((.05, 1.34, -.120), (.20, 1.40, -.29), (.66, 1.62, -.30), (.98, 1.14, -.08), (1.06, .72, .10)), ((.05, 1.25, -.110), (.18, 1.20, -.29), (.58, 1.28, -.38), (.84, .72, -.26), (.90, .22, -.12))): zampa(c, s, q, (.034, .034, .030, .021, .004), osso='spine_03')

# --- Pezzi d'armatura e di corpo per più boss -------------------------------------------------------------------------------------------------
@pezzo('boss-gambali', tri=(13000, 4800, 1500, 420), morbido=True)
def _(c):
    """Cosciali e schinieri pesanti, con le punte al ginocchio e le feritoie accese."""
    def lato(s, l):
        T, K, A = V(*J['thigh_' + l]), V(*J['calf_' + l]), V(*J['foot_' + l]); y = unit(T - K); O, M = terna(T + (K - T) * .50 + V(s * .018, 0, .006), V(0, 0, 1) - y * y[2], y); q = lambda f: locale(f, O, M); lo, hi = O - .26, O + .26
        c.volume('a', q(interseca(togli(scatola((0, .0, 0), (.094, .128, .104), .045), scatola((0, 0, 0), (.080, .3, .088), .04), k=.004), lambda p: -p[..., 0] * s - .060, k=.006)), lo, hi, .0072, osso='thigh_' + l); c.volume('b', q(interseca(togli(scatola((0, -.090, 0), (.101, .022, .111), .046), scatola((0, 0, 0), (.084, .3, .092), .04), k=.003), lambda p: -p[..., 0] * s - .060, k=.005)), lo, hi, .0066, osso='thigh_' + l)
        y = unit(K - A); O2, M2 = terna(K + (A - K) * .52 + V(0, 0, .004), V(0, 0, 1) - y * y[2], y); q2 = lambda f: locale(f, O2, M2); lo, hi = O2 - .34, O2 + .34; corpo_ = lambda p: np.maximum(scatola((0, 0, 0), (.094, .185, .100), .04)(p * V(1, 1, 1) / (1 - .16 * np.clip(p[..., 1:2] / .2, -1, 1))) , 0) * 0 + scatola((0, 0, 0), (.094, .185, .100), .04)(p / (1 - .16 * np.clip(p[..., 1:2] / .2, -1, 1)))
        c.volume('a', q2(togli(corpo_, capsula((0, -.3, -.005), (0, .3, -.005), .062, .074), *[scatola((0, v, .115), (.046, .0075, .03), .003) for v in (-.085, -.055, -.025)], k=.004)), lo, hi, .0076, osso='calf_' + l); c.volume('luce', q2(scatola((0, -.055, .088), (.050, .042, .006), .003)), lo, hi, .0078, osso='calf_' + l, fino=2); c.volume('b', q2(unisci(interseca(lambda p: np.abs(corpo_(p)) - .009, lambda p: np.abs(p[..., 1] + .172) - .020, k=.004), interseca(lambda p: np.abs(corpo_(p)) - .009, lambda p: np.abs(p[..., 1] - .165) - .016, k=.004), k=0)), lo, hi, .0072, osso='calf_' + l)
        k = K + V(0, .012, .062); c.volume('b', unisci(ellisse(k, (.064, .070, .040)), k=0), k - .1, k + .1, .0066, osso='calf_' + l); c.volume('scuro', unisci(cono(k + V(0, .01, .025), k + V(0, .07, .150), .027, .001), cono(k + V(s * .05, .0, .0), k + V(s * .135, .05, .02), .019, .001), k=0), k - .17, k + .21, .0062, osso='calf_' + l)
        F = V(*J['ball_' + l]); d = unit((F - A) * V(1, 0, 1)); O3, M3 = terna(V(A[0], .058, A[2]) + d * .070, d); q3 = lambda f: locale(f, O3, M3); c.volume('a', q3(unisci(interseca(ellisse((0, -.030, .035), (.078, .090, .150)), lambda p: -.056 - p[..., 1], k=.008), ellisse((0, .0, -.070), (.064, .075, .066)), k=.03)), O3 - .25, O3 + .25, .0078, osso='foot_' + l); c.volume('b', q3(unisci(*[interseca(ellisse((0, -.030, .035), (.083, .097, .157)), lambda p, z=z: np.abs(p[..., 2] - z) - .011, lambda p: -.050 - p[..., 1], k=.003) for z in (.045, .100)], k=0)), O3 - .25, O3 + .25, .0066, osso='foot_' + l, fino=2); c.copri(np.where(np.isin(DOM, [OSSA.index('foot_' + l), OSSA.index('ball_' + l)]), 1., 0.))
    lati(lato)
def costa(y, k=1.): return [(math.sin(a) * .5, y - .030 * (1 - math.cos(a)) * 0 - .055 * math.cos(a) * k, math.cos(a) * .5) for a in np.linspace(.20, 2.75, 15)]
@pezzo('boss-costole', tri=(8000, 3000, 900, 260), morbido=True)
def _(c):
    """Gabbia di costole che stringe il busto, con sterno e spina dorsale."""
    def pelle(x, y, z, fuori=.016):
        h = CORPO.ray_cast(Vector((x * 2, y, z * 2)), Vector(unit(V(-x, 0, -z)))); return V(*h[0]) + unit(V(x, 0, z)) * fuori if h[0] is not None else None
    fs, lo, hi = [], V(-.3, .98, -.22), V(.3, 1.50, .26)
    for i, y in enumerate((1.425, 1.370, 1.315, 1.260, 1.205, 1.150)):
        for s in (1, -1):
            q = [pelle(s * x, yy, z, .020) for x, yy, z in costa(y) if not (i == 0 and .9 < abs(x) * 2 < 1.01 and z > -.2)]; q = [V(s * min(abs(p[0]), .182 - .004 * i), p[1], p[2]) for p in q if p is not None and np.linalg.norm(p[[0, 2]]) < .30]; w = curva(q, 3); fs.append(tubo(w, interpola([.0095, .0125, .0125, .0105, .0085], len(w))))
    st = [pelle(0, y, .5, .022) for y in (1.44, 1.38, 1.32, 1.26, 1.20)]; c.volume('a', unisci(*fs, tubo(curva(st, 4), interpola([.021, .017, .016, .013, .005], 17)), k=.008), lo, hi, .0068, osso='spine_03', pesi=None); ve = [pelle(0, y, -.5, .020) for y in np.linspace(1.46, 1.02, 11)]; c.volume('b', unisci(*[ellisse(v, (.022, .016, .020)) for v in ve], *[cono(v, v + V(0, -.012, -.050), .013, .001) for v in ve], k=.005), lo, hi, .0066, fino=2)
@pezzo('boss-perizoma', 'libero', (7000, 2600, 800, 220), osso='pelvis', ossa=['pelvis'])
def _(c):
    """Cinturone con il teschio e due lembi lunghi, davanti e dietro."""
    import bmesh as _b
    def lembo(nome, z0, verso, col, larg, fondo, seme):
        q = [(0, .985, z0), (0, .80, z0 + verso * .045), (0, .62, z0 + verso * .060), (0, fondo, z0 + verso * .065)]; ids = catena(c, nome, 'pelvis', q, 'falda'); n, m = 15, 26; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, m), indexing='ij'); w = curva(q, 12); k = (v * (len(w) - 1)).astype(int); base = w[k]; L = larg * (1 + .25 * v); orlo = .045 * np.sin(u * 7 + seme) * v ** 6 + .03 * np.sin(u * 17 + seme) * v ** 9; P = np.stack([u * L, base[..., 1] - orlo, base[..., 2] + verso * (.012 * np.cos(u * 9 + seme) * (.3 + v) - .030 * u ** 2)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); t = np.concatenate([np.stack([a, a + m, a + m + 1], 1), np.stack([a, a + m + 1, a + 1], 1)]); t = t[:, ::-1] if verso < 0 else t
        nn = normali(P, t); g = len(P); P2 = np.concatenate([P + nn * .003, P - nn * .003]); T = np.concatenate([t, t[:, ::-1] + g]); W = pesi_catena(P2, q, ids, 0, 1 + 6); c.aggiungi(col, P2, T, pesi=W[:, :max(ids) + 1] if max(ids) + 1 <= W.shape[1] else W); c.fino.append(3); bd = tubo(np.stack([P.reshape(n, m, 3)[x] for x in (0,)][0]), .007); bd2 = tubo(P.reshape(n, m, 3)[-1], .007); k0 = len(c.parti); c.volume('b', unisci(bd, bd2, k=0), *entro(P.min(0), P.max(0), r=.03), .0062, fino=2); c.parti[k0]['pesi'] = pesi_catena(c.parti[k0]['P'], q, ids, 0, 7)
    lembo('lembo', .150, 1, 'a', .105, .34, 1); lembo('dietro', -.160, -1, 'a', .115, .30, 4)
    for p in c.parti: p['pesi'] = np.pad(p['pesi'], ((0, 0), (0, max(0, 7 - p['pesi'].shape[1]))))
    an = [V(math.sin(a) * .205, 1.000 + .012 * math.cos(a), -.004 + math.cos(a) * .162) for a in np.linspace(0, 2 * math.pi, 41)]; lo, hi = V(-.25, .92, -.22), V(.25, 1.08, .26); f = tubo(np.array(an), .018); k0 = len(c.parti); c.volume('scuro', lambda p: f(np.stack([p[..., 0], 1.0 + (p[..., 1] - 1.0) * .55, p[..., 2]], -1)), lo, hi, .0078)
    o = V(0, 1.005, .178); tes = togli(unisci(ellisse(o + V(0, .014, 0), (.046, .044, .034)), ellisse(o + V(0, -.026, .010), (.028, .026, .022)), k=.014), due(ellisse(o + V(.018, .006, .034), (.012, .011, .014))), ellisse(o + V(0, -.014, .036), (.005, .008, .01)), *[scatola(o + V(x, -.040, .034), (.0016, .012, .014), .001) for x in (-.014, -.005, .005, .014)], k=.003); c.volume('b', tes, lo, hi, .0046); c.volume('b', unisci(*[ellisse(V(math.sin(a) * .222, 1.0 + .012 * math.cos(a), -.004 + math.cos(a) * .180), (.016, .020, .014)) for a in (.55, 1.0, 1.5, 2.0, 2.6, -.55, -1.0, -1.5, -2.0, -2.6)], k=0), lo, hi, .0062, fino=2)
    for p in c.parti[k0:]: W = np.zeros((len(p['P']), 7)); W[:, 0] = 1; p['pesi'] = W
@pezzo('boss-coda-ombra', 'libero', (12000, 4500, 1300, 340), osso='pelvis', ossa=['pelvis'])
def _(c):
    """Sotto la vita niente gambe: un vortice d'ombra che si assottiglia e si arriccia."""
    q = [(0, 1.10, .0), (0, .86, .0), (0, .62, -.02), (.02, .40, -.07), (.05, .20, -.16), (.03, .09, -.28)]; w = curva(q, 9); R = interpola([.070, .168, .145, .098, .056, .004], len(w)); ids = catena(c, 'vortice', 'pelvis', q, 'nervo'); lo, hi = entro(w.min(0), w.max(0), r=.24); s = np.linspace(0, 1, len(w)); c.volume('a', lambda p: tubo(w, R)(p * V(1, 1, 1.0)) , lo, hi, .0105, fino=3); F, L = [], []
    for i in range(9):
        a0 = i * .698; z = [w[j] + V(math.sin(a0 + s[j] * 3.4), 0, math.cos(a0 + s[j] * 3.4)) * R[j] * V(1, 1, .96) * .98 for j in range(1, len(w), 2)]; z = np.array(z); (F if i % 3 else L).append(tubo(curva(z, 3), interpola([.010, .030, .034, .026, .016, .001], (len(z) - 1) * 3 + 1)) if i % 3 else tubo(curva(z, 3), interpola([.002, .0085, .010, .008, .005, .0005], (len(z) - 1) * 3 + 1)))
        if i % 3: L_ = z[len(z) * 2 // 3]; d = unit((L_ - w[len(w) * 2 // 3]) * V(1, 0, 1)); F.append(tubo(curva([L_, L_ + d * .07 + V(0, -.05, 0), L_ + d * .13 + V(0, -.03, 0), L_ + d * .15 + V(0, .04, 0)], 5), interpola([.022, .017, .009, .0008], 16)))
    c.volume('a', unisci(*F, k=.012), lo, hi, .0088, fino=3); c.volume('luce', unisci(*L, k=0), lo, hi, .0068, fino=2); an = [V(math.sin(a) * .190, 1.045 + .018 * math.cos(a), math.cos(a) * .150) for a in np.linspace(0, 2 * math.pi, 49)]; c.volume('b', unisci(tubo(np.array(an), .0125), tubo(np.array(an) - V(0, .030, 0), .0075), k=.002), V(-.24, .95, -.2), V(.24, 1.1, .2), .0062)
    for p in c.parti: p['pesi'] = pesi_catena(p['P'], q, ids, 0, len(c.extra['ossa']))
    c.copri(np.where(np.isin(DOM, [OSSA.index(b) for b in OSSA if b.split('_')[0] in ('thigh', 'calf', 'foot', 'ball')]) | (Y < .90) & (np.abs(X) < .2) & ~np.isin(DOM, [OSSA.index(b) for b in OSSA if b.split('_')[0] in ('lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')]), 1., 0.))
@pezzo('boss-ruote', tri=(6000, 2300, 700, 200), morbido=True)
def _(c):
    """Ruote dentate d'oro come spallacci."""
    def lato(s, l):
        A = V(s * .215, 1.485, -.004)
        for k, (d, r_, n_, sp, col) in enumerate((((s * .55, .82, .0), .135, 18, .014, 'a'), ((s * .80, .55, .05), .095, 14, .012, 'b'))):
            O, M = terna(A + V(*d) * (.012 + .030 * k) + V(s * .055, -.055, 0) * k, d, (0, 0, 1)); G = unisci(togli(cilindro((0, 0, -sp), (0, 0, sp), r_, r_, .003), *[cilindro((math.sin(b) * r_ * .58, math.cos(b) * r_ * .58, -.05), (math.sin(b) * r_ * .58, math.cos(b) * r_ * .58, .05), r_ * .21) for b in np.arange(6) * 1.0472], k=.002), *[gira(scatola((math.sin(b) * r_ * 1.05, math.cos(b) * r_ * 1.05, 0), (r_ * .085, r_ * .10, sp * .9), .002), z=-b, intorno=(math.sin(b) * r_ * 1.05, math.cos(b) * r_ * 1.05, 0)) for b in np.linspace(0, 2 * math.pi, n_, endpoint=False)], k=.001); c.volume(col, locale(G, O, M), O - .2, O + .2, .0062, osso='clavicle_' + l)
            if k == 1: c.volume('luce', locale(sfera((0, 0, sp), .022), O, M), O - .08, O + .08, .0056, osso='clavicle_' + l, fino=2)
    lati(lato)

# --- Le teste degli scagnozzi: parenti piccole di quella del loro capo ------------------------------------------------------------------------
@pezzo('testa-automa', 'testa', (9000, 3400, 1100, 340))
def _(c):
    """Secchio di ferro con una sola feritoia accesa, una cresta e due viti."""
    g = unisci(capsula((0, 1.595, .02), (0, 1.755, .02), .108, .102), ellisse((0, 1.79, .018), (.100, .075, .104)), k=.03); g = interseca(g, lambda p: np.abs(p[..., 0]) * .62 + (p[..., 2] - .02) * .78 - .096, lambda p: 1.555 - p[..., 1], k=.007); lo, hi = V(-.15, 1.53, -.13), V(.15, 1.90, .16)
    vol(c, 'a', togli(g, scatola((0, 1.735, .11), (.072, .0105, .08), .004), *[scatola((x, 1.635, .12), (.0042, .030, .08), .002) for x in (-.030, -.010, .010, .030)], k=.0025), lo, hi, .0056); vol(c, 'luce', interseca(gonfia(g, -.013), lambda p: .045 - p[..., 2], lambda p: np.abs(p[..., 1] - 1.68) - .09), lo, hi, .0075)
    vol(c, 'b', unisci(interseca(gonfia(g, .0075), lambda p: np.abs(p[..., 1] - 1.778) - .011, k=.003), interseca(gonfia(g, .0085), lambda p: np.abs(p[..., 1] - 1.572) - .014, k=.003), due(cilindro((.095, 1.735, .01), (.128, 1.735, .01), .026, .022)), k=.002), lo, hi, .0056); striscia(c, 'b', [(0, 1.850, .035), (0, 1.930, .01), (0, 2.005, -.05)], [.024, .015, .0012], .0052); vol(c, 'scuro', unisci(*[toro((0, 1.48 + i * .026, -.004), .062, .012) for i in range(4)], capsula((0, 1.45, -.004), (0, 1.60, .0), .058, .055), k=.003), (-.1, 1.42, -.1), (.1, 1.62, .1), .0066)
def cappuccio(c, col='a'):
    """Cappuccio a brandelli col vuoto dentro."""
    est = unisci(ellisse((0, 1.735, .005), (.124, .128, .132)), ellisse((0, 1.80, -.105), (.062, .058, .085)), capsula((0, 1.66, .0), (0, 1.50, -.01), .102, .132), k=.05); dentro = unisci(ellisse((0, 1.725, .040), (.096, .112, .120)), capsula((0, 1.66, .03), (0, 1.46, .02), .078, .083), k=.04); bocca = unisci(ellisse((0, 1.712, .17), (.078, .104, .105)), capsula((0, 1.64, .18), (0, 1.57, .18), .062, .030), k=.03)
    an = lambda p: np.arctan2(p[..., 0], p[..., 2]); h = togli(mosso(est, .005, 11, 7), interseca(dentro, lambda p: -p[..., 2] - .02, k=.01), bocca, lambda p: p[..., 1] - 1.460 - .022 * np.sin(an(p) * 8) - .012 * np.sin(an(p) * 21 + 1), k=.007); vol(c, col, h, (-.2, 1.41, -.22), (.2, 1.9, .18), .0064)
@pezzo('testa-ombra', 'testa', (8000, 3000, 950, 300))
def _(c):
    cappuccio(c); vol(c, 'scuro', ellisse((0, 1.712, .028), (.098, .112, .072)), (-.12, 1.58, -.06), (.12, 1.85, .13), .0085); lo, hi = (-.08, 1.66, .07), (.08, 1.82, .135)
    vol(c, 'luce', unisci(due(gira(ellisse((.036, 1.728, .104), (.022, .0105, .011)), z=.35, intorno=(.036, 1.728, .104))), ellisse((0, 1.775, .100), (.0085, .0185, .010)), k=0), lo, hi, .0042)
@pezzo('testa-spettro', 'testa', (13000, 4800, 1500, 420))
def _(c): cappuccio(c, 'b'); teschio(c)
@pezzo('testa-rettile', 'corpo', (12000, 4500, 1400, 380), morbido=True)
def _(c):
    c.extra['ossa'] = list(OSSA); serpe(c, 'collo', (0, 1.40, -.02), ((0, 1.53, -.045), (0, 1.66, -.045), (0, 1.76, .005)), (0, -.06, 1), .98, .05)
    for p in c.parti: p['pesi'] = np.pad(p['pesi'], ((0, 0), (0, len(c.extra['ossa']) - p['pesi'].shape[1])))
@pezzo('testa-ingranaggio', 'testa', (9000, 3400, 1100, 340))
def _(c):
    """Ruota dentata con un occhio di vetro al centro, e una più piccola dietro."""
    O = V(0, 1.755, .020); lo, hi = O - V(.20, .20, .09), O + V(.20, .20, .10)
    def ruota(o, r_, n, z, fori=6): o = V(*o); return unisci(togli(cilindro(o - V(0, 0, z), o + V(0, 0, z), r_, r_, .004), *[cilindro(o + V(math.sin(b), math.cos(b), 0) * r_ * .66 - V(0, 0, .09), o + V(math.sin(b), math.cos(b), 0) * r_ * .66 + V(0, 0, .09), r_ * .17) for b in np.arange(fori) * 2 * math.pi / fori], k=.002), *[gira(scatola(o + V(math.sin(b), math.cos(b), 0) * r_ * 1.08, (r_ * .115, r_ * .13, z * .92), .003), z=-b, intorno=o + V(math.sin(b), math.cos(b), 0) * r_ * 1.08) for b in np.linspace(0, 2 * math.pi, n, endpoint=False)], k=.002)
    vol(c, 'a', ruota(O, .135, 12, .024), lo, hi, .0058); vol(c, 'b', unisci(ruota(O + V(.06, .05, -.045), .095, 10, .012, 5), cilindro(O - V(0, 0, .065), O + V(0, 0, .0), .030, .030), toro(O + V(0, 0, .030), .052, .0105, (0, 0, 1)), k=.001), lo, hi, .0058); vol(c, 'luce', ellisse(O + V(0, 0, .026), (.047, .047, .026)), lo, hi, .0058); vol(c, 'pupilla', ellisse(O + V(0, 0, .046), (.015, .015, .0095)), lo, hi, .0036, fino=2)
    vol(c, 'a', unisci(*[toro((0, 1.50 + i * .024, -.006 + i * .003), .040 - .002 * i, .0110) for i in range(5)], capsula((0, 1.46, -.006), (0, 1.62, .010), .030, .028), ellisse((0, 1.478, -.006), (.095, .032, .080)), k=.003), (-.13, 1.43, -.12), (.13, 1.64, .1), .0060)
@pezzo('testa-zik', 'testa', (10000, 3800, 1200, 360))
def _(c):
    """Testa tonda da alieno buono: quattro occhi neri in fila, sorriso storto, antenne con la pallina."""
    f = unisci(ellisse((0, 1.765, .010), (.140, .122, .128)), ellisse((0, 1.680, .035), (.088, .062, .080)), capsula((0, 1.46, -.006), (0, 1.66, .0), .050, .046), k=.045); oc = [(.030, 1.775, .0305, 1.), (.092, 1.785, .0235, .8)]; f2 = togli(f, lambda p: np.maximum(np.maximum(np.abs(p[..., 1] - 1.664 - 2.2 * (p[..., 0] + .01) ** 2) - .0035, np.abs(p[..., 0]) - .045), .05 - p[..., 2]), k=.005); vol(c, 'a', f2, (-.17, 1.42, -.15), (.17, 1.90, .17), .0060)
    for s in (1, -1):
        for x, y, r, q in oc: o = tocca(f, (s * x, y, .5), (0, 0, -1)); n = unit(V(s * x * 3.2, .15, .25)); o = o - n * r * .30; vol(c, 'scuro', sfera(o, r), o - r * 1.3, o + r * 1.3, r * .17); vol(c, 'osso', sfera(o + unit(V(-s * .2 + .45, .55, .75)) * r * .93, r * .17), o - r * 1.3, o + r * 1.3, r * .09, fino=1); vol(c, 'b', interseca(guscio(sfera(o, r * 1.10), r * .12), lambda p, o=o: p[..., 1] * 0 + (o[1] + r * .25 - p[..., 1]), k=.002), o - r * 1.5, o + r * 1.5, r * .17)
        q = curva([(s * .045, 1.870, .01), (s * .075, 1.955, .025), (s * .100, 2.030, .01)], 6); striscia(c, 'a', q, interpola([.0095, .0065, .0055], len(q)), .0044); vol(c, 'luce', sfera(q[-1] + V(s * .004, .012, 0), .0185), q[-1] - .04, q[-1] + .05, .0050)

# --- Cose che girano intorno ai boss ------------------------------------------------------------------------------------------------------------
from oggetti import OGG, orbita, dr
def occhietto(i, r, o, t):
    k = (.046, .032, .038, .028)[i % 4]; z = unit(V(o[0], .1 * (-1) ** i, o[2])); M = terna((0, 0, 0), z)[1]; g = lambda f, e, p: superficie(locale(f, 0., M, k), (-k * e,) * 3, (k * e,) * 3, k * p)
    ciglia = [cono((math.sin(a) * .9, math.cos(a) * .75, .62), (math.sin(a) * 1.35, math.cos(a) * 1.2, 1.0), .07, .006) for a in np.linspace(-1.1, 1.1, 6)]; coda_ = tubo(curva([(0, 0, -.9), (.25, -.1, -1.6), (-.1, -.35, -2.3)], 5), interpola([.30, .18, .01], 11))
    return [('occhi', g(sfera((0, 0, 0), 1), 1.15, .11)), ('luce', g(interseca(sfera((0, 0, 0), 1.02), lambda p: lung(p[..., :2]) - .5, lambda p: -p[..., 2], k=.01), 1.15, .085)), ('pupilla', g(interseca(sfera((0, 0, 0), 1.04), lambda p: np.hypot(p[..., 0] / .32, p[..., 1]) * .6 - .25, lambda p: -p[..., 2], k=.01), 1.15, .07)), ('a', g(unisci(togli(lambda p: np.abs(lung(p) - 1.10) - .09, lambda p: np.maximum(np.abs(p[..., 1] - .05) - .62 + .35 * p[..., 0] ** 2, -p[..., 2]), k=.05), coda_, *ciglia, k=.04), 2.5, .10))]
orbita('occhi', 'ab', 7, (.60, .72), (.80, 1.42), (11000, 4200, 1200, 320))(dr(occhietto))
def pianeta(i, r, o, t):
    z = lambda f, k, p: superficie(f, (-k,) * 3, (k,) * 3, p); k = (.070, .048, .058, .036)[i]
    if i == 0: R = math.hypot(o[0], o[2]); return [('a', z(mosso(sfera((0, 0, 0), k), .003, 14, 2), .09, .0095)), ('luce', superficie(toro(V(-o[0], 0, -o[2]), R, .0065, (0, 1, 0)), V(-o[0] - R - .02, -.02, -o[2] - R - .02), V(-o[0] + R + .02, .02, -o[2] + R + .02), .0088))]
    if i == 2: return [('c', z(sfera((0, 0, 0), k), .075, .0085)), ('b', z(gira(scala(lambda p: toro((0, 0, 0), .095, .010, (0, 1, 0))(p * V(1, 2.2, 1)) * .5, 1, V(0, 0, 0)), x=.35, z=.3, intorno=(0, 0, 0)), .12, .0065))]
    return [('b' if i == 1 else 'scuro', z(mosso(sfera((0, 0, 0), k), .003, 20, i), .07, .0082))]
orbita('pianeti', 'abc', 4, (.66, .66), (1.02, 1.02), (9000, 3300, 1000, 280))(dr(pianeta))
for n in ('orbita-occhi', 'orbita-pianeti'): BOSS[n] = OGG[n][0]
if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in BOSS.items():
        if voglio and n not in voglio: continue
        f()
