"""Teste non umane di Cinema 3.0 (D-110), scolpite guardando i ritratti: bestie, macchine, pietre, piante.

Colori: a principale, b secondo, c terzo (bocca, interno orecchie), occhi, pupilla, osso denti e corna, scuro naso, metallo, luce.

    blender -b --factory-startup -P scripts/personaggi/teste.py -- [nomi…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stoffa import *
TESTE = {}; R0 = np.random.default_rng(7)
def testa(f): TESTE[f.__name__.replace('_', '-').strip('-')] = f; return f
LO, HI = (-.24, 1.46, -.24), (.24, 2.02, .36)
def vol(c, col, f, lo=LO, hi=HI, passo=.0058, fino=3, **k): return c.volume(col, f, lo, hi, passo, fino=fino, **k)
def collo(r=.064, y=1.64, z=.012, r2=None): return unisci(capsula((0, 1.47, -.006), (0, y, z), r * 1.12, r2 or r), ellisse((0, 1.49, -.006), (max(.098, r * 1.25), .055, max(.088, r * 1.15))), k=.04)
base_ = ellisse((0, 1.49, -.006), (.096, .052, .086))
def due(f): return doppio(f)
def occhi(c, x, y, z, r, pup=.45, taglio=0., verso=(0, 0, 1), palpebra=None, sporge=1., fino=3):
    """Due bulbi con la pupilla; `taglio` > 0 la stringe in verticale, < 0 in orizzontale; `palpebra` (colore, quanto copre sopra)."""
    for s in (1, -1):
        o = V(s * x, y, z); n = unit(V(s * verso[0], verso[1], verso[2])); w = unit(np.cross([0, 1, 0], n)); u = np.cross(n, w); b = lambda p: lung(p - o) - r
        c.volume('occhi', b, o - r * 1.3, o + r * 1.3, r * .14, fino=fino)
        if pup:
            kx, ky = (pup * (1 - taglio), pup) if taglio >= 0 else (pup, pup * (1 + taglio)); g = lambda p: np.maximum(lung(p - o) - r * 1.035, np.maximum((np.hypot(((p - o) @ w) / kx, ((p - o) @ u) / ky) - r) * min(kx, ky), r * .55 - ((p - o) @ n))); c.volume('pupilla', g, o - r * 1.3, o + r * 1.3, r * .075, fino=max(1, fino - 1))
        if palpebra: col, q, inc = (*palpebra, 0.)[:3]; c.volume(col, lambda p: np.maximum(np.abs(lung(p - o) - r * 1.07) - r * .09, r * (1 - 2 * q) - ((p - o) @ u) - inc * s * ((p - o) @ w) - .15 * np.maximum(-((p - o) @ n), 0)), o - r * 1.4, o + r * 1.4, r * .11, fino=3)
def cavo(c, col, Q, r, lati=6, fino=2):
    """Un cavo come maglia diretta: pochi triangoli, così non ruba dettaglio alla testa."""
    Q = np.asarray(Q, float); n = len(Q); T = unit(np.gradient(Q, axis=0)); S = unit(np.cross(T, V(.31, .2, .93))); N = np.cross(T, S); a = np.linspace(0, 2 * math.pi, lati, endpoint=False); P = (Q[:, None] + (S[:, None] * np.cos(a)[None, :, None] + N[:, None] * np.sin(a)[None, :, None]) * np.broadcast_to(r, (n,))[:, None, None]).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(lati), indexing='ij'); k = (i * lati + j).ravel(); h = (i * lati + (j + 1) % lati).ravel(); c.aggiungi(col, P, np.concatenate([np.stack([k, h, h + lati], 1), np.stack([k, h + lati, k + lati], 1)]), uv=np.column_stack([np.tile(a * .01, n), np.repeat(np.linspace(0, .2, n), lati)])); c.fino.append(fino)
def cono(a, b, r, tondo=.0012): return capsula(a, b, r, tondo)
def denti(c, punti, su=True, l=.014, r=.0042, col='osso', fino=2):
    fs = [cono(q, V(*q) + V(0, -l if su else l, 0) * (k[0] if k else 1), r) for q, *k in [(x if isinstance(x, tuple) and isinstance(x[0], (tuple, np.ndarray, list)) else (x,)) for x in punti]]; P = np.array([x[0] if isinstance(x, tuple) and isinstance(x[0], (tuple, np.ndarray, list)) else x for x in punti], float); c.volume(col, unisci(*fs, k=0), P.min(0) - l * 1.8, P.max(0) + l * 1.8, .0026, fino=fino)
def arco(f, n): return [V(*f(t)) for t in np.linspace(-1, 1, n)]
def orecchio(c, x, y, z, alto, largo, inclina=.3, avanti=0., col='a', dentro='c', punta=1., giro=0.):
    """Orecchio a conchiglia: fuori il colore del pelo, dentro la pelle."""
    for s in (1, -1):
        o = V(s * x, y, z); M = ruota3(avanti, s * giro, -s * inclina); R = M
        def sag(p): q = (p - o) @ R; h = np.clip(q[..., 1] / alto, 0, 1); w = largo * (1 - h ** (1.3 * punta)) * (.72 + .5 * h * (1 - h) * 2); return q, h, w
        def est(p): q, h, w = sag(p); return np.maximum(np.maximum(np.abs(q[..., 0]) - w, np.abs(q[..., 2] + .45 * largo - 7 * q[..., 0] ** 2 / largo * .1) - .006 - .010 * (1 - h)), np.maximum(-q[..., 1] - .02, q[..., 1] - alto)) * .75
        def int_(p): q, h, w = sag(p); return np.maximum(np.maximum(np.abs(q[..., 0]) - w * .74, np.abs(q[..., 2] + .45 * largo - 7 * q[..., 0] ** 2 / largo * .1 - .006 - .008 * (1 - h)) - .004), np.maximum(.006 - q[..., 1], q[..., 1] - alto * .86)) * .75
        d = max(alto, largo) * 1.5; c.volume(col, est, o - d, o + d, .0052); c.volume(dentro, int_, o - d, o + d, .005, fino=2)
def pelo(c, f, quanti, lunga, largo, dove=None, col='a', lo=LO, hi=HI, seme=0, fino=2, **k):
    """Ciuffi sulla superficie `f`, dove `dove`(punto) è vero."""
    P, t = superficie(f, lo, hi, .0125); n = normali(P, t); m = np.ones(len(P), bool) if dove is None else dove(P); ciuffi(c, col, P[m], n[m], min(quanti, int(m.sum())), lunga, largo, np.random.default_rng(seme), fino=fino, da_corpo=False, **k)
T = lambda nome, **k: Capo('testa-' + nome, **k)
dietro = lambda P: (P[:, 2] < .05) & (P[:, 1] > 1.5)

# --- Bestie -------------------------------------------------------------------------------------------------------------------------------
@testa
def lupo(c=None, nome='lupo', bocca=False, x0=0., extra=True):
    c = c or T(nome); muso = unisci(capsula((0, 1.700, .085), (0, 1.676, .215), .052, .030), ellisse((0, 1.672, .232), (.028, .022, .020)), k=.03); ap = .05 if bocca else 0
    f = unisci(collo(.078), ellisse((0, 1.738, .018), (.094, .088, .104)), due(ellisse((.058, 1.698, .035), (.046, .058, .055))), due(ellisse((.034, 1.752, .096), (.030, .018, .030))), muso, k=.04); gola = unisci(capsula((0, 1.646 - ap * .3, .05), (0, 1.643 - ap, .195), .036, .019), k=.02); taglio = scatola((0, 1.657, .2), (.06, .0022, .115), .002) if not bocca else capsula((0, 1.645, .1), (0, 1.632, .26), .02, .027)
    f = togli(unisci(f, gola, k=.018), taglio, due(ellisse((.0395, 1.727, .112), (.019, .0125, .018))), k=.008); vol(c, 'a', f); vol(c, 'b', interseca(gonfia(unisci(muso, gola, k=.018), .0022), lambda p: p[..., 1] - 1.682 + .25 * (p[..., 2] - .1), lambda p: .095 - p[..., 2], lambda p: -taglio(p), k=.004), fino=2)
    vol(c, 'scuro', unisci(ellisse((0, 1.694, .249), (.0175, .0125, .012)), due(ellisse((.009, 1.69, .255), (.006, .005, .005))), k=.006), (-.03, 1.67, .2), (.03, 1.72, .28), .003); occhi(c, .0395, 1.727, .102, .0165, .42, verso=(.45, .05, 1), palpebra=('a', .30, .5))
    orecchio(c, .058, 1.795, .004, .105, .038, .22, .05, giro=.35)
    if bocca: vol(c, 'c', interseca(gonfia(taglio, -.005), lambda p: p[..., 1] - 1.636, lambda p: p[..., 2] - .215, lambda p: .06 - p[..., 2], k=.006), (-.05, 1.58, .04), (.05, 1.69, .24), .0045)
    denti(c, [(s * x, 1.666, z) for s in (1, -1) for x, z in ((.016, .236), (.022, .215), (.0265, .190), (.03, .165))], l=.018 if bocca else .010); denti(c, [(s * x, 1.648 - ap, z) for s in (1, -1) for x, z in ((.013, .205), (.018, .185), (.022, .160))], False, .015 if bocca else .006)
    pelo(c, f, 380, (.035, .07), .016, lambda P: (P[:, 2] < .055) & (P[:, 1] < 1.76) & (P[:, 1] > 1.48) | (P[:, 2] < -.02) & (P[:, 1] < 1.82), verso=lambda q: V(0, 0, -.9), giu=.7, seme=2); return c
@testa
def cerberi():
    """Tre teste di cane: una in mezzo, due ai lati."""
    c = lupo(None, 'cerberi', True); c.extra['ricco'] = 2; k = len(c.parti); base = list(zip(c.parti, c.fino))
    for s in (1, -1):
        M = ruota3(.10, s * .62, -s * .16); o = V(0, 1.50, -.02)
        for q, f in base: c.parti.append({**q, 'P': (q['P'] - o) @ M.T * .93 + o + V(s * .145, -.035, -.02)}); c.fino.append(min(f, 2))
    return c
@testa
def orso():
    c = T('orso'); muso = unisci(capsula((0, 1.692, .09), (0, 1.683, .185), .056, .043), k=.02); f = unisci(collo(.095), ellisse((0, 1.735, .012), (.118, .108, .116)), due(ellisse((.07, 1.69, .03), (.055, .06, .06))), muso, ellisse((0, 1.768, .085), (.05, .025, .03)), capsula((0, 1.655, .06), (0, 1.650, .165), .04, .030), k=.045)
    f = togli(f, scatola((0, 1.663, .2), (.05, .0018, .09), .0018), due(ellisse((.046, 1.727, .112), (.013, .011, .018))), k=.006); vol(c, 'a', f); vol(c, 'b', interseca(gonfia(muso, .003), lambda p: .105 - p[..., 2], lambda p: -scatola((0, 1.663, .2), (.05, .0018, .09), .0018)(p), k=.006), fino=2); vol(c, 'scuro', ellisse((0, 1.712, .222), (.022, .015, .014)), (-.04, 1.68, .18), (.04, 1.74, .25), .0035); occhi(c, .046, 1.727, .104, .0115, .5, verso=(.35, 0, 1), palpebra=('a', .35))
    for s in (1, -1): o = V(s * .092, 1.822, -.005); vol(c, 'a', togli(ellisse(o, (.036, .036, .022)), ellisse(o + V(-s * .002, 0, .018), (.024, .024, .014)), k=.006), o - .05, o + .05, .0052); vol(c, 'c', ellisse(o + V(-s * .002, 0, .003), (.024, .024, .01)), o - .05, o + .05, .0052, fino=2)
    pelo(c, f, 420, (.03, .055), .018, lambda P: (P[:, 2] < .09) & (P[:, 1] > 1.48) & (P[:, 1] < 1.84), verso=lambda q: V(0, 0, -.6), giu=.7, seme=3); return c
@testa
def gatto():
    c = T('gatto'); muso = unisci(due(ellisse((.017, 1.672, .122), (.024, .019, .020))), ellisse((0, 1.650, .108), (.022, .014, .022)), ellisse((0, 1.692, .115), (.014, .018, .020)), k=.012); f = unisci(collo(.062), ellisse((0, 1.722, .022), (.098, .088, .092)), due(ellisse((.055, 1.688, .045), (.042, .042, .045))), muso, k=.026); f = togli(f, due(gira(ellisse((.043, 1.718, .104), (.025, .0175, .02)), 0, 0, .25, (.043, 1.718, .104))), k=.006); vol(c, 'a', f); vol(c, 'b', interseca(gonfia(muso, .002), lambda p: p[..., 1] - 1.685, lambda p: .1 - p[..., 2], k=.004), fino=2)
    vol(c, 'c', unisci(ellisse((0, 1.689, .139), (.0085, .006, .006)), capsula((0, 1.685, .141), (0, 1.672, .141), .0018), k=.003), (-.02, 1.66, .12), (.02, 1.70, .155), .0026); occhi(c, .043, 1.718, .088, .0235, .62, .62, verso=(.35, 0, 1), palpebra=('a', .2, .5)); orecchio(c, .058, 1.778, .012, .092, .044, .32, .05, giro=.25)
    vol(c, 'osso', unisci(*[tubo(curva([(s * .024, 1.674 - i * .006, .134), (s * .07, 1.676 - i * .012 + .006, .126), (s * .125, 1.665 - i * .018, .095)], 5), [.0013] * 11) for s in (1, -1) for i in range(3)], k=0), (-.14, 1.6, .07), (.14, 1.70, .15), .0028, fino=1); pelo(c, f, 260, (.022, .045), .013, lambda P: (P[:, 2] < .05) & (P[:, 1] > 1.48) & (P[:, 1] < 1.74), verso=lambda q: V(0, 0, -.6), giu=.8, seme=4); return c
@testa
def topo():
    c = T('topo'); muso = capsula((0, 1.702, .08), (0, 1.668, .225), .055, .015); f = unisci(collo(.072), ellisse((0, 1.735, .005), (.086, .088, .105)), due(ellisse((.046, 1.692, .055), (.04, .042, .05))), muso, capsula((0, 1.655, .06), (0, 1.648, .175), .03, .013), k=.035); f = togli(f, scatola((0, 1.655, .2), (.04, .0018, .1), .0018), due(ellisse((.040, 1.725, .108), (.0135, .012, .016))), k=.006); vol(c, 'a', f); vol(c, 'c', ellisse((0, 1.672, .240), (.0115, .009, .009)), (-.02, 1.65, .22), (.02, 1.69, .26), .0026); occhi(c, .040, 1.726, .098, .0145, .55, verso=(.5, .1, 1), palpebra=('a', .28, .5))
    for s in (1, -1): o = V(s * .096, 1.815, -.012); w = unit(V(s * .25, 0, 1)); P0 = lambda p, k=0.: np.maximum(np.hypot(((p - o) @ unit(np.cross([0, 1, 0], w))) / 1.0, (p[..., 1] - o[1]) / 1.08) - .060 + k, np.abs((p - o) @ w + .35 * np.hypot((p - o) @ unit(np.cross([0, 1, 0], w)), p[..., 1] - o[1]) ** 2 / .06 - (.004 if k else 0)) - .0048); vol(c, 'a', unisci(P0, capsula(o + V(-s * .02, -.045, 0), o + V(-s * .04, -.08, .01), .018, .024), k=.012), o - .09, o + .09, .0052); vol(c, 'c', lambda p: P0(p, .011), o - .09, o + .09, .0048, fino=2)
    denti(c, [((s * .005, 1.663, .222), 1) for s in (1, -1)], l=.022, r=.0045); vol(c, 'osso', unisci(*[tubo(curva([(s * .012, 1.67 - i * .005, .215), (s * .06, 1.675 - i * .012, .20), (s * .11, 1.655 - i * .016, .17)], 5), [.0012] * 11) for s in (1, -1) for i in range(3)], k=0), (-.13, 1.59, .14), (.13, 1.70, .24), .0027, fino=1); pelo(c, f, 320, (.025, .055), .012, lambda P: (P[:, 2] < .07) & (P[:, 1] > 1.48), verso=lambda q: V(0, 0, -.9), giu=.5, seme=5); return c
@testa
def gufo():
    """Barbagianni: disco bianco a cuore, becco stretto, occhi neri, piume fitte."""
    c = T('gufo', ricco=1); cranio = unisci(collo(.092), ellisse((0, 1.735, .008), (.134, .126, .122)), k=.06)
    def cuore(p): x, y = np.abs(p[..., 0]), p[..., 1] - 1.722; return np.hypot(x - .046, (y - .010) / 1.18) - .066 - .012 * np.clip(-y / .08, 0, 1) + .55 * np.maximum(-y - .02, 0) * (x / .05) - .0
    disco = lambda p: unisci(cuore, lambda q: np.maximum(np.abs(q[..., 0]) - .040 - .5 * (q[..., 1] - 1.655), np.maximum(1.628 - q[..., 1], q[..., 1] - 1.70)), k=.02)(p)
    conca = lambda p: .108 + .020 * np.clip(np.abs(p[..., 0]) / .03, 0, 1) * 0 - .9 * (np.abs(p[..., 0]) - .047) ** 2 / .047 - 1.6 * (p[..., 1] - 1.712) ** 2 + .016 * np.exp(-(p[..., 0] / .011) ** 2)
    f = togli(cranio, lambda p: np.maximum(disco(p), conca(p) - p[..., 2]), k=.006); vol(c, 'a', f); vol(c, 'b', lambda p: np.maximum(np.maximum(disco(p) + .002, p[..., 2] - conca(p) - .0035), conca(p) - .012 - p[..., 2]) * .8, (-.15, 1.58, .0), (.15, 1.85, .18), .0052)
    orlo_ = lambda p: np.maximum(np.abs(disco(p)) - .0075, np.abs(p[..., 2] - np.minimum(conca(p), .115) - .006 + .3 * np.maximum(np.abs(p[..., 0]) - .07, 0)) - .010) * .8; vol(c, 'c', orlo_, (-.15, 1.58, -.02), (.15, 1.86, .18), .0052)
    becco = gonfia(tubo(curva([(0, 1.722, .112), (0, 1.700, .136), (0, 1.672, .149), (0, 1.648, .146), (0, 1.630, .134)], 5), interpola([.006, .0100, .0105, .0075, .0014], 21)), .0); vol(c, 'osso', becco, (-.03, 1.63, .08), (.03, 1.73, .17), .0032); occhi(c, .0475, 1.716, .0935, .0265, .90, verso=(.18, 0, 1), palpebra=('b', .30, -.55))
    for s in (1, -1):  # sopracciglia di piume: dal becco salgono verso i ciuffi
        B = curva([(s * .008, 1.728, .124), (s * .040, 1.758, .122), (s * .084, 1.800, .088), (s * .118, 1.838, .040)], 9); N_ = np.array([unit(b - V(0, 1.72, .0)) for b in B]); D = unit(B[-1] - B[0]) + V(s * .15, .12, -.05); rb = np.random.default_rng(3)
        for col, al, q in (('a', .0, 3), ('c', .008, 2), ('b', -.007, 2)): W_ = np.repeat(B + V(0, al, 0), q, 0) + rb.normal(size=(len(B) * q, 3)) * .003; ciuffi(c, col, W_, np.repeat(N_, q, 0), len(W_), (.040, .062), .017, rb, da_corpo=False, giu=-.1, verso=lambda x, D=D: D * 2.2, spess=.28, curva_=.15, punta=3.2, sparso=.10, fino=3)
    P, t = superficie(cranio, LO, HI, .0125); n = normali(P, t); m = ~((disco(P) < .012) & (P[:, 2] > 0)) & (P[:, 1] > 1.49); r = np.random.default_rng(6); q = P[m]; col = (np.sin(q[:, 1] * 90 + 4 * np.sin(q[:, 0] * 40)) + r.normal(size=len(q)) * .6) > .5
    for k, C, qn in ((~col, 'a', 560), (col, 'c', 240)): ciuffi(c, C, q[k], n[m][k], qn, (.028, .042), .021, r, da_corpo=False, giu=1.3, verso=lambda x: V(0, 0, -1.2), spess=.12, curva_=.2, punta=4., sparso=.12)
    for s in (1, -1): ciuffi(c, 'c', np.array([[s * (.088 + .004 * i), 1.835 - .006 * i, .02 - .008 * i] for i in range(7)]), np.array([[s * .7, 1, -.1]] * 7), 7, (.045, .07), .024, r, da_corpo=False, giu=-.1, spess=.15, curva_=-.2, punta=3., sparso=.1)
    return c
@testa
def corvo():
    """Testa d'uccello con becco adunco e ciuffo."""
    c = T('corvo'); f = unisci(tubo(curva([(0, 1.46, -.01), (0, 1.58, -.012), (0, 1.70, .012), (0, 1.755, .03)], 6), interpola([.088, .066, .062, .068], 19)), ellisse((0, 1.768, .042), (.066, .064, .080)), k=.03); f = togli(f, due(ellisse((.050, 1.778, .076), (.013, .012, .012))), k=.005); vol(c, 'a', f); becco = togli(tubo(curva([(0, 1.768, .10), (0, 1.772, .15), (0, 1.758, .205), (0, 1.726, .232)], 6), interpola([.030, .024, .0145, .003], 19)), scatola((0, 1.751, .2), (.05, .0016, .1), .0016, (.12, 0, 0)), k=.003); vol(c, 'b', becco, (-.05, 1.70, .06), (.05, 1.82, .25), .004); occhi(c, .050, 1.780, .072, .0135, .5, verso=(.8, .05, .6), palpebra=('a', .28, .3))
    P, t = superficie(f, LO, HI, .0115); n = normali(P, t); m = (P[:, 1] > 1.47) & ~((P[:, 2] > .07) & (P[:, 1] > 1.74)); ciuffi(c, 'a', P[m], n[m], 620, (.03, .052), .019, np.random.default_rng(8), da_corpo=False, giu=.9, verso=lambda q: V(0, 0, -1.0), spess=.12, curva_=.25, punta=3.5, sparso=.14); g = np.array([[x * .012, 1.826 - abs(x) * .004, -.005 - abs(x) * .004] for x in range(-3, 4)]); ciuffi(c, 'b', g, np.tile([0, .8, -1.2], (7, 1)).astype(float), 7, (.07, .12), .017, np.random.default_rng(1), da_corpo=False, giu=-.15, curva_=-.1, spess=.15, punta=3., sparso=.15); return c
