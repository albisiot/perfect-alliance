"""Armature, protezioni e cappelli di Cinema 3.0 (D-110): piastre modellate sul corpo, con spessore, bordi e rivetti.

Colori: a piastra, b sotto-armatura o cuoio, c bordi, metallo rivetti, luce cristalli e fessure accese.

    blender -b --factory-startup -P scripts/personaggi/armature.py -- [nomi…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stoffa import *
PEZZI = {}
def pezzo(f): PEZZI[f.__name__.replace('_', '-')] = f; return f
def piastra(c, f, colore='a', alto=.016, liscio=18, bordo='c', largo=.011, spess=.008, rilievo=None, righe=(), divide=True, bomba=0., fino=3, specchia=False, copre=False):
    """Piastra rigida: la pelle lisciata e gonfiata, con il bordo rialzato. `righe`: linee incise (funzioni in metri)."""
    p = dal_corpo(f); p = p.dividi() if divide else p; p.liscia(liscio, .6, fermo_bordo=False); d = np.full(len(p.P), alto) + bomba * sm(0, .05, p.c['f']); p.sposta(d); p.liscia(6, .5, fermo_bordo=False)
    if rilievo: p.sposta(rilievo(p))
    for g in righe: v = g(p); p.sposta(-.0035 * np.exp(-(v / .0028) ** 2))
    if bordo: p.colora(lambda q: largo - q.c['f'], bordo, .0035, .003)
    p.orlo(spess, .012).metti(c, colore, fino)
    if specchia: a = c.parti[-1]; c.parti.append({**a, 'P': a['P'] * [-1, 1, 1], 'tri': a['tri'][:, ::-1], 'lega': lega(a['P'] * [-1, 1, 1])}); c.fino.append(fino)
    if copre: c.copri(f, .03)
    return p
def rivetti(c, punti, su, r=.0045, colore='metallo'):
    for q in punti:
        k, n, _, _ = su.find_nearest(Vector(q)); k, n = np.array(k), np.array(n); c.volume(colore, ellisse(k, (r, r, r)), k - r * 2, k + r * 2, r * .55, fino=1)
def davanti(su, x, y, verso=1): h = su.ray_cast(Vector((x, y, .6 * verso)), Vector((0, 0, -verso))); return (np.array(h[0]), np.array(h[1])) if h[0] else (V(x, y, .15 * verso), V(0, 0, verso))
def specchia_tutto(fare, c):
    """Fa i pezzi del lato sinistro e li riflette."""
    k = len(c.parti); fare()
    for q, f in list(zip(c.parti[k:], c.fino[k:])): L = q['lega'] or lega(q['P']); q['lega'] = L; P = q['P'] * [-1, 1, 1]; c.parti.append({**q, 'P': P, 'tri': q['tri'][:, ::-1], 'lega': lega(np.stack([P[:, 0], P[:, 1], P[:, 2]], 1)), 'uv': None}); c.fino.append(f)
busto_ = np.where(sul > .5, -.1, .1)

@pezzo
def corazza():
    """Corazza da torneo: pettorale bombato, addome a lame, schiena."""
    c = Capo('arma-corazza', morbido=True); dav = np.where(Z > -.03, .1, -.1); scollo_ = 1.47 - .30 * np.exp(-(ax / .05) ** 2) * .12 - Y
    spina = lambda q: .010 * np.exp(-(q.base[:, 0] / .03) ** 2) * sm(1.16, 1.3, q.base[:, 1]) * (q.base[:, 2] > 0); busto_liscio = dict(liscio=40)
    p = piastra(c, meno(busto_, scollo_ + .02, Y - 1.175 + .06 * ax, .012 - brac, Z + .0), bomba=.010, rilievo=spina, **busto_liscio); su = albero(p)
    piastra(c, meno(busto_, 1.50 - Y, Y - 1.13, .012 - brac, .012 - Z), alto=.016, liscio=40, rilievo=lambda q: -.006 * np.exp(-(q.base[:, 0] / .02) ** 2))
    for i in range(3): y = 1.20 - i * .058; piastra(c, meno(busto_, y - Y + .05 * ax * (Z > 0), Y - y + .078 - .04 * ax * (Z > 0)), alto=.0165 - i * .0022, liscio=40, largo=.008)
    rivetti(c, [(s * x, y, .2) for s in (1, -1) for x, y in ((.05, 1.19), (.1, 1.2), (.135, 1.24), (.13, 1.42), (.085, 1.455))], su); q, n = davanti(su, 0, 1.36); gemma(c, q + n * .004, n); c.copri(meno(busto_, 1.44 - Y, Y - 1.06, -.0 - brac), .02); return c
def gemma(c, q, n=(0, 0, 1), r=.022, colore='luce', bordo='metallo', alto=1.25):
    n = unit(V(*n)); w = unit(np.cross([0, 1, 0], n)); u = np.cross(n, w); R = np.stack([w, u, n], 1)
    def f(p): x = (p - q) @ R; a, b = np.abs(x[..., 0]), np.abs(x[..., 1]) / alto; return np.maximum(np.maximum(a + b - r * 1.15, np.maximum(a, b) - r * .84) + np.maximum(x[..., 2], 0) * 1.0, -x[..., 2] - .004) * .7
    def g(p): x = (p - q) @ R; a, b = np.abs(x[..., 0]), np.abs(x[..., 1]) / alto; d = np.maximum(a + b - r * 1.5, np.maximum(a, b) - r * 1.12); return np.maximum(np.maximum(d, -(np.maximum(a + b - r * 1.12, np.maximum(a, b) - r * .82))), np.abs(x[..., 2]) - .007) * .8
    c.volume(colore, f, q - r * 2.2, q + r * 2.2, r * .13, fino=3); c.volume(bordo, g, q - r * 2.2, q + r * 2.2, r * .14, fino=2)
@pezzo
def corazza_tecno():
    """Corazza tecnologica: piastre separate con fessure accese e un nucleo."""
    c = Capo('arma-corazza-tecno', morbido=True); d = np.where(Z > -.01, .1, -.1)
    piastra(c, meno(busto_, 1.475 - Y + .1 * ax, Y - 1.14, .016 - brac), 'b', alto=.008, liscio=30, bordo=None, spess=.004)
    for s in (1, -1): piastra(c, meno(busto_, d, 1.462 - Y - .15 * np.maximum(.05 - ax, 0), Y - 1.285 - .25 * np.maximum(ax - .07, 0), s * X - .012, .006 - brac), alto=.019, liscio=40, bomba=.006, righe=[lambda q: (q.base[:, 1] - 1.40 + .5 * (np.abs(q.base[:, 0]) - .08))]); piastra(c, meno(busto_, d, 1.262 - Y - .2 * ax, Y - 1.17, s * X - .010, .105 - s * X), alto=.016, liscio=30); piastra(c, meno(busto_, -d, 1.47 - Y, Y - 1.2, s * X - .014, .01 - brac), alto=.018, liscio=40, righe=[lambda q: q.base[:, 1] - 1.36 + .4 * np.abs(q.base[:, 0])])
    su = CORPO; q, n = davanti(su, 0, 1.335); q = q + n * .024; c.volume('metallo', unisci(toro(q, .032, .0065, asse=n), toro(q - n * .004, .040, .004, asse=n), k=.002), q - .06, q + .06, .0042); c.volume('luce', ellisse(q, (.027, .027, .012)), q - .04, q + .04, .0042)
    L = [davanti(CORPO, 0, y)[0] for y in np.linspace(1.27, 1.17, 8)]; nastro(c, 'luce', L, CORPO, .008, .012, fino=2); c.copri(meno(busto_, 1.45 - Y, Y - 1.17, -.0 - brac), .02); return c
@pezzo
def piastre_addome():
    c = Capo('arma-addome', morbido=True)
    for i in range(4): y = 1.17 - i * .05; piastra(c, meno(busto_, y - Y, Y - y + .066), alto=.018 - i * .002, liscio=36, largo=.007, rilievo=lambda q: .004 * np.exp(-(q.base[:, 0] / .02) ** 2) * (q.base[:, 2] > 0))
    return c
def spallaccio(c, strati=3, grande=1., punte=0, tondo=False, luce=False, colore='a'):
    def fare():
        for i in range(strati):
            o = V(.205 + i * .030, 1.437 - i * .034, .012); r = V(.088 - i * .006, .066 - i * .002, .084 - i * .004) * grande; R = ruota3(0, 0, -.62 - i * .16)
            f = lambda p, o=o, r=r, R=R: (lambda x: np.maximum(np.maximum(np.abs(ellisse((0, 0, 0), r)(x)) - .0055, -x[..., 1] - .004 + (0 if tondo else .18 * np.abs(x[..., 2]))), x[..., 0] - r[0] * .96 if i < strati - 1 else -9))((p - o) @ R)
            g = lambda p, o=o, r=r, R=R: (lambda x: np.maximum(np.abs(ellisse((0, 0, 0), r)(x)) - .0085, np.abs(-x[..., 1] - .002 + (0 if tondo else .18 * np.abs(x[..., 2]))) - .006))((p - o) @ R)
            L0 = len(c.parti); c.volume(colore, f, o - .13 * grande, o + .13 * grande, .0062); c.volume('c', g, o - .13 * grande, o + .13 * grande, .0055, fino=2)
            for q in c.parti[L0:]: a, w, W = lega(q['P'] * 0 + o); W = np.zeros((len(q['P']), len(OSSA))); k = .55 - i * .22; W[:, io_('clavicle_l')] = max(k, .05); W[:, io_('upperarm_l')] = 1 - max(k, .05); q['lega'] = (a, w, W)
        for j in range(punte):
            a = -.5 + j * .5; b = V(.222, 1.50, .012 + a * .1); d = unit(V(.55, 1, a * .9)); L0 = len(c.parti); c.volume('osso', capsula(b - d * .02, b + d * .085, .017, .002), b - .13, b + .13, .0052)
            for q in c.parti[L0:]: a_, w, W = lega(q['P'] * 0 + V(.205, 1.437, .012)); W = np.zeros((len(q['P']), len(OSSA))); W[:, io_('clavicle_l')] = .5; W[:, io_('upperarm_l')] = .5; q['lega'] = (a_, w, W)
        if luce:
            o = V(.262, 1.452, .012); n = unit(V(.9, .5, 0)); L0 = len(c.parti); gemma(c, o + n * .012, n, .018)
            for q in c.parti[L0:]: a_, w, W = lega(q['P'] * 0 + V(.205, 1.437, .012)); W = np.zeros((len(q['P']), len(OSSA))); W[:, io_('clavicle_l')] = .5; W[:, io_('upperarm_l')] = .5; q['lega'] = (a_, w, W)
    specchia2(fare, c)
from stoffa import io as io_
def specchia2(fare, c):
    """Riflette anche le ossa."""
    k = len(c.parti); fare(); L = [OSSA.index(o[:-2] + '_r') if o.endswith('_l') else OSSA.index(o[:-2] + '_l') if o.endswith('_r') else i for i, o in enumerate(OSSA)]
    for q, f in list(zip(c.parti[k:], c.fino[k:])):
        a, w, W = q['lega'] if q['lega'] is not None else lega(q['P']); q['lega'] = (a, w, W); P = q['P'] * [-1, 1, 1]; a2, w2, _ = lega(PB[a[:, 0]] * [-1, 1, 1]); c.parti.append({**q, 'P': P, 'tri': q['tri'][:, ::-1], 'lega': (a2, w2, W[:, L]), 'uv': None}); c.fino.append(f)
@pezzo
def spallacci(): c = Capo('arma-spallacci'); spallaccio(c); return c
@pezzo
def spallacci_tondi(): c = Capo('arma-spallacci-tondi'); spallaccio(c, 1, 1.12, tondo=True); return c
@pezzo
def spallacci_grandi(): c = Capo('arma-spallacci-grandi'); spallaccio(c, 3, 1.3, luce=True); return c
@pezzo
def spallacci_punte(): c = Capo('arma-spallacci-punte'); spallaccio(c, 2, 1.1, punte=3); return c
@pezzo
def bracciali():
    """Parabraccia con gomitiera."""
    c = Capo('arma-bracciali'); f = meno(np.where(sul > .5, .1, -.1), brac - .315, .505 - brac); piastra(c, f, alto=.013, liscio=14, bomba=.004, righe=[lambda q: q.c['brac'] - .40, lambda q: q.c['brac'] - .36], copre=True); gomiti(c); return c
def gomiti(c):
    def fare(): o = V(.375, 1.234, .012) + V(.006, .006, -.018); c.volume('a', lambda p: np.maximum(np.abs(ellisse(o, (.047, .052, .047))(p)) - .005, (p - o) @ unit(V(-.25, .15, 1.)) - .008), o - .09, o + .09, .0058); c.volume('c', sfera(o + unit(V(.35, .05, -1)) * .047, .011), o - .1, o + .1, .005, fino=2)
    specchia2(fare, c)
@pezzo
def bracciali_tecno():
    """Parabraccia tecnologici con fessura accesa."""
    c = Capo('arma-bracciali-tecno'); f = meno(np.where(sul > .5, .1, -.1), brac - .30, .512 - brac); piastra(c, f, 'b', alto=.008, bordo=None, liscio=10); 
    def fare():
        for a, b in ((.31, .40), (.412, .505)): piastra(c, meno(np.where((sul > .5) & (X > 0), .1, -.1), brac - a, b - brac), alto=.017, liscio=14, bomba=.004)
        A, Bb = J['lowerarm_l'], J['hand_l']; d = unit(Bb - A); L = [A + d * t + V(.05, .05, -.01) for t in np.linspace(.05, .215, 9)]; nastro(c, 'luce', L, CORPO, .012, .024, fino=2)
    specchia2(fare, c); c.copri(f, .03); return c
@pezzo
def schinieri():
    """Schinieri con ginocchiera."""
    c = Capo('arma-schinieri'); gamba = np.where(sul > .45, -.1, .1); piastra(c, meno(gamba, .435 - Y, Y - .125), alto=.024, liscio=18, bomba=.006, rilievo=lambda q: .010 * np.exp(-((np.degrees(np.arctan2(np.abs(q.base[:, 0]) - .165, q.base[:, 2] - .0))) / 16) ** 2), righe=[lambda q: q.base[:, 1] - .19]); ginocchi(c); return c
def ginocchi(c, colore='a'):
    def fare():
        q = V(*CORPO.ray_cast(Vector((.150, .535, .5)), Vector((0, 0, -1)))[0]); o = q - V(0, 0, .030); c.volume(colore, lambda p: np.maximum(np.maximum(np.abs(ellisse(o, (.050, .060, .046))(p)) - .005, o[2] + .004 - p[..., 2] + .25 * np.abs(p[..., 1] - o[1])), -9), o - .09, o + .1, .0058); c.volume('c', unisci(ellisse(o + V(0, 0, .044), (.016, .022, .008)), k=.01), o - .05, o + .1, .005, fino=2)
    specchia2(fare, c)
@pezzo
def ginocchiere(): c = Capo('arma-ginocchiere'); ginocchi(c); return c
@pezzo
def cosciali():
    c = Capo('arma-cosciali'); gamba = np.where((sul > .45) | (Z < .0 - .5 * (ax - .17)) & (ax < .17) | (ax < .07), -.1, .1); piastra(c, meno(gamba, .86 - Y - .4 * np.maximum(.17 - ax, 0), Y - .62), alto=.018, liscio=22, bomba=.006, righe=[lambda q: q.base[:, 1] - .72]); return c
@pezzo
def gonnellino():
    """Lame di metallo o cuoio appese alla vita."""
    c = Capo('arma-gonnellino', morbido=True)
    for a in range(0, 360, 30):
        if a in (90, 270): continue
        t = math.radians(a); d = V(math.sin(t), 0, math.cos(t)); w = V(d[2], 0, -d[0]); r0 = sagoma(.98, [t])[0] + .02; L = .17 if a % 60 == 0 else .145; n = 10; m = 5; P = []
        for k in np.linspace(0, 1, n):
            for u in np.linspace(-1, 1, m): y = .985 - L * k; r = max(r0, sagoma(y, [t])[0] + .018) + .03 * k; lar = .040 * (1 if k < .75 else 1 - (k - .75) * 2.6); P.append(d * (r - .010 * u * u) + V(0, y, .012) + w * u * lar)
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); q, b = (i * m + j).ravel(), (i * m + j + 1).ravel(); tri = np.concatenate([np.stack([q, b, b + m], 1), np.stack([q, b + m, q + m], 1)]); p = Panno(np.array(P), tri)
        if p.n()[m * 4 + 2] @ d < 0: p = Panno(p.P, tri[:, ::-1])
        p.c['f'] = np.minimum(.04 - np.abs(np.tile(np.linspace(-1, 1, m), n)) * .04, L * (1 - np.repeat(np.linspace(0, 1, n), m))); p = p.dividi(); p.colora(lambda q: .007 - q.c['f'], 'c', .002, .002); p = p.orlo(.006); x, y = p.P[:, 0], p.P[:, 1]; A, B_, _ = lega(p.P); u = sm(.95, .80, y) * .75; s = sm(-.06, .06, x); W = np.zeros((len(x), len(OSSA))); W[:, io_('pelvis')] = 1 - u; W[:, io_('thigh_l')] = u * s; W[:, io_('thigh_r')] = u * (1 - s); p.metti(c, 'a', 3, lega=(A, B_, W))
    return c
@pezzo
def scudo_petto():
    """Emblema sul petto: uno scudetto con cristallo."""
    c = Capo('arma-emblema'); q, n = davanti(CORPO, 0, 1.345); gemma(c, q + n * .014, n, .026); return c

# --- Jet, propulsori -------------------------------------------------------------------------------------------------------------------
@pezzo
def propulsori():
    """Zaino a razzo con due ugelli."""
    c = Capo('arma-propulsori', morbido=True); c.volume('a', unisci(scatola((0, 1.33, -.185), (.075, .1, .035), .02), k=.01), (-.12, 1.19, -.25), (.12, 1.46, -.11), .0065); r = [(0, -.18), (.030, -.175), (.040, -.12), (.046, -.1), (.050, .08), (.046, .12), (.030, .165), (0, .18)]
    for s in (1, -1): o = V(s * .088, 1.325, -.225); c.volume('a', profilo(o, r), o - .2, o + .2, .0062); c.volume('b', unisci(toro(o + V(0, .06, 0), .049, .006), toro(o - V(0, .07, 0), .047, .006), k=.002), o - .1, o + .1, .005, fino=2); c.volume('metallo', togli(cilindro(o - V(0, .165, 0), o - V(0, .225, 0), .022, .038, .002), cilindro(o - V(0, .18, 0), o - V(0, .24, 0), .018, .034, .002)), o - .26, o + .0, .005); c.volume('luce', ellisse(o - V(0, .215, 0), (.026, .03, .026)), o - .27, o, .0055)
    return c

# --- Cappelli ed elmi -------------------------------------------------------------------------------------------------------------------
def testa(nome): return Capo(nome)
def calotta(f=.0): return ellisse((0, 1.712, .034), (.089 + f, .117 + f, .114 + f))
@pezzo
def elmo():
    """Elmo chiuso: visiera con fessura accesa, cresta, gorgiera."""
    c = testa('copri-elmo'); g = unisci(calotta(.012), capsula((0, 1.66, .045), (0, 1.60, .05), .088, .078), ellisse((0, 1.635, .1), (.068, .07, .075)), k=.035); dentro = unisci(calotta(.0), capsula((0, 1.66, .04), (0, 1.5, .03), .078, .072), k=.03); fess = scatola((0, 1.69, .19), (.066, .0085, .1), .004); guscio_ = togli(g, dentro, lambda p: p[..., 1] - 1.57, fess, k=.004)
    c.volume('a', guscio_, (-.13, 1.53, -.13), (.13, 1.87, .21), .0056); c.volume('c', unisci(interseca(guscio(g, .004), lambda p: np.abs(np.abs(p[..., 1] - 1.69) - .014) - .005, lambda p: .03 - p[..., 2], k=.002), interseca(gonfia(g, .010), lambda p: np.abs(p[..., 0]) - .007, lambda p: 1.70 - p[..., 1], k=.004), k=.003), (-.13, 1.6, -.14), (.13, 1.88, .22), .005); c.volume('luce', interseca(gonfia(dentro, .004), lambda p: np.abs(p[..., 1] - 1.69) - .010, lambda p: .06 - p[..., 2], k=.002), (-.1, 1.66, .02), (.1, 1.72, .2), .005); c.copri(Y - 1.60, .0); c.extra['calvo'] = 1; return c
@pezzo
def elmetto():
    """Casco da lavoro con visiera corta e fascia."""
    c = testa('copri-elmetto'); g = ellisse((0, 1.738, .034), (.118, .112, .138)); c.volume('a', unisci(interseca(g, lambda p: 1.742 - p[..., 1], k=.004), lastra_tonda((0, 1.742, .05), .128, .155, .0065), k=.008), (-.16, 1.71, -.14), (.16, 1.87, .24), .0062); c.volume('a', interseca(gonfia(g, .005), lambda p: np.abs(np.abs(p[..., 0]) - .0) - .012, lambda p: 1.76 - p[..., 1], k=.004), (-.05, 1.74, -.14), (.05, 1.87, .2), .006, fino=2); c.volume('c', toro((0, 1.747, .034), .112, .007, schiaccia=1), (-.16, 1.72, -.13), (.16, 1.78, .2), .005, fino=2); nascondi_capelli(c); return c
def lastra_tonda(c, rx, rz, s): c = V(*c); return lambda p: np.maximum((np.sqrt(((p[..., 0] - c[0]) / rx) ** 2 + ((p[..., 2] - c[2]) / rz) ** 2) - 1) * min(rx, rz), np.abs(p[..., 1] - c[1]) - s)
def nascondi_capelli(c): c.extra['schiaccia'] = 1.742
VISIERA = lambda p: np.maximum(np.maximum(np.hypot(p[..., 0] / .092, (p[..., 2] - .12) / .115) - 1, .11 - p[..., 2]) * .09, np.abs(p[..., 1] - 1.757 + 5.5 * p[..., 0] ** 2 * .5 + .12 * (p[..., 2] - .14)) - .004)
def visiera_lucida(giu=.42): return lambda p: np.maximum(np.maximum(np.hypot(p[..., 0] / .100, (p[..., 2] - .105) / .115) - 1, .095 - p[..., 2]) * .09, np.abs(p[..., 1] - 1.760 + 3.2 * p[..., 0] ** 2 + giu * (p[..., 2] - .135)) - .0042)
@pezzo
def berretto():
    """Coppola: bassa e larga, schiacciata in avanti sulla visiera."""
    c = testa('copri-berretto'); cima = lambda p: ellisse((0, 1.794, .036), (.126, .053, .150))(np.stack([p[..., 0], p[..., 1] + .16 * (p[..., 2] - .036) + .018 * sm(.10, .17, p[..., 2]), p[..., 2]], -1))
    c.volume('a', mosso(unisci(cima, interseca(ellisse((0, 1.748, .030), (.104, .09, .122)), lambda p: 1.750 - p[..., 1], lambda p: p[..., 1] - 1.79, k=.004), k=.012), .0016, 26), (-.15, 1.73, -.16), (.15, 1.88, .21), .0058)
    c.volume('b', VISIERA, (-.11, 1.7, .1), (.11, 1.78, .25), .0045); c.volume('b', sfera((0, 1.851, .03), .008), (-.02, 1.83, .01), (.02, 1.87, .05), .004, fino=1); nascondi_capelli(c); return c
@pezzo
def visiera():
    """Berretto da divisa: fascia, piatto largo più alto sul davanti, visiera lucida e fregio."""
    c = testa('copri-visiera'); q = lambda p: np.hypot(p[..., 0] / .100, (p[..., 2] - .032) / .121); alza = lambda p: p[..., 1] - .17 * (p[..., 2] - .032); largo = lambda y: 1 + .27 * sm(1.778, 1.826, y)
    cima = lambda p: (lambda y, r: np.maximum((r - largo(y) + .30 * sm(1.826, 1.856, y) ** 2) * .095, np.maximum(y - 1.847 + .010 * r * r, 1.776 - y)))(alza(p), q(p)); fascia = lambda p: (lambda r: np.maximum(np.abs(r - .985) * .1 - .0055, np.maximum(1.744 - p[..., 1], alza(p) - 1.781)))(q(p))
    c.volume('a', mosso(cima, .0012, 24), (-.15, 1.75, -.15), (.15, 1.91, .23), .0058); c.volume('c', fascia, (-.13, 1.73, -.12), (.13, 1.82, .18), .0048); c.volume('c', lambda p: np.maximum(np.abs(alza(p) - 1.828) - .0026, np.abs(q(p) - 1.262) * .1 - .0034), (-.15, 1.79, -.15), (.15, 1.89, .21), .0042, fino=1)
    c.volume('b', visiera_lucida(), (-.12, 1.66, .08), (.12, 1.80, .25), .0045); c.volume('metallo', unisci(ellisse((0, 1.818, .172), (.0125, .0155, .006)), sfera((0, 1.818, .176), .0065), k=.002), (-.03, 1.79, .15), (.03, 1.85, .2), .0034, fino=2); c.volume('metallo', tubo(np.stack([np.sin(A_ := np.linspace(-.95, .95, 24)) * .1035, 1.771 - .003 * np.cos(A_ * 1.6), .032 + np.cos(A_) * .1285], 1), .0026), (-.12, 1.75, .08), (.12, 1.79, .18), .0034, fino=2); nascondi_capelli(c); return c
@pezzo
def berretta():
    """Berretto di lana con il risvolto."""
    c = testa('copri-berretta'); g = unisci(ellisse((0, 1.752, .020), (.106, .108, .124)), ellisse((0, 1.80, -.045), (.06, .06, .06)), k=.03); c.volume('a', mosso(interseca(g, lambda p: 1.745 - p[..., 1], k=.004), .002, 20), (-.13, 1.72, -.16), (.13, 1.9, .18), .006); c.volume('b', interseca(guscio(gonfia(g, .004), .007), lambda p: np.abs(p[..., 1] - 1.758) - .021, k=.007), (-.13, 1.72, -.14), (.13, 1.80, .18), .0055); nascondi_capelli(c); return c
def falda_cappello(R, su=.0, giro=.0, s=.0068, y=1.765): return lambda p: (lambda r, a: np.maximum(r - R * (1 + .04 * np.sin(a * 3)), np.abs(p[..., 1] - y - su * sm(.09, R, r) * (1 - giro * np.cos(a * 2)) - .0) - s))(np.hypot(p[..., 0], (p[..., 2] - .03) / 1.06), np.arctan2(p[..., 0], p[..., 2] - .03))
@pezzo
def cappello():
    """Cappello di feltro a tesa larga con nastro."""
    c = testa('copri-cappello'); cima = togli(unisci(ellisse((0, 1.80, .028), (.092, .09, .11)), cilindro((0, 1.765, .03), (0, 1.84, .026), .098, .08, .02), k=.02), ellisse((0, 1.905, .03), (.022, .03, .09)), k=.02); c.volume('a', unisci(cima, falda_cappello(.19, .022, 1.5), k=.012), (-.23, 1.73, -.2), (.23, 1.9, .27), .0068); c.volume('b', interseca(gonfia(cima, .004), lambda p: np.abs(p[..., 1] - 1.787) - .012, k=.002), (-.12, 1.76, -.1), (.12, 1.81, .16), .005, fino=2); nascondi_capelli(c); return c
@pezzo
def cilindro_():
    """Cappello a cilindro."""
    c = testa('copri-cilindro'); corpo_ = lambda p: np.maximum(np.hypot(p[..., 0] / 1., (p[..., 2] - .028) / 1.12) - (.094 + .012 * sm(1.85, 1.95, p[..., 1])), np.maximum(p[..., 1] - 1.955, 1.76 - p[..., 1])); c.volume('a', unisci(corpo_, falda_cappello(.145, .016, -1.0, y=1.768), k=.008), (-.18, 1.74, -.16), (.18, 1.97, .22), .0064); c.volume('b', lambda p: np.maximum(np.abs(np.hypot(p[..., 0], (p[..., 2] - .028) / 1.12) - .096) - .003, np.abs(p[..., 1] - 1.795) - .016), (-.12, 1.77, -.11), (.12, 1.82, .16), .005, fino=2); nascondi_capelli(c); return c
@pezzo
def corona(): c = testa('copri-corona'); corona_(c, 8, .045); return c
@pezzo
def corona_alta(): c = testa('copri-corona-alta'); corona_(c, 9, .075, .009); return c
@pezzo
def diadema():
    c = testa('copri-diadema'); A = np.linspace(-1.9, 1.9, 40); C = np.stack([np.sin(A) * .089, 1.752 + .024 * np.exp(-(A / .32) ** 2), .036 + np.cos(A) * .112], 1); c.volume('a', tubo(C, .0045), (-.11, 1.73, -.02), (.11, 1.8, .17), .0035); gemma(c, V(0, 1.772, .149), (0, .25, 1), .013, 'luce', 'a'); return c
def corona_(c, n, alta, s=.006):
    f = lambda p: (lambda a, r: np.maximum(np.abs(r - .101 - .10 * (p[..., 1] - 1.75)) - s * .6, np.maximum(1.742 + .012 * np.cos(a) - p[..., 1], p[..., 1] - 1.768 - .012 * np.cos(a) - alta * (1 - np.abs((a / (2 * math.pi) * n) % 1 - .5) * 2) ** 1.0 * (.72 + .28 * np.cos(a)))) * .6)(np.arctan2(p[..., 0], p[..., 2] - .034), np.hypot(p[..., 0], (p[..., 2] - .034) / 1.14)); c.volume('a', f, (-.15, 1.70, -.14), (.15, 1.82 + alta, .21), .0048)
    for i in range(n): a = (i + .5) / n * 2 * math.pi; k = .72 + .28 * math.cos(a); o = V(math.sin(a) * .1045, 1.759 + .012 * math.cos(a), .034 + math.cos(a) * .1185); c.volume('luce' if i % 2 == 0 else 'metallo', sfera(o, .0068), o - .012, o + .012, .0032, fino=2)
@pezzo
def fascia_testa(): c = testa('copri-fascia'); g = ellisse((0, 1.712, .034), (.0865, .118, .113)); c.volume('a', interseca(guscio(g, .0042), lambda p: np.abs(p[..., 1] - 1.744 + .1 * (.0 - p[..., 2])) - .016, k=.003), (-.11, 1.72, -.1), (.11, 1.80, .17), .0045); return c
@pezzo
def occhiali():
    """Montatura tonda con lenti."""
    c = testa('volto-occhiali'); z = .166
    for s in (1, -1): o = V(s * .0325, 1.685, z - .004); n = unit(V(s * .16, 0, 1)); c.volume('a', toro(o, .0215, .0019, asse=n), o - .03, o + .03, .0022, fino=2); c.volume('b', interseca(sfera(o - n * .05, .0535), cilindro(o - n * .01, o + n * .01, .0205, .0205, .001), k=.001), o - .03, o + .03, .003, fino=2); c.volume('a', tubo(curva([o + V(s * .020, .004, -.003), (s * .068, 1.69, .14), (s * .080, 1.688, .06), (s * .079, 1.678, .02)], 6), .0019), (-.1, 1.66, .0), (.1, 1.71, .18), .0028, fino=2)
    c.volume('a', tubo(curva([(.013, 1.688, z), (0, 1.692, z + .004), (-.013, 1.688, z)], 5), .0019), (-.02, 1.68, z - .01), (.02, 1.70, z + .012), .0022, fino=2); return c
@pezzo
def occhiali_quadri():
    """Montatura rettangolare con lenti."""
    c = testa('volto-occhiali-quadri'); z = .166
    for s in (1, -1):
        o = V(s * .0335, 1.684, z - .004); n = unit(V(s * .16, 0, 1)); u = unit(np.cross(V(0, 1, 0), n)); w = np.cross(n, u); a = np.linspace(0, 2 * math.pi, 33)[:-1]; sup = lambda x, e: np.sign(x) * np.abs(x) ** e
        C = o + (sup(np.cos(a), .42) * .0245)[:, None] * u + (sup(np.sin(a), .42) * .0165 + .0015 * np.cos(a) * s)[:, None] * w; c.volume('a', tubo(C, .0021, chiuso=True), o - .035, o + .035, .0022, fino=2)
        R = np.stack([u, w, n], 1); b = scatola((0, 0, 0), (.0238, .0158, .0011), .006); c.volume('b', lambda p, o=o, R=R, b=b: b((p - o) @ R), o - .032, o + .032, .003, fino=2)
        c.volume('a', tubo(curva([o + V(s * .0235, .008, -.004), (s * .069, 1.692, .14), (s * .080, 1.690, .06), (s * .079, 1.679, .02)], 6), .0022), (-.1, 1.66, .0), (.1, 1.71, .18), .0028, fino=2)
    c.volume('a', tubo(curva([(.011, 1.689, z), (0, 1.693, z + .004), (-.011, 1.689, z)], 5), .002), (-.02, 1.68, z - .01), (.02, 1.70, z + .012), .0022, fino=2); return c
@pezzo
def visore():
    """Visore avvolgente acceso."""
    c = testa('volto-visore'); g = ellisse((0, 1.69, .045), (.090, .085, .118)); c.volume('a', interseca(guscio(gonfia(g, .004), .006), lambda p: np.abs(p[..., 1] - 1.686) - .026 + .10 * np.maximum(.06 - p[..., 2], 0) * .3, lambda p: -.015 - p[..., 2], k=.005), (-.12, 1.64, -.03), (.12, 1.73, .19), .005); c.volume('luce', interseca(guscio(gonfia(g, .008), .004), lambda p: np.abs(p[..., 1] - 1.686) - .0145, lambda p: .075 - p[..., 2], k=.003), (-.12, 1.66, .05), (.12, 1.71, .19), .0042); return c
@pezzo
def occhialoni(): c = testa('volto-occhialoni'); occhialoni_(c, 1.687, .0); return c
@pezzo
def occhialoni_su(): c = testa('volto-occhialoni-su'); occhialoni_(c, 1.755, -.022); return c
def occhialoni_(c, y, dz):
    """Occhiali da pilota con cinghia."""
    for s in (1, -1): o = V(s * .034, y, .150 + dz); n = unit(V(s * .24, .0 if dz == 0 else .55, 1)); c.volume('a', togli(cilindro(o - n * .012, o + n * .016, .031, .027, .004), cilindro(o + n * .004, o + n * .03, .0215, .0215, .002)), o - .05, o + .05, .0042); c.volume('luce', ellisse(o + n * .007, (.0215, .0215, .009)), o - .04, o + .04, .004, fino=2)
    c.volume('a', capsula((-.01, y, .158 + dz), (.01, y, .158 + dz), .006), (-.03, y - .02, .12 + dz), (.03, y + .02, .19 + dz), .004, fino=2); g = ellisse((0, 1.712, .034), (.095, .125, .121)); c.volume('b', interseca(guscio(g, .004), lambda p: np.abs(p[..., 1] - y - .0) - .011, lambda p: p[..., 2] - .135 - dz, k=.003), (-.11, y - .03, -.1), (.11, y + .03, .16), .0048, fino=2)
@pezzo
def monolente():
    """Lente cibernetica sull'occhio sinistro, con la piastra alla tempia."""
    c = testa('volto-lente'); o = V(.0325, 1.686, .158); n = unit(V(.2, 0, 1)); c.volume('a', togli(cilindro(o - n * .012, o + n * .008, .0235, .021, .003), cilindro(o + n * .002, o + n * .03, .0165, .0165, .002)), o - .04, o + .04, .0032); c.volume('luce', ellisse(o + n * .003, (.017, .017, .008)), o - .03, o + .03, .0032); g = ellisse((0, 1.70, .034), (.082, .12, .114)); c.volume('a', interseca(guscio(g, .006), lambda p: np.abs(p[..., 1] - 1.69 + .15 * (p[..., 2] - .1)) - .013, lambda p: .052 - p[..., 0], k=.004), (.03, 1.65, .0), (.11, 1.73, .16), .0042); return c
