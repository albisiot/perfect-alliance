"""Capelli e barbe di Cinema 3.0 (D-110): ciocche vere, fatte crescere dal cuoio capelluto una per una.

Ogni ciocca parte da una radice, segue il verso della pettinatura, cade con il suo peso e non entra nella testa. Sotto le
ciocche c'è una «massa» ricavata da loro: chiude i buchi da vicino e da lontano le sostituisce.

    blender -b --factory-startup -P scripts/personaggi/capelli.py -- [nomi…]
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forme import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree

B = neutro(); NP = B['corpo']; RNG = np.random.default_rng(5)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
TESTA = V(0, 1.70, .05)

# La testa su cui scorrono i capelli ha le orecchie spianate, salvo per le pettinature che le coprono.
_p = B['p'][:NP].copy(); _or = np.linalg.norm((np.abs(_p) * [1, 0, 0] + _p * [0, 1, 1] - V(.076, 1.662, .03)) * [1, .75, 1], axis=1) < .04
_vic = vicini(NP, B['tri3']); LISCIA = liscia(_p, _vic, 220, .7, fermi=~_or); _n = normali(LISCIA, B['tri3'])
NUDA = BVHTree.FromPolygons(LISCIA.tolist(), B['tri3'].tolist()); CON = BVHTree.FromPolygons(_p.tolist(), B['tri3'].tolist()); _m = normali(_p, B['tri3'])
def pelle(q, orecchie=False):
    c, g, f, d = (CON if orecchie else NUDA).find_nearest(Vector(q)); c = np.array(c); t = B['tri3'][f]; n = unit((_m if orecchie else _n)[t].sum(0))
    return c, n, float((q - c) @ n) if d > 1e-6 else 0.

def attaccatura(p):
    """Positiva dentro il cuoio capelluto (la stessa linea che `paint.ts` usa per i capelli rasati)."""
    a = np.abs(np.degrees(np.arctan2(p[:, 0], p[:, 2] - .045)))
    y = 1.756 + (1.742 - 1.756) * sm(0, 42, a); y = y + (1.706 - y) * sm(44, 66, a); y = y + (1.668 - y) * sm(66, 84, a); y = y + (1.625 - y) * sm(112, 128, a); y = y + (1.598 - y) * sm(128, 176, a)
    return p[:, 1] - y

def radici(quante, dove, seme=0, distanza=None):
    """Punti sparsi in modo regolare sulla zona `dove`(p) > 0."""
    r = np.random.default_rng(seme); t = B['tri3']; c = LISCIA[t].mean(1); q = np.flatnonzero((c[:, 1] > 1.5) & (np.abs(c[:, 0]) < .1)); t = t[q]
    a = np.linalg.norm(np.cross(LISCIA[t[:, 1]] - LISCIA[t[:, 0]], LISCIA[t[:, 2]] - LISCIA[t[:, 0]]), axis=1); k = r.choice(len(t), 24000, p=a / a.sum()); u = r.random((24000, 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
    P = LISCIA[t[k, 0]] + (LISCIA[t[k, 1]] - LISCIA[t[k, 0]]) * u[:, :1] + (LISCIA[t[k, 2]] - LISCIA[t[k, 0]]) * u[:, 1:]; P = P[dove(P) > 0]
    if not len(P): return P
    d = distanza or math.sqrt(a.sum() / 2 * len(P) / 24000 / max(quante, 1)) * .95
    scelti = []
    for p in P:
        if len(scelti) >= quante: break
        if not scelti or np.linalg.norm(np.array(scelti) - p, axis=1).min() > d: scelti.append(p)
    return np.array(scelti)

def zone(p):
    """Davanti, sopra, lati, dietro: quanto un punto della testa appartiene a ogni zona."""
    d = unit(p - TESTA); return dict(davanti=sm(.15, .7, d[2]) * sm(-.1, .5, d[1]), sopra=sm(.55, .9, d[1]), lato=sm(.45, .85, abs(d[0])), dietro=sm(.1, .6, -d[2]), basso=sm(.1, -.45, d[1]), x=d[0], y=d[1], z=d[2])

class Capo:
    """Raccoglie le ciocche di una pettinatura."""
    def __init__(self, nome, **k): self.nome, self.parti, self.cam, self.extra, self.catene, self.massa, self.tetto = nome, [], [], k, [], True, None
    def cresci(self, r, lunga, verso, alza=.008, peso=.25, presa=.5, passi=10, su=.35, orecchie=False, rigido=.6, rng=RNG, viso=False):
        """Fa crescere una ciocca dalla radice `r`: restituisce i punti e, per ognuno, la direzione «fuori»."""
        c0 = verso(r)[0]; c, n, _ = pelle(r); d = unit(unit(verso(r)) * math.cos(su) + n * math.sin(su)); p = c - n * .003; P, N = [p], [n]; ds = lunga / passi
        for k in range(passi):
            t = (k + 1) / passi; c, nq, dist = pelle(p, orecchie); vicino = math.exp(-max(dist - alza, 0) / .018); f = verso(p); f = f - nq * (f @ nq) * vicino
            d = unit(d * rigido + unit(f) * presa * vicino * (1 - rigido) * 2 + V(0, -1, 0) * peso * (.35 + t) * (1 - vicino * .55)); p = p + d * ds
            c, nq, dist = pelle(p, orecchie); h = alza * min(1, .25 + k * .45) if k < 3 else alza
            if dist < h: p = p + nq * (h - dist)
            if viso: lato = 1. if c0 >= 0 else -1.; p[0] = lato * max(lato * p[0], (.072 + alza * .5) * sm(1.775, 1.69, p[1]) * sm(.02, .07, p[2]))  # il viso resta libero
            radiale = unit((p - V(0, p[1], .02)) * [1, 0, 1] + [0, 1e-4, 0]); N.append(unit(nq * vicino + radiale * (1 - vicino) + V(0, 1e-3, 0))); P.append(p)
        return np.array(P), np.array(N)
    def ciocca(self, P, N, largo, spess, punta=2.2, colore='a', punte=None, tinta=None, riccio=None, radice=None, fino=None, tonda=False, base=.55, gira=0., lega_a=None, sfuma=(.72, 1.12), rng=RNG):
        """Veste una curva con una ciocca schiacciata, a punta. `riccio`: (ampiezza, giri al metro, fase, quanto è largo di lato)."""
        n = len(P); T = unit(np.gradient(P, axis=0)); N = unit(N - T * (N * T).sum(1, keepdims=True)); S = np.cross(T, N); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); t = l / l[-1]
        if riccio:
            a, g, f, sch = riccio; w = f + l * g * 2 * math.pi; e = sm(0, .25, t) * a; P = P + S * (np.sin(w) * e)[:, None] + N * ((np.cos(w) * sch + sch) * e)[:, None]; T = unit(np.gradient(P, axis=0)); N = unit(N - T * (N * T).sum(1, keepdims=True)); S = np.cross(T, N)
        if gira: a = gira * (t - .3); c, s = np.cos(a)[:, None], np.sin(a)[:, None]; N, S = N * c + S * s, S * c - N * s
        w = largo * np.minimum(1, base + t * 3) * np.maximum(1 - t ** punta, 0) ** .75; h = spess * np.minimum(1, .5 + t * 3) * np.maximum(1 - t ** punta, 0) ** .6; w[-1] = h[-1] = 0
        # Le ciocche sono nastri bombati, aperti sotto: con gli stessi triangoli ce ne stanno il doppio.
        sez = [(1, 0), (.5, .87), (-.5, .87), (-1, 0), (-.5, -.87), (.5, -.87)] if tonda else [(1, -.25), (0, .9), (-1, -.25)]; m = len(sez)
        Q = np.stack([P + S * (w * x / 2)[:, None] + N * (h * y)[:, None] for x, y in sez], 1).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m if tonda else m - 1), indexing='ij'); a, b = i * m + j, i * m + (j + 1) % m; q = np.stack([a, b, b + m, a + m], -1).reshape(-1, 4); tri = np.concatenate([q[:, [0, 2, 1]], q[:, [0, 3, 2]]])
        o = rng.random() * 3; uv = np.stack([np.tile(np.array([x * (.5 if not tonda else .6) for x, _ in sez]) * largo + o, n), np.repeat(l, m) * .22 + o * .37], 1)
        tono = (rng.uniform(.84, 1.16) if tinta is None else tinta) * np.repeat(sfuma[0] + (sfuma[1] - sfuma[0]) * sm(0, .5, t), m)
        r0 = P[0] if radice is None else radice; self.parti.append(dict(P=Q, tri=tri, uv=uv, tinta=tono, colore=colore, radice=r0, t=np.repeat(t, m), fino=(0 if rng.random() < .55 else 1) if fino is None else fino, punte=punte, m=m)); k = np.linspace(0, n - 1, max(3, int(l[-1] / .005))); self.cam.append(np.concatenate([np.stack([np.interp(k, np.arange(n), P[:, x]) for x in range(3)], 1), np.interp(k, np.arange(n), np.maximum(w * .36, .0035))[:, None]], 1)); return P
    def catena(self, nome, punti, tipo='capelli', dove=None, padre='Head'):
        """Ossa mobili lungo una fila di punti; `dove`(P) dice quanto un punto ne fa parte."""
        self.catene.append(dict(nome=nome, punti=np.array(punti, float), tipo=tipo, dove=dove or (lambda P: np.ones(len(P))), padre=padre))
    def volume(self, colore, f, lo, hi, passo=.004, fino=3, tinta=.9):
        P, t = superficie(f, lo, hi, passo); self.parti.append(dict(P=P, tri=t, uv=np.stack([np.arctan2(P[:, 0], P[:, 2] - .03) * .1, -P[:, 1] * .22], 1) if 'afro' in self.nome else None, tinta=np.full(len(P), tinta), colore=colore, radice=None, t=np.ones(len(P)), fino=fino, punte=None))
    def salva(self, tri=(9000, 3600, 1000, 280), con_massa=True, massa_da=0):
        if con_massa and self.cam:
            c = np.concatenate(self.cam); c = np.concatenate([c, (c * [-1, 1, 1, 1])]) if self.extra.get('pari') else c; passo = .0095; lo = c[:, :3].min(0) - .03; hi = c[:, :3].max(0) + .03; n = np.ceil((hi - lo) / passo).astype(int) + 1; g = np.zeros(n)
            R = 2; o = np.stack(np.meshgrid(*[np.arange(-R, R + 1)] * 3, indexing='ij'), -1).reshape(-1, 3); i0 = np.round((c[:, :3] - lo) / passo).astype(int); g[:] = .02
            for d in o: j = i0 + d; q = np.linalg.norm(lo + j * passo - c[:, :3], axis=1) - np.minimum(c[:, 3], .006); ok = ((j >= 0) & (j < n)).all(1); np.minimum.at(g, tuple(j[ok].T), q[ok])
            for _ in range(2):
                for x in range(3): g[1:-1, 1:-1, 1:-1] = (.25 * (np.roll(g, 1, x) + np.roll(g, -1, x)) + .5 * g)[1:-1, 1:-1, 1:-1]
            def campo(p):
                q = np.clip((p - lo) / passo, 0, n - 1.001); i = q.astype(int); f = q - i; s = 0
                for a in range(2):
                    for b in range(2):
                        for e in range(2): s = s + g[i[..., 0] + a, i[..., 1] + b, i[..., 2] + e] * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if e else 1 - f[..., 2])
                return s - .0075
            P, t = superficie(campo, lo, hi, passo); P = liscia(P, vicini(len(P), t), 3, .5)
            P = P - normali(P, t) * self.extra.get('dentro', .0125); l = np.arctan2(P[:, 0], P[:, 2] - .03)
            # La trama scende lungo la massa: in orizzontale gira intorno alla testa.
            self.parti.append(dict(P=P, tri=t, uv=np.stack([l * .1, -P[:, 1] * .22], 1), tinta=np.full(len(P), .78), colore='a', radice=None, t=np.ones(len(P)), fino=3, punte=None, da=massa_da))
        nomi, punti = [], []
        for c in self.catene:
            for i, q in enumerate(c['punti'][:-1]): nomi.append(f"{c['nome']}{i + 1}"); punti.append(q)
        ossa = B['ossa'] + nomi; H = B['ossa'].index('head'); pz = Pezzo(self.nome, ossa=ossa, morbido=True, **({'catene': self._catene()} if nomi else {}))
        fino = []
        for q in self.parti:
            P = q['P']; W = np.zeros((len(P), len(ossa))); W[:, H] = 1; base = len(B['ossa'])
            for c in self.catene:
                C = c['punti']; seg = len(C) - 1; k = np.clip(c['dove'](P), 0, 1); D = np.diff(C, axis=0); tt = np.stack([((P - C[i]) * D[i]).sum(1) / (D[i] @ D[i]) for i in range(seg)], 1); dist = np.stack([np.linalg.norm(P - C[i] - np.clip(tt[:, i], 0, 1)[:, None] * D[i], axis=1) for i in range(seg)], 1); i = dist.argmin(1); u = i + np.clip(tt[np.arange(len(P)), i], 0, 1); k = k * sm(0, .35, u)
                W *= (1 - k)[:, None]
                for s in range(seg): W[:, base + s] += k * (np.clip(1 - np.abs(u - (s + .5)), 0, 1) if 0 < s < seg - 1 else np.where(u < s + .5, np.clip(1 - np.abs(u - (s + .5)), 0, 1) if s else 1, np.clip(1 - np.abs(u - (s + .5)), 0, 1) if s < seg - 1 else 1))
                base += seg
            W /= W.sum(1, keepdims=True)
            if q['radice'] is not None:  # la ciocca segue la sua radice, e più in basso la pelle che ha sotto
                a, wa, _ = lega(q['radice'][None]); quali, quanto, _ = lega(P); s = sm(1.60, 1.50, P[:, 1]) * sm(.2, .6, q['t']); g = quali[np.arange(len(P)), quanto.argmax(1)]; o = np.argsort(-wa[0])[:2]; w2 = wa[0][o] / wa[0][o].sum()
                L = (np.stack([np.full(len(P), a[0][o[0]]), np.full(len(P), a[0][o[1]]), g], 1), np.stack([w2[0] * (1 - s), w2[1] * (1 - s), s], 1), W)
            else: L = None
            pz.aggiungi(q['colore'], P, q['tri'], uv=q['uv'], tinta=q['tinta'], lega=L, pesi=W); fino.append(q['fino'])
            if q['punte']: pz.parti[-1]['punte'] = (q['punte'], q['t'])
        salva(pz, tri=tri, con_corpo=True, fino=fino, da=[q.get('da', 0) for q in self.parti], raggi=20, medie=10, buio=.3)
    def _catene(self):
        out = []
        for c in self.catene:
            for i, q in enumerate(c['punti'][:-1]): out.append({'name': f"{c['nome']}{i + 1}", 'parent': c['padre'] if i == 0 else f"{c['nome']}{i}", 'at': q.round(4).tolist(), 'kind': c['tipo']})
        return out

sposta_dentro = lambda f, d: (lambda p: f(p) + d)
# --- Versi di pettinatura -------------------------------------------------------------------------------------------------

def indietro(p, giu=.55): d = unit(p - TESTA); return V(d[0] * .15, -giu * sm(.5, -.5, d[1]) * 1.6 - .05, -1 + sm(0, .7, -d[2]) * .7)
def dalla_riga(x0, avanti=.15):
    """Scende ai due lati di una riga a quota `x0`."""
    def f(p): d = unit(p - TESTA); s = 1. if p[0] > x0 else -1.; return V(s * (.3 + .8 * sm(.2, .9, d[1])), -.4 - .9 * sm(.9, .1, d[1]), avanti * sm(-.2, .5, d[2]) * sm(.6, .2, d[1]) - .35 * sm(.5, .9, d[1]) - .55 * sm(.3, -.6, d[2]))
    return f
def dal_vertice(p): d = unit(p - V(0, 1.76, -.005)); return V(d[0], -.55, d[2] * 1.1)
def di_lato(s=1, su=.25): return lambda p: V(s, su * sm(.05, .12, p[2]) - .5 * sm(.02, .075, s * p[0]), -.55)
def fuori(p): return unit(p - V(0, 1.68, .035))
def verso_punto(g): g = V(*g); return lambda p: g - p

CUOIO = attaccatura
LARGHE, FOLTI = 1.25, 1.65  # larghezza e numero delle ciocche rispetto a quanto scritto nelle pettinature
def testa(c, quante, lunga, verso, dove=CUOIO, largo=.02, spess=.006, alza=(.004, .013), seme=1, caos=.12, riccio=None, punta=2.2, punte=None, mano=None, colore=None, **k):
    """Semina la zona e fa crescere le ciocche. `lunga` è un numero o una funzione delle zone della testa."""
    r = np.random.default_rng(seme); R = radici(int(quante * FOLTI), dove, seme)
    for p in R:
        z = zone(p); L = lunga(z) if callable(lunga) else lunga
        if L < .006: continue
        L *= r.uniform(.86, 1.14); s = np.clip(r.normal(size=3), -1.5, 1.5) * caos; v = lambda q: unit(verso(q)) + s
        P, N = c.cresci(p, L, v, alza=r.uniform(*alza), rng=r, **{**k, **({'passi': max(6, min(18, int(L / .017)))} if 'passi' not in k else {})})
        if mano: P = mano(P)
        rr = None if riccio is None else (riccio[0] * r.uniform(.7, 1.2), riccio[1] * r.uniform(.85, 1.15), (P[0][1] * 40 + r.random() * riccio[3] * 6.28), riccio[2])
        if rr and len(P) < 12: i = np.linspace(0, len(P) - 1, max(len(P), int(L * rr[1] * 8))); P, N = [np.stack([np.interp(i, np.arange(len(X)), X[:, a]) for a in range(3)], 1) for X in (P, N)]
        c.ciocca(P, N, largo * LARGHE * r.uniform(.7, 1.25), spess * r.uniform(.8, 1.25), punta, punte=punte, riccio=rr, gira=r.normal() * .35, colore=(colore(z, r) if colore else 'a'), rng=r)
    return c

def codata(c, da, verso, lunga, quante=16, raggio=.016, largo=.022, spess=.009, peso=.5, seme=3, riccio=None, punta=2.6, apre=1.6, catena=None, punte=None, rigido=.72):
    """Coda di cavallo: un fascio di ciocche che nasce da un punto."""
    r = np.random.default_rng(seme); da, verso = V(*da), unit(V(*verso)); w = unit(np.cross(verso, [0, 1, .01])); u = np.cross(w, verso); passi = max(8, int(lunga / .025))
    def filo(o, l, pz):
        p = da + o; d = verso.copy(); P = [p]
        for k in range(passi):
            d = unit(d * rigido + V(0, -1, 0) * pz * (1 - rigido) * 2.2 + o * 6 * (k < 4) * apre / 1.6); p = p + d * l / passi; _, nq, h = pelle(p)
            if h < .018: p = p + nq * (.018 - h)
            P.append(p)
        return np.array(P)
    centro = filo(V(0, 0, 0), lunga, peso)
    for i in range(quante):
        a, q = i * 2.4, math.sqrt((i + .5) / quante); o = (w * math.cos(a) + u * math.sin(a)) * raggio * q; P = filo(o, lunga * r.uniform(.8, 1.08), peso * r.uniform(.85, 1.15)); N = unit(P - np.stack([np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(centro)), centro[:, x]) for x in range(3)], 1) + o * .6 + 1e-5)
        rr = None if riccio is None else (riccio[0], riccio[1], r.random() * 6.28, riccio[2])
        c.ciocca(P, N, largo * r.uniform(.8, 1.2), spess, punta, riccio=rr, radice=V(0, 1.76, -.02), punte=punte, rng=r, sfuma=(.85, 1.1))
    if catena: n = 4 if lunga > .3 else 3; i = np.linspace(0, len(centro) - 1, n + 1); C = np.stack([np.interp(i, np.arange(len(centro)), centro[:, x]) for x in range(3)], 1); c.catena(catena, C, 'capelli', dove=lambda P, C=centro: sm(.075, .05, np.min([np.linalg.norm(P - q, axis=1) for q in C], axis=0)))
    return centro

def treccia(c, curva_, spess=.011, giri=26, colore='a', seme=2, lega_col='b', catena=None, punta=.03, radice=(0, 1.72, -.03)):
    """Treccia a tre capi lungo una curva, con il laccio in fondo."""
    r = np.random.default_rng(seme); C = curva(curva_, 14); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); n = int(l[-1] / .0045); s = np.linspace(0, l[-1], n); C = np.stack([np.interp(s, l, C[:, x]) for x in range(3)], 1); T = unit(np.gradient(C, axis=0)); F = []
    for p in C: F.append(pelle(p)[1])
    N = liscia_fila(np.array(F), 12); N = unit(N - T * (N * T).sum(1, keepdims=True)); S = np.cross(T, N); k = np.clip(1.12 - .45 * s / l[-1], .2, 2) * spess; fine = l[-1] - punta
    for j in range(3):
        f = s * giri * 2 * math.pi / 3 + j * 2 * math.pi / 3; P = C + S * (np.sin(f) * k * 1.05)[:, None] + N * (np.sin(2 * f) * k * .5)[:, None]; q = s < fine
        c.ciocca(P[q], N[q] + S[q] * (np.cos(f[q]) * .5)[:, None], spess * 2.3, spess * .78, 30, tonda=True, radice=V(*radice), fino=0 if j == 2 else 1, tinta=.95 + j * .07, rng=r, sfuma=(.95, 1.05), base=1)
    q = s >= fine - .004
    if q.sum() > 3:
        for j in range(5): a = j * 1.26; P = C[q] + (S[q] * math.cos(a) + N[q] * math.sin(a)) * (k[q] * .35)[:, None]; c.ciocca(P, N[q], spess * 1.1, spess * .5, 2, radice=V(*radice), rng=r)
        i = int(np.argmax(q)); e = C[i]; u = T[i]; f = toro(e, k[i] * .95, .0035, u, 1.6); c.volume(lega_col, unisci(f, sposta(f, u * .004), k=.002), e - .03, e + .03, .0028, fino=1, tinta=1)
    if catena: n = 4 if l[-1] > .35 else 3; i = np.linspace(0, len(C) - 1, n + 1).astype(int); c.catena(catena, C[i], 'capelli', dove=lambda P, C=C[::4]: sm(.05, .03, np.min([np.linalg.norm(P - q, axis=1) for q in C], axis=0)))
def liscia_fila(x, k):
    for _ in range(k): x = np.concatenate([x[:1], (x[:-2] + x[1:-1] * 2 + x[2:]) / 4, x[-1:]])
    return x

def lunghi(c, quanto=1):
    """Tre catene per i capelli che scendono oltre le spalle: dietro e ai due lati."""
    y = 1.60; f = .1 * quanto
    c.catena('chioma', [(0, y, -.05), (0, y - f, -.085), (0, y - 2 * f, -.11), (0, y - 3 * f, -.12)], dove=lambda P: sm(.03, -.02, P[:, 2]) * sm(1.61, 1.55, P[:, 1]))
    for s, n in ((1, 'l'), (-1, 'r')): c.catena(f'ciocche_{n}', [(s * .085, y, .03), (s * .1, y - f * 1.3, .06), (s * .105, y - f * 2.6, .09)], dove=lambda P, s=s: sm(-.02, .03, P[:, 2]) * sm(1.61, 1.55, P[:, 1]) * (P[:, 0] * s > 0))

STILI = {}
def stile(f): STILI[f.__name__.replace('_', '-')] = f; return f

def corto_z(alto=.045, lati=.022, dietro=.025): return lambda z: lati + (alto - lati) * sm(.35, .85, z['y']) - (lati - dietro) * z['dietro'] * (1 - z['sopra'])
@stile
def corti(): return testa(Capo('capelli-corti'), 300, corto_z(.06, .036, .038), lambda p: V(.5, .3 * sm(.06, .12, p[2]) - .8 * sm(1.77, 1.69, p[1]), .35 * sm(.0, .09, p[2]) - .55 * sm(.03, -.04, p[2])), largo=.0135, spess=.0036, alza=(.002, .009), caos=.2, su=.4, peso=.12, rigido=.7)
@stile
def corti_puliti(): return testa(Capo('capelli-corti-puliti'), 230, corto_z(.05, .018, .02), lambda p: V(.8, .12 * sm(.07, .12, p[2]) - .8 * sm(.02, .07, abs(p[0])) * sm(1.79, 1.72, p[1]), -.5), largo=.018, spess=.0045, alza=(.002, .009), caos=.12, su=.35, peso=.1)
@stile
def corti_ricci(): return testa(Capo('capelli-corti-ricci'), 190, corto_z(.062, .04, .04), lambda p: fuori(p) + V(0, .1, .1), largo=.014, spess=.0055, alza=(.006, .017), caos=.5, su=.9, riccio=(.0095, 30, .8, 1), punta=5, passi=14, rigido=.5, peso=.12)
@stile
def indietro_lisci(): return testa(Capo('capelli-indietro'), 210, lambda z: .09 + .05 * z['davanti'] + .02 * z['sopra'] - .045 * z['dietro'], indietro, largo=.021, spess=.0045, alza=(.003, .01), caos=.07, su=.3, peso=.12)
@stile
def spazzolati(): return testa(Capo('capelli-spazzolati'), 210, lambda z: .035 + .075 * sm(.45, .9, z['y']) + .05 * z['davanti'], lambda p: V(.75, .85 * sm(.05, .13, p[2]) - .75 * sm(1.775, 1.69, p[1]), -.75), largo=.021, spess=.0065, alza=(.004, .022), caos=.18, su=.75, peso=.16, rigido=.68)
@stile
def ciuffo(): return testa(Capo('capelli-ciuffo'), 230, lambda z: .014 + .034 * sm(.45, .8, z['y']) + .062 * z['davanti'] * sm(.45, .8, z['y']) + .020 * z['sopra'], lambda p: V(-.95, .55 * sm(.06, .12, p[2]) - .75 * sm(1.79, 1.72, p[1]), -.45 + .25 * sm(.06, .12, p[2])), largo=.021, spess=.0062, alza=(.003, .030), caos=.20, su=.9, peso=.20, rigido=.72, punta=2, passi=12)
@stile
def spettinati(): return testa(Capo('capelli-spettinati'), 200, corto_z(.085, .06, .05), lambda p: fuori(p) + V(0, .25, -.25), largo=.019, spess=.006, alza=(.003, .02), caos=.55, su=.85, peso=.2, rigido=.78)
@stile
def selvaggi(): return testa(Capo('capelli-selvaggi'), 210, corto_z(.14, .11, .12), lambda p: fuori(p) + V(0, .2, -.55), largo=.024, spess=.008, alza=(.004, .03), caos=.42, su=1., peso=.2, rigido=.82)
@stile
def punte(): return testa(Capo('capelli-punte'), 120, corto_z(.1, .05, .045), lambda p: fuori(p) * 1.4 + V(0, .6, -.1), largo=.028, spess=.013, alza=(.002, .004), caos=.22, su=1.25, peso=.02, rigido=.9, punta=1.3, punte=('c', .55))
@stile
def cresta():
    c = Capo('capelli-cresta'); centro = lambda p: np.minimum(attaccatura(p), .021 - np.abs(p[:, 0]))
    testa(c, 110, lambda z: .062 + .022 * sm(.2, .9, z['y']) - .012 * z['dietro'], lambda p: V(p[0] * 2 + .16, 1.05 - .5 * sm(.02, -.06, p[2]), -.45 - .5 * sm(.02, -.06, p[2])), dove=centro, largo=.026, spess=.009, alza=(.002, .004), caos=.1, su=1.35, peso=.03, rigido=.9, punta=1.8, punte=('c', .6)); return c
@stile
def cresta_lunga():
    c = Capo('capelli-cresta-lunga'); centro = lambda p: np.minimum(attaccatura(p), .034 - np.abs(p[:, 0] - .006))
    testa(c, 110, lambda z: .15 + .06 * z['davanti'] + .05 * z['dietro'], lambda p: V(.55, .75 * sm(.05, .13, p[2]), -.7), dove=centro, largo=.024, spess=.008, alza=(.01, .03), caos=.14, su=1.1, peso=.28, rigido=.76, punte=('c', .6)); return c
@stile
def di_lato_rasati():
    c = Capo('capelli-di-lato'); lato = lambda p: np.minimum(attaccatura(p), p[:, 0] + .022 + .25 * np.maximum(1.77 - p[:, 1], 0) * 0)
    testa(c, 170, lambda z: .1 + .11 * sm(.4, .9, z['y']) + .03 * z['davanti'], lambda p: V(.95, .35 * sm(.06, .13, p[2]) * sm(.03, -.02, p[0]) - 1.1 * sm(.03, .075, p[0]), -.3), dove=lato, largo=.022, spess=.006, alza=(.006, .022), caos=.13, su=.7, peso=.34, punte=('c', .62)); return c
def riccioli(c, forma, da, viso, lunghi_=(.026, .04), larghi=(.011, .016), passo=.0125):
    """Semina riccioli corti su tutta la superficie di una forma piena."""
    lo, hi = (-.18, 1.6, -.15), (.18, 1.94, .2); c.volume('a', mosso(sposta_dentro(forma, .006), .010 if da < 1.7 else .004, 58, 3), lo, hi, .0062, tinta=.72)
    P, t = superficie(forma, lo, hi, .012 if da < 1.7 else .009); n = normali(P, t); r = np.random.default_rng(4); scelti = []
    for i in r.permutation(len(P)):
        if P[i, 1] < da or viso(P[i]): continue
        if not scelti or np.linalg.norm(P[scelti] - P[i], axis=1).min() > passo: scelti.append(i)
    for i in scelti:
        lato = unit(np.cross(n[i], r.normal(size=3))); q = np.linspace(0, 1, 14); L = r.uniform(*lunghi_); A = P[i] - n[i] * .012 + np.outer(q * L * .45, n[i]) + np.outer((q - .5) * L, lato)
        c.ciocca(A, np.tile(n[i], (14, 1)), r.uniform(*larghi), .0065, 10, riccio=(.006, r.uniform(36, 48), r.random() * 6.28, 1.), radice=V(P[i, 0] * .5, max(1.70, P[i, 1] - .06), P[i, 2] * .5), base=.9, rng=r)
    return c
@stile
def piatti():
    """Taglio alto e squadrato: lati rasati, sopra una tavola di riccioli fitti pareggiata."""
    c = Capo('capelli-piatti'); testa(c, 260, .012, lambda p: V(p[0], -.9, (p[2] - .05) * .8), largo=.014, spess=.005, alza=(.001, .003), caos=.25, su=.6, peso=0, rigido=.85, punta=5)
    forma = interseca(ellisse((0, 1.776, .034), (.092, .125, .116)), scatola((0, 1.782, .036), (.085, .050, .112), .014), k=.014); return riccioli(c, forma, 1.742, lambda P: P[2] > .125 and P[1] < 1.785, (.016, .024), (.009, .013), .0105)
@stile
def afro():
    """Nuvola fitta: riccioli corti seminati su tutta la superficie, non solo alle radici."""
    c = Capo('capelli-afro'); forma = interseca(ellisse((0, 1.762, .022), (.124, .126, .128)), lambda p: 1.655 - p[..., 1] + .55 * np.maximum(p[..., 2] - .05, 0), k=.03)
    return riccioli(c, forma, 1.64, lambda P: P[2] > .11 and P[1] < 1.765)
@stile
def ricci(): return testa(Capo('capelli-ricci'), 200, lambda z: .1 + .035 * z['dietro'] - .050 * z['davanti'], lambda p: dal_vertice(p) * (1 - .55 * sm(.06, .12, p[2])) + fuori(p) * .7 + V(0, .5, 0) * sm(.06, .12, p[2]), largo=.016, spess=.0075, alza=(.01, .03), caos=.3, su=1., peso=.42, rigido=.62, riccio=(.0125, 24, .9, 1), punta=6, passi=18, orecchie=True)
@stile
def ricci_bob(): return testa(Capo('capelli-ricci-bob'), 210, lambda z: .15 + .05 * z['lato'] + .05 * z['dietro'] - .075 * z['davanti'], dalla_riga(-.02, .1), largo=.016, spess=.0078, alza=(.012, .034), caos=.3, su=1., peso=.5, rigido=.6, riccio=(.0135, 21, .9, 1), punta=6, passi=22, viso=True, orecchie=True)
@stile
def ricci_lunghi():
    c = testa(Capo('capelli-ricci-lunghi'), 190, lambda z: .27 + .09 * z['dietro'] - .1 * z['davanti'] + .02 * z['lato'], dalla_riga(.012, .05), largo=.017, spess=.0082, alza=(.013, .038), caos=.28, su=1., peso=.6, rigido=.62, riccio=(.0145, 17, .9, 1), punta=6, passi=30, viso=True, orecchie=True); lunghi(c, .75); return c
@stile
def mossi_corti(): return testa(Capo('capelli-mossi-corti'), 210, lambda z: .115 + .035 * z['dietro'] + .03 * z['lato'] + .01 * z['davanti'], lambda p: V(.75 if p[0] > -.028 else -.8, .7 * sm(.07, .13, p[2]) * sm(.05, .0, abs(p[0] + .01)) - .9 * sm(1.78, 1.69, p[1]), -.6 + .15 * sm(1.7, 1.64, p[1])), largo=.022, spess=.0075, alza=(.012, .034), caos=.12, su=.9, peso=.3, rigido=.7, riccio=(.01, 8.5, .45, .12), punta=2.4, passi=16, viso=True, orecchie=True)
@stile
def ricci_ariosi():
    """Caschetto di ricci larghi e leggeri, lungo fino alla mandibola, con le punte che scappano."""
    c = testa(Capo('capelli-ricci-ariosi'), 175, lambda z: .064 + .024 * z['lato'] + .016 * z['dietro'] + .020 * z['sopra'] - .020 * z['davanti'], dalla_riga(.02, .1), largo=.019, spess=.0070, alza=(.014, .042), caos=.42, su=1.15, peso=.34, rigido=.6, riccio=(.0125, 12, .8, 1), punta=4, passi=18, seme=3)
    return testa(c, 40, lambda z: .070 + .02 * z['lato'], dalla_riga(.02, .1), largo=.008, spess=.0036, alza=(.030, .052), caos=.7, su=1.1, peso=.2, rigido=.6, riccio=(.017, 15, .9, 1), punta=5, passi=18, seme=21)
@stile
def mossi_alti():
    """Chioma corta e gonfia: sale dalla fronte, si apre ai lati e finisce in ricci morbidi sopra le orecchie e sulla nuca."""
    def verso(p):
        d = unit(p - TESTA); s = 1. if p[0] > -.018 else -1.; su = sm(1.755, 1.80, p[1]); av = sm(.05, .12, p[2])
        return V(s * (.55 + .35 * su) + d[0] * .5, .95 * av * su + .35 * su - .75 * (1 - su), -.55 * av - .25 * su - .25 * sm(.02, -.06, p[2]))
    c = testa(Capo('capelli-mossi-alti'), 225, lambda z: .060 + .060 * z['sopra'] + .030 * z['davanti'] - .012 * z['basso'], verso, largo=.025, spess=.0080, alza=(.010, .034), caos=.24, su=1.15, peso=.22, rigido=.74, riccio=(.0080, 9, .8, .8), punta=3, passi=14, seme=5)
    return testa(c, 22, lambda z: .062, lambda p: V(1.1 if p[0] > 0 else -1.1, -.1, .45), dove=lambda p: np.minimum(attaccatura(p), np.minimum(np.abs(p[:, 0]) - .05, p[:, 2] - .03)), largo=.012, spess=.005, alza=(.016, .030), caos=.3, su=.9, peso=.6, riccio=(.011, 19, .9, 1), punta=4, passi=16, seme=9)
@stile
def caschetto(): return testa(Capo('capelli-caschetto'), 210, lambda z: .125 + .045 * z['sopra'] + .015 * z['dietro'] + .02 * z['davanti'] - .055 * z['basso'], dalla_riga(-.022, .12), largo=.022, spess=.0062, alza=(.008, .026), caos=.08, su=.7, peso=.5, rigido=.66, punta=4, viso=True, orecchie=True, riccio=(.003, 7, .3, .2), passi=14)
@stile
def caschetto_frangia():
    c = testa(Capo('capelli-caschetto-frangia'), 200, lambda z: .125 + .055 * z['sopra'] + .015 * z['dietro'] - .055 * z['basso'], dal_vertice, dove=lambda p: np.minimum(attaccatura(p), .11 - p[:, 2]), largo=.022, spess=.006, alza=(.008, .024), caos=.06, su=.6, peso=.5, rigido=.66, punta=5, orecchie=True, viso=True); return frangia_su(c, .074, 96, (.018, .027), .050)
def frangia_su(c, L=.06, quante=46, alza=(.007, .015), da=.075): return testa(c, quante, lambda z: L, lambda p: V(p[0] * 1.5 + .10, -.55, 1), dove=lambda p: np.minimum(attaccatura(p), np.minimum(p[:, 2] - da, .066 - np.abs(p[:, 0]))), largo=.017, spess=.005, alza=alza, caos=.08, su=.6, peso=.55, rigido=.62, punta=4, seme=9)
@stile
def frangia(): return frangia_su(Capo('capelli-frangia'), .056)
@stile
def medi_mossi():
    c = testa(Capo('capelli-medi-mossi'), 210, lambda z: .25 + .04 * z['dietro'] - .03 * z['davanti'], dalla_riga(-.02, .1), largo=.024, spess=.007, alza=(.009, .03), caos=.14, su=.8, peso=.55, rigido=.66, riccio=(.011, 9.5, .45, .2), punta=3, passi=18, viso=True, orecchie=True); return c
@stile
def lunghi_lisci():
    c = testa(Capo('capelli-lunghi'), 200, lambda z: .4 + .05 * z['dietro'] - .04 * z['davanti'], dalla_riga(.0, .03), largo=.026, spess=.0062, alza=(.007, .024), caos=.07, su=.6, peso=.62, rigido=.66, riccio=(.004, 5, .3, .2), punta=3.5, passi=18, viso=True, orecchie=True); lunghi(c); return c
@stile
def lunghi_mossi():
    c = testa(Capo('capelli-lunghi-mossi'), 200, lambda z: .4 + .06 * z['dietro'] - .05 * z['davanti'], dalla_riga(-.022, .0), largo=.027, spess=.0075, alza=(.006, .024), caos=.1, su=.5, peso=.6, rigido=.62, riccio=(.012, 7, .4, .12), punta=3, passi=24, viso=True, orecchie=True); lunghi(c); return c
@stile
def lunghissimi():
    c = testa(Capo('capelli-lunghissimi'), 190, lambda z: .62 + .08 * z['dietro'] - .06 * z['davanti'], indietro, largo=.029, spess=.0068, alza=(.006, .026), caos=.1, su=.6, peso=.55, rigido=.68, riccio=(.008, 5, .4, .15), punta=3, passi=26); lunghi(c, 1.6); return c
@stile
def lunghi_indietro():
    c = testa(Capo('capelli-lunghi-indietro'), 190, lambda z: .33 + .06 * z['davanti'] - .04 * z['dietro'], indietro, largo=.025, spess=.0065, alza=(.005, .022), caos=.1, su=.7, peso=.5, rigido=.68, riccio=(.008, 6, .4, .2), punta=2.6, passi=18); lunghi(c, .9); return c
def raccolti(c, g, quante=290, **k):
    """Capelli raccolti verso un punto, morbidi sulla fronte, con qualche ciocca sciolta ai lati del viso."""
    g = V(*g); r = np.random.default_rng(4); sciolte = k.pop('sciolte', 1)
    if sciolte: testa(c, 4 * sciolte, lambda z: .085, lambda p: V(.75 if p[0] > 0 else -.75, -1, .55), dove=lambda p: np.minimum(attaccatura(p), np.minimum(np.minimum(np.abs(p[:, 0]) - .050, .074 - np.abs(p[:, 0])), p[:, 2] - .065)), largo=.0065, spess=.0032, alza=(.003, .008), caos=.15, su=.55, peso=.6, rigido=.7, riccio=(.005, 9, .6, 1), punta=2.6, passi=14, viso=True, seme=12)
    for p in radici(quante, attaccatura, 4):
        L = np.linalg.norm(g - p) * 1.34; P, N = c.cresci(p, L, verso_punto(g), alza=r.uniform(.005, .012) + r.uniform(.004, .014) * sm(.03, .10, p[2]), peso=0, presa=.9, passi=9, su=.25, rigido=.5); q = np.linalg.norm(P - g, axis=1); i = max(3, int(q.argmin()) + 1); c.ciocca(P[:i], N[:i], .021 * r.uniform(.8, 1.2), .0045, 8, rng=r, riccio=None, **k)
@stile
def coda_alta():
    c = Capo('capelli-coda-alta'); g = (0, 1.815, -.03); raccolti(c, (0, 1.79, -.02)); c.volume('b', toro((0, 1.818, -.04), .0165, .0065, (0, .55, -.8), 1.3), (-.04, 1.78, -.08), (.04, 1.86, 0), .0032); codata(c, (0, 1.822, -.045), (0, .5, -1), .42, 22, .017, .026, .009, .62, catena='coda', riccio=(.006, 6, .4)); return c
@stile
def coda_bassa():
    c = Capo('capelli-coda-bassa'); raccolti(c, (0, 1.655, -.05)); c.volume('b', toro((0, 1.648, -.066), .014, .006, (0, .45, 1), 1.3), (-.04, 1.61, -.11), (.04, 1.69, -.03), .0032); codata(c, (0, 1.648, -.07), (0, -.6, -1), .3, 18, .015, .024, .008, .8, catena='coda', riccio=(.005, 6, .4)); return c
@stile
def coda_laterale():
    c = Capo('capelli-coda-laterale'); raccolti(c, (.045, 1.79, -.015)); c.volume('b', toro((.053, 1.807, -.036), .016, .0065, (.5, .55, -.7), 1.3), (.0, 1.76, -.08), (.1, 1.85, .01), .0032); codata(c, (.056, 1.81, -.04), (.75, .4, -.8), .36, 22, .017, .027, .0095, .7, catena='coda', riccio=(.01, 8, .5)); return frangia_su(c, .062, 34)
@stile
def crocchia():
    c = Capo('capelli-crocchia'); g = V(0, 1.775, -.062); raccolti(c, (0, 1.765, -.045)); palla(c, g, .036); return c
@stile
def crocchia_alta():
    c = Capo('capelli-crocchia-alta'); g = V(0, 1.838, .0); raccolti(c, (0, 1.805, .01)); c.volume('b', toro((0, 1.808, .008), .02, .006, (0, 1, -.1), 1.4), (-.05, 1.78, -.04), (.05, 1.84, .05), .0034); palla(c, g, .03); return c
def palla(c, g, R, quante=22, seme=7):
    """Crocchia: ciocche avvolte intorno a un gomitolo."""
    r = np.random.default_rng(seme); q = np.linspace(0, 2 * math.pi * .78, 16)
    for i in range(quante):
        a = unit(r.normal(size=3) * [.9, .9, .5]); u = unit(np.cross(a, [.3, 1, .2])); v = np.cross(a, u); k = r.uniform(-.55, .55); f = r.random() * 6.28; N = unit((u * np.cos(q + f)[:, None] + v * np.sin(q + f)[:, None]) * math.sqrt(1 - k * k) + a * k); c.ciocca(g + N * R * r.uniform(.92, 1.06), N, R * .48, R * .2, 6, radice=V(0, 1.76, -.03), rng=r, sfuma=(.9, 1.08))
    c.volume('a', sfera(g, R * .96), g - R * 1.3, g + R * 1.3, .005, tinta=.72)
@stile
def chignon_morbido():
    c = Capo('capelli-chignon'); raccolti(c, (0, 1.69, -.06)); palla(c, V(0, 1.685, -.078), .034)
    for s in (1, -1): r = V(s * .07, 1.725, .075); P, N = c.cresci(r, .12, lambda p: V(s * .35, -1, -.05), alza=.011, peso=.5, passi=12, su=.5); c.ciocca(P, N, .012, .005, 2, riccio=(.007, 10, 0, .5), fino=1)
    return c
@stile
def codini():
    c = Capo('capelli-codini'); r = np.random.default_rng(4)
    for p in radici(170, attaccatura, 4):
        s = 1. if p[0] > 0 else -1.; g = V(s * .07, 1.79, -.012); P, N = c.cresci(p, np.linalg.norm(g - p) * 1.25, verso_punto(g), alza=r.uniform(.003, .008), peso=0, presa=.9, passi=8, su=.25, rigido=.5); i = max(3, int(np.linalg.norm(P - g, axis=1).argmin()) + 1); c.ciocca(P[:i], N[:i], .02, .0045, 8, rng=r)
    for s in (1, -1):
        g = V(s * .104, 1.83, -.02); c.volume('b', toro((s * .077, 1.806, -.016), .0155, .006, (s, .9, -.1), 1.4), (min(0, s * .14), 1.76, -.06), (max(0, s * .14), 1.85, .03), .0034)
        for i in range(60): d = unit(r.normal(size=3)); P = g + d * np.linspace(.012, .052, 12)[:, None]; c.ciocca(P, np.tile(np.cross(d, [.3, .5, .8]), (12, 1)), .014, .007, 7, riccio=(.007, 40, r.random() * 6, 1), radice=V(s * .05, 1.78, 0), rng=r, sfuma=(.7, 1.1))
        c.volume('a', mosso(sfera(g, .044), .005, 45, 2), g - .07, g + .07, .006, tinta=.78)
    return c
@stile
def trecce():
    c = Capo('capelli-trecce'); r = np.random.default_rng(4)
    for p in radici(170, attaccatura, 4):
        s = 1. if p[0] > 0 else -1.; g = V(s * .074, 1.63, -.004); P, N = c.cresci(p, np.linalg.norm(g - p) * 1.3, verso_punto(g), alza=r.uniform(.003, .009), peso=0, presa=.9, passi=9, su=.25, rigido=.5); i = max(3, int(np.linalg.norm(P - g, axis=1).argmin()) + 1); c.ciocca(P[:i], N[:i], .021, .0045, 8, rng=r)
    for s, n in ((1, 'l'), (-1, 'r')): treccia(c, [(s * .078, 1.64, -.005), (s * .088, 1.58, .012), (s * .1, 1.5, .07), (s * .1, 1.42, .125), (s * .096, 1.32, .15), (s * .092, 1.24, .152)], .0125, 24, catena=f'treccia_{n}')
    return c
@stile
def treccia_lunga():
    c = Capo('capelli-treccia'); raccolti(c, (0, 1.64, -.045)); treccia(c, [(0, 1.655, -.055), (0, 1.6, -.072), (.01, 1.5, -.1), (.018, 1.38, -.135), (.014, 1.24, -.14), (.01, 1.1, -.12)], .0155, 20, catena='treccia'); return c
@stile
def treccia_davanti():
    """Treccia grossa che scende sul petto dalla spalla sinistra."""
    c = Capo('capelli-treccia-davanti'); raccolti(c, (.012, 1.648, -.050), sciolte=2); treccia(c, [(.012, 1.652, -.058), (.050, 1.608, -.060), (.088, 1.562, -.022), (.108, 1.512, .056), (.104, 1.430, .160), (.098, 1.330, .194), (.094, 1.215, .194)], .0165, 20, catena='treccia'); return c
@stile
def corti_mossi():
    """Corti e mossi, con volume sopra e qualche ciocca sulla fronte."""
    return testa(Capo('capelli-corti-mossi'), 240, lambda z: .046 + .044 * z['sopra'] + .024 * z['davanti'], lambda p: V(.7 if p[0] > -.028 else -.7, .75 * sm(.06, .12, p[2]) - .85 * sm(1.78, 1.69, p[1]), -.45 + .35 * sm(.08, .13, p[2])), largo=.021, spess=.0065, alza=(.005, .026), caos=.22, su=1., peso=.20, rigido=.72, riccio=(.0062, 8.5, .6, .5), punta=2, passi=14)
@stile
def corti_sciolti():
    """Corti a ciocche morbide, spettinati, con un po' di frangia di lato."""
    return testa(Capo('capelli-corti-sciolti'), 250, lambda z: .042 + .028 * z['sopra'] + .016 * z['davanti'] + .012 * z['dietro'], lambda p: V(.55, .30 * sm(.06, .11, p[2]) - .85 * sm(1.78, 1.69, p[1]), .55 * sm(.03, .10, p[2]) - .6 * sm(.03, -.04, p[2])), largo=.018, spess=.0060, alza=(.004, .022), caos=.30, su=.9, peso=.22, rigido=.72, riccio=(.0035, 9, .5, 1), punta=2.6, passi=10, seme=6)