@testa
def cavallo():
    """Testa di cavallo con criniera mossa."""
    c = T('cavallo', ricco=1, catene=[]); f = unisci(tubo(curva([(0, 1.44, -.03), (0, 1.58, -.05), (0, 1.72, -.02), (0, 1.79, .03)], 6), interpola([.105, .088, .074, .066], 19)), tubo(curva([(0, 1.80, .02), (0, 1.775, .10), (0, 1.700, .215), (0, 1.660, .262)], 6), interpola([.066, .058, .038, .034], 19)), due(ellisse((.042, 1.728, .055), (.036, .062, .062))), due(ellisse((.030, 1.668, .255), (.018, .020, .026))), ellisse((0, 1.645, .245), (.030, .022, .028)), k=.035); f = togli(f, due(capsula((.019, 1.672, .292), (.030, 1.680, .278), .0055)), due(ellisse((.060, 1.787, .088), (.016, .016, .018))), lambda p: scatola((0, 1.648, .285), (.05, .0016, .035), .0016, (.35, 0, 0))(p), k=.005); vol(c, 'a', f, (-.2, 1.42, -.2), (.2, 1.96, .34)); occhi(c, .0545, 1.787, .084, .0185, .6, -.25, verso=(.9, .05, .45), palpebra=('a', .2)); orecchio(c, .036, 1.84, .0, .082, .022, .12, .0, dentro='b')
    r = np.random.default_rng(3)
    for i in range(34):
        k = i / 33; o = V(r.normal() * .010, 1.87 - .36 * k, .045 - .15 * math.sin(k * 2.2) - .02); s = 1 if i % 2 else -1; L = r.uniform(.15, .26); q = curva([o, o + V(s * .05, .025, -.05), o + V(s * .08, -.04 * L / .2, -.11), o + V(s * .06 + r.normal() * .03, -L * .55, -.16 - r.random() * .05)], 6); c.volume('b', tubo(q, interpola([.011, .016, .011, .002], len(q))), q.min(0) - .02, q.max(0) + .02, .006, fino=3 if i % 3 == 0 else 2)
    return c
@testa
def drago():
    """Drago di pietra e ingranaggi: muso lungo, zanne, corna piegate all'indietro."""
    c = T('drago'); sasso = lambda f, a=.006, s=1: mosso(f, a, 11, s, 'sassi'); ALTO = unisci(tubo(curva([(0, 1.765, .03), (0, 1.755, .13), (0, 1.725, .24), (0, 1.712, .285)], 6), interpola([.078, .058, .040, .030], 19)), ellisse((0, 1.765, -.005), (.090, .082, .095)), due(capsula((.045, 1.797, .095), (.058, 1.800, .02), .017, .024)), due(ellisse((.018, 1.745, .285), (.014, .013, .016))), collo(.085, 1.72, -.01), k=.028); BASSO = tubo(curva([(0, 1.690, .0), (0, 1.664, .11), (0, 1.640, .235)], 6), interpola([.060, .038, .022], 13)); bocca = capsula((0, 1.693, .09), (0, 1.683, .31), .010, .020)
    vol(c, 'a', sasso(togli(unisci(ALTO, BASSO, k=.02), bocca, due(ellisse((.055, 1.780, .088), (.017, .010, .016))), due(ellisse((.018, 1.752, .302), (.006, .006, .008))), k=.006)), (-.16, 1.46, -.14), (.16, 1.88, .34), .0056); vol(c, 'c', interseca(capsula((0, 1.672, .04), (0, 1.662, .23), .016, .012), lambda p: p[..., 2] - .24, k=.004), (-.05, 1.64, .02), (.05, 1.73, .27), .005, fino=2)
    denti(c, [(s * x, 1.712 - z * .03, z) for s in (1, -1) for x, z in ((.022, .288), (.029, .262), (.033, .235), (.037, .205), (.041, .175), (.045, .145))], l=.026, r=.0062); denti(c, [(s * x, 1.655, z) for s in (1, -1) for x, z in ((.016, .225), (.022, .20), (.027, .17), (.031, .14))], False, .022, .0055); occhi(c, .053, 1.781, .080, .0145, .5, .7, verso=(.7, .05, .7), palpebra=('a', .3, .6))
    for s in (1, -1):
        for o, d, r in (((.055, 1.825, -.02), (.07, .09, -.15), .021), ((.078, 1.775, -.04), (.075, .03, -.12), .016), ((.075, 1.72, -.03), (.06, -.02, -.10), .013)): o = V(*o) * [s, 1, 1]; d = V(*d) * [s, 1, 1]; q = curva([o, o + d * .55 + V(0, .015, 0), o + d], 6); vol(c, 'b', mosso(tubo(q, interpola([r, r * .7, .002], len(q))), .0016, 40, 2), q.min(0) - .03, q.max(0) + .03, .005)
    for i in range(6): z = .09 - i * .035; o = V(0, 1.818 + .03 * math.sin(i * .6) - .002 * i, z); vol(c, 'b', cono(o, o + V(0, .045 - .003 * i, -.03), .013), o - .06, o + .06, .005, fino=2)
    return c
