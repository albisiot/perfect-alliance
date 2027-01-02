"""Guardaroba di Cinema 3.0 (D-110): giacche, cappotti, tuniche, calzoni, stivali, cinture, mantelli, cappucci, sciarpe.

Colori: a stoffa, b seconda stoffa (fodera, risvolti, camicia), c bordi e cuciture, metallo fibbie e cerniere, scuro suole e fondi.

    blender -b --factory-startup -P scripts/personaggi/vestiti.py -- [nomi…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stoffa import *

CAPI = {}
def capo(f): CAPI[f.__name__.replace('_', '-')] = f; return f
# Linee di taglio sul corpo, positive dalla parte della stoffa.
scollo = lambda y=1.522, k=.32: y - Y - k * (Z - .01)
manica = lambda l: l - brac
orlo = lambda y: np.where(sul > .45, .5, Y - y)
solo_busto = np.where(sul > .5, -.1, .1)
braccia_ = lambda da: np.where(sul > .5, brac - da, -.1)
fianchi = lambda P, su=1.0: sm(su + .12, su - .05, P[:, 1])

def largheggia(p, y=1.12, quanto=1., margine=.012):
    """Sotto la vita la stoffa non segue le natiche: cade dall'involucro del corpo."""
    k = sm(y, y - .10, p.P[:, 1]) * (p.c['sul'] < .45) * quanto; x, z = p.P[:, 0], p.P[:, 2] - .012; r = np.hypot(x, z); q = k > 0
    R = np.zeros(len(r)); ys = np.round(p.P[:, 1] / .012).astype(int)
    for v in np.unique(ys[q]): m = q & (ys == v); R[m] = sagoma(v * .012, np.arctan2(x[m], z[m])) + margine
    n = np.where(q & (R < 1), np.maximum(r, r + (R - r) * k), r); f = n / np.maximum(r, 1e-6); p.P[:, 0] = x * f; p.P[:, 2] = z * f + .012; return p
def busto(pz, colore='a', giu=.93, polso=.505, collo=1.522, largo=.012, apre=None, ampio=.0, maniche=.010, seme=0, pieghe=1., bordo=.005, liscio=14, risvolto=.014, dividi=True, copre=True, bande=(), morbida=.0):
    """Parte superiore di un vestito: busto e maniche in un pezzo solo. `apre`(x, y) < 0 dove la stoffa manca davanti; `bande`: (funzione, colore, rilievo)."""
    f = meno(scollo(collo), manica(polso), orlo(giu)); p = dal_corpo(f); petto = lambda q: (q.base[:, 2] > .0) & (q.c['sul'] < .5)
    if apre is not None: p = p.taglia(np.where(petto(p), apre(p.P[:, 0], p.P[:, 1]), .1))
    if dividi: p = p.dividi()
    x, y, z = p.base.T; s = p.c['sul']; b = p.c['brac']; p.liscia(liscio)
    d = largo + ampio * sm(1.38, 1.05, y) * (1 - s) + (maniche - .01 + .004 * sm(.1, .4, b)) * s + .004 * sm(1.3, 1.1, y) * (1 - s) + morbida * np.exp(-((b - polso + .06) / .07) ** 2) * s
    p.sposta(d); largheggia(p, margine=largo + ampio * .5); p.liscia(5, .4); p.almeno(.0065); grinze(p, pieghe * 1.5, seme)
    for h in bande: p.colora(h[0], h[1], h[2] if len(h) > 2 else .003)
    p.orlo(bordo, risvolto).metti(pz, colore)
    if copre:
        # Sulla spalla il collo del vestito non c'entra: senza questo resterebbe scoperta la sua cima.
        f = meno(np.where(np.abs(X) > .095, .1, scollo(collo)), manica(polso), orlo(giu)); pz.copri(f if apre is None else meno(f, np.where((Z > .0) & (sul < .5), apre(X, Y), .1)), .028)
    return p
polsi = lambda da=.47, colore='c', sp=.003: (lambda p: np.where(p.c['sul'] > .5, p.c['brac'] - da, -.1), colore, sp)
fondo = lambda y=.985, colore='c', sp=.003: (lambda p: np.where(p.c['sul'] > .4, -.1, y - p.base[:, 1]), colore, sp)
sprone = lambda y=1.405, colore='b', k=.25, b=.13: (lambda p: meno(p.base[:, 1] - y + k * np.abs(p.base[:, 0]), b - p.c['brac']), colore, .002)
bordo_davanti = lambda apre, l=.014, colore='c', sp=.002: (lambda p: np.where((p.base[:, 2] > 0) & (p.c['sul'] < .5), l - apre(p.base[:, 0], p.base[:, 1]), -.1), colore, sp)
def cerniera(pz, p, x=0., da=1.0, a=1.5, colore='metallo'):
    su = albero(p); ys = np.linspace(da, a, 40); L = []
    for y in ys:
        h = su.ray_cast(Vector((x, y, .6)), Vector((0, 0, -1)))
        if h[0]: L.append(np.array(h[0]))
    nastro(pz, 'scuro', L, su, .016, .0016, rialzo=.0012); nastro(pz, colore, L, su, .006, .0034, rialzo=.0014, fino=1)
    c = L[-4]; pz.volume(colore, unisci(scatola(c + V(0, 0, .006), (.004, .007, .002)), scatola(c + V(0, -.016, .007), (.0025, .011, .0012))), c - .03, c + .03, .0022, fino=1)
def bottoni(pz, p, x, ys, r=.0075, colore='metallo', lato=1):
    su = albero(p)
    for y in ys:
        h = su.ray_cast(Vector((x, y, .6)), Vector((0, 0, -1)))
        if h[0]: c, n = np.array(h[0]), np.array(h[1]); pz.volume(colore, unisci(cilindro(c, c + n * .0035, r, r, .0012), toro(c + n * .0036, r * .78, .0011, asse=n), k=.001), c - .016, c + .016, .0022, fino=1)
def tasche(pz, p, colore='a', y=1.03, x=.105, w=.05, h=.055, patta='c'):
    su = albero(p)
    for s in (1, -1):
        g = [(s * (x - w * .9), y), (s * (x + w), y + .006), (s * (x + w * .96), y - h), (s * (x - w * .84), y - h)]; appoggia(pz, colore, g[::s], su, .004, tondo=.008, fino=2)
        if patta: g = [(s * (x - w * .95), y + .006), (s * (x + w * 1.05), y + .012), (s * (x + w * 1.02), y - .018), (s * x, y - .026), (s * (x - w * .93), y - .02)]; appoggia(pz, patta, g[::s], su, .004, rialzo=.003, tondo=.004, fino=2)
def colletto(pz, colore='a', alto=.045, apre=18, largo=.012, punta=.0, y=1.522, pende=.0, dietro=.0, spess=.004, k=.32, piega=False, fino=3):
    """Collo: fascia intorno al collo, dritta o risvoltata."""
    A = np.radians(np.linspace(apre, 360 - apre, 72)); P = []; n = 12
    for i in range(n):
        t = i / (n - 1); R = []
        for a in A:
            d = V(math.sin(a), 0, math.cos(a)); c = V(0, 0, .0); yy = y - k * (.055 * math.cos(a)) + t * (alto + dietro * (1 - math.cos(a)) / 2); h = CORPO.ray_cast(Vector(V(0, min(yy, 1.552), .012)), Vector(d)); r = h[3] if h[0] else .07; r = min(r, .088)  # più su c'è la mandibola: il collo resta largo come sotto
            R.append(V(d[0] * (r + largo + pende * t), yy, .012 + d[2] * (r + largo + pende * t)))
        P.append(R)
    P = np.array(P); P[:, :, :] = sum(np.roll(P, s, 1) for s in (-1, 0, 1)) / 3 if False else P
    for _ in range(4): P[:, 1:-1] = (P[:, :-2] + 2 * P[:, 1:-1] + P[:, 2:]) / 4
    if punta: f = np.exp(-((np.degrees(A) - apre) / 26) ** 2) + np.exp(-((360 - np.degrees(A) - apre) / 26) ** 2); P[:, :, 1] += (np.linspace(0, 1, n)[:, None] * f) * punta; P[:, :, 2] += np.linspace(0, 1, n)[:, None] * f * abs(punta) * .5
    m = len(A); i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a, b = i * m + j, i * m + j + 1; q = np.stack([a, b, b + m, a + m], -1).reshape(-1, 4); p = Panno(P.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), t=np.repeat(np.linspace(0, 1, n), m)); p = p.doppia(spess)
    L = lega(np.stack([p.P[:, 0], np.minimum(p.P[:, 1], 1.535), p.P[:, 2]], 1)); p.metti(pz, colore, fino, lega=L); return p