@pezzo
def impianto():
    """Placca cibernetica alla tempia sinistra con due luci."""
    c = testa('volto-impianto'); g = ellisse((0, 1.70, .034), (.0815, .12, .114)); pl = lambda p: np.maximum(np.abs(p[..., 1] - 1.705) - .028, np.abs(p[..., 2] - .055) - .036 + .3 * np.abs(p[..., 1] - 1.705)); c.volume('a', interseca(guscio(g, .0062), pl, lambda p: .03 - p[..., 0], k=.003), (.04, 1.66, .0), (.11, 1.75, .12), .004)
    for dy in (.012, -.010): c.volume('luce', interseca(guscio(gonfia(g, .005), .003), lambda p, dy=dy: np.abs(p[..., 1] - 1.705 - dy) - .003, lambda p: np.abs(p[..., 2] - .056) - .022, lambda p: .03 - p[..., 0], k=.002), (.04, 1.66, .0), (.11, 1.75, .12), .003, fino=2)
    return c
@pezzo
def innesti():
    """Innesti sottili: un nervo di metallo dalla tempia alla mandibola a destra, lente accesa sull'occhio sinistro."""
    c = testa('volto-innesti'); su = albero(dal_corpo(np.where((sul > .45) | (Y < 1.52), -.1, .1)))
    def a_pelle(x, y, z, alto=.001): h = su.find_nearest(Vector((x, y, z))); return np.array(h[0]) + np.array(h[1]) * alto
    for s in (-1, 1):
        linea = [(.076, 1.735, .062), (.079, 1.712, .060), (.0785, 1.690, .048), (.075, 1.672, .052), (.073, 1.655, .062), (.066, 1.640, .078), (.058, 1.618, .096), (.052, 1.600, .104)]; Q = np.array([a_pelle(s * x, y, z, .0004) for x, y, z in linea]); c.volume('a', tubo(Q, [.0032, .0040, .0052, .0044, .0036, .0042, .0032, .0022]), Q.min(0) - .012, Q.max(0) + .012, .0021)
        T_ = np.array([a_pelle(s * x, y, z, .0005) for x, y, z in ((.070, 1.700, .085), (.060, 1.690, .104))]); c.volume('a', tubo(T_, [.0024, .0014]), T_.min(0) - .01, T_.max(0) + .01, .0017, fino=2)
        K = np.array([a_pelle(s * x, y, z, .0010) for x, y, z in ((.0785, 1.690, .048), (.073, 1.655, .062))]); c.volume('luce', tubo(K, [.0022, .0018]), K.min(0) - .01, K.max(0) + .01, .0016, fino=2)
    o = V(.034, 1.687, .150); n = unit(V(.22, 0, 1)); c.volume('b', interseca(ellisse(o - n * .012, (.030, .026, .020)), lambda p: np.abs(((p - o) * n).sum(-1) + .001) - .0042, k=.002), o - .04, o + .04, .0026); c.volume('luce', cilindro(o + n * .001, o + n * .006, .0095, .0078, .0015), o - .03, o + .03, .0021, fino=2)
    A = np.linspace(0, 2 * math.pi, 7)[:-1] + .3; w = unit(np.cross([0, 1, 0], n)); u = np.cross(n, w); c.volume('a', tubo([o + (w * math.cos(a) * 1.05 + u * math.sin(a) * .95) * .026 for a in A], .0024, chiuso=True), o - .04, o + .04, .0022); B = np.array([o + w * .025, o + w * .034 - n * .026, a_pelle(.0745, 1.694, .07, .002), a_pelle(.078, 1.690, .048, .002)]); c.volume('a', tubo(curva(B, 6), .0030), B.min(0) - .012, B.max(0) + .012, .0024); return c