@stile
def medi_sciolti():
    """Medi e spettinati, portati indietro dal viso, lunghi fino alla mandibola."""
    return testa(Capo('capelli-medi-sciolti'), 215, lambda z: .105 + .020 * z['sopra'] + .015 * z['dietro'], lambda p: V(.75 if p[0] > .012 else -.75, .8 * sm(.06, .12, p[2]) * sm(.06, .0, abs(p[0])) - .95 * sm(1.79, 1.70, p[1]), -.45), largo=.021, spess=.0066, alza=(.006, .026), caos=.24, su=.95, peso=.34, rigido=.7, riccio=(.0060, 8, .5, .8), punta=3, passi=14, viso=True, orecchie=True, seme=8)
@stile
def treccia_alta():
    c = Capo('capelli-treccia-alta'); raccolti(c, (0, 1.8, -.02)); c.volume('b', toro((0, 1.822, -.03), .017, .007, (0, .7, -.7), 1.3), (-.04, 1.78, -.08), (.04, 1.86, .02), .0032); treccia(c, [(0, 1.82, -.03), (0, 1.845, -.065), (.0, 1.81, -.115), (0, 1.7, -.135), (0, 1.52, -.15), (.0, 1.36, -.165), (0, 1.2, -.15)], .0165, 19, catena='treccia'); return c