@testa
def gargolla():
    c = T('gargolla'); g = lambda f: mosso(f, .0035, 14, 4, 'sassi'); f = unisci(collo(.085), ellisse((0, 1.738, .015), (.100, .088, .098)), due(capsula((.018, 1.765, .105), (.072, 1.785, .078), .019, .014)), ellisse((0, 1.690, .105), (.058, .046, .058)), ellisse((0, 1.705, .157), (.027, .021, .018)), due(ellisse((.055, 1.690, .07), (.036, .032, .04))), ellisse((0, 1.640, .098), (.046, .026, .048)), k=.022); f = togli(f, due(ellisse((.040, 1.742, .112), (.018, .012, .016))), due(ellisse((.012, 1.697, .172), (.006, .005, .008))), lambda p: np.maximum(np.abs(p[..., 1] - 1.662 - .010 * np.cos(p[..., 0] * 55)) - .0035, .07 - p[..., 2]), k=.006); vol(c, 'a', g(f)); occhi(c, .040, 1.742, .101, .0155, .45, verso=(.3, 0, 1), palpebra=('a', .25, .7)); denti(c, [((s * .030, 1.652, .143), 1) for s in (1, -1)], False, .032, .0075); denti(c, [((s * .016, 1.668, .150), 1) for s in (1, -1)], True, .014, .005); orecchio(c, .085, 1.745, .0, .105, .034, .95, .0, dentro='b', giro=.3)
    for s in (1, -1): q = curva([(s * .045, 1.815, .05), (s * .062, 1.865, .035), (s * .058, 1.90, .0)], 6); vol(c, 'b', tubo(q, interpola([.017, .012, .002], len(q))), q.min(0) - .03, q.max(0) + .03, .005)
    return c
@testa
def falena():
    """Falena: occhi grandi, antenne piumate, collare di pelo."""
    c = T('falena', catene=[]); f = unisci(collo(.06), ellisse((0, 1.735, .015), (.096, .098, .092)), ellisse((0, 1.672, .085), (.030, .034, .034)), k=.035); f = togli(f, due(ellisse((.060, 1.737, .068), (.041, .047, .036))), k=.006); vol(c, 'a', f); occhi(c, .055, 1.736, .048, .047, .55, verso=(.55, 0, 1), palpebra=('a', .12)); pelo(c, f, 420, (.022, .04), .012, lambda P: (P[:, 2] < .09) & (P[:, 1] > 1.64) & ~((np.abs(P[:, 0]) > .02) & (P[:, 2] > .045)), verso=lambda q: V(0, .2, -.6), giu=.2, seme=6)
    col = unisci(ellisse((0, 1.535, .0), (.13, .085, .115)), k=.02); vol(c, 'b', col, (-.16, 1.43, -.14), (.16, 1.64, .14)); pelo(c, col, 620, (.05, .085), .02, lambda P: P[:, 1] > 1.47, 'b', seme=7, giu=1.1)
    for s in (1, -1):
        q = curva([(s * .032, 1.812, .05), (s * .065, 1.90, .065), (s * .125, 1.965, .045), (s * .175, 1.975, .0)], 7); vol(c, 'c', tubo(q, interpola([.005, .0045, .003, .0015], len(q))), q.min(0) - .02, q.max(0) + .02, .0036); P = np.repeat(q[3:], 2, 0); d = unit(np.gradient(q, axis=0))[3:]; w = unit(np.cross(d, [0, 0, 1])); n = np.stack([w + d * .5, -w + d * .5], 1).reshape(-1, 3); ciuffi(c, 'c', P, n, len(P), (.032, .05), .0105, np.random.default_rng(3), da_corpo=False, giu=0, curva_=.1, spess=.15, punta=3, sparso=.05)
    return c
@testa
def mantide():
    c = T('mantide'); f = unisci(base_, capsula((0, 1.47, -.02), (0, 1.75, .0), .046, .036), tubo([(0, 1.790, .01), (0, 1.735, .05), (0, 1.66, .088), (0, 1.630, .096)], [.050, .046, .026, .013]), due(capsula((.03, 1.785, .02), (.085, 1.800, .01), .032, .026)), ellisse((0, 1.77, .0), (.075, .05, .055)), k=.03); f = togli(f, due(ellisse((.094, 1.79, .036), (.032, .05, .03))), k=.005); vol(c, 'a', f); vol(c, 'b', unisci(due(capsula((.012, 1.648, .104), (.018, 1.610, .100), .006, .002)), due(capsula((.020, 1.79, .060), (.010, 1.70, .084), .0042, .003)), k=.004), (-.05, 1.59, .03), (.05, 1.82, .14), .0036, fino=2); occhi(c, .086, 1.792, .030, .041, .16, verso=(.5, 0, 1))
    for s in (1, -1): q = curva([(s * .018, 1.822, .05), (s * .04, 1.92, .075), (s * .10, 2.02, .04), (s * .16, 2.06, -.04)], 7); vol(c, 'b', tubo(q, interpola([.0055, .004, .003, .0015], len(q))), q.min(0) - .02, q.max(0) + .02, .0036, fino=2)
    return c
@testa
def chiocciola():
    c = T('chiocciola'); f = unisci(ellisse((0, 1.68, .03), (.125, .10, .11)), ellisse((0, 1.58, -.01), (.145, .11, .13)), due(ellisse((.046, 1.655, .11), (.045, .030, .034))), due(tubo(curva([(.045, 1.745, .07), (.065, 1.83, .085), (.085, 1.925, .10)], 6), interpola([.024, .015, .013], 13))), k=.035); f = togli(f, lambda p: np.maximum(np.abs(p[..., 1] - 1.648 - .35 * np.abs(p[..., 0]) ** 1.5) - .0022, np.maximum(.08 - p[..., 2], np.abs(p[..., 0]) - .065)), due(ellisse((.048, 1.706, .12), (.022, .014, .02))), k=.005); vol(c, 'a', f, (-.22, 1.44, -.2), (.22, 1.98, .2)); occhi(c, .048, 1.706, .110, .020, .5, -.3, verso=(.25, 0, 1), palpebra=('a', .45)); vol(c, 'luce', due(sfera((.088, 1.938, .102), .019)), (-.12, 1.9, .06), (.12, 1.98, .14), .0045)
    O = V(0, 1.70, -.145); q = [O + V(0, math.cos(t) * r_, math.sin(t) * r_ * -1) for t, r_ in zip(np.linspace(0, 4.6 * math.pi, 90), np.linspace(.135, .006, 90))]; vol(c, 'b', tubo(np.array(q), np.linspace(.062, .022, 90)), (-.09, 1.48, -.36), (.09, 1.92, .07), .0072); return c
@testa
def pesce():
    """Pesce ambasciatore: fronte tonda, occhi laterali, pinne al posto delle orecchie, baffi."""
    c = T('pesce'); f = unisci(collo(.088), ellisse((0, 1.745, .015), (.118, .118, .120)), ellisse((0, 1.668, .085), (.070, .038, .062)), due(ellisse((.060, 1.682, .07), (.042, .035, .045))), k=.04); f = togli(f, lambda p: np.maximum(np.abs(p[..., 1] - 1.665 + 2.2 * p[..., 0] ** 2) - .0024, np.maximum(.07 - p[..., 2], np.abs(p[..., 0]) - .065)), due(ellisse((.066, 1.742, .092), (.023, .022, .02))), k=.006); vol(c, 'a', f); occhi(c, .064, 1.742, .080, .0235, .6, verso=(.55, 0, 1), palpebra=('a', .25, -.2)); pinne(c, .105, 1.725, -.005, .125, 'b')
    for s in (1, -1): q = curva([(s * .03, 1.655, .145), (s * .07, 1.61, .155), (s * .085, 1.56, .145), (s * .065, 1.52, .15)], 7); vol(c, 'a', tubo(q, interpola([.008, .007, .005, .0015], len(q))), q.min(0) - .02, q.max(0) + .02, .0042, fino=2)
    return c
def pinne(c, x, y, z, L, col='b', raggi=5, ang=(.9, -.75), fino=3, incl=.5):
    """Pinne a ventaglio con i raggi, al posto delle orecchie."""
    for s in (1, -1):
        o = V(s * x, y, z); A = np.linspace(ang[0], ang[1], raggi); W = unit(V(s, 0, -incl)); pt = [o + (W * math.cos(a) + V(0, math.sin(a), 0)) * L * (1 - .18 * abs(a - .1)) for a in A]; n = unit(np.cross(W, [0, 1, 0])); c.volume('osso' if col == 'osso' else 'a', unisci(*[capsula(o, q, .0055, .0016) for q in pt], k=.003), o - L * 1.25, o + L * 1.25, .0045, fino=min(fino, 2)); P, t = [], []
        m = 7; Rr = np.linspace(.06, 1, 9); AA = np.linspace(ang[0], ang[1], (raggi - 1) * m + 1); K = len(AA)
        for r_ in Rr:
            for i, a in enumerate(AA): u = (i % m) / m; bordo = 1 - .22 * (4 * u * (1 - u)); P.append(o + (W * math.cos(a) + V(0, math.sin(a), 0)) * L * (1 - .18 * abs(a - .1)) * r_ * bordo + n * (.006 * math.sin(a * 9) * r_))
        i, j = np.meshgrid(np.arange(len(Rr) - 1), np.arange(K - 1), indexing='ij'); a, b = (i * K + j).ravel(), (i * K + j + 1).ravel(); t = np.concatenate([np.stack([a, b, b + K], 1), np.stack([a, b + K, a + K], 1)]); c.aggiungi(col, np.array(P), t, tinta=np.repeat(.75 + .4 * Rr, K)); c.fino.append(fino)
@testa
def rospo():
    """Dottore anfibio: testa larga, quattro occhi, collo lungo."""
    c = T('rospo'); f = unisci(base_, tubo(curva([(0, 1.46, -.01), (0, 1.56, -.006), (0, 1.66, .0)], 6), interpola([.058, .042, .045], 13)), ellisse((0, 1.745, .010), (.115, .075, .098)), ellisse((0, 1.708, .075), (.082, .038, .055)), due(ellisse((.068, 1.785, .065), (.034, .033, .032))), due(ellisse((.028, 1.812, .045), (.020, .018, .018))), k=.03); f = togli(f, lambda p: np.maximum(np.abs(p[..., 1] - 1.700 - 1.1 * p[..., 0] ** 2) - .002, np.maximum(.03 - p[..., 2], np.abs(p[..., 0]) - .085)), due(ellisse((.073, 1.786, .088), (.022, .020, .018))), k=.005); vol(c, 'a', f); occhi(c, .070, 1.786, .077, .0245, .55, -.3, verso=(.45, 0, 1), palpebra=('a', .22)); occhi(c, .028, 1.816, .052, .0125, .55, -.3, verso=(.2, .3, 1)); vol(c, 'b', unisci(*[ellisse((s * x, y, z), (.008, .005, .008)) for s in (1, -1) for x, y, z in ((.05, 1.828, .0), (.08, 1.808, -.02), (.03, 1.823, -.03), (.095, 1.76, .02))], k=0), (-.13, 1.72, -.07), (.13, 1.85, .05), .004, fino=1); return c
@testa
def narvalo():
    c = T('narvalo'); f = unisci(collo(.11, 1.62), ellisse((0, 1.735, .015), (.118, .112, .125)), ellisse((0, 1.690, .09), (.080, .050, .062)), due(capsula((.02, 1.765, .125), (.075, 1.782, .095), .016, .012)), ellisse((0, 1.640, .07), (.072, .038, .065)), k=.035); f = togli(f, lambda p: np.maximum(np.abs(p[..., 1] - 1.665 + 1.6 * p[..., 0] ** 2) - .0024, np.maximum(.07 - p[..., 2], np.abs(p[..., 0]) - .07)), due(ellisse((.052, 1.740, .118), (.014, .009, .014))), k=.006); vol(c, 'a', f); occhi(c, .052, 1.740, .108, .0125, .5, verso=(.4, 0, 1), palpebra=('a', .35, .5))
    a, b = V(.012, 1.700, .135), V(-.03, 1.745, .62); d = unit(b - a); L = np.linalg.norm(b - a); w = unit(np.cross(d, [0, 1, 0])); u = np.cross(w, d); f2 = lambda p: (lambda t, x, y: np.hypot(x, y) - np.interp(t, [0, L], [.021, .002]) * (1 + .10 * np.sin(np.arctan2(y, x) + t * 95)))((p - a) @ d, (p - a) @ w, (p - a) @ u); vol(c, 'osso', interseca(f2, lambda p: np.maximum(-((p - a) @ d) - .02, (p - a) @ d - L), k=.002), np.minimum(a, b) - .04, np.maximum(a, b) + .04, .0052); return c
