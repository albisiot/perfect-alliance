"""Ornamenti di testa di Cinema 3.0 (D-110): ciò che rende non umano, o riconoscibile, un volto umano.

    blender -b --factory-startup -P scripts/personaggi/ornamenti.py -- [nomi…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teste import *
PEZZI = {}
def pezzo(f): PEZZI[f.__name__.replace('_', '-').strip('-')] = f; return f
O = lambda n, **k: Capo('orna-' + n, **k)
CR = V(0, 1.712, .040); RR = V(.079, .098, .101)
def _testa_vera():
    """Distanza dalla pelle vera della testa, su una griglia fitta: ogni ornamento ci si appoggia sopra."""
    lo, hi, h = V(-.13, 1.53, -.10), V(.13, 1.86, .22), .0065; n = np.ceil((hi - lo) / h).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1).reshape(-1, 3); d = np.empty(len(g))
    for i, q in enumerate(g): c, m, _, k = CORPO.find_nearest(Vector(q)); d[i] = k if (Vector(q) - c).dot(m) > 0 else -k
    d = d.reshape(n)
    def f(p):
        q = (np.asarray(p) - lo) / h; e = np.clip(q, 0, n - 1.001); i = e.astype(int); t = e - i; s = 0
        for a in range(8): b = [(a >> k) & 1 for k in range(3)]; s = s + d[i[..., 0] + b[0], i[..., 1] + b[1], i[..., 2] + b[2]] * np.prod([t[..., k] if b[k] else 1 - t[..., k] for k in range(3)], 0)
        return s + np.linalg.norm((q - e) * h, axis=-1)
    return f
cranio = _testa_vera()
def capo_(az, el, fuori=0.):
    """Punto e direzione sulla testa: azimut (0 davanti, + a sinistra del personaggio) ed elevazione in gradi."""
    a, e = math.radians(az), math.radians(el); d = V(math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)); h = CORPO.ray_cast(Vector(CR + d * .5), Vector(-d)); q = np.array(h[0]) if h[0] is not None else CR + d * RR; n = unit(d / RR); return q + n * fuori, n
def sul_viso(x, y, fuori=0.):
    """Punto del volto visto di fronte."""
    h = CORPO.ray_cast(Vector((x, y, .5)), Vector((0, 0, -1)))
    if h[0] is None: q, n = capo_(90 * np.sign(x), math.degrees(math.asin(np.clip((y - CR[1]) / RR[1], -.9, .9)))); return q + n * fuori
    return np.array(h[0]) + np.array(h[1]) * fuori
def striscia(c, col, punti, raggi, passo=.0046, fino=3, **k): q = curva(punti, 6); t = tubo(q, interpola(raggi, len(q))); c.volume(col, t, np.min(q, 0) - max(raggi) * 1.4, np.max(q, 0) + max(raggi) * 1.4, passo, fino=fino, **k)
def chioma(c, punti, dove):
    """Ossa mobili: `dove`(P) da 0 a 1 dice quanto un punto le segue."""
    c.extra['catene'] = [{'name': f'orna{i + 1}', 'parent': 'Head' if i == 0 else f'orna{i}', 'at': list(q), 'kind': 'capelli'} for i, q in enumerate(punti[:-1])]; c.extra['ossa'] = ['head'] + [f'orna{i + 1}' for i in range(len(punti) - 1)]; y = np.array([q[1] for q in punti])
    for q in c.parti:
        P = q['P']; k = dove(P); W = np.zeros((len(P), len(punti))); u = np.clip(np.interp(-P[:, 1], -y, np.arange(len(y))), 0, len(y) - 1.001); i = u.astype(int); f = u - i; W[np.arange(len(P)), np.minimum(i + 1, len(y) - 1)] += k * np.where(i + 1 < len(y), 1 - .5 * f, 1); W[np.arange(len(P)), i] += k * .5 * f * (i > 0); W[:, 0] += np.maximum(0, 1 - W.sum(1)); q['pesi'] = W
@pezzo
def tentacoli():
    """Capigliatura di tentacoli di polpo, con le ventose e le punte arricciate."""
    c = O('tentacoli', ricco=1); r = np.random.default_rng(2); vs = []; c.volume('a', gonfia(interseca(cranio, lambda p: 1.735 - p[..., 1] - .5 * np.maximum(.02 - p[..., 2], 0) + .2 * np.maximum(p[..., 2] - .06, 0), k=.01), .012), (-.13, 1.6, -.11), (.13, 1.86, .18), .006)
    for i, az in enumerate([38, 72, 104, 136, 166, -166, -136, -104, -72, -38, 150, -150, 20, -20]):
        el = 34 if i < 10 else 62; p, n = capo_(az, el, .002); L = r.uniform(.24, .36); d = unit(n * V(1, .2, 1)); g = V(*capo_(az, 0)[1]) * V(1, 0, 1); a = r.uniform(-.5, .5); fine = p + d * .075 + V(0, -L, 0) + g * .02; ric = [fine + V(0, -.02, 0) + g * (.045 + .0) , fine + V(0, .025, 0) + g * .075, fine + V(0, .035, 0) + g * .045]
        punti = [p, p + n * .035 + V(0, .012, 0), p + d * .085 + V(0, -L * .28, 0), p + d * .070 + V(a * .03, -L * .65, 0), *([fine] + ric)]
        if abs(az) < 80 or i % 3 == 0:  # davanti e qua e là si alzano e si arricciano in fuori, così il viso resta libero
            s = 1 if az > 0 else -1; u = unit(V(s * (.9 if abs(az) < 80 else .6), 0, math.cos(math.radians(az)) * .5)); h = r.uniform(.05, .10); punti = [p, p + n * .030 + V(0, .030, 0), p + u * .065 + V(0, h, 0), p + u * .130 + V(0, h * .75, 0), p + u * .165 + V(0, h * .05, 0), p + u * .145 + V(0, -.045, 0), p + u * .110 + V(0, -.030, 0), p + u * .118 + V(0, -.004, 0)]; g = V(0, -1, 0) * .6 + u * .4
        rg = [.022, .024, .021, .0165, .012, .009, .0065, .003]; striscia(c, 'a', punti, rg, .0058); q = curva(punti, 6); rr = interpola(rg, len(q)); vs += [sfera(q[j] + g * rr[j] * .9, rr[j] * .34) for j in range(8, len(q) - 4, 2)]
    c.volume('b', unisci(*vs, k=0), (-.28, 1.2, -.22), (.28, 1.86, .28), .0062, fino=1); chioma(c, [(0, 1.70, .0), (0, 1.60, -.02), (0, 1.48, -.03), (0, 1.36, -.03)], lambda P: sm(1.70, 1.58, P[:, 1])); return c
@pezzo
def medusa():
    """Ombrello di medusa sopra i capelli, con il bordo a balze e filamenti lunghi."""
    c = O('medusa', ricco=1); a = lambda p: np.arctan2(p[..., 0], p[..., 2] - .02); cup = lambda p: lung((p - V(0, 1.765, .02)) / V(.19, .135, .19)) * .15 - .15 - .004 * np.cos(a(p) * 12) * np.clip((1.83 - p[..., 1]) / .08, 0, 1); c.volume('a', np_max(lambda p: np.abs(cup(p)) - .0055, lambda p: 1.752 + .008 * np.cos(a(p) * 12) - p[..., 1]), (-.24, 1.72, -.24), (.24, 1.94, .26), .0075); r = np.random.default_rng(4); c.volume('b', lambda p: np.hypot(lung(p[..., [0, 2]] - V(0, .02)) - .186, p[..., 1] - 1.752 - .008 * np.cos(a(p) * 12)) - .009, (-.24, 1.72, -.24), (.24, 1.80, .26), .0062)
    for i in range(15): A = i / 15 * 6.283 + .2; x = V(math.sin(A), 0, math.cos(A)); L = r.uniform(.22, .42) if abs(A - 0) > .9 and abs(A - 6.28) > .9 else r.uniform(.05, .09); q = [V(0, 1.752, .02) + x * .17, V(0, 1.752 - L * .35, .02) + x * .185 + r.normal(size=3) * .012, V(0, 1.752 - L * .7, .02) + x * .165 + r.normal(size=3) * .014, V(0, 1.752 - L, .02) + x * .18]; striscia(c, 'c', q, [.0055, .007, .005, .002], .0048, 2)
    chioma(c, [(0, 1.74, .0), (0, 1.64, -.01), (0, 1.52, -.02), (0, 1.40, -.02)], lambda P: sm(1.74, 1.62, P[:, 1])); return c
def np_max(*f): return lambda p: np.maximum.reduce([g(p) for g in f])
def paio(c, col, punti, raggi, **k):
    for s in (1, -1): striscia(c, col, [V(s * p[0], p[1], p[2]) for p in punti], raggi, **k)
def anelli(c, col, punti, raggi, ogni=3, sp=.12):
    """Cerchi in rilievo lungo un corno."""
    for s in (1, -1):
        q = curva([V(s * p[0], p[1], p[2]) for p in punti], 6); r = interpola(raggi, len(q)); T = unit(np.gradient(q, axis=0)); fs = [toro(q[i], r[i] * .98, r[i] * sp, T[i]) for i in range(2, len(q) - 4, ogni)]; c.volume(col, unisci(*fs, k=0), q.min(0) - .04, q.max(0) + .04, .0046, fino=2)
@pezzo
def corna(): c = O('corna'); P = [(.045, 1.775, .055), (.078, 1.845, .035), (.100, 1.925, .0), (.088, 1.995, -.01)]; R = [.019, .0165, .0105, .0015]; paio(c, 'a', P, R); anelli(c, 'a', P, R, 3); return c
@pezzo
def corna_montone(): c = O('corna-montone'); P = [(.052, 1.772, .045), (.105, 1.815, .005), (.148, 1.768, -.045), (.150, 1.690, -.030), (.132, 1.648, .035), (.128, 1.672, .090), (.145, 1.712, .100)]; R = [.027, .0275, .0235, .0185, .0135, .0075, .002]; paio(c, 'a', P, R); anelli(c, 'a', P, R, 2, .13); return c
@pezzo
def corna_toro(): c = O('corna-toro'); P = [(.060, 1.77, .040), (.130, 1.785, .030), (.178, 1.835, .045), (.172, 1.905, .070)]; R = [.024, .0205, .0135, .0018]; paio(c, 'a', P, R); paio(c, 'b', P[:2], [.0265, .022]); return c
@pezzo
def cornetti(): c = O('cornetti'); paio(c, 'a', [(.040, 1.772, .095), (.047, 1.805, .103), (.048, 1.838, .098)], [.0125, .0095, .0015]); return c
@pezzo
def palchi():
    """Corna ramificate da cervo."""
    c = O('palchi'); m = [(.045, 1.785, .035), (.085, 1.860, .005), (.150, 1.925, -.030), (.165, 2.015, -.005), (.140, 2.100, .035)]; paio(c, 'a', m, [.0145, .0125, .0105, .0085, .002]); [paio(c, 'a', p, [.009, .007, .0015]) for p in ([(.080, 1.850, .008), (.085, 1.890, .060), (.075, 1.945, .090)], [(.140, 1.915, -.025), (.200, 1.950, .0), (.235, 2.010, .030)], [(.160, 1.975, -.018), (.120, 2.030, -.030), (.095, 2.085, -.010)], [(.165, 2.030, .0), (.205, 2.075, .010), (.215, 2.130, .030)])]; return c
@pezzo
def antenne(): c = O('antenne'); paio(c, 'a', [(.030, 1.795, .085), (.050, 1.870, .100), (.085, 1.935, .085), (.120, 1.965, .100)], [.0055, .0042, .0036, .0034], fino=2); [c.volume('b', sfera((s * .120, 1.967, .100), .0135), (s * .12 - .02, 1.94, .07), (s * .12 + .02, 1.99, .13), .004) for s in (1, -1)]; return c
@pezzo
def antenne_piumate():
    c = O('antenne-piumate'); m = [(.028, 1.79, .088), (.062, 1.865, .090), (.115, 1.920, .060), (.165, 1.935, .015)]; paio(c, 'a', m, [.005, .0045, .0038, .002]); q = curva([V(*p) for p in m], 6)
    for s in (1, -1): c.volume('b', unisci(*[tubo([V(s * p[0], p[1], p[2]), V(s * p[0], p[1], p[2]) + V(-s * .012, .028 * k, .022 * k), V(s * p[0], p[1], p[2]) + V(-s * .004, .046 * k, .052 * k)], [.0032, .0026, .001]) for i, p in enumerate(q[3:]) for k in [math.sin((i + 2) / 18 * 3.1) * 1.1] + []] + [tubo([V(s * p[0], p[1], p[2]), V(s * p[0], p[1], p[2]) + V(s * .012, -.012 * k, .030 * k)], [.0032, .001]) for i, p in enumerate(q[3:]) for k in [math.sin((i + 2) / 18 * 3.1)]], k=0), (min(0, s * .22), 1.77, -.04), (max(0, s * .22), 2.0, .17), .0042, fino=2)
    return c
def pinna(c, s, o, raggi, lame, alza, col=('a', 'b'), sp=.0035, curva_=.35):
    """Ventaglio di raggi con la membrana in mezzo; `lame`: angoli in gradi nel piano, da davanti a dietro."""
    PP, TT, k = [], [], 0; A = np.radians(np.linspace(lame[0], lame[1], 8 * (len(raggi) - 1) + 1)); R = np.interp(np.linspace(0, len(raggi) - 1, len(A)), np.arange(len(raggi)), raggi); on = np.abs(np.sin(np.linspace(0, (len(raggi) - 1) * math.pi, len(A)))); R = R * (1 - .17 * on); t = np.linspace(.1, 1, 9); e1, e2, e3 = V(0, 1, 0), V(0, 0, -1), V(s, 0, 0); o = V(*o)
    G = np.stack([o + np.outer(t * ri, math.sin(a) * e1 + math.cos(a) * e2) + np.outer(t * ri * alza + curva_ * (t * ri) ** 2 + (.5 - q) * .008, e3) for a, ri, q in zip(A, R, on)]); n, m = G.shape[:2]; i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); tri = np.concatenate([np.stack([a, a + m, a + m + 1], 1), np.stack([a, a + m + 1, a + 1], 1)]); c.aggiungi(col[1], G.reshape(-1, 3), tri if s > 0 else tri[:, ::-1]); c.fino.append(3); q = [tubo(G[x * 8], interpola([.0055, .0042, .0016], 9)) for x in range(len(raggi))]; c.volume(col[0], unisci(*q, k=.002), G.reshape(-1, 3).min(0) - .012, G.reshape(-1, 3).max(0) + .012, .0038, fino=2)
@pezzo
def pinne(): c = O('pinne'); [pinna(c, s, (s * .068, 1.690, .030), [.075, .105, .120, .110, .085], (78, -62), .55) for s in (1, -1)]; return c
@pezzo
def pinna_dorsale():
    """Cresta di raggi e membrana dalla fronte alla nuca."""
    c = O('pinna-dorsale'); N = 9; el = np.radians(np.linspace(38, 205, N * 6 + 1)); q = np.stack([np.zeros(len(el)), CR[1] + np.sin(el) * RR[1] * .97, CR[2] + np.cos(el) * RR[2] * .97], 1); d = np.stack([np.zeros(len(el)), np.sin(el) + .15, np.cos(el) - .35], 1); d = unit(d); u = np.linspace(0, 1, len(el)); H = (.020 + .058 * np.sin(u ** .7 * math.pi) * sm(-.05, .35, u)) * (1 - .2 * np.abs(np.sin(u * N * math.pi))); t = np.linspace(0, 1, 7); on = np.sin(u * N * math.pi) * .004; G = q[:, None] + d[:, None] * (H[:, None] * t[None])[..., None] + V(1, 0, 0) * (on[:, None] * t[None])[..., None]; n, m = G.shape[:2]; i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); c.aggiungi('b', G.reshape(-1, 3), np.concatenate([np.stack([a, a + m, a + m + 1], 1), np.stack([a, a + m + 1, a + 1], 1)])); c.fino.append(3); c.volume('a', unisci(*[tubo(G[k * 6], interpola([.0075, .005, .0015], 7)) for k in range(N + 1)], tubo(q[::3], .0075), k=.004), G.reshape(-1, 3).min(0) - .014, G.reshape(-1, 3).max(0) + .014, .0042, fino=3); return c
@pezzo
def orecchie_lunghe(): c = O('orecchie-lunghe'); orecchio(c, .060, 1.765, .012, .185, .036, .30, .15, 'a', 'b', .8, .2); return c
@pezzo
def orecchie_feline(): c = O('orecchie-feline'); orecchio(c, .050, 1.785, .035, .078, .038, .28, .05, 'a', 'b', giro=.2); return c
@pezzo
def orecchie_tonde():
    c = O('orecchie-tonde')
    for s in (1, -1): o = V(s * .070, 1.805, .020); c.volume('a', togli(ellisse(o, (.033, .035, .016)), ellisse(o + V(0, 0, .013), (.023, .025, .010)), k=.004), o - .05, o + .05, .0042); c.volume('b', ellisse(o + V(0, 0, .002), (.023, .025, .006)), o - .05, o + .05, .0042, fino=2)
    return c
@pezzo
def orecchie_elfo():
    c = O('orecchie-elfo'); P = [(.070, 1.672, .034), (.086, 1.687, .022), (.104, 1.711, .002), (.120, 1.738, -.019)]
    for s in (1, -1): f = lambda p: tubo(curva([V(s * x, y, z) for x, y, z in P], 5), interpola([.0105, .0150, .0098, .0015], 16))((p - 0)); c.volume('a', togli(f, tubo(curva([V(s * x + s * .004, y + .002, z + .010) for x, y, z in P], 5), interpola([.006, .0098, .0058, .001], 16)), k=.003), (min(0, s * .16), 1.64, -.06), (max(0, s * .16), 1.78, .07), .0036)
    return c
def chioma_foglie(nome, quanti, lunga, largo, semi, cols, su, spess=.13, K=6, punta=3, giu=.3, scende=1.69, seme=1, curva_=.9):
    c = O(nome, ricco=1); P, t = superficie(gonfia(cranio, .002), (-.1, 1.58, -.1), (.1, 1.85, .19), .009); n = normali(P, t); m = (P[:, 1] > 1.765 + .0 * P[:, 2]) | ((P[:, 2] < .045) & (P[:, 1] > scende)); r = np.random.default_rng(seme)
    for col, q in zip(cols, quanti): ciuffi(c, col, P[m], n[m], q, lunga, largo, r, da_corpo=False, giu=giu, verso=su, spess=spess, K=K, punta=punta, sparso=.45, curva_=curva_, fino=3)
    return c
@pezzo
def foglie(): return chioma_foglie('foglie', (150, 90, 50), (.06, .11), .050, 0, 'abc', lambda p: V(0, .35, -.3))
@pezzo
def erba(): return chioma_foglie('erba', (260, 130), (.12, .22), .013, 0, 'ab', lambda p: V(0, 1.3, -.2), spess=.25, K=7, punta=2, giu=.0, curva_=1.5, seme=2)
@pezzo
def aculei(): return chioma_foglie('aculei', (190, 60), (.10, .19), .016, 0, 'ab', lambda p: V(0, .7, -.9), spess=.8, K=4, punta=1.5, giu=.0, curva_=.1, seme=3)
@pezzo
def piume(): return chioma_foglie('piume', (170, 90), (.07, .14), .034, 0, 'ab', lambda p: V(0, .5, -1.1), spess=.2, K=5, punta=4, giu=.1, curva_=.6, seme=4)
@pezzo
def funghi():
    """Cappello di fungo grande al posto dei capelli, con altri piccoli ai lati."""
    c = O('funghi', ricco=1); cap = lambda o, R, h: unisci(interseca(ellisse(o, (R, h, R)), lambda p: o[1] - .012 * 1 - p[..., 1], k=.012), k=0); r = np.random.default_rng(3); o = V(0, 1.768, .02); c.volume('a', mosso(cap(o, .185, .115), .004, 7, 2), (-.22, 1.73, -.2), (.22, 1.92, .24), .0105); c.volume('b', lambda p: np.maximum(np.abs(p[..., 1] - 1.757) - .009 * (1 + .5 * np.cos(np.arctan2(p[..., 0], p[..., 2] - .02) * 24)), lung(p[..., [0, 2]] - V(0, .02)) - .172), (-.2, 1.73, -.17), (.2, 1.78, .21), .0095, fino=2); pk = [o + V(math.sin(a) * math.cos(e) * .183, math.sin(e) * .113, math.cos(a) * math.cos(e) * .183) for a, e in zip(r.random(15) * 6.28, r.uniform(.25, 1.4, 15))]; c.volume('c', unisci(*[ellisse(q, (x, x * .55, x)) for q, x in zip(pk, r.uniform(.010, .024, 15))], k=0), (-.22, 1.76, -.2), (.22, 1.92, .24), .0070, fino=3)
    for x, y, z, R in ((.10, 1.70, -.045, .042), (-.105, 1.72, -.03, .036), (.085, 1.655, -.055, .028), (-.07, 1.66, -.07, .032)): q = V(x, y, z); c.volume('a', cap(q, R, R * .7), q - R * 1.2, q + R * 1.2, .0062); c.volume('b', capsula(q, q * V(.55, 1, .6) + V(0, -.028, .0), .008, .010), q - .07, q + .07, .006, fino=2)
    return c
@pezzo
def colate():
    """Cera o calcare che scende dalla testa in fili spessi."""
    c = O('colate'); r = np.random.default_rng(5); fs = [gonfia(interseca(cranio, lambda p: 1.755 - p[..., 1] + .15 * np.maximum(p[..., 2] - .05, 0), k=.01), .011)]
    for az in list(range(50, 311, 17)) + [22, -24, 5]: L = r.uniform(.05, .15) * (1 if 40 < az < 320 else .35); q = [capo_(az, e, .006)[0] for e in (45, 22, 0)]; q.append(q[-1] + V(0, -L * .6, 0) - V(*capo_(az, 0)[1]) * .004); q.append(q[-1] + V(0, -L * .4, 0)); n = 3 if L < .055 else 5; fs.append(tubo(curva(q[:n], 4), interpola([.010, .0085, .0075, .0085][:n], len(curva(q[:n], 4)))))
    c.volume('a', unisci(*fs, k=.014), (-.13, 1.46, -.13), (.13, 1.86, .19), .0054); c.volume('b', unisci(*[tubo([capo_(a, e, .004)[0], capo_(a, e, .004)[0] + V(0, l, 0)], [.014, .003]) for a, e, l in ((0, 78, .07), (70, 62, .05), (-80, 60, .055), (160, 60, .06), (-150, 55, .045))], k=.004), (-.12, 1.75, -.12), (.12, 1.92, .18), .005); return c
@pezzo
def cardo():
    """Fiore di cardo in cima: calice spinoso e corolla a pennello."""
    c = O('cardo', ricco=1); o = V(0, 1.80, .01); r = np.random.default_rng(6); c.volume('b', ellisse(o, (.072, .060, .072)), o - .09, o + .09, .0055); P, t = superficie(ellisse(o, (.072, .060, .072)), o - .09, o + .09, .011); n = normali(P, t); ciuffi(c, 'b', P, n, 130, (.022, .036), .015, r, da_corpo=False, giu=-.5, spess=.4, K=4, punta=2, sparso=.15); m = P[:, 1] > o[1] + .035; ciuffi(c, 'a', P[m], n[m] * .35 + V(0, .8, 0), 200, (.10, .15), .010, r, da_corpo=False, giu=-.2, verso=lambda p: (p - o) * V(7, 0, 7), spess=.5, K=5, punta=5, sparso=.1, fino=3); return c
@pezzo
def quadrante():
    """Astrolabio d'ottone intorno al capo: arco graduato, lancetta e stelle."""
    c = O('quadrante'); C = V(0, 1.735, -.06); asse = (0, 0, 1); c.volume('a', unisci(toro(C, .185, .0065, asse), toro(C, .150, .0035, asse), *[capsula(C + V(math.cos(a), math.sin(a), 0) * .150, C + V(math.cos(a), math.sin(a), 0) * (.185 if i % 3 else .205), .003 if i % 3 else .0048) for i, a in enumerate(np.linspace(0, 2 * math.pi, 37)[:-1])], k=.001), C - V(.22, .22, .02), C + V(.22, .22, .02), .0046); a = 1.05; c.volume('b', unisci(tubo([C + V(0, 0, .0), C + V(math.cos(a), math.sin(a), 0) * .172], [.006, .002]), toro(C, .018, .005, asse), *[sfera(C + V(math.cos(x), math.sin(x), 0) * .168, .0085) for x in (.3, 1.9, 2.7, 4.0, 5.2)], k=0), C - V(.22, .22, .03), C + V(.22, .22, .03), .0042, fino=2); return c