@stile
def treccine():
    """Treccine aderenti, a file dalla fronte alla nuca, che poi scendono."""
    c = Capo('capelli-treccine')
    for i, x in enumerate(np.linspace(-.064, .064, 9)):
        q = []
        for a in np.linspace(math.radians(52 - abs(x) * 170), math.radians(205), 22):
            d = V(0, math.sin(a), math.cos(a)); h = NUDA.ray_cast(Vector(V(x * (1 + .25 * math.sin(a)), 1.69, .05) + d * .3), Vector(-d))
            if h[0] is not None: q.append(np.array(h[0]) + np.array(h[1]) * .006)
        q = np.array(q)[::3]; q = np.concatenate([q, [(x * 1.25, 1.6, -.045), (x * 1.5, 1.52, -.075), (x * 1.6, 1.43, -.105)]]); treccia(c, q, .0068, 42, seme=i, radice=(x, 1.75, .02), punta=.02)
    lunghi(c, .6); return c
@stile
def rasta():
    c = Capo('capelli-rasta'); r = np.random.default_rng(6)
    for p in radici(74, attaccatura, 6):
        z = zone(p); P, N = c.cresci(p, r.uniform(.24, .33) - .1 * z['davanti'], dalla_riga(.01, .0), alza=r.uniform(.011, .03), peso=.62, passi=16, su=.8, rigido=.64, viso=True, orecchie=True); c.ciocca(P, N, .0165 * r.uniform(.85, 1.15), .0078, 14, riccio=(.003, 14, r.random() * 6, .6), tonda=True, rng=r, base=.8, punte=('b', .9) if r.random() < .3 else None)
    lunghi(c, .75); return c