@testa
def tricheco():
    c = T('tricheco'); f = unisci(collo(.115, 1.62), ellisse((0, 1.735, .005), (.118, .112, .118)), due(ellisse((.034, 1.680, .112), (.045, .034, .038))), ellisse((0, 1.635, .075), (.065, .034, .055)), ellisse((0, 1.706, .118), (.026, .020, .024)), due(capsula((.02, 1.762, .108), (.07, 1.768, .085), .016, .012)), k=.03); f = togli(f, due(ellisse((.050, 1.735, .108), (.015, .010, .015))), due(ellisse((.010, 1.710, .142), (.005, .004, .006))), k=.006); vol(c, 'a', f); occhi(c, .050, 1.735, .098, .0135, .5, verso=(.35, 0, 1), palpebra=('a', .32, .5))
    for s in (1, -1): q = curva([(s * .034, 1.672, .118), (s * .037, 1.63, .138), (s * .033, 1.575, .132)], 6); vol(c, 'osso', tubo(q, interpola([.012, .010, .002], len(q))), q.min(0) - .03, q.max(0) + .03, .0042)
    vol(c, 'b', unisci(*[sfera((s * (.02 + .014 * i), 1.684 - .012 * j, .147 - .006 * i), .0032) for s in (1, -1) for i in range(3) for j in range(2)], k=0), (-.07, 1.66, .12), (.07, 1.70, .16), .0025, fino=1); return c
@testa
def abisso():
    """Pescatore degli abissi: bocca enorme, zanne di vetro, lanterna sulla fronte."""
    c = T('abisso'); bocca = lambda p: np.maximum(np.maximum(np.abs(p[..., 1] - 1.672 - 3.2 * p[..., 0] ** 2) - .013 + .9 * p[..., 0] ** 2, np.abs(p[..., 0]) - .098), .035 - p[..., 2]); f = unisci(collo(.10, 1.62), ellisse((0, 1.745, .012), (.118, .104, .116)), ellisse((0, 1.670, .068), (.108, .060, .078)), due(capsula((.022, 1.772, .112), (.08, 1.79, .08), .019, .013)), k=.04); g = togli(mosso(f, .003, 20, 5), bocca, due(ellisse((.055, 1.748, .110), (.019, .014, .016))), k=.007); vol(c, 'a', g); vol(c, 'c', interseca(gonfia(f, -.022), lambda p: np.abs(p[..., 1] - 1.68) - .04, k=.006), (-.11, 1.6, -.02), (.11, 1.75, .14), .007, fino=2); occhi(c, .055, 1.749, .099, .0165, .35, verso=(.35, 0, 1), palpebra=('a', .25, .5))
    X_ = np.linspace(-.085, .085, 13); z = lambda x: .068 + .076 * math.sqrt(max(0, 1 - (x / .105) ** 2)) - .004; denti(c, [((x, 1.686 + 3.2 * x * x, z(x)), 1 + .5 * (i % 2)) for i, x in enumerate(X_)], True, .017, .0042); denti(c, [((x, 1.658 + 3.2 * x * x, z(x)), 1 + .6 * (i % 2)) for i, x in enumerate(X_ + .006)], False, .018, .0042)
    q = curva([(0, 1.84, .05), (0, 1.94, .09), (0, 1.985, .17), (0, 1.94, .235)], 7); vol(c, 'a', tubo(q, interpola([.011, .007, .005, .004], len(q))), q.min(0) - .03, q.max(0) + .03, .0045); vol(c, 'luce', unisci(ellisse((0, 1.915, .238), (.018, .024, .018)), cono((0, 1.90, .238), (0, 1.865, .238), .008), k=.01), (-.04, 1.85, .2), (.04, 1.96, .28), .0045); pinne(c, .105, 1.735, -.01, .15, 'b', 6)
    for i in range(5): o = V(0, 1.845 - .012 * i * i * .6, .02 - i * .035); vol(c, 'b', cono(o, o + V(0, .05, -.03), .011), o - .07, o + .07, .005, fino=2)
    return c
@testa
def alieno():
    """Testa liscia e stretta con grandi occhi."""
    c = T('alieno'); f = unisci(base_, capsula((0, 1.47, -.005), (0, 1.63, .0), .045, .038), ellisse((0, 1.765, -.005), (.088, .105, .112)), ellisse((0, 1.680, .045), (.052, .062, .060)), ellisse((0, 1.640, .068), (.030, .024, .030)), k=.04); f = togli(f, due(gira(ellisse((.040, 1.718, .096), (.026, .017, .016)), 0, 0, .35, (.040, 1.718, .096))), lambda p: np.maximum(np.abs(p[..., 1] - 1.650) - .0015, np.maximum(.05 - p[..., 2], np.abs(p[..., 0]) - .018)), due(ellisse((.006, 1.680, .112), (.0025, .004, .006))), k=.006); vol(c, 'a', f); occhi(c, .040, 1.718, .076, .0265, .7, verso=(.45, 0, 1), palpebra=('a', .2, .5)); vol(c, 'b', unisci(*[ellisse((0, 1.868 - .004 * i * i, -.01 - i * .035), (.006, .006, .014)) for i in range(4)], k=.004), (-.03, 1.78, -.15), (.03, 1.89, .03), .004, fino=2); return c
@testa
def tondo():
    """Testa di mozzo spaziale: grande, tonda, con antenne e occhi neri."""
    c = T('tondo'); f = unisci(base_, capsula((0, 1.47, -.005), (0, 1.60, .0), .042, .038), ellisse((0, 1.745, .0), (.118, .122, .112)), ellisse((0, 1.668, .045), (.070, .050, .062)), k=.05); f = togli(f, due(ellisse((.050, 1.732, .098), (.027, .033, .018))), lambda p: np.maximum(np.abs(p[..., 1] - 1.655 - 4 * p[..., 0] ** 2) - .006 + 2.2 * p[..., 0] ** 2, np.maximum(.06 - p[..., 2], np.abs(p[..., 0]) - .045)), k=.006); vol(c, 'a', f); occhi(c, .048, 1.732, .072, .034, 0, verso=(.35, 0, 1)); vol(c, 'pupilla', due(ellisse((.049, 1.732, .083), (.0245, .0295, .0245))), (-.1, 1.68, .04), (.1, 1.79, .13), .005); vol(c, 'osso', lambda p: np.maximum(np.maximum(np.abs(p[..., 1] - 1.655 - 4 * p[..., 0] ** 2) - .005, np.abs(p[..., 0]) - .038), np.abs(p[..., 2] - .096 + 2.5 * p[..., 0] ** 2) - .004), (-.05, 1.63, .07), (.05, 1.69, .12), .0035, fino=2); vol(c, 'b', unisci(*[ellisse((s * x, y, z), (.009, .006, .007)) for s in (1, -1) for x, y, z in ((.045, 1.80, .088), (.075, 1.785, .075), (.02, 1.83, .07))], k=0), (-.1, 1.76, .05), (.1, 1.85, .11), .004, fino=1)
    for s in (1, -1): q = curva([(s * .035, 1.855, .01), (s * .055, 1.91, .015), (s * .095, 1.955, .01)], 6); vol(c, 'a', unisci(tubo(q, interpola([.007, .004, .004], len(q))), sfera(q[-1], .0125), k=.004), q.min(0) - .03, q.max(0) + .03, .004)
    return c

# --- Macchine -----------------------------------------------------------------------------------------------------------------------------
def snodo(c, r=.04, y=1.63, col='scuro'): vol(c, col, unisci(base_, *[toro((0, 1.545 + i * .021, 0), r, .010) for i in range(5)], cilindro((0, 1.47, 0), (0, y + .01, 0), r, r, .004), k=.004), (-.12, 1.42, -.11), (.12, y + .03, .10), .0055, fino=2)
def viti(c, punti, r=.006, col='metallo'): P = np.array(punti, float); vol(c, col, unisci(*[sfera(q, r) for q in P], k=0), P.min(0) - .015, P.max(0) + .015, .0032, fino=1)
def fari(c, x, y, z, r, col='metallo', verso=(0, 0, 1), lungo=.02):
    for s in (1, -1): o = V(s * x, y, z); n = unit(V(verso[0] * s, verso[1], verso[2])); vol(c, col, togli(cilindro(o - n * .02, o + n * lungo, r * 1.28, r * 1.2, .004), cilindro(o + n * (lungo - .010), o + n * (lungo + .03), r, r, .002), k=.002), o - r * 2.4, o + r * 2.4, max(.0035, r * .13)); vol(c, 'luce', ellisse(o + n * (lungo - .010), (r, r, r * .45)), o - r * 2, o + r * 2, max(.0035, r * .15))
@testa
def androide():
    """Casco nero senza volto, con una costellazione di punti accesi."""
    c = T('androide'); snodo(c, .042); g = unisci(ellisse((0, 1.735, .012), (.090, .112, .108)), ellisse((0, 1.668, .055), (.060, .065, .062)), k=.05); viso = lambda p: np.maximum(np.hypot(p[..., 0] / .068, (p[..., 1] - 1.705) / .088) - 1, .03 - p[..., 2]) * .06; vol(c, 'a', togli(g, interseca(gonfia(g, .01), viso, k=.003), k=.004)); vol(c, 'b', interseca(gonfia(g, -.003), gonfia(viso, -.0015), k=.004), fino=3); r = np.random.default_rng(4); pts = []
    for i in range(11): x, y = r.uniform(-.042, .042), r.uniform(1.655, 1.765); pts.append((x, y))
    P, n = [], []
    for x, y in pts:
        z = .2
        while g(np.array([[x, y, z]]))[0] > -.003: z -= .001
        P.append((x, y, z))
    vol(c, 'luce', unisci(*[sfera(q, .0038 + .002 * (i % 3 == 0)) for i, q in enumerate(P)], k=0), (-.07, 1.62, .05), (.07, 1.80, .15), .0024, fino=2); vol(c, 'metallo', unisci(due(cilindro((.085, 1.705, .01), (.102, 1.705, .01), .026, .022, .004)), due(capsula((.06, 1.65, .08), (.084, 1.70, .03), .007)), k=.004), (-.12, 1.63, -.04), (.12, 1.75, .11), .0045, fino=2); return c
@testa
def maschera_tre():
    """Volto di ceramica con tre occhi, sotto il cappuccio."""
    c = T('maschera-tre'); snodo(c, .038, 1.62); f = unisci(ellisse((0, 1.735, .012), (.080, .105, .095)), lambda p: np.maximum(np.abs(p[..., 0]) - np.interp(p[..., 1], [1.59, 1.64, 1.72, 1.82], [.018, .042, .068, .060]), np.maximum(np.abs(p[..., 2] - .065 + 3.5 * p[..., 0] ** 2) - .040, np.maximum(1.59 - p[..., 1], p[..., 1] - 1.83))), k=.02); righe = lambda p: np.minimum(np.abs(np.abs(p[..., 0]) - .022 - .25 * np.maximum(1.70 - p[..., 1], 0)), np.abs(p[..., 1] - 1.650 - .5 * np.abs(p[..., 0]))) - .0013; g = togli(f, due(ellisse((.034, 1.712, .098), (.017, .010, .016))), ellisse((0, 1.768, .108), (.009, .013, .012)), k=.003); vol(c, 'a', g); vol(c, 'b', gonfia(f, -.006), fino=2); vol(c, 'luce', unisci(due(ellisse((.034, 1.712, .090), (.014, .008, .010))), ellisse((0, 1.768, .100), (.007, .011, .008)), k=0), (-.06, 1.69, .07), (.06, 1.79, .12), .0032); return c
@testa
def robot():
    """Testa di robot con visiera accesa, mandibola e antenne laterali."""
    c = T('robot'); snodo(c, .044); g = unisci(scatola((0, 1.74, .010), (.082, .090, .092), .038), scatola((0, 1.668, .045), (.062, .050, .060), .024), k=.03); fess = scatola((0, 1.722, .12), (.064, .0155, .05), .008); g2 = togli(g, fess, lambda p: np.maximum(np.abs(p[..., 1] - 1.690) - .0015, .0 - p[..., 2] * 0 - .3), lambda p: np.maximum(np.abs(np.abs(p[..., 0]) - .026) - .0012, 1.765 - p[..., 1]), *[scatola((0, 1.668 - .014 * i, .11), (.028, .0032, .02), .002) for i in range(3)], k=.003); vol(c, 'a', g2); vol(c, 'scuro', interseca(gonfia(g, -.008), fess, k=.003), (-.08, 1.69, .06), (.08, 1.75, .12), .005); vol(c, 'luce', unisci(due(ellisse((.031, 1.722, .089), (.016, .0075, .012))), k=0), (-.06, 1.70, .07), (.06, 1.745, .11), .0035); vol(c, 'b', unisci(due(cilindro((.080, 1.715, .0), (.108, 1.715, .0), .030, .024, .005)), due(capsula((.100, 1.73, -.01), (.108, 1.83, -.035), .005, .003)), k=.004), (-.13, 1.67, -.06), (.13, 1.85, .05), .0045); viti(c, [(s * .060, 1.80, .088) for s in (1, -1)] + [(s * .05, 1.64, .098) for s in (1, -1)], .005); return c
@testa
def minatore():
    """Robot minatore: elmetto a fasce, un solo faro, mandibola a mola."""
    c = T('minatore'); snodo(c, .046); g = scatola((0, 1.705, .015), (.090, .075, .088), .03); vol(c, 'b', togli(g, scatola((0, 1.668, .1), (.055, .012, .05), .005), lambda p: np.abs(p[..., 1] - 1.695) - .0014, k=.003)); cupola = interseca(ellisse((0, 1.745, .01), (.112, .10, .118)), lambda p: 1.748 - p[..., 1], k=.004); vol(c, 'a', unisci(cupola, lambda p: np.maximum(np.hypot(p[..., 0] / .126, (p[..., 2] - .02) / .140) - 1, 0) * .12 + np.maximum(np.abs(p[..., 1] - 1.750) - .007, 0) - .002, k=.004), (-.15, 1.72, -.15), (.15, 1.87, .18)); vol(c, 'c', interseca(gonfia(cupola, .004), lambda p: np.abs(np.abs(p[..., 0]) - .045) - .012, k=.003), (-.15, 1.75, -.13), (.15, 1.88, .15), .0055, fino=2); o = V(.018, 1.722, .105); vol(c, 'metallo', togli(cilindro(o - V(0, 0, .02), o + V(0, 0, .028), .040, .037, .005), cilindro(o + V(0, 0, .016), o + V(0, 0, .05), .030, .030, .002)), o - .06, o + .06, .005); vol(c, 'luce', ellisse(o + V(0, 0, .016), (.030, .030, .013)), o - .05, o + .05, .0048); denti(c, [(x, 1.679, .108) for x in np.linspace(-.045, .045, 7)], True, .012, .0055, 'metallo'); denti(c, [(x, 1.657, .108) for x in np.linspace(-.040, .040, 6)], False, .012, .0055, 'metallo'); viti(c, [(math.sin(a) * .118, 1.752, .02 + math.cos(a) * .130) for a in np.linspace(0, 6.28, 13)], .005); return c