@pezzo
def benda():
    """Benda su un occhio."""
    c = testa('volto-benda'); g = ellisse((0, 1.70, .037), (.0825, .12, .117)); c.volume('a', interseca(guscio(ellisse((0, 1.70, .034), (.090, .125, .121)), .0035), lambda p: np.abs(p[..., 1] - 1.70 - .32 * p[..., 0]) - .006, lambda p: p[..., 2] - .125, k=.002), (-.12, 1.64, -.1), (.12, 1.77, .17), .0045, fino=2); c.volume('a', unisci(interseca(guscio(g, .004), lambda p: np.hypot((p[..., 0] + .033) / 1.1, p[..., 1] - 1.686) - .024, lambda p: .07 - p[..., 2], k=.003), interseca(guscio(g, .0032), lambda p: np.abs(p[..., 1] - 1.70 - .32 * p[..., 0]) - .0045, k=.002), k=.003), (-.11, 1.65, -.1), (.11, 1.76, .17), .004); return c
@pezzo
def maschera():
    """Maschera che copre gli occhi, con le punte ai lati."""
    c = testa('volto-maschera'); P_ = PB; f = np.where((sul > .45) | (Z < .06), -.1, meno(.030 - np.abs(Y - 1.690) + .18 * np.maximum(ax - .03, 0), .074 - ax, np.hypot(ax - .0315, (Y - 1.685) * 1.45) - .0165)); p = dal_corpo(f); p.sposta(.0045); p.liscia(2, .4); p.colora(lambda q: .0035 - q.c['f'], 'c', .0015, .002); p.orlo(.004).metti(c, 'a'); return c