@stile
def rasta_raccolti():
    c = Capo('capelli-rasta-raccolti'); r = np.random.default_rng(6); raccolti(c, (0, 1.79, -.03), 90); c.volume('b', toro((0, 1.81, -.045), .024, .008, (0, .6, -.8), 1.3), (-.06, 1.76, -.1), (.06, 1.87, .02), .0036); codata(c, (0, 1.815, -.05), (0, .75, -1), .33, 20, .024, .0175, .0085, .75, punta=14, apre=3, catena='coda', riccio=(.003, 14, .6)); return c
@stile
def chierica(): return testa(Capo('capelli-chierica'), 150, .032, lambda p: dal_vertice(p), dove=lambda p: np.minimum(attaccatura(p), np.minimum(1.752 - p[:, 1], .07 - p[:, 2])), largo=.018, spess=.007, alza=(.003, .012), caos=.25, su=.6, peso=.3)
@stile
def al_vento():
    c = testa(Capo('capelli-al-vento'), 190, lambda z: .2 + .08 * z['davanti'] + .05 * z['sopra'], lambda p: V(-.3, .1, -1.4), largo=.025, spess=.007, alza=(.006, .03), caos=.14, su=.45, peso=.02, rigido=.62, riccio=(.013, 7, .5, .2), punta=2, passi=18, punte=('c', .7)); c.catena('chioma', [(0, 1.76, -.05), (-.03, 1.79, -.13), (-.06, 1.81, -.21), (-.09, 1.82, -.28)], dove=lambda P: sm(-.04, -.1, P[:, 2])); return c