@testa
def fusibile():
    """Quadro elettrico con gli occhi accesi, bocca cucita, sportello e cavi."""
    c = T('fusibile'); snodo(c, .04); M = (0, 0, .05); vol(c, 'a', togli(scatola((0, 1.76, .0), (.112, .135, .082), .018, M), lambda p: np.maximum(np.abs(scatola((0, 1.76, .078), (.094, .117, .03), .012, M)(p)) - .0016, .07 - p[..., 2]), k=.003), (-.16, 1.58, -.12), (.16, 1.94, .12), .0064); fari(c, .042, 1.790, .072, .025, 'scuro', lungo=.022); vol(c, 'scuro', unisci(capsula((-.052, 1.695, .083), (.050, 1.700, .083), .0035), *[capsula((x, 1.680, .084), (x + .002, 1.716, .084), .0032) for x in np.linspace(-.045, .045, 6)], due(capsula((.022, 1.835, .083), (.064, 1.828, .083), .005)), k=.002), (-.08, 1.66, .06), (.08, 1.86, .10), .0032); vol(c, 'metallo', unisci(tubo(curva([(-.04, 1.885, 0), (-.03, 1.93, 0), (.03, 1.93, 0), (.04, 1.89, 0)], 6), .007), *[cilindro((.10, 1.70 + i * .045, -.02), (.132, 1.70 + i * .045, -.02), .012, .012, .003) for i in range(4)], k=.003), (-.06, 1.68, -.05), (.15, 1.95, .02), .005, fino=2)
    for i in range(3): q = curva([(-.10, 1.68 + i * .03, -.03), (-.16 - i * .01, 1.64, -.03), (-.13, 1.56, -.04), (-.07, 1.51, -.05)], 6); vol(c, 'scuro' if i % 2 else 'c', tubo(q, .0075), q.min(0) - .02, q.max(0) + .02, .0052, fino=2)
    viti(c, [(s * .088, y, .084) for s in (1, -1) for y in (1.66, 1.862)], .006); return c
@testa
def radio():
    """Radio di legno a valvole con antenne."""
    c = T('radio'); snodo(c, .04, 1.66); vol(c, 'a', togli(scatola((0, 1.765, .0), (.135, .098, .080), .026), *[scatola((s * .062, 1.785, .085), (.028, .040, .022), .008) for s in (1, -1)], k=.003), (-.17, 1.64, -.11), (.17, 1.89, .12), .0062); vol(c, 'luce', due(unisci(capsula((.062, 1.765, .068), (.062, 1.80, .068), .0125), k=0)), (-.1, 1.73, .04), (.1, 1.83, .1), .0045); o = V(0, 1.706, .078); vol(c, 'metallo', unisci(toro(o, .034, .005, asse=(0, 0, 1)), *[capsula(o + V(-.03 * math.sqrt(1 - k * k), k * .032, .002), o + V(.03 * math.sqrt(1 - k * k), k * .032, .002), .0026) for k in (-.6, -.2, .2, .6)], k=.001), o - .05, o + .05, .0034); vol(c, 'metallo', unisci(*[cilindro((x, 1.835, .078), (x, 1.835, .092), .008, .007, .002) for x in np.linspace(-.06, .06, 5)], due(cilindro((.132, 1.76, 0), (.152, 1.76, 0), .032, .026, .005)), k=0), (-.17, 1.7, -.05), (.17, 1.86, .11), .0045, fino=2)
    for s, h in ((1, .19), (-1, .22)): a, b = V(s * .05, 1.858, -.01), V(s * (.05 + h * .5), 1.858 + h, -.02); vol(c, 'metallo', unisci(capsula(a, b, .004, .0025), sfera(b, .009), cilindro(a - V(0, .01, 0), a + V(0, .012, 0), .013, .009, .002), k=.002), np.minimum(a, b) - .02, np.maximum(a, b) + .02, .004)
    return c
@testa
def semaforo():
    c = T('semaforo'); snodo(c, .045, 1.64); vol(c, 'a', unisci(scatola((0, 1.815, .0), (.078, .185, .065), .02), cilindro((0, 1.99, 0), (0, 2.02, 0), .05, .03, .006), k=.006), (-.12, 1.6, -.1), (.12, 2.05, .1), .007)
    for y, col in ((1.935, 'luce'), (1.815, 'c'), (1.695, 'b')): o = V(0, y, .066); vol(c, 'a', togli(cilindro(o - V(0, 0, .01), o + V(0, 0, .055), .052, .050, .003), cilindro(o + V(0, 0, .004), o + V(0, 0, .09), .045, .045, .002), lambda p, y=y: np.maximum(p[..., 1] - y + .012 + .0 * p[..., 2], .085 - p[..., 2])), o - .08, o + .08, .0052); vol(c, col, ellisse(o + V(0, 0, .004), (.045, .045, .018)), o - .07, o + .07, .0055)
    vol(c, 'a', due(scatola((.088, 1.815, -.02), (.012, .12, .02), .004)), (-.12, 1.68, -.06), (.12, 1.95, .03), .0055, fino=2); return c
@testa
def caveau():
    """Testa bassa da scafandro blindato con due oblò."""
    c = T('caveau'); vol(c, 'scuro', unisci(base_, cilindro((0, 1.47, 0), (0, 1.66, 0), .055, .05, .004), k=.03), (-.12, 1.42, -.11), (.12, 1.68, .10), .0075, fino=3); g = ellisse((0, 1.66, .0), (.20, .17, .17)); vol(c, 'a', interseca(g, lambda p: 1.55 - p[..., 1], k=.01), (-.23, 1.5, -.2), (.23, 1.86, .2), .0078); vol(c, 'b', unisci(interseca(gonfia(g, .007), lambda p: np.abs(p[..., 0]) - .013, k=.004), interseca(gonfia(g, .007), lambda p: np.abs(p[..., 1] - 1.64) - .012, k=.004), k=.003), (-.23, 1.5, -.2), (.23, 1.87, .2), .0068, fino=2); fari(c, .062, 1.725, .132, .027, 'metallo', verso=(.25, .15, 1), lungo=.026); viti(c, [(math.sin(a) * .205, 1.64, math.cos(a) * .175) for a in np.linspace(0, 6.28, 15)[:-1]], .0075); return c
@testa
def locomotiva():
    c = T('locomotiva'); vol(c, 'scuro', unisci(base_, cilindro((0, 1.47, 0), (0, 1.66, 0), .055, .05, .004), k=.03), (-.12, 1.42, -.11), (.12, 1.68, .10), .0075, fino=3); a, b = V(0, 1.735, -.12), V(0, 1.735, .12); vol(c, 'a', unisci(cilindro(a, b, .125, .125, .012), cilindro(b, b + V(0, 0, .018), .108, .095, .01), cilindro((0, 1.56, -.02), (0, 1.66, -.02), .07, .09, .01), k=.006), (-.16, 1.52, -.15), (.16, 1.9, .17), .007); vol(c, 'b', unisci(toro(b, .124, .009, asse=(0, 0, 1)), toro(a + V(0, 0, .1), .126, .008, asse=(0, 0, 1)), toro(a + V(0, 0, .02), .126, .008, asse=(0, 0, 1)), k=0), (-.16, 1.58, -.13), (.16, 1.89, .15), .0055, fino=2); vol(c, 'a', togli(unisci(cilindro((0, 1.84, .05), (0, 1.935, .05), .033, .040, .004), toro((0, 1.935, .05), .042, .010), k=.004), cilindro((0, 1.90, .05), (0, 1.98, .05), .030, .034, .002)), (-.07, 1.82, -.02), (.07, 1.96, .12), .0055); fari(c, .045, 1.772, .132, .021, 'metallo', lungo=.018); gr = lambda p: np.maximum(np.maximum(np.abs(p[..., 1] - 1.690) - .030 + 3 * p[..., 0] ** 2, np.abs(p[..., 0]) - .070), np.abs(p[..., 2] - .140) - .004); vol(c, 'luce', gr, (-.09, 1.64, .12), (.09, 1.74, .16), .005); vol(c, 'scuro', unisci(*[capsula((x, 1.66, .147), (x, 1.718, .147), .0055) for x in np.linspace(-.055, .055, 7)], k=0), (-.08, 1.64, .13), (.08, 1.74, .16), .0038, fino=2); return c
@testa
def scafo():
    """Prua di nave arrugginita: fasciame, murata, due fari e un albero con straccio."""
    c = T('scafo'); vol(c, 'scuro', unisci(base_, cilindro((0, 1.47, 0), (0, 1.66, 0), .055, .05, .004), k=.03), (-.12, 1.42, -.11), (.12, 1.68, .10), .0075, fino=3); pr = lambda p: np.maximum(np.maximum(np.abs(p[..., 0]) - (.165 * np.clip(1 - ((p[..., 2] + .16) / .46) ** 2.0, 0, 1) ** .6) * (.55 + .45 * np.clip((p[..., 1] - 1.56) / .30, 0, 1)), -.16 - p[..., 2]), np.maximum(1.56 - p[..., 1] + .45 * np.maximum(p[..., 2], 0) * 0, p[..., 1] - 1.865 - .30 * np.maximum(p[..., 2], 0) ** 1.2)) * .7; fas = lambda p: pr(p) + .0022 * (np.abs(((p[..., 1] * 26) % 1) - .5) < .07); vol(c, 'a', fas, (-.2, 1.52, -.2), (.2, 1.98, .34), .0075); vol(c, 'b', lambda p: np.maximum(np.abs(pr(p) - .004) - .007, np.abs(p[..., 1] - 1.855 - .28 * np.maximum(p[..., 2], 0) ** 1.2) - .012), (-.21, 1.8, -.2), (.21, 2.0, .35), .0068, fino=2); fari(c, .075, 1.775, .165, .024, 'metallo', verso=(.75, 0, .7), lungo=.030); vol(c, 'b', unisci(cilindro((0, 1.85, -.05), (0, 2.16, -.05), .012, .008, .002), capsula((-.10, 2.05, -.05), (.10, 2.06, -.05), .006), scatola((0, 1.90, -.08), (.065, .045, .05), .008), k=.004), (-.13, 1.83, -.16), (.13, 2.19, .01), .0058); vol(c, 'c', lastra([(-.09, 2.05), (.085, 2.055), (.07, 1.985), (.04, 2.0), (.01, 1.96), (-.03, 1.985), (-.075, 1.965)], .006, (0, 0, -.045), curva=lambda x, y: .012 * np.sin(x * 50)), (-.12, 1.93, -.08), (.12, 2.08, .0), .0052, fino=2); return c
@testa
def altoparlanti():
    """Testa coperta di coni da altoparlante, con una bocca a megafono."""
    c = T('altoparlanti', ricco=1); snodo(c, .034, 1.64, 'metallo'); g = unisci(ellisse((0, 1.735, .008), (.094, .108, .102)), ellisse((0, 1.672, .05), (.060, .055, .058)), k=.04); vol(c, 'a', g); q = [((.062, 1.775, .06), .026), ((-.062, 1.775, .06), .026), ((0, 1.812, .078), .017), ((.088, 1.72, .018), .028), ((-.088, 1.72, .018), .028), ((.066, 1.69, .072), .016), ((-.066, 1.69, .072), .016), ((.05, 1.83, .01), .022), ((-.05, 1.83, .01), .022), ((0, 1.74, -.1), .034), ((.06, 1.78, -.07), .024), ((-.06, 1.78, -.07), .024)]
    for p0, r in q:
        o = V(*p0); n = unit(V(o[0] / .094 ** 2, (o[1] - 1.735) / .108 ** 2, (o[2] - .008) / .102 ** 2)); vol(c, 'metallo', unisci(toro(o + n * .003, r, r * .16, asse=n), k=0), o - r * 1.6, o + r * 1.6, .0038, fino=2); vol(c, 'scuro', togli(cilindro(o - n * .012, o + n * .004, r * .95, r * .95, .001), sfera(o + n * r * .95, r * 1.12), k=.001), o - r * 1.6, o + r * 1.6, .0038, fino=2); vol(c, 'b', ellisse(o - n * .002, (r * .34,) * 3), o - r, o + r, .0034, fino=1)
    o = V(0, 1.662, .11); n = unit(V(0, -.05, 1)); vol(c, 'b', profilo(o, [(.018, -.03), (.022, 0), (.046, .045), (.052, .045), (.027, 0), (.024, -.03)], n), o - .09, o + .09, .0045); vol(c, 'luce', ellisse(o + n * .0, (.022, .022, .01)), o - .04, o + .04, .004); r = np.random.default_rng(2)
    for s in (1, -1):  # occhi socchiusi, accesi, sotto una palpebra di smalto
        o = V(s * .036, 1.738, .088); n = unit(V(s * .42, .08, 1)); w = unit(np.cross([0, 1, 0], n)); w = unit(w + V(0, s * .22, 0)); u = np.cross(n, w); vol(c, 'scuro', lambda p: (lung(np.stack([((p - o) @ w) / .027, ((p - o) @ u) / .0125, ((p - o) @ n) / .012], -1)) - 1) * .011, o - .04, o + .04, .003); vol(c, 'luce', lambda p: (lung(np.stack([((p - o) @ w) / .021, ((p - o) @ u) / .0070, ((p - o) @ n) / .0155], -1)) - 1) * .007, o - .04, o + .04, .0026)
    for i in range(34):  # cresta di cavi: parte dalla fronte e dalla sommità e ricade all'indietro
        k = i / 33; o = V(r.uniform(-.030, .030), 1.835 - .02 * abs(k - .4), .060 - .135 * k); d = unit(V(o[0] * 5 + r.uniform(-.25, .25), 1.1 - .7 * k, .15 - 1.1 * k)); L = r.uniform(.10, .16); q2 = curva([o - d * .012, o + d * L * .55, o + d * L + V(0, .012, -.045), o + d * L * 1.15 + V(0, -.045, -.100), o + d * L * 1.1 + V(0, -.13, -.125)], 5); cavo(c, 'scuro', q2, interpola([.0068, .0068, .0062, .0052, .003], len(q2)))
    return c