@pezzo
def placche_ossee():
    """Creste d'osso su fronte, sopracciglia, zigomi e mascella."""
    c = O('placche-ossee'); S = sul_viso; fr = [tubo([capo_(a * s, e, k)[0] for e, k in zip((28, 42, 58, 76, 92), (.001, .005, .008, .008, .002))], [.006, .0105, .0125, .010, .004]) for s in (1, -1) for a in (9, 30)] + [tubo([capo_(a * s, e, .003)[0] for e in (26, 42, 60)], [.006, .0105, .004]) for s in (1, -1) for a in (54, 78)]; c.volume('a', unisci(*fr, k=.005), (-.13, 1.68, -.08), (.13, 1.88, .2), .0046); so = [tubo([S(s * .010, 1.712, .004), S(s * .030, 1.716, .007), S(s * .052, 1.708, .006), S(s * .064, 1.694, .003)], [.0055, .0085, .0075, .003]) for s in (1, -1)]; zi = [tubo([S(s * .030, 1.655, .001), S(s * .050, 1.664, .004), capo_(s * 62, -22, .003)[0], capo_(s * 80, -16, .002)[0]], [.003, .0075, .0075, .003]) for s in (1, -1)]; ma = [tubo([S(s * .010, 1.583, .003), S(s * .030, 1.590, .003), capo_(s * 55, -48, .003)[0], capo_(s * 75, -40, .002)[0]], [.006, .0075, .008, .003]) for s in (1, -1)]; c.volume('a', unisci(*so, *zi, *ma, k=.003), (-.12, 1.55, .0), (.12, 1.74, .2), .0040); c.volume('a', unisci(*[cono(S(s * x, 1.588, 0), S(s * x, 1.588, 0) + V(s * x * .15, -.026, .010), .0065) for s in (1, -1) for x in (.012, .030)], k=0), (-.07, 1.53, .07), (.07, 1.62, .2), .0036, fino=2); return c