@stile
def fiamma():
    c = testa(Capo('capelli-fiamma'), 130, lambda z: .11 + .08 * sm(.3, .9, z['y']) - .02 * z['davanti'], lambda p: V(p[0] * 3, 1.5, -.45 + (p[2] - .05)), largo=.032, spess=.014, alza=(.002, .008), caos=.24, su=1.1, peso=-.25, rigido=.72, riccio=(.013, 8, .6, .5), punta=1.5, passi=14, punte=('c', .5)); c.catena('chioma', [(0, 1.78, .0), (0, 1.86, -.03), (0, 1.94, -.06), (0, 2.02, -.1)], dove=lambda P: sm(1.8, 1.86, P[:, 1])); return c
@stile
def tecno():
    """Lamine rigide all'indietro, con le punte che si accendono."""
    c = testa(Capo('capelli-tecno'), 64, lambda z: .13 + .05 * z['davanti'] - .03 * z['dietro'], lambda p: indietro(p) + V(0, .15, 0), largo=.036, spess=.0075, alza=(.006, .018), caos=.03, su=.5, peso=.08, rigido=.75, punta=9, punte=('luce', .8)); return c
@stile
def cristalli():
    c = testa(Capo('capelli-cristalli'), 62, lambda z: .07 + .08 * sm(.3, .9, z['y']), lambda p: fuori(p) + V(0, .5, -.3), largo=.03, spess=.018, alza=(.0, .002), caos=.16, su=1.3, peso=0, rigido=.95, punta=5, passi=4); return c