@testa
def tagliola():
    """Una tagliola da orso al posto della testa."""
    c = T('tagliola'); snodo(c, .045, 1.62)
    for s, aa, col in ((1, .42, 'a'), (-1, -.30, 'a')):
        R = ruota3(-aa, 0, 0); o = V(0, 1.685, -.06); A = np.linspace(-1.45, 1.45, 26); P = np.stack([np.sin(A) * .115, np.zeros(26), .02 + np.cos(A) * .21], 1) @ R.T + o; u = V(0, s, 0) @ R.T; vol(c, col, unisci(tubo(P, .0135), tubo(P + u * .018, .010), k=.008), P.min(0) - .05, P.max(0) + .05, .0058); vol(c, 'a', lambda p, R=R, o=o, s=s: np.maximum(np.maximum(np.hypot(((p - o) @ R)[..., 0] / .115, (((p - o) @ R)[..., 2] - .02) / .21) - 1, 0) * .1, np.abs(((p - o) @ R)[..., 1] - s * (.045 - 1.9 * ((p - o) @ R)[..., 0] ** 2)) - .0055), P.min(0) - .08, P.max(0) + .08, .0062)
        for i in range(2, 24, 2): q = P[i]; vol(c, 'osso', cono(q, q - u * (.055 if i % 4 else .04), .0105, .001), q - .07, q + .07, .0048, fino=3 if i % 4 else 2)
    vol(c, 'b', unisci(due(cilindro((.10, 1.685, -.06), (.135, 1.685, -.06), .032, .030, .005)), cilindro((-.1, 1.685, -.06), (.1, 1.685, -.06), .014, .014, .002), k=.003), (-.16, 1.63, -.12), (.16, 1.74, .0), .0055); vol(c, 'luce', due(ellisse((.035, 1.70, .02), (.013, .010, .010))), (-.06, 1.68, 0), (.06, 1.72, .04), .0042); return c
@testa
def galleria():
    """Bocca di galleria di conci di pietra, con due luci in fondo."""
    c = T('galleria', ricco=1); vol(c, 'scuro', unisci(base_, cilindro((0, 1.47, 0), (0, 1.66, 0), .055, .05, .004), k=.03), (-.12, 1.42, -.11), (.12, 1.68, .10), .0075, fino=3); R1, R2 = .155, .098; o = V(0, 1.735, .0); f = lambda p: np.maximum(np.maximum(np.hypot(p[..., 0], p[..., 1] - o[1]) - R1, R2 - np.hypot(p[..., 0], p[..., 1] - o[1])), np.abs(p[..., 2] - .01) - .13); con = lambda p: (lambda a, r: np.minimum(np.abs((a / (2 * math.pi) * 13) % 1 - .5) * 2 * math.pi * r / 13, 1))(np.arctan2(p[..., 0], p[..., 1] - o[1]), np.hypot(p[..., 0], p[..., 1] - o[1])); f2 = lambda p: np.maximum(f(p), .0055 - con(p) * 1.) ; vol(c, 'a', mosso(lambda p: np.maximum(f(p), .004 - con(p)), .004, 14, 3, 'sassi'), (-.18, 1.55, -.15), (.18, 1.92, .17), .0062); vol(c, 'scuro', unisci(cilindro(o + V(0, 0, -.13), o + V(0, 0, .0), .11, .11, .004), lambda p: np.maximum(f(p) + .012, -9), k=0), (-.17, 1.56, -.16), (.17, 1.91, .15), .0075); vol(c, 'luce', due(ellisse((.032, 1.745, .012), (.011, .011, .008))), (-.06, 1.72, -.01), (.06, 1.77, .03), .0036); vol(c, 'b', unisci(*[mosso(scatola((math.sin(a) * .17, 1.735 + math.cos(a) * .17, -.05 + .05 * (i % 3)), (.035, .03, .04), .006, (a, i, a * .7)), .004, 16, i, 'sassi') for i, a in enumerate(np.linspace(-2.1, 2.1, 9))], k=.004), (-.24, 1.6, -.14), (.24, 1.97, .15), .0072, fino=3); return c

# --- Pietra, carta, vetro, tela -----------------------------------------------------------------------------------------------------------
@testa
def menhir():
    """Blocco di arenaria squadrato, fronte sporgente, naso a cuneo, spirale incisa."""
    c = T('menhir'); g = unisci(scatola((0, 1.745, .012), (.088, .118, .098), .020), scatola((0, 1.625, .030), (.070, .040, .075), .018), scatola((0, 1.50, .0), (.075, .08, .07), .02), k=.02); fr = scatola((0, 1.752, .108), (.084, .018, .018), .007, (.15, 0, 0)); naso = lambda p: np.maximum(np.maximum(np.abs(p[..., 0]) - np.interp(p[..., 1], [1.66, 1.75], [.019, .011]), np.maximum(1.662 - p[..., 1], p[..., 1] - 1.752)), np.maximum(p[..., 2] - np.interp(p[..., 1], [1.66, 1.75], [.142, .118]), .08 - p[..., 2])); sp = lambda p: (lambda r, a: np.maximum(np.abs(((r / .0145 - a / (2 * math.pi)) % 1) - .5) * .0145 - .0016, np.maximum(r - .030, .09 - p[..., 2])))(np.hypot(p[..., 0] + .0, p[..., 1] - 1.815), np.arctan2(p[..., 1] - 1.815, p[..., 0])); f = togli(unisci(g, fr, naso, scatola((0, 1.612, .100), (.040, .016, .020), .008), due(scatola((.058, 1.690, .092), (.024, .026, .020), .010)), k=.010), sp, lambda p: np.maximum(np.abs(p[..., 1] - 1.643) - .0018, np.maximum(.08 - p[..., 2], np.abs(p[..., 0]) - .036)), due(scatola((.040, 1.722, .118), (.021, .008, .014), .004)), k=.004); vol(c, 'a', mosso(f, .0022, 15, 2, 'sassi'), (-.13, 1.42, -.12), (.13, 1.89, .17), .0052); vol(c, 'occhi', due(scatola((.040, 1.722, .104), (.018, .0055, .006), .003)), (-.07, 1.70, .09), (.07, 1.74, .12), .0032); return c
@testa
def golem():
    """Testa di roccia spaccata: fronte pesante, occhi piccoli accesi, rune, muschio."""
    c = T('golem'); g = unisci(ellisse((0, 1.745, .010), (.096, .108, .104)), scatola((0, 1.672, .038), (.072, .060, .072), .030), capsula((0, 1.46, -.005), (0, 1.64, .01), .088, .078), k=.035); fr = unisci(capsula((-.066, 1.752, .096), (.066, 1.752, .096), .0205), due(ellisse((.062, 1.692, .080), (.028, .026, .030))), ellisse((0, 1.700, .118), (.020, .034, .026)), scatola((0, 1.618, .088), (.046, .022, .030), .012), k=.016); f = togli(unisci(g, fr, k=.016), due(ellisse((.037, 1.724, .112), (.0165, .0095, .020))), lambda p: np.maximum(np.abs(p[..., 1] - 1.655 + .004 * np.sin(p[..., 0] * 160)) - .0026, np.maximum(.07 - p[..., 2], np.abs(p[..., 0]) - .046)), k=.006)
    r = np.random.default_rng(5); S = np.concatenate([r.normal(size=(34, 3)) * [1, 1, 1]]); S = S / np.linalg.norm(S, axis=1)[:, None] * [.1, .125, .11] + [0, 1.72, .015]
    def crepe(p): d = np.sort(np.stack([np.linalg.norm(p - s, axis=-1) for s in S], -1), -1)[..., :2]; return d[..., 1] - d[..., 0]
    def roccia(p): return mosso(f, .0035, 13, 6, 'sassi')(p) + .0075 * np.exp(-(crepe(p) / .0042) ** 2)
    vol(c, 'a', roccia, (-.14, 1.42, -.13), (.14, 1.88, .17), .0050); rune = [[(0, 1.80), (0, 1.845)], [(0, 1.822), (.014, 1.838)], [(0, 1.822), (-.014, 1.838)], [(-.040, 1.795), (-.040, 1.825), (-.026, 1.812)], [(.040, 1.795), (.040, 1.825), (.026, 1.812)]]; su = []
    def zf(x, y):
        z = .2
        while f(np.array([[x, y, z]]))[0] > 0 and z > -.1: z -= .002
        return z
    vol(c, 'luce', unisci(*[capsula((a[0], a[1], zf(*a) + .0005), (b[0], b[1], zf(*b) + .0005), .0034) for l in rune for a, b in zip(l[:-1], l[1:])], due(ellisse((.037, 1.724, .101), (.0125, .007, .009))), k=0), (-.07, 1.70, .03), (.07, 1.87, .15), .0026); macchia = lambda p: 1.822 - p[..., 1] + .075 * rumore3(p, 6, 3) + .25 * np.maximum(p[..., 2] - .04, 0); vol(c, 'b', lambda p: np.maximum(f(p) - .012 - .004 * rumore3(p, 26, 5), macchia(p) * .6), (-.14, 1.74, -.13), (.14, 1.90, .16), .0052); return c