def risvolti(pz, p, colore='b', da=1.5, a=1.2, x0=.03, x1=.012, largo=.06, spess=.0045):
    """Baveri di una giacca aperta."""
    su = albero(p)
    for s in (1, -1):
        g = [(s * (x0 + .012), da), (s * (x0 + largo * .72), da - .018), (s * (x0 + largo * .9), da - .055), (s * (x0 + largo * .72), da - .07), (s * (x0 + largo), da - .088), (s * (x1 + .02), a + .03), (s * x1, a), (s * (x0 * .55), (da + a) / 2)]
        appoggia(pz, colore, g[::s], su, spess, rialzo=.0035, tondo=.003)
def cinta(pz, su, y=1.0, largo=.042, colore='c', spess=.0055, inclina=0., fibbia='metallo', passanti=True, ang=None):
    A = np.radians(np.arange(0, 360, 6)); L = []
    for a in A:
        d = V(math.sin(a), 0, math.cos(a)); h = su.ray_cast(Vector(V(0, y + inclina * math.sin(a), .012) + d * .5), Vector(-d)); L.append(np.array(h[0]) if h[0] else V(0, y, .012) + d * .15)
    nastro(pz, colore, L, su, largo, spess, chiuso=True, rialzo=.001)
    c = L[0]; z = c[2] + spess + .003; h2 = largo / 2
    if fibbia: pz.volume(fibbia, unisci(togli(scatola((0, y, z), (h2 * 1.25, h2 * 1.18, .0032), .004), scatola((0, y, z), (h2 * .82, h2 * .74, .02), .002)), scatola((h2 * .2, y, z + .002), (h2 * .95, .0026, .0022), .001), k=.002), (-h2 * 1.5, y - h2 * 1.4, z - .01), (h2 * 1.5, y + h2 * 1.4, z + .012), .0026)
    if passanti:
        for g in (38, 142, 218, 322):
            i = g // 6; c = L[i]; d = V(math.sin(A[i]), 0, math.cos(A[i])); t = V(d[2], 0, -d[0]); pz.volume(colore, lambda p, c=c, d=d, t=t: np.maximum(np.maximum(np.abs((p - c) @ t) - .006, np.abs(p[..., 1] - c[1]) - h2 * 1.16), np.abs((p - c) @ d - .005) - .0052), c - .035, c + .035, .0035, fino=1)
    return L

# --- Sopra ------------------------------------------------------------------------------------------------------------------------

@capo
def giacca():
    """Giubbotto chiuso da una cerniera, con collo alto e tasche."""
    c = Capo('veste-giacca', morbido=True); p = busto(c, giu=.945, largo=.015, ampio=.014, maniche=.016, morbida=.008, bande=[sprone(), fondo(.99), polsi()])
    cerniera(c, p, 0, .962, 1.5); colletto(c, 'a', .038, 10, .014); tasche(c, p, 'a', 1.09, .085, .035, .05, None); return c
@capo
def giacca_aperta():
    """Giacca portata aperta: sotto si vede ciò che il corpo ha dipinto o la camicia."""
    c = Capo('veste-giacca-aperta', morbido=True); v = lambda x, y: np.abs(x) - (.022 + .034 * sm(1.0, 1.42, y)); p = busto(c, giu=.925, largo=.015, ampio=.016, maniche=.014, apre=v, morbida=.005, bande=[polsi(.478)]); risvolti(c, p, 'b', 1.497, 1.17, .05, .028); colletto(c, 'b', .03, 46, .016, pende=.012, punta=-.006); tasche(c, p, 'a', 1.04); return c
esce = lambda y0, fuori: lambda y: .004 + fuori * sm(y0, y0 - .055, y)  # la gonna nasce sotto il busto e ne esce in vita, senza scalino
def falde(c, p0, y0, y1, svaso, apre, colore='a', fodera='b', pieghe=7, onda=.01, margine=.016, catene=True, seme=2, righe=30, segue=.97, spess=.005, sim=0, bande=()):
    """Parte bassa di un cappotto o di una tunica, attaccata a `y0`, con le sue ossa mobili."""
    g = gonna(y0, y1, svaso, margine, pieghe, onda, righe, 110, apre, seme); g.liscia(2, .4)
    if sim: fermi = sm(.06, .0, g.c['v']); drappeggia(g, fermi, sim)
    nomi = []
    def rifai(g):
        W = pesi_gonna(g, y0, segue=segue); nomi.clear()
        if not catene: return W
        x, y, z = g.P.T; u = sm(.12, .6, g.c['v']); lati = {'falda_d': (V(0, y0 - .05, -.14), sm(-.02, -.13, z)), 'falda_l': (V(.16, y0 - .05, .0), sm(.06, .15, x) * sm(-.13, -.02, z) * sm(.09, .02, z)), 'falda_r': (V(-.16, y0 - .05, .0), sm(.06, .15, -x) * sm(-.13, -.02, z) * sm(.09, .02, z))}; T = W; extra = []
        for n, (s, quanto) in lati.items():
            f = V(s[0] * (1 + svaso * 2.2), y1, s[2] * (1 + svaso * 2) if s[2] else 0); C = [s, s * .5 + f * .5, f]; k = (quanto * u * .34)[:, None]; T = T * (1 - k); extra = [e * (1 - k) for e in extra] + [pesi_catena(g.P, C) * k]; nomi.extend(catena_lungo(n, C, 'falda'))
        return np.concatenate([T] + extra, 1)
    W = rifai(g)
    c.extra['ossa'] = OSSA + [n['name'] for n in nomi]
    if nomi: c.extra['catene'] = nomi
    for h in bande: g.colora(h[0], h[1], h[2] if len(h) > 2 else .003)
    if bande: a, w, _ = lega(g.P); W = rifai(g)
    q = g.orlo(spess); W = W if len(q.P) == len(W) else np.concatenate([W, W[np.unique(g.bordo())]]); a, w, _ = lega(q.P); q.metti(c, colore, 3, lega=(a, w, W)); return g
def sotto_gonna(c, y0, y1, giu=.03):
    c.copri(np.where(sul > .45, -1, meno(y0 - Y, Y - y1 - giu)), .0)
@capo
def cappotto():
    """Cappotto lungo, aperto, con baveri."""
    c = Capo('veste-cappotto', morbido=True); v = lambda x, y: np.abs(x) - (.016 + .036 * sm(1.0, 1.42, y)); p = busto(c, giu=.985, largo=.017, ampio=.012, maniche=.017, apre=v, morbida=.006, bordo=.006, bande=[polsi(.455, 'c', .005)]); falde(c, p, 1.065, .40, .13, (0, 10, 15), margine=esce(1.065, .040), pieghe=9, onda=.015); risvolti(c, p, 'b', 1.5, 1.14, .05, .026, .07)
    colletto(c, 'b', .05, 44, .016, pende=.016, punta=-.008); bottoni(c, p, .052, [1.12, 1.06, 1.0]); bottoni(c, p, -.052, [1.12, 1.06, 1.0]); tasche(c, p, 'a', 1.045, .115, .045, .05); sotto_gonna(c, .97, .66); return c
@capo
def cappotto_chiuso():
    """Cappotto abbottonato, collo in piedi, cintura in vita."""
    c = Capo('veste-cappotto-chiuso', morbido=True); p = busto(c, giu=.985, largo=.016, ampio=.010, maniche=.015, morbida=.006, bande=[polsi(.455, 'c', .005)]); g = falde(c, p, 1.065, .42, .14, (0, 1.5, 9), margine=esce(1.065, .037), pieghe=9, onda=.015); colletto(c, 'a', .05, 16, .013, pende=.006); bottoni(c, p, .034, np.arange(1.06, 1.46, .062)); bottoni(c, p, -.034, np.arange(1.06, 1.46, .062)); cinta(c, albero(p, g), 1.03, .04); sotto_gonna(c, .97, .6); return c
@capo
def tunica():
    """Veste lunga fino alle caviglie, maniche larghe, fascia davanti."""
    c = Capo('veste-tunica', morbido=True); p = busto(c, giu=1.005, largo=.012, ampio=.006, maniche=.016, polso=.44, morbida=.004); g = falde(c, p, 1.065, .085, .17, None, 'a', 'scuro', 10, .018, esce(1.065, .028), righe=46, segue=.95, bande=[(lambda g: .0065 - np.abs(np.abs(g.P[:, 0]) - .052 - .03 * g.c['v']) + np.where(g.P[:, 2] > 0, 0, -1), 'b', .003), (lambda g: .125 - g.P[:, 1], 'b', .002)]); maniche_larghe(c, .25, .53, .055); colletto(c, 'b', .016, 8, .010); cinta(c, albero(p, g), 1.03, .05, 'b', fibbia=None, passanti=False); sotto_gonna(c, .98, .2); return c