@pezzo
def carapace():
    """Cresta a lamine sovrapposte che sale dalla fronte e si allunga sulla nuca."""
    c = O('carapace')
    for i, (e, w, h, sol) in enumerate([(165, .070, .085, .012), (138, .086, .105, .020), (110, .092, .110, .024), (84, .086, .095, .020), (58, .072, .072, .012), (36, .052, .050, .005)]):
        o, n = capo_(0, e) if e <= 90 else capo_(180, 180 - e); ind = unit(np.cross(V(1, 0, 0), n)); ind = ind if ind[2] < 0 or (e > 120 and ind[1] < 0) else -ind; d = unit(ind * .90 + n * .44); u = np.cross(d, V(1, 0, 0)); u = u if u @ n > 0 else -u; M = np.stack([V(1, 0, 0), u, d]); ce = o + d * h * .42 + n * .004
        c.volume('a' if i % 2 == 0 else 'b', lambda p, ce=ce, M=M, w=w, h=h: (lambda q: np.maximum((lung(np.stack([q[..., 0] / w, (q[..., 1] + 3.2 * q[..., 0] ** 2) / .013, q[..., 2] / h], -1)) - 1) * .012, -cranio(p) - .012))((p - ce) @ M.T), ce - .13, ce + .13, .0052)
    return c