@testa
def monolito():
    """Golem di Fonte: testa scolpita a grandi piani, sopracciglia a blocco, naso a prisma, rune incise, muschio a zolle."""
    c = T('monolito', ricco=2); r = np.random.default_rng(11)
    teschio = interseca(scatola((0, 1.752, .008), (.100, .132, .108), .016), *[lambda p, n=unit(V(*n)), d=d: (p - V(0, 1.752, .008)) @ n - d for n, d in (((.8, 0, .62), .118), ((-.8, 0, .62), .118), ((.75, .66, 0), .140), ((-.75, .66, 0), .140), ((0, .78, .62), .146), ((.8, 0, -.6), .122), ((-.8, 0, -.6), .122), ((0, .7, -.7), .145), ((.5, .7, .5), .146), ((-.5, .7, .5), .146))], k=.004)
    muso = interseca(scatola((0, 1.662, .040), (.084, .082, .078), .012), *[lambda p, n=unit(V(*n)), d=d: (p - V(0, 1.662, .040)) @ n - d for n, d in (((.72, -.25, .64), .088), ((-.72, -.25, .64), .088), ((.8, -.6, 0), .088), ((-.8, -.6, 0), .088))], k=.004)
    fronte = scatola((0, 1.806, .098), (.066, .038, .020), .009, (-.16, 0, 0))
    ciglia = due(scatola((.0480, 1.7585, .108), (.038, .0135, .024), .005, (.1, .30, .20))); naso = lambda p: np.maximum(np.maximum(np.abs(p[..., 0]) - np.interp(p[..., 1], [1.668, 1.69, 1.765], [.0235, .0185, .0115]), np.maximum(1.667 - p[..., 1], p[..., 1] - 1.768)), np.maximum(p[..., 2] - np.interp(p[..., 1], [1.667, 1.68, 1.765], [.146, .153, .126]), .07 - p[..., 2])) * .9
    zigomi = due(scatola((.064, 1.690, .078), (.026, .020, .032), .007, (.15, .55, -.25))); mento = scatola((0, 1.598, .100), (.041, .021, .024), .008, (-.12, 0, 0)); labbra = unisci(scatola((0, 1.6475, .114), (.037, .0062, .017), .003, (.2, 0, 0)), scatola((0, 1.630, .111), (.031, .0068, .018), .003, (-.15, 0, 0)), k=.0005)
    bocca = lambda p: np.maximum(np.abs(p[..., 1] - 1.6392 + 1.6 * p[..., 0] ** 2) - .0018, np.maximum(.1 - p[..., 2], np.abs(p[..., 0]) - .043)); cava = due(ellisse((.0455, 1.7245, .118), (.0310, .0160, .032)))
    collo_ = unisci(scatola((0, 1.545, -.008), (.092, .085, .080), .02), scatola((0, 1.47, -.01), (.125, .05, .095), .022), k=.012); corpo = unisci(unisci(teschio, muso, k=.010), fronte, ciglia, naso, zigomi, mento, labbra, collo_, k=.003); f = togli(corpo, cava, bocca, k=.003)
    S = r.normal(size=(46, 3)); S = S / np.linalg.norm(S, axis=1)[:, None] * [.112, .15, .125] + [0, 1.70, .02]; S = S[~((np.abs(S[:, 0]) < .062) & (S[:, 2] > .07) & (S[:, 1] < 1.77))]; G = unit(r.normal(size=(len(S), 3)))
    def spacco(p):
        d = np.stack([np.linalg.norm(p - s, axis=-1) for s in S], -1); i = d.argmin(-1); q = np.sort(d, -1); return q[..., 1] - q[..., 0], ((p - S[i]) * G[i]).sum(-1), np.exp(-((p[..., 0] / .088) ** 6)) * sm(.02, .07, p[..., 2]) * sm(1.57, 1.60, p[..., 1])
    def roccia(p): e, g, viso = spacco(p); return f(p) + (.045 * g * sm(0, .010, e) + .0060 * np.exp(-(e / .0030) ** 2)) * (1 - .80 * viso) + .0007 * rumore3(p, 60, 4) + .0014 * rumore3(p, 19, 8)
    def zf(x, y):
        z = .2
        while f(np.array([[x, y, z]]))[0] > 0 and z > -.1: z -= .0015
        return z
    L = [[(0, 1.787), (0, 1.852), (.019, 1.836), (.001, 1.820)], [(-.041, 1.800), (-.045, 1.845)], [(-.056, 1.838), (-.034, 1.846)], [(.036, 1.797), (.042, 1.848)], [(.056, 1.850), (.040, 1.824), (.058, 1.803)]]; rune = lambda q, d: unisci(*[capsula((a[0], a[1], zf(*a) + d), (b[0], b[1], zf(*b) + d), .0036) for l in L for a, b in zip(l[:-1], l[1:])], k=0)
    vol(c, 'a', togli(roccia, rune(L, .001), k=.0015), (-.15, 1.41, -.14), (.15, 1.90, .18), .0050); vol(c, 'luce', rune(L, -.0016), (-.07, 1.77, .05), (.07, 1.87, .15), .0024, fino=1)
    # Da lontano i solchi della pietra si chiudono: le rune escono in fuori, più grosse, e restano accese.
    vol(c, 'luce', lambda p: rune(L, .004)(p) - .0022, (-.08, 1.76, .05), (.08, 1.88, .16), .0042, da=2)
    for s in (1, -1):
        o = V(s * .0455, 1.7235, .0945); vol(c, 'scuro', ellisse(o - V(0, 0, .003), (.026, .0125, .016)), o - .03, o + .03, .0034); vol(c, 'luce', ellisse(o + V(s * .001, -.0005, .010), (.0125, .0112, .0085)), o - .02, o + .025, .0021); vol(c, 'pupilla', ellisse(o + V(s * .001, -.0005, .0185), (.0036, .0036, .0016)), o - .02, o + .025, .0012, fino=2)
    zolle = [((.045, 1.885, -.02), .075), ((.095, 1.85, .03), .05), ((.100, 1.77, .035), .034), ((-.105, 1.82, .02), .03), ((.092, 1.66, -.035), .045), ((.07, 1.60, .05), .022), ((-.10, 1.56, -.02), .05), ((.02, 1.80, -.11), .07), ((.11, 1.50, .02), .045)]
    macchia = lambda p: np.min([np.linalg.norm((p - V(*q)) * [1, 1, 1], axis=-1) - R for q, R in zolle], 0) + .020 * rumore3(p, 24, 3); verde = lambda p: np.maximum(f(p) - .0085 - .0035 * rumore3(p, 48, 5), macchia(p) * .7)
    vol(c, 'b', verde, (-.16, 1.44, -.16), (.17, 1.92, .16), .0064); P, t = superficie(verde, (-.16, 1.44, -.16), (.17, 1.92, .16), .011); n = normali(P, t); fuori_ = f(P) > .004; ciuffi(c, 'b', P[fuori_], n[fuori_], min(330, int(fuori_.sum())), (.008, .018), .007, r, da_corpo=False, giu=-.35, spess=.3, curva_=.5, punta=2.5, sparso=.5, fino=2); return c
@testa
def sassi():
    """Morena: pila di massi con due occhi di ghiaccio nella fessura."""
    c = T('sassi'); r = np.random.default_rng(8); m = [((0, 1.865, .0), (.15, .055, .12)), ((.0, 1.775, -.05), (.12, .05, .07)), ((.105, 1.70, .02), (.070, .062, .085)), ((-.10, 1.685, .03), (.078, .066, .085)), ((.01, 1.625, .065), (.085, .052, .075)), ((.10, 1.60, -.02), (.08, .06, .08)), ((-.095, 1.59, -.03), (.085, .06, .08)), ((0, 1.53, .03), (.12, .06, .10)), ((.06, 1.925, -.02), (.05, .026, .045)), ((-.07, 1.925, .02), (.036, .022, .034))]
    for i, (o, q) in enumerate(m): vol(c, 'a' if i % 3 else 'b', mosso(gira(ellisse(o, q), .1 * r.normal(), r.normal(), .12 * r.normal(), o), .011, 8, i, 'sassi'), V(*o) - V(*q) * 1.4, V(*o) + V(*q) * 1.4, .0062, tinta=r.uniform(.88, 1.12), fino=3 if i < 8 else 2)
    vol(c, 'scuro', ellisse((0, 1.765, .0), (.10, .055, .07)), (-.12, 1.7, -.08), (.12, 1.83, .08), .008); occhi(c, .036, 1.768, .060, .0165, .4, verso=(.2, 0, 1)); vol(c, 'c', unisci(*[capsula((x, 1.83, z), (x, 1.83 - l, z), .009, .001) for x, z, l in ((.12, .07, .07), (.095, .09, .04), (-.12, .06, .06), (-.14, .02, .09), (.14, .03, .05))], k=.003), (-.17, 1.72, .0), (.17, 1.85, .11), .0045, fino=2); return c
@testa
def carta():
    """Mazzo di fogli stropicciati con la faccia disegnata a inchiostro."""
    c = T('carta'); r = np.random.default_rng(3)
    for i in range(6):
        z = -.030 + i * .017; w, h = .078 + r.uniform(-.006, .006), .125; g = r.normal() * .045; n = 14; U, W = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij'); rr = rumore3(np.stack([U.ravel() * .1, W.ravel() * .1, np.full(n * n, i * .2)], 1), 5, i).reshape(n, n); X2 = U * w * (1 - .10 * W ** 2 * (W < 0)) + .005 * rr; Y2 = W * h + .006 * rr; Z2 = z + .012 * rr - .020 * (U ** 2) + .010 * np.maximum(W, 0) ** 3 * (1 if i % 2 else -1); P = np.stack([X2 * math.cos(g) - Y2 * math.sin(g), 1.745 + X2 * math.sin(g) + Y2 + .008 * i * (i % 2), Z2 + .02], -1).reshape(-1, 3); a, b = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing='ij'); k = (a * n + b).ravel(); t = np.concatenate([np.stack([k, k + n, k + n + 1], 1), np.stack([k, k + n + 1, k + 1], 1)]); p = Panno(P, t).doppia(.006); c.aggiungi('a', p.P, p.tri, tinta=.90 + .025 * i); c.fino.append(3)
    vol(c, 'a', unisci(tubo(curva([(0, 1.745, .065), (.004, 1.705, .095), (-.002, 1.685, .080)], 5), interpola([.010, .016, .009], 11)), capsula((0, 1.47, 0), (0, 1.64, .01), .026, .030), k=.01), (-.05, 1.44, -.05), (.05, 1.77, .13), .005); occhi(c, .034, 1.752, .058, .0165, .75, verso=(.1, 0, 1)); ink = lambda q, rr: tubo(np.array(q), rr); vol(c, 'scuro', unisci(tubo(curva([(-.048, 1.678, .060), (-.02, 1.655, .076), (.02, 1.657, .076), (.050, 1.686, .060)], 6), interpola([.002, .0035, .0035, .002], 19)), due(tubo([(.018, 1.790, .066), (.040, 1.797, .060), (.058, 1.785, .050)], [.002, .0035, .002])), k=0), (-.07, 1.64, .03), (.07, 1.81, .09), .0026); vol(c, 'scuro', unisci(*[ellisse((r.normal() * .035, 1.876 + r.random() * .03, .03 + r.normal() * .025), (.010 + r.random() * .012,) * 3) for _ in range(9)], k=.012), (-.1, 1.84, -.06), (.1, 1.95, .12), .005, fino=2); return c
@testa
def prisma():
    """Piramide di vetro con una fessura di luce."""
    c = T('prisma'); vol(c, 'scuro', unisci(base_, cilindro((0, 1.47, 0), (0, 1.66, 0), .055, .05, .004), k=.03), (-.12, 1.42, -.11), (.12, 1.68, .10), .0075, fino=3); H = [(0, 2.02, .0), *[(math.sin(a) * .165, 1.665, math.cos(a) * .165) for a in (0, 2.094, 4.189)]]; P = np.array(H, float); F = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]]); cen = P.mean(0)
    def faccette(P, F): return P[F].reshape(-1, 3), np.arange(len(F) * 3).reshape(-1, 3)
    R = ruota3(0, math.pi, 0); P = (P - [0, 0, 0]) @ R.T; N = [unit(np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]])) for f in F]; N = [n if n @ (P[f[0]] - cen) > 0 else -n for n, f in zip(N, F)]; pir = lambda p, k=0.: np.max([(p - P[f[0]]) @ n for n, f in zip(N, F)], 0) + k; vol(c, 'a', gonfia(lambda p: pir(p, .006), .004), (-.2, 1.62, -.2), (.2, 2.05, .2), .0062); vol(c, 'b', lambda p: np.maximum(pir(p, -.0035), -np.max([np.partition(np.stack([np.abs((p - P[f[0]]) @ n) for n, f in zip(N, F)], 0), 1, 0)[1]], 0) * -1 - .007), (-.21, 1.62, -.21), (.21, 2.06, .21), .0055, fino=2); z = .088; vol(c, 'luce', lambda p: np.maximum(np.abs(p[..., 0]) / .014 + np.abs(p[..., 1] - 1.775) / .052 - 1, np.abs(p[..., 2] - z) / .016 - 1) * .012, (-.03, 1.71, .05), (.03, 1.84, .12), .004); r = np.random.default_rng(1)
    for i in range(10): a = i * .628; o = V(math.sin(a) * .05, 1.50, math.cos(a) * .05); d = unit(V(math.sin(a) * .9, 1, math.cos(a) * .7)); l = r.uniform(.08, .16); vol(c, 'a', cristallo(o, o + d * l, .020), o - .02 - l, o + .02 + l, .0055, fino=2)
    return c
def cristallo(a, b, r, lati=6, punta=.35):
    """Prisma a punta con le facce piatte."""
    a, b = V(*a), V(*b); d = unit(b - a); L = np.linalg.norm(b - a); w = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0])); u = np.cross(d, w); dd = [(math.cos(k), math.sin(k)) for k in np.linspace(0, 2 * math.pi, lati + 1)[:-1]]
    def f(p): q = p - a; t = q @ d; x, y = q @ w, q @ u; m = np.max([x * i + y * j for i, j in dd], 0); return np.maximum(np.maximum(m - r, (m - r * np.clip((L - t) / (L * punta), -1, 1)) * (L * punta) / math.hypot(r, L * punta)), -t)
    return f
@testa
def gemma():
    """Volto umano tagliato come un rubino."""
    import bpy
    c = T('gemma'); f = np.where(sul > .3, -.1, Y - 1.50); p = dal_corpo(f); p.P[:, 0] *= 1.02; m = bpy.data.meshes.new('g'); m.from_pydata(p.P.tolist(), [], p.tri.tolist()); o = bpy.data.objects.new('g', m); bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 5; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 210 / len(p.tri); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); P = np.array([v.co[:] for v in e.vertices]); F = np.array([t.vertices[:] for t in e.loop_triangles]); c.aggiungi('a', P[F].reshape(-1, 3), np.arange(len(F) * 3).reshape(-1, 3), tinta=np.repeat(np.random.default_rng(1).uniform(.75, 1.3, len(F)), 3)); c.fino.append(3); vol(c, 'luce', due(ellisse((.031, 1.685, .134), (.012, .005, .006))), (-.05, 1.67, .12), (.05, 1.70, .15), .003); return c
@testa
def campana():
    """Campana di rame con cresta, quattro luci e gocce di verderame."""
    c = T('campana'); snodo(c, .04, 1.66); o = V(0, 1.60, .0); vol(c, 'a', togli(profilo(o, [(0, .02), (.165, .0), (.172, .012), (.150, .05), (.118, .12), (.108, .20), (.098, .255), (.06, .285), (0, .29)]), *[cilindro((x, 1.765, .07), (x, 1.765, .16), .0105, .0105, .002) for x in (-.046, -.016, .016, .046)], k=.004), (-.2, 1.58, -.2), (.2, 1.92, .2), .0068); vol(c, 'b', unisci(toro((0, 1.615, 0), .163, .0095), toro((0, 1.84, 0), .104, .007), toro((0, 1.69, 0), .133, .005), k=0), (-.19, 1.59, -.19), (.19, 1.86, .19), .0055, fino=2); vol(c, 'luce', unisci(*[ellisse((x, 1.765, .104 - abs(x) * .3), (.0105, .0105, .007)) for x in (-.046, -.016, .016, .046)], k=0), (-.07, 1.74, .07), (.07, 1.79, .13), .0036); f = np.linspace(-1.25, 1.25, 11)
    vol(c, 'b', unisci(*[capsula((0, 1.885 + math.cos(a) * .012, math.sin(a) * .03 - .01), (0, 1.885 + math.cos(a) * .095, math.sin(a) * .115 - .01), .006, .0115) for a in f], capsula((0, 1.885, -.06), (0, 1.885, .04), .012), k=.002), (-.03, 1.86, -.15), (.03, 2.0, .13), .0048); vol(c, 'c', unisci(*[capsula((math.sin(a) * r, y, math.cos(a) * r), (math.sin(a) * (r + .012), y - l, math.cos(a) * (r + .012)), .006, .0085) for a, r, y, l in ((.5, .112, 1.80, .05), (1.4, .118, 1.77, .07), (-.8, .11, 1.80, .04), (-1.9, .12, 1.76, .06), (2.6, .112, 1.79, .05))], k=.003), (-.16, 1.66, -.16), (.16, 1.84, .16), .005, fino=2); return c