def maniche_larghe(c, da, a, apre, colore='a', fodera='b', n=22):
    """Maniche a campana intorno all'avambraccio."""
    for s in (1, -1):
        A0, A1, A2 = [J[k] * [s, 1, 1] for k in ('upperarm_l', 'lowerarm_l', 'hand_l')]; rit = lambda t: A0 + (A1 - A0) * min(t, GOMITO) / GOMITO + (A2 - A1) * max(t - GOMITO, 0) / (POLSO - GOMITO); P = []; B0 = []
        for i in range(n):
            t = da + (a - da) * i / (n - 1); q = rit(t); d = unit(rit(t + .01) - rit(t - .01)); u = unit(V(0, -1, 0) - d * (V(0, -1, 0) @ d)); w = np.cross(d, u); k = i / (n - 1); r = .056 - .010 * k + apre * k ** 1.3
            for g in np.linspace(0, 2 * math.pi, 41)[:-1]: giu = max(0, math.cos(g)); rr = (r * .72 + .018) + apre * .9 * k ** 1.4 * giu ** 1.5 + .004 * k * math.sin(g * 7 + i * .2); P.append(q + u * math.cos(g) * rr + w * math.sin(g) * rr * .82); B0.append(q)
        P = np.array(P); i, j = np.meshgrid(np.arange(n - 1), np.arange(40), indexing='ij'); a_, b = i * 40 + j, i * 40 + (j + 1) % 40; q = np.stack([a_, b, b + 40, a_ + 40], -1).reshape(-1, 4); t3 = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); t3 = t3[:, ::-1] if s > 0 else t3
        if (normali(P, t3)[5] @ (P[5] - B0[5])) < 0: t3 = t3[:, ::-1]
        p = Panno(P, t3); k = len(P); d = p.doppia(.004); e = d.tri[(d.tri < k).all(1)]; B1 = np.tile(np.array(B0) * .35 + P * .65, (2, 1)); L = lega(B1); L = (L[0], L[1], np.tile(_pesi_manica(np.tile(np.linspace(da, a, n).repeat(40), 1), s), (2, 1))); c.aggiungi(colore, d.P[:k], e, lega=tuple(x[:k] for x in L)); c.fino.append(3); c.aggiungi(fodera, d.P, d.tri[~(d.tri < k).all(1)], lega=L); c.fino.append(2)
def _pesi_manica(t, s):
    l = '_l' if s > 0 else '_r'; W = np.zeros((len(t), len(OSSA))); g = sm(GOMITO - .05, GOMITO + .05, t); W[:, io('upperarm' + l)] = 1 - g; W[:, io('lowerarm' + l)] = g; return W
def pannello(c, colore, y0, y1, w0=.045, w1=.06, su_gonna=None):
    """Fascia di stoffa che scende davanti, staccata di poco dalla gonna."""
    n = 26; P = []; righe = np.linspace(0, 1, n); m = 7
    for k in righe:
        y = y0 + (y1 - y0) * k
        for u in np.linspace(-1, 1, m): x = u * (w0 + (w1 - w0) * k); a = math.atan2(x, .2); r0 = sagoma(y0, [a])[0] + .013; r = max(sagoma(y, [a])[0] + .013, r0 + .15 * k ** .9 * (.75 + .25 * abs(math.sin(a)))) + .012 + .012 * k; P.append((x, y, math.cos(a) * r + .012 + .004 * math.sin(k * 9 + u)))
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a, b = (i * m + j).ravel(), (i * m + j + 1).ravel(); p = Panno(np.array(P), np.concatenate([np.stack([a, a + m, b + m], 1), np.stack([a, b + m, b], 1)])); k = len(p.P); d = p.doppia(.003); L = lega_gonna(d, y0, segue=.85); d.metti(c, colore, 2, lega=L)
@capo
def abito():
    """Abito con la gonna al ginocchio."""
    c = Capo('veste-abito', morbido=True); p = busto(c, giu=1.03, largo=.008, maniche=.008, polso=.16, pieghe=.5, risvolto=.01); g = falde(c, p, 1.05, .47, .15, None, 'a', 'b', 11, .016, .011, righe=32, bande=[(lambda g: .495 - g.P[:, 1], 'b', .002)]); cinta(c, albero(p, g), 1.05, .035, 'b', fibbia=None, passanti=False); sotto_gonna(c, 1.0, .6); return c
@capo
def panciotto():
    """Gilet abbottonato, senza maniche, con scollo a V."""
    c = Capo('veste-panciotto'); f = meno(scollo(1.515), .012 - brac, orlo(.985)); v = lambda x, y: np.abs(x) - np.maximum(0, (y - 1.27) * .24); p = dal_corpo(f); x, y, z = p.P.T; p = p.taglia(np.where(z > 0, v(x, y) + 1e-4, .1)); p = p.dividi(); p.liscia(8); p.sposta(.009 + .004 * sm(1.3, 1.05, p.base[:, 1])); p.almeno(.005); grinze(p, .5); p.orlo(.005, .01).metti(c, 'a'); bottoni(c, p, 0, np.arange(1.02, 1.27, .05)); tasche(c, p, 'a', 1.09, .085, .028, .02, None); c.copri(meno(f, np.where(Z > 0, v(X, Y) + 1e-4, .1)), .03); return c
@capo
def camicia():
    """Camicia morbida con colletto e polsini: sta sotto a gilet, bretelle e grembiuli."""
    c = Capo('veste-camicia', morbido=True); p = busto(c, giu=.965, largo=.007, ampio=.006, maniche=.016, morbida=.010, bordo=.003, bande=[polsi(.465, 'a', -.004)]); colletto(c, 'a', .03, 14, .009, pende=.01, punta=-.012); bottoni(c, p, 0, np.arange(1.0, 1.47, .065), .005, 'b'); return c
@capo
def maglione():
    """Maglione di lana pesante con collo a dolcevita."""
    c = Capo('veste-maglione', morbido=True); p = busto(c, giu=.935, largo=.014, ampio=.01, maniche=.018, morbida=.008, pieghe=1.2, bande=[fondo(.985, 'a', -.005), polsi(.44, 'a', -.005)]); colletto(c, 'a', .055, 0, .013, pende=.004); return c
@capo
def maglietta():
    c = Capo('veste-maglietta'); p = busto(c, giu=.95, largo=.007, ampio=.008, maniche=.012, polso=.17, collo=1.512, pieghe=.8, bordo=.003, bande=[(lambda p: np.where(p.c['sul'] > .5, p.c['brac'] - .155, -.1), 'c', .001)]); return c
@capo
def felpa_cappuccio():
    """Felpa con il cappuccio abbassato, tasca a marsupio e cordini."""
    c = Capo('veste-felpa', morbido=True); p = busto(c, giu=.945, largo=.014, ampio=.012, maniche=.019, morbida=.012, pieghe=1.3, bande=[fondo(.99, 'c', -.006), polsi(.45, 'c', -.006)]); su = albero(p); appoggia(c, 'a', [(-.085, 1.01), (.085, 1.01), (.085, 1.05), (.05, 1.11), (-.05, 1.11), (-.085, 1.05)], su, .006, tondo=.01, fino=2)
    for s in (1, -1): c.volume('b', tubo(curva([(s * .035, 1.478, .075), (s * .04, 1.45, .115), (s * .038, 1.40, .135), (s * .04, 1.345, .142)], 6), .0028), (-.08, 1.3, .03), (.08, 1.52, .18), .0035, fino=1)
    cappuccio_giu_su(c, 'a', 'b'); return c

def cappuccio_giu_su(c, colore='a', fodera='b'):
    """Cappuccio abbassato: un anello di stoffa floscia dietro il collo."""
    f = unisci(tubo(curva([(-.075, 1.505, .07), (-.105, 1.535, .03), (-.1, 1.548, -.035), (0, 1.54, -.085), (.1, 1.548, -.035), (.105, 1.535, .03), (.075, 1.505, .07)], 8), [.012, .02, .028, .032, .028, .02, .012][0:1] * 1 or .02), ellisse((0, 1.475, -.118), (.1, .085, .036)), k=.04)
    P = curva([(-.030, 1.432, .128), (-.062, 1.482, .100), (-.096, 1.520, .035), (-.098, 1.538, -.035), (0, 1.540, -.084), (.098, 1.538, -.035), (.096, 1.520, .035), (.062, 1.482, .100), (.030, 1.432, .128)], 8); r = .005 + .027 * np.sin(np.linspace(0, math.pi, len(P))) ** 1.5; f = unisci(tubo(P, r), ellisse((0, 1.47, -.112), (.098, .095, .034)), k=.045); f = togli(f, ellisse((0, 1.555, -.045), (.07, .075, .05)), k=.02)
    c.volume(colore, mosso(f, .004, 14, 5), (-.16, 1.34, -.19), (.16, 1.61, .13), .0062)