# --- Barbe --------------------------------------------------------------------------------------------------------------------

def guancia(p):
    """Zona della barba piena: mandibola, mento, sotto il mento; libere le labbra."""
    a = np.abs(p[:, 0]); alto = 1.628 + .05 * sm(.035, .07, a); labbra = np.hypot(a / .030, (p[:, 1] - 1.622) / .0155) - 1
    return np.minimum(np.minimum(alto - p[:, 1], p[:, 1] - 1.558), np.minimum(np.minimum(p[:, 2] - .034 - .5 * np.maximum(1.6 - p[:, 1], 0), labbra * .02), .2))
def mento(p): a = np.abs(p[:, 0]); return np.minimum(np.minimum(.026 - a, 1.607 - p[:, 1]), np.minimum(p[:, 1] - 1.562, p[:, 2] - .09))
def labbro(p): a = np.abs(p[:, 0]); return np.minimum(np.minimum(.031 - a, 1.6465 - a * .34 - p[:, 1]), np.minimum(p[:, 1] - (1.6335 - a * .36), p[:, 2] - .11))
GIU = lambda p: V(-p[0] * 2.5, -1, .28)
def barbone(c, quante, lunga, verso=GIU, dove=guancia, **k): return testa(c, quante, lunga, verso, dove=dove, **{**dict(largo=.014, spess=.0045, alza=(.0015, .008), caos=.16, su=.6, peso=.25, rigido=.66), **k})
BAFFI = lambda p: V(np.sign(p[0]) * 1., -.5, -.25)
def baffi_su(c, L=.03, verso=BAFFI, **k): return barbone(c, 34, L, verso, labbro, **{**dict(largo=.009, spess=.004, alza=(.002, .006), caos=.08, su=.35, seme=5), **k})
def barba(f): STILI['barba-' + f.__name__.replace('_', '-')] = f; return f
@barba
def corta(): return baffi_su(barbone(Capo('barba-corta', dentro=.0088), 430, .024, largo=.0085, spess=.0022, alza=(.0008, .0028), su=.22, caos=.14, punta=1.7), .02, spess=.0035)
@barba
def piena(): return baffi_su(barbone(Capo('barba-piena', dentro=.0085), 330, lambda z: .045 + .02 * sm(.04, .0, abs(z['x']))), .034)
@barba
def lunga():
    c = baffi_su(barbone(Capo('barba-lunga'), 170, lambda z: .1 + .09 * sm(.5, .0, abs(z['x'])), lambda p: V(-p[0] * 5, -1, .3), largo=.018, spess=.006, riccio=(.006, 11, .4, .3), passi=14), .05); c.catena('barba', [(0, 1.57, .13), (0, 1.5, .15), (0, 1.42, .16)], dove=lambda P: sm(1.575, 1.53, P[:, 1])); return c