@pezzo
def maschera_teschio():
    """Maschera d'osso a forma di teschio, modellata sul volto."""
    c = O('maschera-teschio'); E = V(.0315, 1.686, .13); m = interseca(gonfia(cranio, .0065), lambda p: -cranio(p) + .0006, lambda p: .070 - p[..., 2] - .15 * np.maximum(p[..., 1] - 1.72, 0), lambda p: 1.628 - p[..., 1] + .25 * np.maximum(np.abs(p[..., 0]) - .03, 0), k=.003); m = unisci(m, *[tubo([sul_viso(s * .012, 1.712, .004), sul_viso(s * .034, 1.716, .007), sul_viso(s * .056, 1.704, .005)], [.005, .0075, .004]) for s in (1, -1)], *[tubo([sul_viso(s * .030, 1.660, .004), sul_viso(s * .050, 1.666, .006), capo_(s * 66, -18, .004)[0]], [.004, .0075, .005]) for s in (1, -1)], k=.005); m = togli(m, due(gira(ellisse(E, (.0200, .0145, .06)), 0, 0, .22, E)), due(ellisse((.0065, 1.652, .17), (.0050, .0115, .05))), *[capsula((x, 1.622, .1), (x, 1.637, .2), .0012) if False else scatola((x, 1.630, .15), (.0011, .0085, .06), .0004) for x in np.linspace(-.027, .027, 7)], k=.0015); c.volume('a', m, (-.1, 1.60, .05), (.1, 1.86, .2), .0038); c.volume('b', unisci(*[tubo([sul_viso(s * x, y, .0068) for x, y in ((.045, 1.790), (.032, 1.765), (.046, 1.745), (.038, 1.728))], [.0012, .0020, .0018, .0008]) for s in (1, -1)], k=0), (-.07, 1.71, .08), (.07, 1.81, .19), .0028, fino=1); return c
