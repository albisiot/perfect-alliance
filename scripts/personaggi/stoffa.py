"""Sartoria di Cinema 3.0 (D-110): vestiti e armature tagliati sulla superficie del corpo neutro, con spessore, orli e pieghe."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forme import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree

B = neutro(); NP = B['corpo']; PB = B['p'][:NP]; TB = B['tri3']; NB = B['n'][:NP]; J = B['j']; VB = vicini(NP, TB)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def sm(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
# Coordinate del sarto: x, y, z del corpo neutro; `brac` metri dalla spalla verso la mano; `sul` quanto è del braccio;
# `giro` angolo intorno al busto (0 davanti); `gamba` angolo intorno alla gamba.
brac, sul = B['campi'][:NP, 0], B['campi'][:NP, 2]; X, Y, Z = PB.T; ax = np.abs(X)
GOMITO, POLSO, PUNTA = .28, .521, .717
def asse(y): return V(0, 0, .012 + .03 * sm(1.0, 1.35, y) - .0)
giro = np.degrees(np.arctan2(X, Z - .02))
meno = lambda *f: np.minimum.reduce(f)
piu = lambda *f: np.maximum.reduce(f)
def rumore3(P, freq, seme=0, strati=2):
    r = np.random.default_rng(seme); s = 0
    for k in range(strati): w = r.normal(size=(6, 3)) * freq * 2 ** k; s = s + np.sin(P @ w.T * 6.28 + r.random(6) * 6.28).mean(-1) / 1.5 ** k
    return s
cresta_ = lambda x: 1 - 2 * np.abs(np.sin(x))  # pieghe a spigolo morbido

class Panno:
    """Un pezzo di superficie che ricorda dove sta sul corpo."""
    def __init__(self, P, tri, base=None, tc=None, **campi): self.P, self.tri, self.base, self.c, self.tc = P, tri, P.copy() if base is None else base, campi, np.zeros(len(tri), int) if tc is None else tc
    def copia(self): return Panno(self.P.copy(), self.tri.copy(), self.base.copy(), self.tc.copy(), **{k: v.copy() for k, v in self.c.items()})
    def n(self):
        """Normali. Sul bordo i triangolini del taglio ne darebbero di storte: lì contano quelle vicine, e cambiano piano lungo il filo."""
        N = normali(self.P, self.tri); e = self.bordo()
        if not len(e): return N
        b = np.unique(e); f = np.zeros(len(self.P), bool); f[b] = True; t = self.tri; q = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); q = np.concatenate([q, q[:, ::-1]]); q = q[f[q[:, 0]]]
        M = N[b] * .05; m = np.full(len(f), -1); m[b] = np.arange(len(b)); np.add.at(M, m[q[:, 0]], N[q[:, 1]] * np.where(f[q[:, 1]], .1, 1)[:, None]); M = unit(M); a, c = m[e[:, 0]], m[e[:, 1]]
        for _ in range(8): Q = M * .8; np.add.at(Q, a, M[c]); np.add.at(Q, c, M[a]); M = unit(Q)
        N[b] = M; return N
    def filo(self, giri=6):
        """Distende il bordo lungo sé stesso, senza accorciarlo: niente orli sfrangiati."""
        e = self.bordo()
        if not len(e): return self
        b = np.unique(e); m = np.full(len(self.P), -1); m[b] = np.arange(len(b)); a, c = m[e[:, 0]], m[e[:, 1]]; n = np.zeros(len(b)); np.add.at(n, a, 1); np.add.at(n, c, 1); P = self.P[b]; vivo = n == 2
        for g in range(giri * 2):
            S = np.zeros_like(P); np.add.at(S, a, P[c]); np.add.at(S, c, P[a]); P = P + (S / np.maximum(n, 1)[:, None] - P) * (vivo * (.55 if g % 2 == 0 else -.5))[:, None]
        self.P = self.P.copy(); self.P[b] = P; return self
    def vic(self): return vicini(len(self.P), self.tri)
    def bordo(self):
        """Spigoli con un solo triangolo, nel verso del triangolo."""
        t = self.tri; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); k = np.sort(e, 1); _, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True); m = c[inv.ravel()] == 1; self._tb = np.tile(self.tc, 3)[m]; return e[m]
    def liscia(self, giri, k=.5, fermo_bordo=True):
        f = np.zeros(len(self.P), bool); e = self.bordo()
        if len(e): f[e.ravel()] = True
        b = self.P.copy(); self.P = liscia(self.P, self.vic(), giri, k, f if fermo_bordo else None)
        if not fermo_bordo and len(e):  # il bordo si liscia solo lungo se stesso
            s = {}; [s.setdefault(a, []).append(c) or s.setdefault(c, []).append(a) for a, c in e]
            Q = b[f].copy(); ids = np.flatnonzero(f); P = b.copy()
            for _ in range(min(giri, 6)): P[ids] = np.array([(P[i] * 2 + P[s[i]].sum(0)) / (2 + len(s[i])) for i in ids])
            self.P[ids] = P[ids]
        return self
    def spezza(self, f):
        """Divide i triangoli esattamente dove `f` cambia segno; restituisce il panno intero e, per triangolo, se sta nella parte ≥ 0."""
        t = self.tri; f = np.where(np.abs(f) < 1e-7, 1e-7, f); s = f >= 0; k = s[t].sum(1); nuovi = {}; n = len(self.P); A, Bb, Tt = [], [], []; ids = np.flatnonzero((k == 1) | (k == 2))
        def punto(a, b):
            key = (a, b) if a < b else (b, a)
            if key not in nuovi: nuovi[key] = n + len(nuovi); q = f[key[0]] / (f[key[0]] - f[key[1]]); A.append(key[0]); Bb.append(key[1]); Tt.append(min(.97, max(.03, q)))
            return nuovi[key]
        extra, da, lato = [], [], []
        for g in ids:
            tri = t[g]; i = next(i for i in range(3) if s[tri[i]] != s[tri[(i + 1) % 3]] and s[tri[i]] != s[tri[(i + 2) % 3]]); a, b, c = tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]; p, q = punto(a, b), punto(a, c)
            extra += [(a, p, q), (p, b, c), (p, c, q)]; da += [g] * 3; lato += [s[a], not s[a], not s[a]]
        interi = np.flatnonzero((k == 0) | (k == 3)); tri = np.concatenate([t[interi], np.array(extra, int).reshape(-1, 3)]); tc = np.concatenate([self.tc[interi], self.tc[np.array(da, int)]]); dentro = np.concatenate([k[interi] == 3, np.array(lato, bool)])
        A, Bb, Tt = np.array(A, int), np.array(Bb, int), np.array(Tt); mix = lambda x: np.concatenate([x, x[A] + (x[Bb] - x[A]) * (Tt[:, None] if x.ndim > 1 else Tt)]) if len(A) else x
        return Panno(mix(self.P), tri, mix(self.base), tc, **{k2: mix(v) for k2, v in self.c.items()}), dentro
    def solo(self, quali):
        """Tiene solo i triangoli indicati."""
        tri = self.tri[quali]; usa = np.unique(tri); m = np.full(len(self.P), -1); m[usa] = np.arange(len(usa)); return Panno(self.P[usa], m[tri], self.base[usa], self.tc[quali], **{k: v[usa] for k, v in self.c.items()})
    def taglia(self, f):
        """Tiene dove `f` ≥ 0, con il bordo esattamente sulla linea."""
        p, d = self.spezza(f); return p.solo(d)
    def colora(self, f, colore, spess=.003, sfuma=.004):
        """Cambia colore dove `f`(panno) ≥ 0 e, volendo, alza la stoffa: fasce, toppe e bordi cuciti senza doppi strati."""
        v = f(self); p, d = self.spezza(v); w = f(p); self.__dict__.update(p.__dict__); self.tc[d] = COLORI.index(colore)
        if spess: self.sposta(spess * sm(-.0005, sfuma, w))
        return self
    def dividi(self, liscio=1):
        """Quattro triangoli dove ce n'era uno; i punti nuovi seguono la curva."""
        t = self.tri; e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel() + len(self.P); k = len(t); a, b, c = inv[:k], inv[k:2 * k], inv[2 * k:]; n = self.n()
        mix = lambda x: np.concatenate([x, (x[u[:, 0]] + x[u[:, 1]]) / 2]); P = mix(self.P); d = self.P[u[:, 1]] - self.P[u[:, 0]]; h = ((n[u[:, 0]] - n[u[:, 1]]) * d).sum(1)
        bordo = np.zeros(len(P), bool); be = np.sort(self.bordo(), 1) if len(self.bordo()) else np.zeros((0, 2), int); P[len(self.P):] -= (unit(n[u[:, 0]] + n[u[:, 1]]) * (h * .125)[:, None])
        return Panno(P, np.concatenate([np.stack([t[:, 0], a, c], 1), np.stack([t[:, 1], b, a], 1), np.stack([t[:, 2], c, b], 1), np.stack([a, b, c], 1)]), mix(self.base), np.tile(self.tc, 4), **{k2: mix(v) for k2, v in self.c.items()})
    def doppia(self, sp=.004):
        """Aggiunge la faccia interna: si vede da sotto e quando la stoffa si apre."""
        n = self.n(); k = len(self.P); e = self.bordo(); t = [self.tri, self.tri[:, ::-1] + k, np.array([[b, a, a + k] for a, b in e] + [[b, a + k, b + k] for a, b in e]).reshape(-1, 3)]
        return Panno(np.concatenate([self.P, self.P - n * sp]), np.concatenate(t), np.concatenate([self.base] * 2), tc=np.concatenate([self.tc, self.tc, np.tile(self._tb, 2)]), **{a: np.concatenate([v, v]) for a, v in self.c.items()})
    def sposta(self, d, n=None): self.P = self.P + (self.n() if n is None else n) * (d[:, None] if np.ndim(d) else d); return self
    def almeno(self, d):
        """Non si avvicina al corpo più di `d`."""
        nb = unit(self.c['nb']); k = ((self.P - self.base) * nb).sum(1); self.P = self.P + nb * np.maximum(d - k, 0)[:, None]; return self
    def orlo(self, dentro=.004, risvolto=0.):
        """Chiude il bordo verso il corpo, così la stoffa ha uno spessore."""
        self.filo(); e = self.bordo(); n = self.n(); v = np.unique(e); m = {a: len(self.P) + i for i, a in enumerate(v)}; d = np.broadcast_to(dentro, (len(self.P),))
        P = [self.P, self.P[v] - n[v] * d[v][:, None]]; t = [self.tri, np.array([[b, a, m[a]] for a, b in e] + [[b, m[a], m[b]] for a, b in e]).reshape(-1, 3)]; ids = [np.arange(len(self.P)), v]
        if risvolto:
            # risalita interna, per i bordi che si vedono da sotto
            s = {}; [s.setdefault(a, []).append(b) or s.setdefault(b, []).append(a) for a, b in e]; c = self.vic(); off = len(self.P) + len(v); q = []
            for a in v: w = [u for u in c[1][c[0][a]:c[0][a + 1]] if u not in m]; g = unit((self.P[w].mean(0) if w else self.P[a]) - self.P[a]) if w else np.zeros(3); q.append(self.P[a] - n[a] * d[a] * 1.3 + g * risvolto)
            P.append(np.array(q)); mm = {a: off + i for i, a in enumerate(v)}; t.append(np.array([[m[b], m[a], mm[a]] for a, b in e] + [[m[b], mm[a], mm[b]] for a, b in e]).reshape(-1, 3)); ids.append(v)
        i = np.concatenate(ids); k2 = np.tile(self._tb, 2); return Panno(np.concatenate(P), np.concatenate(t), self.base[i], np.concatenate([self.tc, k2] + ([k2] if risvolto else [])), **{k: x[i] for k, x in self.c.items()})
    def metti(self, pz, colore, fino=3, **k): pz.aggiungi(colore, self.P, self.tri, lega=lega(self.base) if 'lega' not in k else k.pop('lega'), tricol=np.where(self.tc == 0, COLORI.index(colore), self.tc) if self.tc.any() else None, **k); pz.fino.append(fino); return self