@pezzo
def mascherina():
    """Maschera che copre naso e bocca, con due filtri."""
    c = testa('volto-respiratore'); g = unisci(ellisse((0, 1.622, .118), (.046, .05, .062)), ellisse((0, 1.60, .09), (.058, .045, .06)), k=.02); dentro = ellisse((0, 1.63, .075), (.055, .075, .08)); c.volume('a', togli(interseca(g, lambda p: p[..., 1] - 1.664 + .35 * np.abs(p[..., 0]), k=.006), dentro, k=.003), (-.09, 1.54, .02), (.09, 1.69, .2), .005)
    for s in (1, -1): o = V(s * .045, 1.600, .148); n = unit(V(s * .9, -.15, .75)); c.volume('b', cilindro(o - n * .01, o + n * .016, .0195, .0195, .003), o - .04, o + .04, .0038); c.volume('luce', cilindro(o + n * .016, o + n * .0185, .0115, .0115, .001), o - .04, o + .04, .0032, fino=2)
    c.volume('c', interseca(guscio(ellisse((0, 1.68, .034), (.091, .125, .120)), .0036), lambda p: np.abs(p[..., 1] - 1.645 - .25 * (.03 - p[..., 2]) * .2) - .007, lambda p: p[..., 2] - .1, k=.002), (-.11, 1.6, -.1), (.11, 1.68, .11), .0045, fino=2); return c