# --- Sotto ------------------------------------------------------------------------------------------------------------------------

def gambe(pz, colore='a', su=1.0, giu=.09, largo=.008, ampio=0., pieghe=1., seme=4, bordo=.004, polpaccio=0., copre=True, largo_sotto=False):
    f = np.where(sul > .45, -.1, meno(su - Y, Y - giu)); p = dal_corpo(f).dividi(); x, y, z = p.base.T; p.liscia(10); q = p.P.copy(); p.liscia(50); k = (sm(.74, .82, y) * sm(.99, .95, y))[:, None]; p.P = q + (p.P - q) * k; p.sposta(largo + .004 * k[:, 0] + ampio * sm(.95, .6, y) + polpaccio * sm(.5, .2, y)); p.P = p.P - p.n() * ((largo + ampio + polpaccio - .004) * sm(.46, .38, y) * (0 if largo_sotto else 1))[:, None]; p.liscia(3, .4); p.almeno(.005); grinze(p, pieghe * 1.5, seme); p.orlo(bordo, .012).metti(pz, colore)
    if copre: pz.copri(f, .03)
    return p
@capo
def calzoni():
    """Calzoni diritti con cuciture e cintura."""
    c = Capo('veste-calzoni'); p = gambe(c, giu=.19, largo=.009, ampio=.008, polpaccio=.004, pieghe=1.2); su = albero(p); cinta(c, su, .985, .035, 'c'); return c
@capo
def calzoni_lunghi():
    """Calzoni diritti fino alla scarpa, con la piega sul collo del piede."""
    c = Capo('veste-calzoni-lunghi'); p = gambe(c, giu=.088, largo=.010, ampio=.009, polpaccio=.007, pieghe=1.2, largo_sotto=True); su = albero(p); cinta(c, su, .985, .034, 'c'); return c
@capo
def calzoni_larghi():
    """Calzoni ampi, infilati negli stivali o stretti in fondo."""
    c = Capo('veste-calzoni-larghi'); p = gambe(c, giu=.14, largo=.010, ampio=.03, polpaccio=.008, pieghe=2.); su = albero(p); cinta(c, su, .985, .038, 'c'); return c
@capo
def calzoni_tattici():
    """Calzoni da lavoro con tasche sulle cosce e ginocchiere cucite."""
    c = Capo('veste-calzoni-tattici'); p = gambe(c, giu=.19, largo=.010, ampio=.012, polpaccio=.004, pieghe=1.3); su = albero(p); cinta(c, su, .985, .04, 'c')
    for s in (1, -1): appoggia(c, 'a', [(-.055, .78), (.05, .78), (.045, .66), (-.05, .66)][::s], su, .010, 'x', tondo=.008, segno=s, fino=2); appoggia(c, 'c', [(-.058, .79), (.053, .79), (.05, .745), (-.055, .745)][::s], su, .005, 'x', rialzo=.008, tondo=.005, segno=s, fino=2); appoggia(c, 'c', [(s * .1, .59), (s * .2, .59), (s * .195, .46), (s * .11, .46)][::s], su, .006, tondo=.02, fino=2)
    return c
@capo
def calzoncini():
    c = Capo('veste-calzoncini'); p = gambe(c, giu=.56, largo=.010, ampio=.016, pieghe=1.); cinta(c, albero(p), .985, .035, 'c'); return c

# --- Scarpe -------------------------------------------------------------------------------------------------------------------------

_assi = {}
def scarpa(pz, alto=.3, colore='a', suola='scuro', punta=.0, tacco=.012, grossa=.0, risvolto=None, lacci=False, fibbie=0, specchio=True, aguzza=0., pieghe=1.):
    """Stivale sul piede sinistro, poi riflesso: gambale e piede sono un volume solo, liscio, intorno alla gamba nuda."""
    ys = np.arange(.085, .56, .025)
    if not _assi:
        for y in ys:
            o = centro_gamba(y); d = [(CORPO.ray_cast(Vector(o), Vector(v))[3] or .05) for v in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1))]; d = [min(x, .09) for x in d]; _assi[round(y, 3)] = (o[0] + (d[0] - d[1]) / 2, o[2] + (d[2] - d[3]) / 2, (d[0] + d[1]) / 2, (d[2] + d[3]) / 2)
    T = np.array([_assi[round(y, 3)] for y in ys]); g = grossa; marg = .0145 + .007 * sm(alto - .09, alto, ys)
    def gambale(extra):
        def f(p):
            y = np.clip(p[..., 1], .085, .55); cx, cz, rx, rz = (np.interp(y, ys, T[:, k]) for k in range(4)); m = np.interp(y, ys, marg) + extra; a, b = (p[..., 0] - cx) / (rx + m), (p[..., 2] - cz) / (rz + m); r = np.hypot(a, b); return np.maximum((r - 1) * (rx + rz + 2 * m) / 2, np.maximum(p[..., 1] - alto, .07 - p[..., 1]))
        return f
    piede = unisci(capsula((.187, .040, -.002), (.176, .034, .135), .037 + g, .032 + g), capsula((.190, .040, -.002), (.221, .030, .122), .037 + g, .029 + g), capsula((.190, .033, .14), (.197, .030, .195 + aguzza), .037 + g, .029 + g - aguzza * .25), capsula((.191, .085, .018), (.196, .055, .11), .049 + g, .040 + g), k=.035)
    tutto = togli(unisci(gambale(0.), piede, k=.035), lambda p: p[..., 1] - .004, k=.002) if False else interseca(unisci(gambale(0.), piede, k=.035), lambda p: .003 - p[..., 1], k=.004); vuoto = lambda p: np.maximum(gambale(-.0115)(p), alto - .022 - p[..., 1])
    P, t = superficie(tutto, (.07, -.02, -.12), (.33, alto + .02, .27), .0078); p = Panno(P, t).taglia(alto - .008 - P[:, 1]); P = p.P; r = rumore3(P, 8, 7); n = p.n(); p.sposta(pieghe * (.0032 * np.exp(-((P[:, 1] - .135) / .05) ** 2) * cresta_(P[:, 1] * 80 + r * 1.6) + .0018 * np.exp(-((P[:, 2] - .125) / .03) ** 2) * sm(.02, .05, P[:, 1]) * cresta_(P[:, 2] * 120 + r)) + .0008 * r); b = p.P.copy(); b[:, 1] = np.maximum(b[:, 1], .004); p.base = b
    def metti(pn, col, fino=3, base=None):
        for s in ((1, -1) if specchio else (1,)): b = pn.base * [s, 1, 1]; pz.aggiungi(col, pn.P * [s, 1, 1], pn.tri if s > 0 else pn.tri[:, ::-1], lega=lega(b)); pz.fino.append(fino)
    if risvolto == 'punta': p.colora(lambda q: meno(q.P[:, 2] - .135, .2 - q.P[:, 1]), 'b', .002); risvolto = None
    if risvolto: p.colora(lambda q: q.P[:, 1] - alto + .05, risvolto, .0055)
    metti(p.orlo(.009, .014), colore)
    # Suola: il contorno del piede, spinto verso terra.
    base_ = p.P[p.P[:, 1] < .03]; c = V(.2, 0, .09); ang = np.radians(np.arange(0, 360, 6)); u = np.stack([np.sin(ang), np.cos(ang)], 1); h = ((base_[:, [0, 2]] - [c[0], c[2]]) @ u.T).max(0); R = np.array([min(h[k] / max(math.cos(a - ang[k]), .3) for k in range(len(ang)) if math.cos(a - ang[k]) > .3) for a in ang]) + .004; cont = np.stack([c[0] + u[:, 0] * R, c[2] + u[:, 1] * R], 1)
    def sz(pt): return poligono2(pt[..., [0, 2]], cont)
    sp = .016 + grossa * .6; suolaf = lambda pt: np.maximum(sz(pt) - .002, np.abs(pt[..., 1] - (-.004)) - sp * .62) if tacco <= 0 else np.maximum(np.maximum(sz(pt) - .002, pt[..., 1] - .008), np.where(pt[..., 2] < .045, -pt[..., 1] - .020, -pt[..., 1] - .012 - .006 * sm(.1, .16, pt[..., 2])))
    P, t = superficie(suolaf, (.1, -.034, -.1), (.32, .03, .3), .0062); pn = Panno(P, t); b = P.copy(); b[:, 1] = np.maximum(b[:, 1], .004); pn.base = b; metti(pn, suola)
    su = albero(p)
    def doppio_(fn):
        """Fa il particolare a sinistra e lo riflette."""
        k = len(pz.parti); fn(); 
        for q in pz.parti[k:]:
            a, w, W = q['lega'] or lega(q['P']); pz.parti.append({**q, 'P': q['P'] * [-1, 1, 1], 'tri': q['tri'][:, ::-1], 'lega': lega(q['P'] * [-1, 1, 1]), 'uv': None if q['uv'] is None else q['uv'] * [-1, 1]})
        pz.fino += pz.fino[k:]
    def anello(y, largo, col, spess=.005, fino=2, fib=False):
        A = np.radians(np.arange(0, 360, 12)); o = centro_gamba(y); L = []
        for a in A: d = V(math.sin(a), 0, math.cos(a)); h = su.ray_cast(Vector(o + d * .2), Vector(-d)); L.append(np.array(h[0]) if h[0] else o + d * .06)
        nastro(pz, col, L, su, largo, spess, chiuso=True, fino=fino)
        if fib: i = 7; q = L[i]; d = unit(q - o); t = V(d[2], 0, -d[0]); z = q + d * (spess + .003); pz.volume('metallo', lambda p: np.maximum(np.maximum(np.maximum(np.abs((p - z) @ t) - .013, np.abs(p[..., 1] - z[1]) - largo * .62), np.abs((p - z) @ d) - .003), -np.maximum(np.abs((p - z) @ t) - .008, np.abs(p[..., 1] - z[1]) - largo * .36)), z - .03, z + .03, .0026, fino=1)
    for i in range(fibbie): doppio_(lambda i=i: anello(.15 + i * .07, .02, 'c', .004, 2, True))
    if lacci:
        def l():
            for i in range(6 if alto > .2 else 4):
                y = .078 + i * .027; h = su.ray_cast(Vector((.197, y, .4)), Vector((0, 0, -1)))
                if h[0]: q = np.array(h[0]); nastro(pz, 'c', [q + V(-.028, .008 * (i % 2), -.014), q + V(0, .0, .003), q + V(.028, .008 * ((i + 1) % 2), -.014)], su, .006, .003, fino=1, passo=.008)
        doppio_(l)
    pz.copri(np.where(sul > .45, -1, alto - Y), .03); return p