def dal_corpo(f, **campi):
    """Ritaglio della pelle dove `f` ≥ 0 (un valore per punto del corpo, in metri dal bordo)."""
    return Panno(PB.copy(), TB, PB.copy(), nb=NB.copy(), f=np.asarray(f, float), brac=brac.copy(), sul=sul.copy(), giro=giro.copy(), **campi).taglia(np.asarray(f, float))

def grinze(p, forza=1., seme=0):
    """Pieghe della stoffa dove il corpo si piega: gomito, ascella, vita, dietro le ginocchia."""
    x, y, z = p.base.T; b, s = p.c['brac'], p.c['sul']; r = rumore3(p.base, 5, seme); r2 = rumore3(p.base, 11, seme + 1); a = np.arctan2(z - .03, y - 1.3)
    d = .0034 * np.exp(-((b - GOMITO) / .075) ** 2) * s * cresta_(b * 62 + r * 1.6 + a * .6)
    d += .0026 * np.exp(-((b - POLSO + .05) / .05) ** 2) * s * cresta_(b * 80 + r * 1.3)
    d += .0036 * np.exp(-((y - 1.075) / .06) ** 2) * (1 - s) * cresta_(y * 62 + r * 1.9 + np.abs(x) * 9)
    d += .0034 * np.exp(-(((np.abs(x) - .17) / .06) ** 2 + ((y - 1.33) / .075) ** 2)) * cresta_((np.abs(x) * .7 + y * .75) * 70 + r)
    d += .003 * np.exp(-((y - .53) / .09) ** 2) * cresta_(y * 55 + r * 1.5) + .0032 * np.exp(-((y - .13) / .05) ** 2) * cresta_(y * 78 + r)
    d += .003 * np.exp(-(((y - .88) / .05) ** 2)) * (1 - s) * cresta_((y + .5 * np.abs(x)) * 60 + r)
    return p.sposta((d + .0016 * r2) * forza)