@pezzo
def cuffie():
    """Cuffie con microfono."""
    c = testa('volto-cuffie'); cuffie_(c, True); return c
def cuffie_(c, mic):
    A = np.linspace(-1.62, 1.62, 30); C = np.stack([np.sin(A) * .096, 1.685 + np.cos(A) * .142, np.full(30, .022)], 1); c.volume('a', tubo(C, .0065), (-.12, 1.66, 0), (.12, 1.85, .05), .0045)
    for s in (1, -1): o = V(s * .090, 1.665, .026); c.volume('a', cilindro(o, o + V(s * .022, 0, 0), .035, .031, .008), o - .05, o + .05, .0048); c.volume('b', cilindro(o + V(s * .022, 0, 0), o + V(s * .026, 0, 0), .02, .018, .002), o - .05, o + .05, .004, fino=2)
    if mic: c.volume('a', tubo(curva([(.104, 1.65, .04), (.092, 1.61, .09), (.05, 1.602, .145), (.026, 1.606, .168)], 7), .0024), (-.01, 1.58, .02), (.12, 1.67, .19), .0032, fino=2); c.volume('b', ellisse((.022, 1.607, .17), (.009, .007, .007)), (0, 1.59, .15), (.04, 1.62, .19), .003, fino=2)
@pezzo
def cuffie_collo():
    """Cuffie appoggiate intorno al collo."""
    c = Capo('veste-cuffie-collo', morbido=True); A = np.linspace(.75, 2 * math.pi - .75, 36); C = np.stack([np.sin(A) * .084, 1.535 - .038 * np.cos(A), np.cos(A) * .080 + .004], 1); c.volume('a', tubo(C, .0095), (-.13, 1.45, -.13), (.13, 1.6, .12), .0055)
    for s in (1, -1): o = V(s * .058, 1.487, .078); n = unit(V(-s * .55, .35, 1)); c.volume('a', cilindro(o - n * .012, o + n * .012, .036, .033, .008), o - .055, o + .055, .0055); c.volume('b', cilindro(o + n * .006, o + n * .0175, .022, .02, .002), o - .05, o + .05, .0045, fino=2)
    return c
if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in PEZZI.items():
        if voglio and not any(n == v or v.endswith('*') and n.startswith(v[:-1]) for v in voglio): continue
        c = f(); t = c.nome.startswith(('volto', 'copri')); c.salva(tri=(3600, 1200, 380, 110) if t else (7000, 2600, 800, 220), **({'medie': 4}))