def centro_gamba(y):
    a = .012
    while ((np.abs(Y - y) < a) & (X > 0) & (sul < .3)).sum() < 14: a += .006
    q = PB[(np.abs(Y - y) < a) & (X > 0) & (sul < .3)]; return V((q[:, 0].min() + q[:, 0].max()) / 2, y, (q[:, 2].min() + q[:, 2].max()) / 2 if y > .11 else .02)
@capo
def stivali(): c = Capo('veste-stivali'); scarpa(c, .36, risvolto='b', fibbie=1); return c
@capo
def stivali_alti(): c = Capo('veste-stivali-alti'); scarpa(c, .47, risvolto='b', fibbie=0); return c
@capo
def anfibi(): c = Capo('veste-anfibi'); scarpa(c, .25, grossa=.004, lacci=True, risvolto=None); return c
@capo
def scarpe(): c = Capo('veste-scarpe'); scarpa(c, .105, lacci=True); return c
@capo
def stivali_tuta(): c = Capo('veste-stivali-tuta'); scarpa(c, .33, risvolto=None, tacco=0); return c

# --- Mani ---------------------------------------------------------------------------------------------------------------------------

@capo
def guanti():
    """Guanti con il polso svasato."""
    c = Capo('veste-guanti'); f = meno(braccia_(.40), .585 - brac); p = dal_corpo(f).dividi(); p.liscia(6); b = p.c['brac']; p.sposta(.0045 + .014 * sm(.48, .40, b)); p.almeno(.0035); grinze(p, .5); p.colora(lambda q: .424 - q.c['brac'], 'b'); p.orlo(.005, .014).metti(c, 'a'); return c
@capo
def guanti_lunghi():
    c = Capo('veste-guanti-lunghi'); f = meno(braccia_(.25), .585 - brac); p = dal_corpo(f).dividi(); p.liscia(6); b = p.c['brac']; p.sposta(.005 + .006 * sm(.34, .25, b)); p.almeno(.0035); grinze(p, .8); p.colora(lambda q: .272 - q.c['brac'], 'b'); p.colora(lambda q: meno(.475 - q.c['brac'], q.c['brac'] - .455), 'c'); p.orlo(.005, .012).metti(c, 'a'); return c

# --- Cinture ------------------------------------------------------------------------------------------------------------------------

@capo
def cintura():
    c = Capo('veste-cintura'); cinta(c, albero(dal_corpo(np.where(sul > .45, -.1, meno(1.1 - Y, Y - .88))).liscia(10).sposta(.010)), .985, .042, 'a'); return c
@capo
def cintura_tattica():
    """Cinturone con fibbia larga, tasche e fondina."""
    c = Capo('veste-cintura-tattica'); su = albero(dal_corpo(np.where(sul > .45, -.1, meno(1.1 - Y, Y - .88))).liscia(14).sposta(.010)); L = cinta(c, su, .98, .05, 'a', .007, fibbia=None, passanti=False); z = L[0][2] + .012
    c.volume('metallo', unisci(scatola((0, .98, z), (.036, .026, .006), .005), scatola((0, .98, z + .005), (.022, .014, .004), .003), k=.003), (-.05, .94, z - .02), (.05, 1.02, z + .02), .0035); c.volume('luce', scatola((0, .98, z + .0095), (.014, .0045, .0015), .001), (-.03, .96, z - .01), (.03, 1.0, z + .02), .0025, fino=2)
    for g, w in ((32, .022), (55, .024), (-34, .024), (-58, .022), (125, .028), (-125, .028)):
        i = (g % 360) // 6; q = L[i]; d = unit(V(q[0], 0, q[2] - .012)); t = V(d[2], 0, -d[0]); R = np.stack([t, V(0, 1, 0), d], 1); o = q + d * .018
        f = lambda p, o=o, R=R, w=w: unisci(scatola((0, -.008, 0), (w, .03, .013), .006), scatola((0, .014, .003), (w * 1.05, .012, .0135), .004), k=.001)((p - o) @ R); c.volume('b', f, o - .06, o + .06, .0045, fino=2)
    return c
@capo
def fascia_vita():
    """Fusciacca annodata con due lembi che pendono."""
    c = Capo('veste-fascia'); su = albero(dal_corpo(np.where(sul > .45, -.1, meno(1.16 - Y, Y - .9))).liscia(14).sposta(.011)); p = dal_corpo(np.where(sul > .45, -.1, meno(1.075 - Y, Y - .985))).dividi(); p.liscia(12); p.sposta(.013 + .0025 * cresta_(p.base[:, 1] * 130 + np.radians(p.c['giro']) * 2)); p.orlo(.006).metti(c, 'a')
    q = V(.1, 1.02, .0); h = su.ray_cast(Vector((.095, 1.02, .5)), Vector((0, 0, -1))); q = np.array(h[0]); c.volume('a', mosso(ellisse(q + V(0, 0, .016), (.026, .024, .018)), .004, 40), q - .05, q + .05, .005)
    for i, (dx, l, a) in enumerate(((-.008, .36, .0), (.022, .29, .05))): lembo(c, 'a', q + V(dx, -.012, .016), l, .05, a, f'lembo{i}_', segue='pelvis')
    return c
def lembo(c, colore, da, lungo, largo, piega=0., nome='lembo', segue='pelvis', verso=(0, -1, 0), n=16, spess=.004, ondula=.006, tipo='sciarpa', fuori=(0, 0, 1)):
    """Striscia di stoffa libera con la sua catena di ossa."""
    da = V(*da); d = unit(V(*verso)); o = V(*fuori); w = unit(np.cross(d, o)); k = np.linspace(0, 1, n); m = 6; P = []
    for t in k:
        for u in np.linspace(-1, 1, m): L = largo / 2 * (.45 + .55 * sm(0, .35, t)); P.append(da + d * lungo * t + w * (u * L + piega * t) + o * (.018 * math.sin(t * 7) + 1.7 * ondula * math.cos(u * 4.5 + t * 3) * sm(0, .3, t)))
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a, b = (i * m + j).ravel(), (i * m + j + 1).ravel(); tri = np.concatenate([np.stack([a, b, b + m], 1), np.stack([a, b + m, a + m], 1)]); p = Panno(np.array(P), tri); p = p if normali(p.P, tri)[m * 5 + 2] @ o > 0 else Panno(p.P, tri[:, ::-1]); p = p.doppia(spess)
    C = [da, da + d * lungo * .33 + w * piega * .33, da + d * lungo * .66 + w * piega * .66, da + d * lungo + w * piega]; ossa = c.extra.setdefault('ossa', list(OSSA)); base = len(ossa); ch = catena_lungo(nome, C, tipo, segue); ossa += [x['name'] for x in ch]; c.extra.setdefault('catene', []).extend(ch)
    a, w2, _ = lega(np.tile(da, (len(p.P), 1))); W = np.zeros((len(p.P), len(ossa))); W[:, base:base + 3] = pesi_catena(p.P, C); p.metti(c, colore, 3, lega=(a, w2, W))