class Capo(Pezzo):
    def __init__(self, nome, **k): super().__init__(nome, **k); self.fino = []; self.da = {}; self.copre = None
    def volume(self, colore, f, lo, hi, passo=.004, specchio=False, fino=3, da=0, **k):
        """`da`, `fino`: primo e ultimo livello di dettaglio in cui la parte si vede."""
        if specchio:
            P, t = superficie(doppio(f), lo, hi, passo); super().aggiungi(colore, P, t, **k)
        else: P, t = superficie(f, lo, hi, passo); super().aggiungi(colore, P, t, **k)
        if da: self.da[len(self.fino)] = da
        self.fino.append(fino); return self
    def copri(self, f, margine=.02):
        """Punti del corpo che restano nascosti sotto il pezzo."""
        m = np.asarray(f) > margine; self.copre = m if self.copre is None else self.copre | m; return self
    def copri_sotto(self, p, dist=.045, bordo=.03, dove=None):
        """Nasconde la pelle che sta sotto al panno, lontano dai suoi bordi."""
        t = albero(p); e = np.unique(p.bordo()); B2 = p.P[e]; m = np.zeros(NP, bool); cand = np.ones(NP, bool) if dove is None else np.asarray(dove)
        for i in np.flatnonzero(cand):
            h = t.ray_cast(Vector(PB[i] - NB[i] * .004), Vector(NB[i]), dist)
            if h[0] is not None and np.linalg.norm(B2 - np.array(h[0]), axis=1).min() > bordo: m[i] = True
        self.copre = m if self.copre is None else self.copre | m; return self
    def salva(self, tri=(6000, 2400, 800, 220), **k):
        if self.copre is not None: self.extra['_copre'] = np.flatnonzero(self.copre)
        salva(self, tri=tri, fino=self.fino, da=[self.da.get(i, 0) for i in range(len(self.fino))], raggi=k.pop('raggi', 24), con_corpo=True, medie=k.pop('medie', 5), **k)