@pezzo
def aureola(): c = O('aureola'); C = V(0, 1.745, -.085); c.volume('a', unisci(lambda p: np.hypot((lung(p[..., :2] - C[:2]) - .165), (p[..., 2] - C[2]) * 1.) - .0095, k=0), C - V(.2, .2, .03), C + V(.2, .2, .03), .0052); return c
@pezzo
def aureola_raggi(): c = O('aureola-raggi'); C = V(0, 1.745, -.085); c.volume('a', unisci(toro(C, .140, .0075, (0, 0, 1)), *[tubo([C + V(math.cos(a), math.sin(a), 0) * .150, C + V(math.cos(a), math.sin(a), 0) * (.245 if i % 2 else .205)], [.0095, .0015]) for i, a in enumerate(np.linspace(0, 2 * math.pi, 25)[:-1])], k=.002), C - V(.27, .27, .03), C + V(.27, .27, .03), .0052); c.volume('b', toro(C, .118, .003, (0, 0, 1)), C - V(.15, .15, .02), C + V(.15, .15, .02), .004, fino=2); return c
@pezzo
def quattro_occhi(): c = O('quattro-occhi'); [occhi(c, x, y, sul_viso(x, y)[2] - .0018, R, .5, verso=w, palpebra=('a', .2)) for x, y, R, w in ((.022, 1.738, .0076, (.15, .2, 1)), (.048, 1.726, .0066, (.5, .2, 1)))]; return c
@pezzo
def terzo_occhio(): c = O('terzo-occhio'); o = sul_viso(0, 1.745, -.003); c.volume('occhi', ellisse(o, (.0135, .0165, .009)), o - .03, o + .03, .0026); c.volume('pupilla', ellisse(o + V(0, 0, .0045), (.0042, .0105, .0056)), o - .03, o + .03, .0018, fino=2); c.volume('a', togli(ellisse(o - V(0, 0, .002), (.0175, .0215, .0085)), ellisse(o + V(0, 0, .006), (.0125, .0155, .014)), k=.002), o - .035, o + .035, .0026); return c
@pezzo
def spine_testa(): c = O('spine-testa'); fs = [tubo([V(*capo_(az, el)[0]) - capo_(az, el)[1] * .006, capo_(az, el)[0] + unit(capo_(az, el)[1] + V(0, .25, -.45)) * L], [.011, .001]) for el, k, L in ((72, 6, .065), (48, 10, .060), (24, 9, .050)) for az in np.linspace(0, 360, k + 1)[:-1] if not (el < 50 and (az < 48 or az > 312))]; c.volume('a', unisci(*fs, k=.001), (-.16, 1.65, -.16), (.16, 1.9, .19), .0046); return c
@pezzo
def bende():
    """Strisce di stoffa arrotolate intorno alla testa, occhi scoperti."""
    c = O('bende'); g = gonfia(cranio, .003); fs = []
    for i, y in enumerate(np.linspace(1.60, 1.80, 11)):
        if 1.675 < y < 1.712: continue
        k = .22 * (-1) ** i; fs.append(lambda p, y=y, k=k: np.maximum(np.abs(g(p) - .002) - .0032, np.abs(p[..., 1] - y - k * p[..., 0] * .5) - .0118))
    c.volume('a', lambda p: np.minimum.reduce([f(p) for f in fs]), (-.12, 1.57, -.1), (.12, 1.84, .19), .0046); c.volume('b', tubo(curva([(.07, 1.66, -.04), (.09, 1.60, -.08), (.075, 1.52, -.11), (.10, 1.44, -.13)], 5), .007), (.03, 1.42, -.16), (.13, 1.69, 0), .005, fino=2); return c
@pezzo
def fiamma_testa():
    """Testa tutta di fuoco: lingue che salgono dal collo in su."""
    c = O('fiamma-testa', ricco=1); P, t = superficie(gonfia(cranio, .002), (-.12, 1.56, -.1), (.12, 1.85, .2), .0095); n = normali(P, t); r = np.random.default_rng(8); m = (P[:, 2] < .085) | (P[:, 1] > 1.77)
    for col, q, L, w in (('a', 190, (.08, .19), .034), ('b', 110, (.10, .24), .026), ('luce', 60, (.06, .12), .024)): ciuffi(c, col, P[m], n[m], q, L, w, r, da_corpo=False, giu=-1.5, spess=.4, K=6, punta=1.6, sparso=.25, curva_=-.8, fino=3 if col != 'luce' else 2)
    return c
if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in PEZZI.items():
        if voglio and n not in voglio: continue
        c = f(); salva(c, tri=(10000, 3800, 1100, 300) if c.extra.get('ricco') else (4500, 1600, 460, 130), fino=c.fino, raggi=20, medie=5)