@barba
def vichinga():
    c = baffi_su(barbone(Capo('barba-vichinga'), 170, lambda z: .07 + .05 * sm(.5, .0, abs(z['x'])), lambda p: V(-p[0] * 5, -1, .3), largo=.018, spess=.006), .055)
    treccia(c, [(0, 1.57, .145), (0, 1.53, .165), (0, 1.46, .172), (0, 1.38, .172)], .0125, 24, catena='barba', radice=(0, 1.585, .14)); return c
@barba
def pizzetto(): return baffi_su(barbone(Capo('barba-pizzetto', dentro=.0085), 150, .026, lambda p: V(-p[0] * 8, -1, .35), mento, largo=.011, spess=.0045), .022)
@barba
def punta():
    c = barbone(Capo('barba-punta'), 60, .075, lambda p: V(-p[0] * 14, -1, .3), mento, largo=.013, spess=.006, passi=10); return c
@barba
def baffi(): return baffi_su(Capo('barba-baffi'), .036, spess=.0055, largo=.011)
@barba
def manubrio():
    c = Capo('barba-manubrio'); return baffi_su(c, .062, lambda p: V(np.sign(p[0]) * 1., -.75 + 2.6 * sm(.026, .05, abs(p[0])), -.28), spess=.0055, largo=.011, passi=12, rigido=.6)
@barba
def tricheco(): return baffi_su(Capo('barba-tricheco'), .05, lambda p: V(np.sign(p[0]) * .7, -1, .1), spess=.008, largo=.014)
@barba
def basette(): return barbone(Capo('barba-basette'), 90, .03, dove=lambda p: np.minimum(guancia(p), np.abs(p[:, 0]) - .042), largo=.013, spess=.005)
@barba
def mosca(): return barbone(Capo('barba-mosca'), 26, .02, lambda p: V(-p[0] * 10, -1, .3), lambda p: np.minimum(.009 - np.abs(p[:, 0]), np.minimum(1.609 - p[:, 1], p[:, 1] - 1.594)), largo=.007, spess=.0035)

if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if voglio and '/' in voglio[0]: a, b = map(int, voglio[0].split('/')); voglio = [n for i, n in enumerate(STILI) if i % b == a]
    for n, f in STILI.items():
        if voglio and not any(n == v or v.endswith('*') and n.startswith(v[:-1]) for v in voglio): continue
        c = f(); barbe = n.startswith('barba'); c.salva(con_massa=n != 'afro', massa_da=2 if n == 'treccine' else 0, tri=(9000, 2400, 420, 120) if barbe else (24000, 6000, 1000, 280))