def appeso(c, da, a, salta=0):
    """Ciò che pende dal corpo ha un osso suo e dondola; le prime `salta` parti (la tracolla) restano ferme."""
    c.extra['ossa'] = [*OSSA, 'appeso1']; c.extra['catene'] = [{'name': 'appeso1', 'parent': 'pelvis', 'at': [float(x) for x in da], 'kind': 'pendolo', 'along': [float(y - x) for x, y in zip(da, a)]}]
    for q in c.parti[salta:]: q['osso'] = 'appeso1'
    return c

def appoggia(pz, colore, contorno, su, spess=.004, vista='z', passo=.008, tondo=0, rialzo=0., fino=3, smusso=.0025, segno=1):
    """Sagoma disegnata di fronte (x, y), di dietro o di lato (z, y) e appoggiata sulla superficie `su` (BVH)."""
    v = np.array(contorno, float)
    if tondo: v = arrotonda(v, tondo)
    lo, hi = v.min(0) - passo, v.max(0) + passo; nx, ny = np.ceil((hi - lo) / passo).astype(int) + 1; g = np.stack(np.meshgrid(np.linspace(lo[0], hi[0], nx), np.linspace(lo[1], hi[1], ny), indexing='ij'), -1).reshape(-1, 2)
    i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); a = (i * ny + j).ravel(); q = np.concatenate([np.stack([a, a + ny, a + ny + 1], 1), np.stack([a, a + ny + 1, a + 1], 1)])
    p2 = Panno(np.column_stack([g, np.zeros(len(g))]), q).taglia(-poligono2(g, v)); uv = p2.P[:, :2]; P, ok = [], []
    for u in uv:
        o, d = {'z': ((u[0], u[1], .6), (0, 0, -1)), '-z': ((u[0], u[1], -.6), (0, 0, 1)), 'x': ((.8 * segno, u[1], u[0]), (-segno, 0, 0))}[vista]; h = su.ray_cast(Vector(o), Vector(d)); buono = h[0] is not None and h[1].dot(Vector(d)) < -.05; ok.append(buono); P.append(np.array(h[0]) if buono else np.array(o) * 0)
    P, ok = np.array(P), np.array(ok); t = p2.tri[ok[p2.tri].all(1)]
    if len(t): t = t[np.max([np.linalg.norm(P[t[:, i]] - P[t[:, i - 1]], axis=1) for i in range(3)], 0) < passo * 5]  # un raggio che manca la gamba e prende l'altra non deve tendere un ponte
    if not len(t): return None
    usa = np.unique(t); m = np.full(len(P), -1); m[usa] = np.arange(len(usa)); P, t = P[usa], m[t]; verso = V(*{'z': (0, 0, 1), '-z': (0, 0, -1), 'x': (segno, 0, 0)}[vista])
    if (np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]) @ verso).sum() < 0: t = t[:, ::-1]
    pn = Panno(P, t, P.copy()); pn.P = liscia(pn.P, pn.vic(), 2, .5, np.isin(np.arange(len(P)), pn.bordo())); d2 = -poligono2(uv[usa], v); al = spess * np.sqrt(np.clip(1 - np.clip(1 - d2 / smusso, 0, 1) ** 2, .15, 1)) + rialzo; pn.sposta(al); pn = pn.orlo(spess + rialzo + .0015); pn.metti(pz, colore, fino); return pn