# --- Mantelli, cappucci, sciarpe ---------------------------------------------------------------------------------------------------------

def _spalle():
    """Busto liscio su cui si posano i mantelli: il corpo senza braccia, appena gonfiato."""
    f = meno(1.60 - Y, np.where(sul > .5, .12 - brac, .1), Y - .02, np.where((Z > .02) & (Y > 1.5), 1.528 - Y, .1)); return dal_corpo(f)
def telo(y0, y1, largo0, largo1, righe, colonne, dietro=-.135, avanti=.0):
    """Mantello appeso alle spalle: le righe alte girano intorno al collo, quelle basse cadono dritte."""
    P = []; su = albero(_spalle().liscia(20).sposta(.006))
    for i in range(righe):
        v = i / (righe - 1)
        for j in range(colonne):
            u = -1 + 2 * j / (colonne - 1); a = math.pi + u * (1.95 - 1.15 * sm(0, .32, v)); k = sm(0, .28, v); x = u * (largo0 + (largo1 - largo0) * v); R = .085 + .09 * sm(0, .2, v)
            q0 = V(math.sin(a) * R * 1.05, y0 - .075 * v / .2 * 0 - .02 * math.cos(a) * 0, math.cos(a) * R * .8 + .0); y = y0 + (y1 - y0) * v; q1 = V(x, y, dietro - .10 * v + .05 * (1 - u * u) * v - .02 * math.cos(u * 7) * v)
            P.append(q0 * (1 - k) + q1 * k if v < .28 else q1)
    i, j = np.meshgrid(np.arange(righe - 1), np.arange(colonne - 1), indexing='ij'); a, b = (i * colonne + j).ravel(), (i * colonne + j + 1).ravel(); tri = np.concatenate([np.stack([a, b, b + colonne], 1), np.stack([a, b + colonne, a + colonne], 1)]); p = Panno(np.array(P), tri, v=np.repeat(np.linspace(0, 1, righe), colonne), u=np.tile(np.linspace(-1, 1, colonne), righe)); m = len(p.P) // 2 + colonne // 2
    return p if p.n()[m][2] < 0 else Panno(p.P, tri[:, ::-1], **p.c)
def mantello_(nome, y1=.12, largo=.34, bande=(), sbrindellato=0., giri=34, seme=0, colonne=44, righe=56, spalla=.205, punta=0., spacco=False, giro_=2.3):
    """Mantello drappeggiato con il simulatore: pende dalle clavicole, gira dietro il collo e scende con le sue pieghe."""
    c = Capo(nome, morbido=True); su = albero(_spalle().liscia(20).sposta(.007)); r = np.random.default_rng(seme); P = []; ang = np.linspace(-1, 1, colonne)
    for i in range(righe):
        v = i / (righe - 1)
        for u in ang:
            # Linea delle spalle: da una clavicola all'altra passando dietro il collo.
            a = math.pi + u * giro_; o = V(math.sin(a) * .082, 1.56, math.cos(a) * .068 + .006); f = V(math.sin(a) * (spalla + .03 * abs(u)), 0, math.cos(a) * .165 - .01); s_ = min(v / .22, 1); q = V(o[0] + (f[0] - o[0]) * s_, 1.58, o[2] + (f[2] - o[2]) * s_)
            h = su.ray_cast(Vector((q[0], 1.75, q[2])), Vector((0, -1, 0)), 1.); yt = h[0][1] + .008 if h[0] else 1.36
            if s_ < 1: P.append((q[0], min(yt, 1.535 + .02), q[2])); ult = yt; continue
            w = (v - .22) / .78; yb = P[-colonne][1] if i and abs(v - .22) < 1e-9 else None; x = f[0] * (1 - w) + (u * largo) * w; z = f[2] * (1 - w) + (-.20 - .06 * math.cos(u * 1.5)) * w; z += .016 * math.sin(u * 15 + seme) * sm(0, .4, w); P.append((x, 1.42 + (y1 + punta * u * u - 1.42) * w, z))
    i, j = np.meshgrid(np.arange(righe - 1), np.arange(colonne - 1), indexing='ij'); a, b = (i * colonne + j).ravel(), (i * colonne + j + 1).ravel(); tri = np.concatenate([np.stack([a, b, b + colonne], 1), np.stack([a, b + colonne, a + colonne], 1)]); v = np.repeat(np.linspace(0, 1, righe), colonne); u = np.tile(ang, righe); p = Panno(np.array(P), tri, v=v, u=u)
    if p.n()[colonne * (righe * 2 // 3) + colonne // 2][2] > 0: p = Panno(p.P, tri[:, ::-1], v=v, u=u)
    o = _spalle(); o.liscia(12); drappeggia(p, np.where(v < .045, 1., 0), giri, (o.P, o.tri), rigida=3., massa=.3, spess=.009)
    p.liscia(2, .4); p.P[:, 1] = np.maximum(p.P[:, 1], .03); p.P += unit(p.P - V(0, 1.42, -.0)) * (.006 * sm(.5, .25, v))[:, None]
    if sbrindellato: f = 1 - v - sbrindellato * (.5 + .5 * rumore3(np.stack([u * .5, v * 0, u * 0], 1), 3.2, seme)) - .0; p = p.taglia(f)
    for h in bande: p.colora(h[0], h[1], h[2] if len(h) > 2 else .003, .006)
    v = p.c['v']; u = p.c['u']; spalle = 1 - sm(.20, .42, v); a_, w_, W0 = lega(np.stack([p.P[:, 0], np.maximum(p.P[:, 1], 1.36), p.P[:, 2]], 1)); W0[:, [io(k) for k in OSSA if 'hand' in k or 'index' in k or 'thumb' in k or 'middle' in k or 'ring' in k or 'pinky' in k or 'lowerarm' in k]] = 0
    for l in '_l', '_r': W0[:, io('clavicle' + l)] += W0[:, io('upperarm' + l)] * .22; W0[:, io('upperarm' + l)] *= .78
    c.copri_sotto(p, .05, .022, Y > 1.25); nomi = []; C3 = []; q = lambda vv, uu: p.P[((p.c['v'] - vv) ** 2 * 9 + (p.c['u'] - uu) ** 2).argmin()]
    for n, uu in (('m_l', .55 * (1 if p.P[(u > .5)].mean(0)[0] > 0 else -1)), ('m_c', 0.), ('m_r', -.55 * (1 if p.P[(u > .5)].mean(0)[0] > 0 else -1))): pt = [q(k, uu) for k in (.2, .46, .72, .98)]; C3.append((n, uu, pt)); nomi += catena_lungo(n, pt, 'mantello', 'spine_03')
    W = [W0 * spalle[:, None]]
    k = np.stack([np.clip(1 - np.abs(u - uu) / .55, 0, 1) for _, uu, _ in C3], 1); k[:, 0] = np.where(np.sign(u) == np.sign(C3[0][1]), np.maximum(k[:, 0], (np.abs(u) > .55)), k[:, 0]); k[:, 2] = np.where(np.sign(u) == np.sign(C3[2][1]), np.maximum(k[:, 2], (np.abs(u) > .55)), k[:, 2]); k /= np.maximum(k.sum(1, keepdims=True), 1e-6)
    for i, (_, _, pt) in enumerate(C3): W.append(pesi_catena(p.P, pt) * (k[:, i] * (1 - spalle))[:, None])
    W = np.concatenate(W, 1); W /= np.maximum(W.sum(1, keepdims=True), 1e-6); c.extra['ossa'] = OSSA + [x['name'] for x in nomi]; c.extra['catene'] = nomi; e = np.unique(p.bordo()); q2 = p.orlo(.004); W = np.concatenate([W, W[e]]); a_ = np.concatenate([a_, a_[e]]); w_ = np.concatenate([w_, w_[e]]); q2.metti(c, 'a', 3, lega=(a_, w_, W)); return c, p
def fermagli(c, colore='metallo', x=.072, y=1.475, r=.021):
    for s in (1, -1):
        h = CORPO.ray_cast(Vector((s * x, y, .5)), Vector((0, 0, -1))); q = np.array(h[0]); n = np.array(h[1]); q = q + n * .016; c.volume(colore, unisci(cilindro(q - n * .003, q + n * .004, r, r * .9, .002), toro(q + n * .004, r * .78, .0028, asse=n), k=.002), q - .04, q + .04, .0032, fino=2); c.volume('luce', ellisse(q + n * .005, (r * .45, r * .45, .006)), q - .03, q + .03, .003, fino=2)
    a = [np.array(CORPO.ray_cast(Vector((s * x, y, .5)), Vector((0, 0, -1)))[0]) + V(0, 0, .018) for s in (1, -1)]; m = (a[0] + a[1]) / 2 + V(0, -.028, .012); c.volume(colore, tubo(curva([a[0], m, a[1]], 8), .0032), (-.12, 1.40, 0), (.12, 1.53, .2), .0035, fino=1)
@capo
def mantello(): c, p = mantello_('veste-mantello', bande=[(lambda q: meno(q.c['v'] - .955), 'b', .002)]); fermagli(c); return c
@capo
def mantello_corto(): c, p = mantello_('veste-mantello-corto', .62, .27, bande=[(lambda q: q.c['v'] - .93, 'b', .002)], righe=40, seme=3, giro_=1.9); fermagli(c); return c
@capo
def mantello_lacero(): c, p = mantello_('veste-mantello-lacero', .08, .36, sbrindellato=.34, seme=5); return c
@capo
def scialle(): return mantellina_('veste-scialle', .42, .30, False)
@capo
def mantellina(): return mantellina_('veste-mantellina')
def mantellina_(nome, cala=.30, largo=.235, chiusa=True):
    """Mantellina sulle spalle; `chiusa` mette i fermagli, `cala` dice quanto scende."""
    c = Capo(nome, morbido=True); n, m = 26, 84; A = np.radians(np.linspace(0, 360, m + 1)[:-1]); P = []; su = albero(_spalle().liscia(20).sposta(.014)); o = V(0, 0, .0)
    for i in range(n):
        v = i / (n - 1)
        for a in A:
            d = V(math.sin(a), 0, math.cos(a)); lar = .075 + v * largo * (.72 + .28 * abs(d[0])); y = 1.545 - .04 * d[2] - v * .05; q = V(d[0] * lar, 1.75, d[2] * lar * (.82) - .004); h = su.ray_cast(Vector(q), Vector((0, -1, 0)), 1.); y = h[0][1] + .006 if h[0] else 1.34; y = min(y, 1.55 - .32 * .1 * d[2]); P.append((q[0], max(y, 1.47 - v * cala), q[2]))
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m), indexing='ij'); a, b = (i * m + j).ravel(), (i * m + (j + 1) % m).ravel(); tri = np.concatenate([np.stack([a, a + m, b + m], 1), np.stack([a, b + m, b], 1)]); v = np.repeat(np.linspace(0, 1, n), m); ang = np.tile(A, n); p = Panno(np.array(P), tri, v=v); 
    if p.n()[m * 4][1] < 0: p = Panno(p.P, tri[:, ::-1], v=v)
    ob = _spalle(); ob.liscia(12); drappeggia(p, np.where(v < .05, 1., 0), 26, (ob.P, ob.tri), rigida=4., massa=.3, spess=.011); p.liscia(2, .4); p.sposta(.005 * np.sin(ang * 13) * sm(.3, 1, v)); p.colora(lambda q: q.c['v'] - .9, 'b', .002); W = lega(p.P); W3 = W[2].copy()
    for l in '_l', '_r': W3[:, io('clavicle' + l)] += W3[:, io('upperarm' + l)] * .45; W3[:, io('upperarm' + l)] *= .55
    c.copri_sotto(p, .06, .03, Y > 1.2); e = np.unique(p.bordo()); q = p.orlo(.005); ix = np.concatenate([np.arange(len(p.P)), e]); q.metti(c, 'a', 3, lega=(W[0][ix], W[1][ix], W3[ix]))
    if chiusa:  # una sola spilla, appoggiata sulla stoffa davanti alla gola
        d = p.P[(np.abs(p.P[:, 0]) < .03) & (p.P[:, 2] > 0) & (np.abs(p.P[:, 1] - 1.468) < .03)]; q = V(0, 1.468, d[:, 2].max() + .004) if len(d) else V(0, 1.468, .1); n = unit(V(0, .3, 1)); r_ = .017
        c.volume('metallo', unisci(cilindro(q - n * .004, q + n * .004, r_, r_ * .9, .002), toro(q + n * .004, r_ * .78, .0028, asse=n), k=.002), q - .04, q + .04, .0030, fino=2); c.volume('luce', ellisse(q + n * .005, (r_ * .5, r_ * .5, .006)), q - .03, q + .03, .0028, fino=2)
    return c
