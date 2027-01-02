"""Modellatore a volumi (D-110): forme semplici unite con raccordi morbidi, poi trasformate in una superficie di quadrati.

Ogni forma è una funzione p → distanza dalla superficie (negativa dentro). Si costruisce un `Pezzo` con una o più parti;
ogni parte ha il suo colore, che nel gioco è una delle voci `a`, `b`, `c`, `pelle`, `metallo`, `scuro`, `luce`, `occhi`, `osso`.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comune import *

V = lambda *a: np.array(a, float)
lung = lambda p: np.sqrt((p * p).sum(-1))
COLORI = ['a', 'b', 'c', 'pelle', 'metallo', 'scuro', 'luce', 'occhi', 'osso', 'pupilla']

# --- Forme ---------------------------------------------------------------------------------------------------------------

def sfera(c, r): c = V(*c); return lambda p: lung(p - c) - r
def ellisse(c, r):
    c, r = V(*c), V(*r)
    def f(p):
        q = (p - c) / r; k = lung(q); g = lung(q / r); return k * (k - 1) / np.maximum(g, 1e-9)
    return f
def scatola(c, m, tondo=.005, giro=None):
    """`m`: mezze misure. `giro`: angoli intorno a x, y, z."""
    c, m = V(*c), V(*m) - tondo; R = ruota3(*giro).T if giro else None
    def f(p):
        q = p - c
        if R is not None: q = q @ R.T
        q = np.abs(q) - m; return lung(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - tondo
    return f
def ruota3(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def capsula(a, b, ra, rb=None):
    """Da `a` a `b`, con raggi diversi ai due capi."""
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; d = b - a; dd = d @ d
    def f(p):
        t = np.clip(((p - a) @ d) / dd, 0, 1); return lung(p - a - t[..., None] * d) - (ra + (rb - ra) * t)
    return f
def cilindro(a, b, ra, rb=None, tondo=.004):
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; h = np.linalg.norm(b - a); u = (b - a) / h
    def f(p):
        t = (p - a) @ u; r = lung(p - a - t[..., None] * u); k = np.clip(t / h, 0, 1)
        q = np.stack([r - (ra + (rb - ra) * k) + tondo, np.abs(t - h / 2) - h / 2 + tondo], -1); return lung(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - tondo
    return f
def toro(c, R, r, asse=(0, 1, 0), schiaccia=1.):
    c, u = V(*c), V(*asse); u = u / np.linalg.norm(u)
    def f(p):
        q = p - c; t = q @ u; l = lung(q - t[..., None] * u); return np.hypot((l - R), t / schiaccia) - r
    return f
def tubo(punti, raggi, chiuso=False):
    """Serpentina lungo una fila di punti; `raggi` è un numero o uno per punto."""
    q = np.array(punti, float); r = np.broadcast_to(np.asarray(raggi, float), (len(q),))
    return lambda p: np.min([capsula(q[i], q[i + 1], r[i], r[i + 1])(p) for i in range(len(q) - 1)], axis=0)
def curva(punti, n=8):
    """Punti di passaggio → curva morbida (Catmull-Rom)."""
    q = np.array(punti, float); q = np.concatenate([2 * q[:1] - q[1:2], q, 2 * q[-1:] - q[-2:-1]]); out = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * q[i] + (q[i + 1] - q[i - 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t * t + (3 * q[i] - q[i - 1] - 3 * q[i + 1] + q[i + 2]) * t ** 3))
    return np.array(out + [q[-2]])
def interpola(v, n):
    v = np.asarray(v, float); return np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(v)), v)
def profilo(c, pr, asse=(0, 1, 0), schiaccia=(1, 1)):
    """Solido di rotazione: `pr` è un poligono [(raggio, quota)…] intorno all'asse y (o altro asse)."""
    c, u = V(*c), V(*asse); u = u / np.linalg.norm(u); w = np.cross(u, [1, 0, 0] if abs(u[0]) < .9 else [0, 0, 1]); w /= np.linalg.norm(w); z = np.cross(w, u); pol = np.array(pr, float)
    def f(p):
        q = p - c; a, b, t = (q @ w) / schiaccia[0], (q @ z) / schiaccia[1], q @ u
        return poligono2(np.stack([np.hypot(a, b), t], -1), np.concatenate([pol, pol[::-1] * [-1, 1]]) if pol[:, 0].min() <= 1e-6 else pol)
    return f