def arrotonda(v, r, n=4):
    out = []
    for i in range(len(v)):
        a, b, c = v[i - 1], v[i], v[(i + 1) % len(v)]; u, w = a - b, c - b; lu, lw = np.linalg.norm(u), np.linalg.norm(w); k = min(r, lu * .45, lw * .45); p, q = b + u / lu * k, b + w / lw * k
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q)
    return np.array(out)
def albero(*panni):
    P, t, o = [], [], 0
    for p in panni: P.append(p.P); t.append(p.tri + o); o += len(p.P)
    return BVHTree.FromPolygons(np.concatenate(P).tolist(), np.concatenate(t).tolist())
CORPO = BVHTree.FromPolygons(PB.tolist(), TB.tolist())
def sulla(su, p, fuori=.0):
    """Porta una fila di punti sulla superficie più vicina, `fuori` metri sopra."""
    out = []
    for q in np.asarray(p, float): c, n, _, _ = su.find_nearest(Vector(q)); n = np.array(n); out.append(np.array(c) + n * fuori)
    return np.array(out)
def nastro(pz, colore, linea, su, largo=.03, spess=.004, chiuso=False, fino=3, rialzo=.001, n=None, passo=.014, bombato=False):
    """Cinghia che segue una linea sulla superficie: sezione a cuscinetto."""
    C = np.array(linea, float)
    if chiuso: C = np.concatenate([C, C[:1]])
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); k = max(4, int(l[-1] / passo)); s = np.linspace(0, l[-1], k + 1); C = np.stack([np.interp(s, l, C[:, i]) for i in range(3)], 1); N = []; Q = []
    for q in C: c, n_, _, _ = su.find_nearest(Vector(q)); Q.append(np.array(c)); N.append(np.array(n_))
    Q, N = np.array(Q), np.array(N); per = (lambda x: np.concatenate([x[-4:-1], x, x[1:4]])) if chiuso else (lambda x: np.concatenate([x[:1].repeat(3, 0), x, x[-1:].repeat(3, 0)]))
    for _ in range(6): a = per(N); N = unit((a[2:-4] + 2 * a[3:-3] + a[4:-2])[:]); b = per(Q); Q = (b[2:-4] + 2 * b[3:-3] + b[4:-2]) / 4
    a = per(Q); T = unit(a[4:-2] - a[2:-4]); S = unit(np.cross(T, N)); w = largo / 2; sez = [(-w, 0), (-w, spess * .7), (-w * .8, spess), (0, spess * (1.35 if bombato else 1.05)), (w * .8, spess), (w, spess * .7), (w, 0)]; m = len(sez)
    bordi = []
    for x, _ in sez:  # ogni riga della cinghia si appoggia al corpo per conto suo
        r = Q + S * x; bordi.append(np.array([max(0., (Vector(p) - su.find_nearest(Vector(p))[0]).dot(Vector(nn)) * -1) for p, nn in zip(r, N)]))
    alza = np.maximum.reduce(bordi) * .8; P = np.stack([Q + S * x + N * (h + rialzo + alza)[:, None] for (x, h) in sez], 1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(k), np.arange(m - 1), indexing='ij'); a, b = (i * m + j).ravel(), (i * m + j + 1).ravel(); tri = np.concatenate([np.stack([a, a + m, b + m], 1), np.stack([a, b + m, b], 1)])
    if (np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]) * np.repeat(N[:-1], m - 1, 0).repeat(1, 0)[np.tile(np.arange(len(a)), 2)]).sum() < 0: tri = tri[:, ::-1]
    uv = np.stack([np.tile([x for x, _ in sez], k + 1), np.repeat(s, m)], 1); base = np.repeat(Q, m, 0); pz.aggiungi(colore, P, tri, uv=uv, lega=lega(base)); pz.fino.append(fino); return Q, N, T, S