def spicchi(c, R, yc, n=10, ra=(1, 1.08, 1), fino=3, sotto=-.95, gonf=.05):
    """Pallone a spicchi alternati, a superficie sottile."""
    for col, res in (('a', 0), ('b', 1)):
        PP, TT, off = [], [], 0
        for s in range(res, n, 2):
            V_ = np.linspace(-1, 1, 7); H = np.linspace(-1.5, 1.57, 22); P = []
            for h in H:
                r = math.cos(h); k = (1 if h > 0 else (1 - .42 * sm(0, -1.5, h)))
                for v in V_: a = (s + .5 + v * .5) / n * 2 * math.pi; q = 1 + gonf * (1 - v * v) * r; P.append((math.sin(a) * r * R * ra[0] * q * k, yc + math.sin(h) * R * ra[1] * (1 if h > 0 else 1.15), math.cos(a) * r * R * ra[2] * q * k))
            m = 7; i, j = np.meshgrid(np.arange(21), np.arange(6), indexing='ij'); a, b = (i * m + j).ravel(), (i * m + j + 1).ravel(); t = np.concatenate([np.stack([a, b, b + m], 1), np.stack([a, b + m, a + m], 1)]); PP.append(P); TT.append(t + off); off += len(P)
        c.aggiungi(col, np.concatenate([np.array(x) for x in PP]), np.concatenate(TT)); c.fino.append(fino)
@testa
def mongolfiera():
    """Pallone a spicchi con occhi e sorriso, cesto e funi."""
    c = T('mongolfiera'); spicchi(c, .235, 1.99); occhi(c, .078, 2.02, .190, .035, .62, verso=(.3, 0, 1), palpebra=None); vol(c, 'scuro', unisci(tubo(curva([(-.062, 1.945, .222), (-.03, 1.915, .224), (.03, 1.915, .224), (.066, 1.95, .222)], 6), interpola([.003, .006, .006, .003], 19)), due(tubo([(.055, 2.075, .215), (.08, 2.085, .205), (.105, 2.078, .190)], [.003, .005, .003])), k=0), (-.13, 1.9, .16), (.13, 2.1, .25), .0042); vol(c, 'luce', ellisse((0, 1.735, .0), (.030, .045, .030)), (-.05, 1.68, -.05), (.05, 1.79, .05), .006); vol(c, 'c', unisci(togli(cilindro((0, 1.58, 0), (0, 1.67, 0), .066, .076, .008), cilindro((0, 1.64, 0), (0, 1.70, 0), .064, .068, .004)), capsula((0, 1.47, 0), (0, 1.60, 0), .055, .06), toro((0, 1.672, 0), .076, .008), k=.004), (-.1, 1.44, -.1), (.1, 1.7, .1), .0062); vol(c, 'c', unisci(*[capsula((math.sin(a) * .074, 1.67, math.cos(a) * .074), (math.sin(a) * .135, 1.80, math.cos(a) * .135), .0028) for a in np.linspace(0, 6.28, 9)[:-1]], k=0), (-.15, 1.65, -.15), (.15, 1.82, .15), .0042, fino=2); return c
@testa
def tenda():
    """Tendone da circo con gli occhi sotto la falda e la bandierina."""
    c = T('tenda'); vol(c, 'scuro', unisci(base_, cilindro((0, 1.47, 0), (0, 1.66, 0), .055, .05, .004), k=.03), (-.12, 1.42, -.11), (.12, 1.68, .10), .0075, fino=3); n = 12
    for col, res in (('a', 0), ('b', 1)):
        PP, TT, off = [], [], 0
        for s in range(res, n, 2):
            prof = [(0.004, 2.10), (.05, 2.03), (.105, 1.95), (.165, 1.885), (.225, 1.835), (.228, 1.80)]; P = []; m = 6
            for i, (r, y) in enumerate(prof):
                for v in np.linspace(0, 1, m): a = (s + v) / n * 2 * math.pi; q = 1 - .045 * 4 * v * (1 - v) * (i > 0); P.append((math.sin(a) * r * q, y - (.030 * 4 * v * (1 - v) if i == 5 else 0), math.cos(a) * r * q * .92))
            k = len(prof); i, j = np.meshgrid(np.arange(k - 1), np.arange(m - 1), indexing='ij'); a, b = (i * m + j).ravel(), (i * m + j + 1).ravel(); PP.append(np.array(P)); TT.append(np.concatenate([np.stack([a, b + m, b], 1), np.stack([a, a + m, b + m], 1)]) + off); off += len(P)
        c.aggiungi(col, np.concatenate(PP), np.concatenate(TT)); c.fino.append(3)
    vol(c, 'c', unisci(lambda p: np.maximum(np.hypot(p[..., 0], p[..., 2] / .92) - .168, np.abs(p[..., 1] - 1.71) - .13), k=0), (-.19, 1.55, -.19), (.19, 1.87, .19), .0085); occhi(c, .066, 1.765, .130, .032, .4, .45, verso=(.25, 0, 1), palpebra=('b', .35, .7)); vol(c, 'luce', lambda p: np.maximum(np.maximum(np.abs(p[..., 0]) - .065 * np.clip((1.715 - p[..., 1]) / .12, 0, 1) ** .6, np.abs(p[..., 1] - 1.65) - .065), np.abs(p[..., 2] - .155 + 1.2 * p[..., 0] ** 2) - .006), (-.09, 1.57, .12), (.09, 1.73, .18), .005); vol(c, 'metallo', capsula((0, 2.08, 0), (0, 2.22, 0), .004), (-.02, 2.06, -.02), (.02, 2.24, .02), .0035, fino=2); vol(c, 'a', lastra([(0, 2.21), (.09, 2.185), (0, 2.16)], .005, curva=lambda x, y: .01 * np.sin(x * 60)), (-.02, 2.14, -.03), (.11, 2.23, .03), .004, fino=2); return c
@testa
def sala():
    """Divano di legno e velluto: due fari, bocca intarsiata, braccioli."""
    c = T('sala'); vol(c, 'scuro', unisci(base_, cilindro((0, 1.47, 0), (0, 1.66, 0), .055, .05, .004), k=.03), (-.12, 1.42, -.11), (.12, 1.68, .10), .0075, fino=3); g = interseca(ellisse((0, 1.66, -.02), (.19, .225, .12)), lambda p: 1.56 - p[..., 1], k=.01); vol(c, 'a', g, (-.22, 1.53, -.16), (.22, 1.9, .13), .0075); vol(c, 'b', unisci(interseca(guscio(g, .009), lambda p: np.abs(p[..., 2] + .0) - .016, k=.004), due(capsula((.165, 1.60, .0), (.165, 1.605, .14), .038, .040)), scatola((0, 1.575, .075), (.135, .030, .075), .022), k=.006), (-.23, 1.5, -.05), (.23, 1.92, .21), .0072); fari(c, .060, 1.765, .078, .030, 'metallo', lungo=.022); vol(c, 'metallo', unisci(toro((0, 1.845, .055), .020, .005, asse=(0, .4, 1)), k=0), (-.04, 1.81, .02), (.04, 1.88, .09), .004, fino=2); vol(c, 'scuro', tubo(curva([(-.085, 1.70, .086), (-.04, 1.665, .101), (.04, 1.665, .101), (.085, 1.70, .086)], 6), interpola([.005, .010, .010, .005], 19)), (-.11, 1.64, .06), (.11, 1.72, .12), .0045); return c

# --- Piante -------------------------------------------------------------------------------------------------------------------------------
@testa
def vischio():
    """Palla di rametti intrecciati con foglie, bacche e due occhi sgranati."""
    c = T('vischio', ricco=1); r = np.random.default_rng(4); vol(c, 'a', mosso(unisci(ellisse((0, 1.765, .0), (.108, .108, .100)), capsula((0, 1.47, -.005), (0, 1.66, 0), .050, .045), k=.03), .008, 16, 2), (-.15, 1.44, -.14), (.15, 1.90, .14), .0068, tinta=.42); fs = []
    for i in range(34): n = unit(r.normal(size=3)); w = unit(np.cross(n, r.normal(size=3))); u = np.cross(n, w); R = r.uniform(.108, .130); A = np.linspace(0, r.uniform(2.2, 4.5), 16); q = V(0, 1.765, 0) + np.outer(np.cos(A), w) * R + np.outer(np.sin(A), u) * R; fs.append(tubo(q, r.uniform(.0038, .007)))
    vol(c, 'a', togli(unisci(*fs, k=.002), due(ellisse((.046, 1.780, .125), (.034, .036, .05))), k=.004), (-.15, 1.62, -.15), (.15, 1.91, .15), .0058, tinta=1.); occhi(c, .045, 1.782, .098, .032, .32, .55, verso=(.2, 0, 1)); vol(c, 'scuro', tubo(curva([(-.045, 1.690, .108), (-.02, 1.712, .125), (.015, 1.700, .128), (.045, 1.684, .108)], 6), interpola([.002, .007, .006, .002], 19)), (-.07, 1.67, .08), (.07, 1.73, .15), .0036); P = unit(r.normal(size=(150, 3))); P = P[(P[:, 2] < .45)][:110]; ciuffi(c, 'a', V(0, 1.765, 0) + P * .125, P, 110, (.045, .07), .021, r, da_corpo=False, giu=-.2, spess=.12, curva_=.2, punta=5, sparso=.6); Q = V(0, 1.765, 0) + P[:26] * .145; vol(c, 'b', unisci(*[sfera(q, .009) for q in Q], k=0), (-.17, 1.6, -.17), (.17, 1.93, .17), .0048, fino=2); return c
@testa
def sciame():
    """Testa fatta di insetti: una massa scura coperta di ali, con due occhi a cerchi come sulle ali delle falene."""
    c = T('sciame', ricco=1); f = unisci(ellisse((0, 1.735, .020), (.090, .120, .108)), capsula((0, 1.46, -.005), (0, 1.66, .0), .068, .062), k=.03); vol(c, 'c', f, tinta=.6); P, t = superficie(f, LO, HI, .0105); n = normali(P, t); r = np.random.default_rng(3)
    for s in (1, -1):
        for R, col, z in ((.034, 'b', .0), (.026, 'osso', .0035), (.018, 'scuro', .0065), (.010, 'occhi', .0095), (.0045, 'scuro', .0120)): o = V(s * .044, 1.755, .108 + z); d = unit(V(s * .34, .05, 1)); vol(c, col, cilindro(o - d * .010, o + d * .004, R, R * .93, .002), o - .05, o + .05, .0032, fino=3)
    m = ~((P[:, 2] > .05) & (np.hypot(np.abs(P[:, 0]) - .044, P[:, 1] - 1.755) < .033)); cima = P[:, 1] > 1.80
    for col, q, L, w in (('a', 420, (.030, .055), .030), ('b', 260, (.028, .050), .026), ('c', 130, (.020, .040), .018)): ciuffi(c, col, P[m], n[m], q, L, w, r, da_corpo=False, giu=.35, spess=.05, curva_=.5, K=4, punta=2, sparso=.9, fino=3 if col == 'a' else 2)
    return c
@testa
def alghe():
    """Ammasso di alghe lunghe con due occhi accesi."""
    c = T('alghe', catene=[]); f = unisci(ellisse((0, 1.755, .0), (.110, .120, .108)), capsula((0, 1.46, -.005), (0, 1.66, .0), .085, .08), k=.04); vol(c, 'c', f); P, t = superficie(f, LO, HI, .0125); n = normali(P, t); r = np.random.default_rng(9); m = (P[:, 1] > 1.62) & ~((P[:, 2] > .05) & (np.abs(np.abs(P[:, 0]) - .042) < .024) & (np.abs(P[:, 1] - 1.745) < .022)); m &= ~((P[:, 2] > .02) & (np.abs(P[:, 0]) < .075) & (P[:, 1] > 1.70)); up = P[:, 1] > 1.74
    for col, q, L in (('a', 300, (.16, .34)), ('b', 130, (.18, .38))): ciuffi(c, col, P[m & up], n[m & up], q, L, .024, r, da_corpo=False, giu=.8, spess=.18, curva_=1.9, K=7, punta=4, sparso=.35, fino=3 if col == 'a' else 2)
    ciuffi(c, 'a', P[m & ~up], n[m & ~up], 170, (.15, .30), .022, r, da_corpo=False, giu=1.1, spess=.18, curva_=1.6, K=6, punta=4, sparso=.3, fino=2); occhi(c, .042, 1.752, .108, .017, 0, verso=(.25, 0, 1)); ciuffi(c, 'a', np.array([[x * .011, 1.80 - .0 * abs(x), .088] for x in range(-4, 5)]), np.tile([0, .3, 1.], (9, 1)), 9, (.035, .05), .018, r, da_corpo=False, giu=.6, spess=.18, punta=4, sparso=.3); return c
if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in TESTE.items():
        if voglio and n not in voglio: continue
        c = f(); salva(c, tri={0: (9000, 3600, 1300, 420), 1: (14000, 5000, 1600, 460), 2: (20000, 7500, 2400, 560)}[c.extra.get('ricco', 0)], segui='testa', fino=c.fino, raggi=24, medie=5)