@capo
def cappuccio_giu():
    c = Capo('veste-cappuccio-giu'); cappuccio_giu_su(c, 'a', 'b'); return c
@capo
def cappuccio():
    """Cappuccio alzato, con l'apertura che incornicia il viso e la gorgiera sulle spalle."""
    c = Capo('veste-cappuccio'); base = unisci(ellisse((0, 1.705, .028), (.113, .137, .132)), ellisse((0, 1.775, -.075), (.07, .06, .07)), capsula((0, 1.66, .02), (0, 1.545, -.005), .098, .105), k=.05); collo_ = ellisse((0, 1.50, -.005), (.155, .062, .12)); f = unisci(base, collo_, k=.05)
    viso = unisci(ellisse((0, 1.685, .175), (.073, .1, .1)), capsula((0, 1.63, .2), (0, 1.60, .2), .06, .045), k=.03); dentro = unisci(ellisse((0, 1.705, .028), (.1, .124, .119)), capsula((0, 1.66, .02), (0, 1.4, .0), .084, .088), ellisse((0, 1.775, -.07), (.056, .046, .056)), k=.04)
    g = togli(mosso(f, .004, 11, 2), dentro, viso, lambda p: p[..., 1] - 1.462 - .0 * p[..., 0], k=.008); c.volume('a', g, (-.19, 1.42, -.19), (.19, 1.88, .2), .0062); c.volume('b', interseca(guscio(f, .0045), gonfia(guscio(viso, .006), .0), k=.003), (-.12, 1.53, .0), (.12, 1.83, .2), .0045, fino=2); return c
def anello_collo(colore, c, r=.032, y=1.535, R=(.098, .088), z=.006, pieghe=3, seme=0, giri=2, amp=.008):
    """Sciarpa avvolta: due giri di stoffa arricciata intorno al collo."""
    for g in range(giri):
        A = np.linspace(0, 2 * math.pi, 49)[:-1]; C = np.stack([np.sin(A) * (R[0] + .008 * g), y + (.016 if g else -.014) + .014 * np.sin(A + g * 2.2) - .028 * np.cos(A) * (1 if g == 0 else .4), z + np.cos(A) * (R[1] + .006 * g)], 1); f = tubo(C, r * (1 - .12 * g), chiuso=True); c.volume(colore, mosso(f, .0035, 26, seme + g), (-.19, 1.42, -.17), (.19, 1.64, .19), .0068)
@capo
def sciarpa():
    c = Capo('veste-sciarpa', morbido=True); anello_collo('a', c); lembo(c, 'b', (.055, 1.50, -.115), .56, .085, .03, 'sc_a', 'spine_03', (.1, -1, -.16), fuori=(0, 0, -1), n=20); lembo(c, 'b', (-.02, 1.50, -.12), .42, .08, -.02, 'sc_b', 'spine_03', (-.12, -1, -.14), fuori=(0, 0, -1), n=18); return c
@capo
def sciarpa_avanti():
    c = Capo('veste-sciarpa-avanti', morbido=True); anello_collo('a', c, .03); lembo(c, 'b', (.045, 1.49, .12), .40, .085, .0, 'sc_a', 'spine_03', (.02, -1, .03), n=18); return c
@capo
def pelliccia():
    """Collo di pelliccia: ciuffi fitti intorno alle spalle."""
    c = Capo('veste-pelliccia', morbido=True); r = np.random.default_rng(3); A = np.linspace(0, 2 * math.pi, 60)[:-1]; C = np.stack([np.sin(A) * .135, 1.518 - .045 * np.cos(A), np.cos(A) * .098 - .004], 1); f = tubo(C, .042, chiuso=True); c.volume('a', mosso(f, .008, 30, 2), (-.22, 1.38, -.18), (.22, 1.64, .18), .0085, tinta=.8); P, t = superficie(f, (-.22, 1.38, -.18), (.22, 1.64, .18), .0125); n = normali(P, t); ciuffi(c, 'a', P, n, 560, (.028, .05), .012, r); return c