def ciuffi_rete(P, n, quanti, lunga, largo, r, giu=.5, verso=None, spess=.35, curva_=1., K=5, punta=2.2, sparso=.22):
    """Ciocche corte di pelo, piume o foglie seminate su una superficie: punti, triangoli, tinta, base, trama."""
    ids = r.permutation(len(P))[:quanti]; PP, TT, TI, BB, UU, off = [], [], [], [], [], 0
    for i in ids:
        L = r.uniform(*lunga); d = unit(n[i] + V(0, -giu, 0) + (verso(P[i]) if verso else 0) + r.normal(size=3) * sparso); s = unit(np.cross(d, n[i] + r.normal(size=3) * .2)); g = V(0, -1, 0); k = np.linspace(0, 1, K); ax_ = P[i] - n[i] * .003 + np.outer(k * L, d) + np.outer(k ** 2 * L * .35 * curva_, g); w = largo * r.uniform(.7, 1.2) * np.minimum(1, .6 + k * 2) * (1 - k ** punta) ** .8; m = unit(np.cross(s, d)); Q = np.stack([ax_ - s * w[:, None] / 2, ax_ + m * (w * spess)[:, None], ax_ + s * w[:, None] / 2], 1).reshape(-1, 3); t = []
        for a in range(K - 1):
            for b in range(2): u = a * 3 + b; t += [(u, u + 1, u + 4), (u, u + 4, u + 3)]
        t = np.array(t)
        if np.cross(Q[t[0, 1]] - Q[t[0, 0]], Q[t[0, 2]] - Q[t[0, 0]]) @ m < 0: t = t[:, ::-1]
        PP.append(Q); TT.append(t + off); TI.append(np.full(len(Q), r.uniform(.82, 1.2)) * np.repeat(.75 + .4 * k, 3)); BB.append(np.tile(P[i], (len(Q), 1))); UU.append(np.stack([np.tile([0, largo / 2, largo], K) + r.random(), np.repeat(k * L, 3)], 1)); off += len(Q)
    return np.concatenate(PP), np.concatenate(TT), np.concatenate(TI), np.concatenate(BB), np.concatenate(UU)
def ciuffi(c, colore, P, n, quanti, lunga, largo, r, fino=2, pesi=None, da_corpo=True, **k):
    P2, T2, TI, B2, U2 = ciuffi_rete(P, n, quanti, lunga, largo, r, **k); lg = None
    if da_corpo: a, w, W = lega(B2); lg = (a, w, W if pesi is None else pesi(B2))
    c.aggiungi(colore, P2, T2, tinta=TI, lega=lg, uv=U2); c.fino.append(fino); return c