def poligono2(p, v):
    d = np.full(p.shape[:-1], 1e9); s = np.ones(p.shape[:-1])
    for i in range(len(v)):
        a, b = v[i], v[i - 1]; e = b - a; w = p - a; l = max(e @ e, 1e-12); q = w - e * np.clip((w @ e) / l, 0, 1)[..., None]; d = np.minimum(d, (q * q).sum(-1))
        c1, c2, c3 = p[..., 1] >= a[1], p[..., 1] < b[1], e[0] * w[..., 1] > e[1] * w[..., 0]
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)
def lastra(contorno, spess, origine=(0, 0, 0), giro=(0, 0, 0), tondo=.002, curva=None):
    """Sagoma nel piano x–y ispessita lungo z. `curva`(x, y) piega la lastra in avanti."""
    c, R, v = V(*origine), ruota3(*giro).T, np.array(contorno, float)
    def f(p):
        q = (p - c) @ R.T; z = q[..., 2] - (curva(q[..., 0], q[..., 1]) if curva else 0)
        w = np.stack([poligono2(q[..., :2], v) + tondo, np.abs(z) - spess / 2 + tondo], -1); return lung(np.maximum(w, 0)) + np.minimum(w.max(-1), 0) - tondo
    return f

# --- Unioni -----------------------------------------------------------------------------------------------------------------

def unisci(*f, k=.01):
    def g(p):
        d = f[0](p)
        for h in f[1:]: e = h(p); t = np.maximum(k - np.abs(d - e), 0) / k if k else 0; d = np.minimum(d, e) - t * t * k * .25
        return d
    return g
def togli(f, *g, k=.004):
    def h(p):
        d = f(p)
        for q in g: e = -q(p); t = np.maximum(k - np.abs(d - e), 0) / k; d = np.maximum(d, e) + t * t * k * .25
        return d
    return h
def interseca(f, *g, k=.004):
    def h(p):
        d = f(p)
        for q in g: e = q(p); t = np.maximum(k - np.abs(d - e), 0) / k; d = np.maximum(d, e) + t * t * k * .25
        return d
    return h
def doppio(f): return lambda p: f(np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1))
def gonfia(f, r): return lambda p: f(p) - r
def guscio(f, r): return lambda p: np.abs(f(p)) - r
def sposta(f, d): d = V(*d); return lambda p: f(p - d)
def gira(f, x=0, y=0, z=0, intorno=(0, 0, 0)): R, c = ruota3(x, y, z), V(*intorno); return lambda p: f((p - c) @ R + c)
def scala(f, k, c=(0, 0, 0)): c = V(*c); return lambda p: f((p - c) / k + c) * k
def mosso(f, amp, freq, seme=0, tipo='onde'):
    """Increspa la superficie: «onde» morbide, «sassi» sfaccettati."""
    r = np.random.default_rng(seme)
    if tipo == 'sassi':
        q = r.normal(size=(18, 3)); q /= np.linalg.norm(q, axis=1)[:, None]; o = r.random(18)
        return lambda p: f(p) + amp * (np.abs(((p @ q.T) * freq + o) % 1 - .5) * 4 - 1).mean(-1) * 2
    w = r.normal(size=(7, 3)) * freq; o = r.random(7) * 6.28
    return lambda p: f(p) + amp * np.sin(p @ w.T * 6.28 + o).mean(-1)

# --- Dalla forma alla superficie ----------------------------------------------------------------------------------------------