@capo
def collo_alto():
    """Colletto rigido e alto, aperto davanti."""
    c = Capo('veste-collo-alto'); colletto(c, 'a', .088, 26, .016, pende=.022, punta=-.01, dietro=.012, spess=.006); return c
@capo
def collo_dritto(): c = Capo('veste-collo-dritto'); colletto(c, 'a', .05, 8, .009, pende=.003, spess=.005); return c
@capo
def collare():
    """Collare tecnologico con una linea accesa."""
    c = Capo('veste-collare'); A = np.linspace(0, 2 * math.pi, 49)[:-1]; C = lambda r, dy: np.stack([np.sin(A) * (.083 + r), 1.535 + dy - .022 * np.cos(A), .008 + np.cos(A) * (.073 + r)], 1); c.volume('a', tubo(C(0, 0), .0165, chiuso=True), (-.13, 1.47, -.11), (.13, 1.6, .13), .0058); c.volume('luce', tubo(C(.0142, .002), .0052, chiuso=True), (-.13, 1.47, -.11), (.13, 1.6, .13), .0042); return c
@capo
def grembiule():
    """Grembiule di cuoio con pettorina, lacci e tasca."""
    c = Capo('veste-grembiule', morbido=True); f = np.where((sul > .45) | (Z < -.01), -.1, meno(1.36 - Y, Y - 1.0, .13 + .05 * sm(1.2, 1.05, Y) - ax)); p = dal_corpo(f).dividi(); p.liscia(18); p.sposta(.019); p.orlo(.005, .01).metti(c, 'a'); falde(c, p, 1.02, .5, .10, (180, 92, 88), 'a', onda=.007, margine=.021, catene=False, righe=26); su = albero(p, dal_corpo(np.where(sul > .45, -.1, .1)).sposta(.006)); q = V(.07, 1.35, .12); appoggia(c, 'b', [(-.075, 1.1), (.075, 1.1), (.07, 1.17), (-.07, 1.17)], su, .005, rialzo=.001, tondo=.008, fino=2)
    for s in (1, -1): nastro(c, 'b', [(s * .085, 1.345, .2), (s * .088, 1.42, .14), (s * .085, 1.50, .03), (s * .06, 1.47, -.1)], su, .028, .004)
    nastro(c, 'b', [V(math.sin(a), 0, math.cos(a)) * [.3, 0, .3] + V(0, 1.04, .01) for a in np.radians(np.arange(0, 360, 12))], su, .03, .004, chiuso=True); return c
@capo
def salopette():
    """Tuta da lavoro: calzoni con pettorina e bretelle."""
    c = Capo('veste-salopette'); p = gambe(c, su=1.10, giu=.085, largo=.011, ampio=.014, polpaccio=.004, pieghe=1.4); f = np.where((sul > .45) | (Z < -.0), -.1, meno(1.34 - Y, Y - 1.07, .115 - ax)); q = dal_corpo(f).dividi(); q.liscia(14); q.sposta(.013); q.orlo(.005, .01).metti(c, 'a'); su = albero(p, q, dal_corpo(np.where(sul > .45, -.1, .1)).sposta(.006)); appoggia(c, 'a', [(-.06, 1.17), (.06, 1.17), (.055, 1.29), (-.055, 1.29)], su, .005, tondo=.01, fino=2)
    for s in (1, -1):
        nastro(c, 'a', [(s * .09, 1.31, .2), (s * .09, 1.42, .14), (s * .085, 1.495, .02), (s * .07, 1.42, -.14), (s * .05, 1.25, -.16), (s * .045, 1.08, -.14)], su, .034, .0045); h = su.ray_cast(Vector((s * .088, 1.325, .5)), Vector((0, 0, -1)))
        if h[0]: z = np.array(h[0]); c.volume('metallo', cilindro(z, z + V(0, 0, .009), .011, .011, .002), z - .02, z + .02, .003, fino=1)
    return c
@capo
def tracolla():
    """Cinghia di traverso sul petto con fibbia."""
    c = Capo('veste-tracolla', morbido=True); su = albero(dal_corpo(np.where(sul > .4, -.1, .1)).liscia(12).sposta(.017)); diagonale(c, 'a', su, .042); return c
def diagonale(c, colore, su, largo=.042, spess=.005, fibbia='metallo'):
    q = [(-.115, 1.47, .05), (-.08, 1.42, .16), (0, 1.3, .2), (.09, 1.16, .18), (.15, 1.06, .08), (.16, 1.03, -.02), (.11, 1.1, -.14), (0, 1.25, -.18), (-.07, 1.38, -.17), (-.11, 1.47, -.07), (-.12, 1.5, .0)]; L = nastro(c, colore, curva(q + [q[0]], 5)[:-1], su, largo, spess, chiuso=True)[0]
    if fibbia: h = su.ray_cast(Vector((.045, 1.23, .5)), Vector((0, 0, -1))); z = np.array(h[0]) + V(0, 0, .008); R = ruota3(0, 0, -.9); f = togli(scatola((0, 0, 0), (.03, .026, .0035), .004), scatola((0, 0, 0), (.019, .016, .02), .003)); c.volume(fibbia, lambda p: f((p - z) @ R), z - .05, z + .05, .0035, fino=2)
@capo
def bandoliera():
    """Bandoliera con cartucce o fiale luminose."""
    c = Capo('veste-bandoliera', morbido=True); su = albero(dal_corpo(np.where(sul > .4, -.1, .1)).liscia(12).sposta(.017)); diagonale(c, 'a', su, .05, fibbia=None)
    for t in np.linspace(0, 1, 7): q = V(-.07, 1.41, 0) * (1 - t) + V(.105, 1.12, 0) * t; h = su.ray_cast(Vector((q[0], q[1], .5)), Vector((0, 0, -1))); z = np.array(h[0]) + np.array(h[1]) * .012; d = V(.85, .52, 0) * .03; c.volume('b', capsula(z - d, z + d * .8, .0085), z - .05, z + .05, .0038, fino=2); c.volume('luce', capsula(z + d * .78, z + d * 1.06, .0088), z - .05, z + .05, .0038, fino=2)
    return c
@capo
def borsa():
    """Borsa a tracolla sul fianco."""
    c = Capo('veste-borsa', morbido=True); su = albero(dal_corpo(np.where(sul > .4, -.1, .1)).liscia(12).sposta(.017)); diagonale(c, 'b', su, .034); c.volume('a', mosso(unisci(scatola((.215, .965, -.01), (.036, .085, .1), .02), k=.01), .003, 18), (.14, .84, -.15), (.29, 1.08, .13), .006); c.volume('b', togli(scatola((.222, .99, -.01), (.037, .065, .104), .018), scatola((.19, .97, -.01), (.04, .12, .2), .002)), (.16, .9, -.15), (.29, 1.08, .13), .0055); c.volume('metallo', scatola((.262, .935, -.01), (.004, .012, .009), .002), (.24, .9, -.04), (.28, .97, .03), .003, fino=1); return appeso(c, (.19, 1.055, -.01), (.2, .9, -.01), 1)
@capo
def zaino():
    """Zaino con tasche e spallacci."""
    c = Capo('veste-zaino', morbido=True); su = albero(dal_corpo(np.where(sul > .4, -.1, .1)).liscia(12).sposta(.015)); c.volume('a', mosso(unisci(scatola((0, 1.25, -.235), (.125, .165, .068), .035), scatola((0, 1.16, -.315), (.09, .07, .024), .02), k=.012), .003, 14), (-.18, 1.04, -.38), (.18, 1.46, -.13), .0078); c.volume('b', togli(scatola((0, 1.37, -.24), (.13, .06, .078), .03), scatola((0, 1.27, -.2), (.3, .075, .3), .01)), (-.18, 1.28, -.36), (.18, 1.47, -.13), .0065)
    for s in (1, -1): nastro(c, 'b', curva([(s * .09, 1.43, -.14), (s * .1, 1.5, -.03), (s * .115, 1.47, .08), (s * .135, 1.36, .12), (s * .15, 1.22, .08), (s * .14, 1.13, -.08)], 5), su, .036, .006); c.volume('metallo', scatola((s * .055, 1.3, -.316), (.007, .016, .005), .002), (s * .055 - .02, 1.27, -.34), (s * .055 + .02, 1.33, -.29), .0035, fino=1)
    return c

if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in CAPI.items():
        if voglio and not any(n == v or v.endswith('*') and n.startswith(v[:-1]) for v in voglio): continue
        f().salva()