# --- Gonne, falde, mantelli ----------------------------------------------------------------------------------------------------

_tronco = PB[(sul < .3)]
def sagoma(y, ang, alto=.03, punti=None):
    """Raggio, per ogni angolo, dell'involucro convesso di busto e gambe alla quota `y`."""
    q = (_tronco if punti is None else punti); q = q[np.abs(q[:, 1] - y) < alto]; fi = np.radians(np.arange(0, 360, 5)); u = np.stack([np.sin(fi), np.cos(fi)], 1); h = ((q[:, [0, 2]] - [0, .012]) @ u.T).max(0); a = np.asarray(ang)[:, None] - fi[None]; c = np.cos(a); return np.where(c > .25, h[None] / np.maximum(c, .25), 9).min(1)
def gonna(y0, y1, svaso=.1, margine=.012, pieghe=9, onda=.012, righe=34, giri=120, apre=None, seme=0, forma=None):
    """Superficie che scende dalla vita: anelli intorno all'involucro del corpo. `apre`: (centro, metà apertura in alto, in basso) in gradi."""
    r = np.random.default_rng(seme); v = np.linspace(0, 1, righe); P, N = [], []; f0 = r.random(4) * 6.28
    for k in v:
        y = y0 + (y1 - y0) * k
        if apre: c, a0, a1 = apre; m = a0 + (a1 - a0) * k; A = np.radians(np.linspace(c + m, c + 360 - m, giri))
        else: A = np.radians(np.linspace(0, 360, giri + 1)[:-1])
        R = sagoma(y, A) + (margine(y) if callable(margine) else margine)
        if k > 0: R = np.maximum(R, R0 + svaso * k ** .9 * (.75 + .25 * np.abs(np.sin(A))))
        else: R0 = R
        w = np.sin(A * pieghe + f0[0] + np.sin(A * 2 + f0[1]) * 1.4) * .6 + np.sin(A * (pieghe * 1.7) + f0[2] + k * 1.2) * .4; R = R + onda * k ** .8 * w * (1 + svaso * 3)
        if forma is not None: R = R + forma(A, k)
        P.append(np.stack([np.sin(A) * R, np.full(len(A), y), np.cos(A) * R + .012], 1))
    P = np.array(P); n, m = P.shape[:2]; i, j = np.meshgrid(np.arange(n - 1), np.arange(m - (1 if apre else 0)), indexing='ij'); a, b = i * m + j, i * m + (j + 1) % m; q = np.stack([a, a + m, b + m, b], -1).reshape(-1, 4)
    p = Panno(P.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), v=np.repeat(v, m), ang=np.tile(np.degrees(A), n)); return p
OSSA = B['ossa']; io = OSSA.index
def pesi_gonna(p, y0, catene=None, segue=.8, ginocchio=True):
    """La gonna segue il bacino e, scendendo, le cosce; `catene` prende una parte del peso per i movimenti secondari."""
    x, y, z = p.P.T; u = np.clip((y0 - y) / .24, 0, 1); k = segue * sm(0, 1, u); s = sm(-.1, .1, x); W = np.zeros((len(x), len(OSSA) + (len(catene) if catene else 0))); g = sm(.55, .28, y) * .45 * (1 if ginocchio else 0); W[:, io('pelvis')] = 1 - k
    W[:, io('thigh_l')] = k * s * (1 - g); W[:, io('thigh_r')] = k * (1 - s) * (1 - g); W[:, io('calf_l')] = k * s * g; W[:, io('calf_r')] = k * (1 - s) * g; return W
def lega_gonna(p, y0, **k):
    a, w, _ = lega(p.P); return a, w, pesi_gonna(p, y0, **k)