def superficie(f, lo, hi, passo):
    """Reti di superficie: un punto per cella attraversata, un quadrato per spigolo attraversato; poi i punti si appoggiano."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / passo).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * passo for i in range(3)]
    d = np.empty(n, 'f4')
    for i in range(0, n[0], 24): d[i:i + 24] = f(np.stack(np.meshgrid(ax[0][i:i + 24], ax[1], ax[2], indexing='ij'), -1))
    dentro = d < 0
    somma, conta = np.zeros((*(n - 1), 3), 'f4'), np.zeros(n - 1, 'i4')
    for a in range(3):
        for b in range(2):
            for c in range(2):
                o = [0, 0, 0]; o[(a + 1) % 3], o[(a + 2) % 3] = b, c
                s0 = tuple(slice(o[i], o[i] + n[i] - 1) for i in range(3)); o2 = list(o); o2[a] += 1; s1 = tuple(slice(o2[i], o2[i] + n[i] - 1) for i in range(3))
                x, y = d[s0], d[s1]; m = dentro[s0] != dentro[s1]; t = np.where(m, x / np.where(m, x - y, 1), 0)
                conta += m
                for i in range(3): somma[..., i] += np.where(m, o[i] + (t if i == a else 0), 0)
    att = conta > 0; idx = np.full(n - 1, -1); idx[att] = np.arange(att.sum())
    cella = np.argwhere(att); P = lo + (cella + somma[att] / conta[att][:, None]) * passo
    Q = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3; s0 = [slice(1, n[i] - 1) for i in range(3)]; s1 = list(s0); s0[a], s1[a] = slice(0, n[a] - 1), slice(1, n[a])
        x, y = dentro[tuple(s0)], dentro[tuple(s1)]; w = np.argwhere(x != y); w[:, b] += 1; w[:, c] += 1
        def I(db, dc): q = w.copy(); q[:, b] -= db; q[:, c] -= dc; return idx[q[:, 0], q[:, 1], q[:, 2]]
        q = np.stack([I(1, 1), I(0, 1), I(0, 0), I(1, 0)], 1); verso = dentro[w[:, 0], w[:, 1], w[:, 2]]
        q[~verso] = q[~verso][:, ::-1]; Q.append(q)
    Q = np.concatenate(Q)
    for _ in range(3):  # ogni punto scivola sulla superficie vera
        e = passo * .2; g = np.stack([f(P + np.eye(3)[i] * e) - f(P - np.eye(3)[i] * e) for i in range(3)], -1) / (2 * e); P = P - np.clip(f(P), -passo * .5, passo * .5)[:, None] * g / np.maximum((g * g).sum(-1, keepdims=True), .25)
    tri = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    return P, tri

class Pezzo:
    """Raccoglie parti di superficie con il loro colore; `osso` o `segui` dicono come si attaccano al corpo."""
    def __init__(self, nome, **extra): self.nome, self.extra, self.parti = nome, extra, []
    def volume(self, colore, f, lo, hi, passo=.004, specchio=False, **k):
        """Parte fatta di volumi; con `specchio` se ne modella metà (x ≥ 0) e si riflette."""
        P, t = superficie(doppio(f) if specchio else f, lo, hi, passo); return self.aggiungi(colore, P, t, **k)
    def aggiungi(self, colore, P, tri, osso=None, pesi=None, uv=None, ombra=None, tinta=None, lega=None, tricol=None):
        self.parti.append(dict(colore=colore, P=np.asarray(P, float), tri=np.asarray(tri, int), osso=osso, pesi=pesi, uv=uv, ombra=ombra, tinta=tinta, lega=lega, tricol=tricol)); return self

# --- Salvataggio ------------------------------------------------------------------------------------------------------------

_neutro = None
def neutro():
    """Corpo neutro con i suoi alberi di ricerca (serve Blender)."""
    global _neutro
    if _neutro is None:
        from mathutils.bvhtree import BVHTree
        z = np.load(os.path.join(LAVORO, 'neutro.npz')); d = {k: z[k] for k in z.files}
        t = d['base'][d['tri']]; t = t[(t < d['corpo']).all(1)]
        d['tri3'] = t; d['n'] = normali(d['p'], t)
        d['bvh'] = BVHTree.FromPolygons(d['p'][:d['corpo']].tolist(), t.tolist()); d['ossa'] = [str(o) for o in d['ossa']]
        d['j'] = {str(k): v for k, v in zip(d['nomi'], d['giunture'])}
        _neutro = d
    return _neutro

def lega(P):
    """Per ogni punto: i tre punti del corpo più vicini, quanto conta ognuno, e i pesi delle ossa."""
    from mathutils import Vector
    b = neutro(); t3, p = b['tri3'], b['p']; quali, quanto = np.zeros((len(P), 3), int), np.zeros((len(P), 3))
    for i, q in enumerate(P):
        c, _, f, _ = b['bvh'].find_nearest(Vector(q)); t = t3[f]; A, B, C = p[t]; c = np.array(c)
        v0, v1, v2 = B - A, C - A, c - A; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; k = d00 * d11 - d01 * d01 or 1e-12
        v, w = (d11 * d20 - d01 * d21) / k, (d00 * d21 - d01 * d20) / k; quali[i], quanto[i] = t, np.clip([1 - v - w, v, w], 0, 1)
    quanto /= quanto.sum(1, keepdims=True)
    return quali, quanto, (b['pesi'][quali] * quanto[..., None]).sum(1)

def ombre(P, n, ostacoli, raggi=40, lontano=.25):
    """Quanto cielo vede ogni punto, da 0 a 1."""
    from mathutils import Vector
    r = np.random.default_rng(1); v = r.normal(size=(raggi, 3)); v /= np.linalg.norm(v, axis=1)[:, None]; out = np.zeros(len(P))
    for i in range(len(P)):
        d = np.where((v @ n[i])[:, None] < 0, -v, v); o = P[i] + n[i] * .0025; k = 0.; s = 0.
        for q in d:
            c = q @ n[i]; s += c; best = lontano
            for t in ostacoli:
                h = t.ray_cast(Vector(o), Vector(q), best)
                if h[3] is not None: best = h[3]
            k += c * (best / lontano) ** .6
        out[i] = k / s if s > 1e-6 else .7
    return out

def uv_scatola(P, tri):
    """Trama proiettata dal lato più vicino, in metri: {(punto, lato)} → nuovi punti."""
    a, b, c = P[tri[:, 0]], P[tri[:, 1]], P[tri[:, 2]]; n = np.abs(np.cross(b - a, c - a)); lato = n.argmax(1)
    chiavi = tri * 3 + lato[:, None]; u, inv = np.unique(chiavi, return_inverse=True); v, l = u // 3, u % 3
    Q = P[v]; uv = np.stack([np.where(l == 0, Q[:, 2], Q[:, 0]), np.where(l == 1, Q[:, 2], -Q[:, 1])], 1)
    return v, uv, inv.reshape(-1, 3)

def salva(pz, tri=(3000, 1200, 420, 130), segui=None, con_corpo=False, lod=None, fino=None, da=None, raggi=40, medie=4, buio=0.):
    """Scrive il pezzo. `fino`: per ogni parte, l'ultimo livello di dettaglio in cui si vede. `segui`: «testa», «mano», «libero»; senza, ogni punto segue la pelle più vicina."""
    from mathutils.bvhtree import BVHTree
    b = neutro() if (segui is None or con_corpo) else None
    ossa = list(pz.extra.get('ossa', [])) or (b['ossa'] if b else ['head'])
    PP, LL, QQ, JJ, WW, base, UV, TN, TR = [], [], [], [], [], [], [], [], []; np0 = ns0 = 0
    tutte = np.concatenate([q['P'] for q in pz.parti]); off = np.cumsum([0] + [len(q['P']) for q in pz.parti]); ttri = np.concatenate([q['tri'] + o for q, o in zip(pz.parti, off)])
    nn = normali(tutte, ttri); ost = [BVHTree.FromPolygons(tutte.tolist(), ttri.tolist())] + ([b['bvh']] if b is not None and con_corpo else [])
    passo = max(1, len(tutte) // 9000); camp = np.arange(0, len(tutte), passo); oc = ombre(tutte[camp], nn[camp], ost, raggi)
    if passo > 1 or medie > 4:
        from mathutils.kdtree import KDTree
        from mathutils import Vector
        kd = KDTree(len(camp)); [kd.insert(Vector(tutte[c]), i) for i, c in enumerate(camp)]; kd.balance()
        oc = np.array([np.mean([oc[i] for _, i, _ in kd.find_n(Vector(q), medie)]) for q in tutte])
    oc = buio + (1 - buio) * oc
    for q, o in zip(pz.parti, off):
        P, t = q['P'], q['tri']
        if q['lega'] is not None: quali, quanto, W = q['lega']
        elif segui is None: quali, quanto, W = lega(P)
        else: quali, quanto, W = np.zeros((len(P), 3), int), np.zeros((len(P), 3)), np.zeros((len(P), len(ossa)))
        if q['pesi'] is not None: W = q['pesi']
        if q['osso']: W = np.zeros((len(P), len(ossa))); W[:, ossa.index(q['osso'])] = 1
        if W.shape[1] < len(ossa): W = np.pad(W, ((0, 0), (0, len(ossa) - W.shape[1])))
        if W.sum() == 0: W[:, 0] = 1
        k4 = np.argsort(-W, 1)[:, :4]; k4 = k4 if k4.shape[1] == 4 else np.pad(k4, ((0, 0), (0, 4 - k4.shape[1]))); v4 = np.take_along_axis(W, k4, 1)
        if W.shape[1] < 4: v4[:, W.shape[1]:] = 0
        v4 = v4 / np.maximum(v4.sum(1, keepdims=True), 1e-9); w8 = np.round(v4 * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
        if q['uv'] is None: vi, uv, ts = uv_scatola(P, t)
        else: vi, uv, ts = q['uv'] if isinstance(q['uv'], tuple) else (np.arange(len(P)), q['uv'], t)
        ao = oc[o:o + len(P)] if q['ombra'] is None else q['ombra']; ti = np.ones(len(P)) if q['tinta'] is None else np.broadcast_to(q['tinta'], (len(P),))
        PP.append(P); LL.append(quali); QQ.append(np.round(quanto * 255)); JJ.append(k4); WW.append(w8); base.append(vi + np0); UV.append(uv)
        col = np.full(len(vi), COLORI.index(q['colore']))
        if q.get('tricol') is not None:  # più colori sulla stessa superficie: il punto si sdoppia solo nella trama
            tc = np.repeat(np.asarray(q['tricol']), 3); ch, inv = np.unique(ts.ravel() * 16 + tc, return_inverse=True); ve = ch // 16; vi, uv, col, ts = vi[ve], uv[ve], ch % 16, inv.reshape(-1, 3); base[-1] = vi + np0; UV[-1] = uv
        if q.get('punte'): c2, t2 = q['punte']; col[t2[vi] >= c2[1]] = COLORI.index(c2[0])
        TN.append(np.stack([col, np.round(np.clip(ao[vi], 0, 1) * 255), np.round(np.clip(ti[vi], 0, 2) * 127), np.zeros(len(vi))], 1)); TR.append(ts + ns0); np0 += len(P); ns0 += len(vi)
    assert ns0 < 400000
    cat = lambda l: np.concatenate(l)
    dati = {'punti': {'POSITION': cat(PP), 'JOINTS_0': cat(JJ).astype('u1'), 'WEIGHTS_0': cat(WW).astype('u1')}, 'pelle': {'_BASE': cat(base).astype('u4'), 'TEXCOORD_0': cat(UV), '_TONO': cat(TN).astype('u1')}}
    if segui is None: dati['punti'].update({'_LEGA': cat(LL).astype('u2'), '_QUANTO': cat(QQ).astype('u1')})
    ex = {**pz.extra, 'ossa': ['Head' if x == 'head' else x for x in ossa], 'tri': list(tri)}
    if segui: ex['segui'] = segui
    if lod: ex['lod'] = lod
    if fino: ex['fino'] = [[len(t), f, d] for t, f, d in zip(TR, fino, da or [0] * len(TR))]
    copre = ex.pop('_copre', None); lista = [('pelle', dati['pelle'], cat(TR), None), ('punti', dati['punti'], None, None)]
    if copre is not None and len(copre): lista.append(('copre', {'_I': np.asarray(copre).astype('u2')}, None, None))
    peso = scrivi_glb(os.path.join(LAVORO, pz.nome + '.glb'), lista, ex)
    print(f'{pz.nome:22} punti {np0:6} triangoli {len(cat(TR)):6} {peso // 1024} KB', flush=True)