def rammenda(p, prima, tira=1.7, giri=300):
    """Il simulatore a volte strappa qualche punto: dove un filo si è allungato troppo la stoffa si rifà dai vicini."""
    e = np.unique(np.sort(np.concatenate([p.tri[:, [0, 1]], p.tri[:, [1, 2]], p.tri[:, [2, 0]]]), 1), axis=0); l0 = np.linalg.norm(prima[e[:, 0]] - prima[e[:, 1]], axis=1); l = np.linalg.norm(p.P[e[:, 0]] - p.P[e[:, 1]], axis=1); brutti = np.zeros(len(p.P), bool); brutti[e[l > l0 * tira + .012].ravel()] = True; brutti |= (p.P[:, 1] > prima[:, 1].max() + .03) | ~np.isfinite(p.P).all(1)
    for _ in range(2): x = brutti[e[:, 0]] | brutti[e[:, 1]]; brutti[e[x].ravel()] = True
    if not brutti.any() or brutti.all(): return p
    buoni = np.flatnonzero(~brutti); b = np.flatnonzero(brutti); k = np.linalg.norm(prima[b][:, None] - prima[buoni][None], axis=-1).argmin(1); p.P[b] = prima[b] + (p.P[buoni[k]] - prima[buoni[k]]); g = np.zeros(len(p.P)); np.add.at(g, e[:, 0], 1); np.add.at(g, e[:, 1], 1)
    for _ in range(giri): m = np.zeros_like(p.P); np.add.at(m, e[:, 0], p.P[e[:, 1]]); np.add.at(m, e[:, 1], p.P[e[:, 0]]); p.P[b] = m[b] / g[b][:, None]
    print(f'  rammendati {len(b)} punti su {len(p.P)}'); return p
def drappeggia(p, fermi, giri=45, ostacolo=None, rigida=8., massa=.25, spess=.006, auto=False, vento=None):
    """Lascia cadere la stoffa sul corpo con il simulatore di Blender; `fermi` sono i punti cuciti."""
    import bpy
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    def oggetto(nome, P, t): m = bpy.data.meshes.new(nome); m.from_pydata(np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).tolist(), [], t.tolist()); o = bpy.data.objects.new(nome, m); bpy.context.scene.collection.objects.link(o); return o
    if ostacolo is None: t = TB[(sul[TB] < .5).all(1)]; ostacolo = (PB, t)
    c = oggetto('corpo', *ostacolo); c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = spess; c.collision.cloth_friction = 12
    s = oggetto('stoffa', p.P, p.tri); g = s.vertex_groups.new(name='f'); [g.add([int(i)], float(w), 'REPLACE') for i, w in enumerate(np.asarray(fermi, float)) if w > 0]
    m = s.modifiers.new('s', 'CLOTH'); q = m.settings; q.quality = 7; q.mass = massa; q.vertex_group_mass = 'f'; q.tension_stiffness = q.compression_stiffness = 18; q.shear_stiffness = 8; q.bending_stiffness = rigida; q.air_damping = 2; m.collision_settings.distance_min = spess; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = auto
    S = bpy.context.scene; S.frame_start = 1; S.frame_end = giri + 1; m.point_cache.frame_start, m.point_cache.frame_end = 1, giri + 1
    for f in range(1, giri + 2): S.frame_set(f)
    e = s.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V3 = np.array([v.co[:] for v in e.vertices]); prima = p.P.copy(); p.P = np.stack([V3[:, 0], V3[:, 2], -V3[:, 1]], 1); return rammenda(p, prima)
def catena_lungo(nome, punti, tipo, padre='pelvis'):
    return [{'name': f'{nome}{i + 1}', 'parent': padre if i == 0 else f'{nome}{i}', 'at': np.round(q, 4).tolist(), 'kind': tipo} for i, q in enumerate(punti[:-1])]
def pesi_catena(P, punti):
    """Quanto ogni tratto della fila di punti porta un punto (somma 1)."""
    C = np.array(punti, float); n = len(C) - 1; D = np.diff(C, axis=0); t = np.stack([((P - C[i]) * D[i]).sum(1) / (D[i] @ D[i]) for i in range(n)], 1); d = np.stack([np.linalg.norm(P - C[i] - np.clip(t[:, i], 0, 1)[:, None] * D[i], axis=1) for i in range(n)], 1); i = d.argmin(1); u = i + np.clip(t[np.arange(len(P)), i], 0, 1); W = np.zeros((len(P), n))
    for s in range(n): w = np.clip(1 - np.abs(u - (s + .5)), 0, 1); w = np.where((s == 0) & (u < .5), 1, w); W[:, s] = np.where((s == n - 1) & (u > n - .5), 1, w)
    return W / np.maximum(W.sum(1, keepdims=True), 1e-6)
