"""Corpi e rivestimenti non umani di Cinema 3.0 (D-110): massi, macchine, corteccia, cristalli, piume, pelo, foglie.

`corpo-*` sostituisce la pelle dal collo in giù; `sparsi-*` si semina sopra corpo o vestiti.

    blender -b --factory-startup -P scripts/personaggi/natura.py -- [nomi…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stoffa import *
import bmesh, bpy
PEZZI = {}
def pezzo(f): PEZZI[f.__name__.replace('_', '-').strip('-')] = f; return f
DOM = np.argmax(B['pesi'][:NP], 1); NOMI = np.array(B['ossa'])[DOM]; SOTTO = Y < 1.505
TUTTO = ~np.isin(NOMI, ['head']) & SOTTO; MANI = np.isin([n.split('_')[0] for n in NOMI], ['hand', 'index', 'middle', 'ring', 'pinky', 'thumb'])
PIEDI = np.isin([n.split('_')[0] for n in NOMI], ['foot', 'ball'])

# --- Massi e schegge: la pelle divisa in zone, ogni zona un solido --------------------------------------------------------

def gruppo(n):
    k, *r = n.split('_'); return 'busto' if k in ('spine', 'neck', 'pelvis', 'clavicle') else n
def zone(passi, seme=0):
    """Semi sparsi sulla pelle, ognuno col suo raggio; ogni punto va al seme più vicino dello stesso arto."""
    r = np.random.default_rng(seme); g = np.array([gruppo(n) for n in NOMI]); out = np.full(NP, -1); k = 0
    for q in np.unique(g[TUTTO]):
        ids = np.flatnonzero((g == q) & TUTTO); base = passi.get(q.split('_')[0], passi['resto']); sem, rag = [], []
        for i in r.permutation(ids):
            R = base * r.uniform(.72, 1.3)
            if all(np.linalg.norm(PB[i] - PB[j]) > max(R, x) * .92 for j, x in zip(sem, rag)): sem.append(i); rag.append(R)
        d = np.linalg.norm(PB[ids][:, None] - PB[sem][None], axis=-1) / np.array(rag)[None]; out[ids] = d.argmin(1) + k; k += len(sem)
    return out
def solido(P, direzioni=22, r=None, smussa=.006, giri=1):
    """Involucro convesso di pochi punti estremi, con gli spigoli smussati."""
    u = unit(r.normal(size=(direzioni, 3))); q = P[np.unique((P @ u.T).argmax(0))]
    bm = bmesh.new(); [bm.verts.new(p) for p in q]; h = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.dissolve_limit(bm, angle_limit=.16, verts=bm.verts, edges=bm.edges)
    if smussa: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=smussa, segments=giri, profile=.6, affect='EDGES', clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update(); P2 = np.array([v.co[:] for v in bm.verts]); t = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return P2, t
def massi(c, passi, colori=('a', 'a', 'b', 'a', 'c'), gonfio=.014, smussa=.007, direzioni=24, seme=0, rumore=.004, punte=None, smonta=1.05, nascondi=.016):
    """Ogni zona della pelle diventa un masso rigido che segue il suo osso."""
    z = zone(passi, seme); r = np.random.default_rng(seme + 1); parti = {}; cop = np.zeros(NP, bool)
    for k in range(z.max() + 1):
        ids = np.flatnonzero(z == k)
        if len(ids) < 4: continue
        m = PB[ids].mean(0); n = unit(NB[ids].mean(0)); sp = np.linalg.norm(PB[ids] - m, axis=1).max(); g = (gonfio(m, gruppo(NOMI[ids[0]])) if callable(gonfio) else gonfio) * min(1., sp / .05) * r.uniform(.7, 1.35)
        pt = np.concatenate([PB[ids] + NB[ids] * g, PB[ids] - NB[ids] * min(.03, sp * .5)]); pt = (pt - m) * (smonta(gruppo(NOMI[ids[0]])) if callable(smonta) else smonta) + m
        if punte: pt = np.concatenate([pt, [m + unit(n + r.normal(size=3) * .25) * sp * r.uniform(*punte)]])
        P, t = solido(pt, direzioni, r, min(smussa, sp * .16)); P = P + unit(P - m) * (rumore * rumore3(P, 9, k))[:, None]
        W = B['pesi'][ids].mean(0) ** 3; W /= W.sum(); col = colori[int(r.integers(len(colori)))]; parti.setdefault(col, []).append((P, t, W, r.uniform(.82, 1.18)))
        b = PB[ids]; alt = PB[(z != k) & TUTTO & (np.linalg.norm(PB - m, axis=1) < sp * 2.2 + .02)]
        cop[ids] = True if not len(alt) else np.array([np.linalg.norm(alt - p, axis=1).min() for p in b]) > nascondi
    for col, l in parti.items():
        o = np.cumsum([0] + [len(x[0]) for x in l]); P = np.concatenate([x[0] for x in l]); a, w, _ = lega(P); W = np.concatenate([np.tile(x[2], (len(x[0]), 1)) for x in l])
        c.aggiungi(col, P, np.concatenate([x[1] + q for x, q in zip(l, o)]), lega=(a, w, W), tinta=np.concatenate([np.full(len(x[0]), x[3]) for x in l])); c.fino.append(3)
    c.copri(np.where(cop, 1., 0.)); return z
GROSSI = {'busto': .135, 'upperarm': .10, 'lowerarm': .10, 'thigh': .125, 'calf': .11, 'hand': .06, 'foot': .07, 'ball': .06, 'resto': .03}
@pezzo
def corpo_pietre():
    """Un colosso di massi: spalle, collo e braccia sporgono molto più del corpo, le gambe meno."""
    def gonfio(m, dove):
        if dove == 'busto': return .020 + .062 * sm(1.16, 1.42, m[1]) * (1 - sm(1.50, 1.58, m[1]))
        return {'upperarm': .052, 'lowerarm': .046, 'thigh': .034, 'calf': .034, 'hand': .016, 'foot': .018}.get(dove.split('_')[0], .016)
    c = Capo('corpo-pietre'); massi(c, {**GROSSI, 'busto': .15, 'upperarm': .125, 'lowerarm': .115}, gonfio=gonfio, smonta=lambda d: 1.17 if d.split('_')[0] in ('calf', 'foot', 'lowerarm') else 1.07, seme=3); return c
@pezzo
def corpo_ciottoli():
    """Sassi di fiume: più piccoli e più tondi."""
    c = Capo('corpo-ciottoli'); massi(c, {**GROSSI, 'busto': .10, 'thigh': .095, 'calf': .085, 'upperarm': .08, 'lowerarm': .078}, gonfio=.020, smussa=.016, direzioni=70, seme=5, colori=('a', 'b', 'a', 'c')); return c
@pezzo
def corpo_blocchi():
    """Conci squadrati, come un muro di galleria."""
    c = Capo('corpo-blocchi'); massi(c, {**GROSSI, 'busto': .16, 'thigh': .15, 'calf': .135}, gonfio=.030, smussa=.005, direzioni=13, seme=9, colori=('a', 'b')); return c
@pezzo
def corpo_cristalli(): c = Capo('corpo-cristalli'); massi(c, {**GROSSI, 'busto': .115}, gonfio=.012, smussa=.0016, direzioni=15, seme=7, rumore=0, punte=(.75, 1.25), colori=('a', 'b', 'a', 'c')); return c

# --- Macchina ---------------------------------------------------------------------------------------------------------------------

def lungo(a, b, f, su=(0, 0, 1)):
    """Volume disegnato lungo un arto: y da 0 (a) a 1 (b) in frazione, x e z in metri."""
    a, b = V(*a), V(*b); y = unit(b - a); L = np.linalg.norm(b - a); x = unit(np.cross(y, V(*su))); z = np.cross(x, y); R = np.stack([x, y, z], 1); return lambda p: f((p - a) @ R, L)
def cassa(w0, w1, d0, d1, da=0., a=1., tondo=.012, fuori=0.):
    """Cassa che si allarga o si stringe lungo l'arto."""
    def f(q, L):
        t = np.clip(q[..., 1] / L, 0, 1); w, d = w0 + (w1 - w0) * t - tondo, d0 + (d1 - d0) * t - tondo; e = np.stack([np.abs(q[..., 0]) - w, np.abs(q[..., 1] - L * (da + a) / 2) - L * (a - da) / 2 + tondo, np.abs(q[..., 2] - fuori) - d], -1); return (lung(np.maximum(e, 0)) + np.minimum(e.max(-1), 0) - tondo) * .93
    return f
@pezzo
def corpo_macchina():
    """Corpo di robot da lavoro: casse di lamiera, soffietti, snodi, pistoni, mani a segmenti."""
    c = Capo('corpo-macchina'); v = lambda col, f, lo, hi, osso, p=.0065, fino=3: c.volume(col, f, lo, hi, p, osso=osso, fino=fino)
    petto = unisci(scatola((0, 1.345, .012), (.178, .105, .112), .035), scatola((0, 1.43, -.002), (.13, .05, .085), .03), k=.02); inc = togli(petto, scatola((0, 1.355, .135), (.105, .062, .022), .008), *[scatola((0, 1.258 + i * .0, .1), (.15, .0035, .05), .001) for i in (0,)], due_(scatola((.172, 1.34, .01), (.02, .05, .05), .006)), k=.003)
    v('a', inc, (-.2, 1.2, -.14), (.2, 1.5, .15), 'spine_03'); v('b', togli(scatola((0, 1.355, .113), (.099, .056, .008), .006), *[scatola((0, 1.325 + i * .0135, .123), (.07, .0035, .006), .001) for i in range(3)], k=.002), (-.11, 1.28, .09), (.11, 1.42, .13), 'spine_03', .0045); v('scuro', due_(scatola((.168, 1.34, .01), (.012, .046, .046), .005)), (-.19, 1.28, -.05), (.19, 1.4, .07), 'spine_03', .006, 2)
    v('luce', cilindro((.05, 1.385, .118), (.05, 1.385, .1275), .0155, .0155, .003), (.02, 1.35, .1), (.08, 1.42, .135), 'spine_03', .004); v('metallo', unisci(toro((.05, 1.385, .123), .0185, .0042, (0, 0, 1)), *[sfera((x, y, .123), .0045) for x in (-.088, .088) for y in (1.31, 1.40)], cilindro((-.05, 1.385, .118), (-.05, 1.385, .128), .014, .014, .003), k=0), (-.11, 1.28, .1), (.11, 1.42, .14), 'spine_03', .0042, 2)
    v('scuro', unisci(cilindro((0, 1.43, -.006), (0, 1.52, -.006), .062, .058, .006), *[toro((0, 1.475 + i * .016, -.006), .060, .0075) for i in range(3)], k=.003), (-.09, 1.42, -.09), (.09, 1.54, .08), 'neck_01', .006)
    for i, (y, o) in enumerate([(1.235, 'spine_03'), (1.205, 'spine_02'), (1.175, 'spine_02'), (1.145, 'spine_02'), (1.115, 'spine_01'), (1.085, 'spine_01'), (1.055, 'spine_01'), (1.025, 'pelvis')]): v('scuro', lambda p, y=y: lung(np.stack([np.maximum(lung(p[..., [0, 2]] / V(1.18, 1) - V(0, .004)) - .084 - .012 * abs(i - 3.5) / 3.5, 0), (p[..., 1] - y) * .9], -1)) - .0165, (-.15, y - .03, -.13), (.15, y + .03, .13), o, .0075)
    v('a', togli(unisci(scatola((0, .955, .004), (.135, .055, .098), .025), scatola((0, .885, .006), (.05, .06, .075), .022), k=.02), scatola((0, .955, .105), (.05, .03, .01), .004), k=.003), (-.16, .80, -.12), (.16, 1.03, .13), 'pelvis'); v('b', scatola((0, .955, .097), (.045, .025, .007), .004), (-.06, .92, .08), (.06, .99, .115), 'pelvis', .005)
    for s, l in ((1, 'l'), (-1, 'r')):
        j = lambda n: V(*J[f'{n}_{l}']); S, G, M = j('upperarm'), j('lowerarm'), j('hand'); A, K, C_ = j('thigh'), j('calf'), j('foot'); box = lambda *q, r=.1: (np.min(q, 0) - r, np.max(q, 0) + r)
        v('metallo', unisci(sfera(S, .058), capsula(S, S + V(-s * .07, .0, -.004), .035), k=.01), *box(S, r=.1), f'upperarm_{l}', .0065); d = unit(G - S)
        spall = interseca(gonfia(lungo(S - d * .065, S + d * .10, cassa(.078, .066, .078, .064, tondo=.03), (0, 0, 1)), .004), lambda p: -(lung(p - S) - .060), k=.006); v('a', spall, *box(S, r=.17), f'upperarm_{l}', .0068); v('b', lungo(S - d * .005, S + d * .075, lambda q, L: np.maximum(np.abs(lung(q[..., [0, 2]] / V(1, 1)) - .084) - .004, np.abs(q[..., 1] - L / 2) - .012)), *box(S + d * .03, r=.11), f'upperarm_{l}', .0055, 2)
        v('scuro', lungo(S, G, lambda q, L: np.maximum(lung(q[..., [0, 2]]) - .034 - .004 * np.cos(q[..., 1] * 260), np.abs(q[..., 1] - L * .58) - L * .36)), *box(S, G, r=.07), f'upperarm_{l}', .0058); v('metallo', unisci(lungo(S + d * .09 + V(0, 0, -.045), G + V(0, 0, -.03), lambda q, L: np.maximum(lung(q[..., [0, 2]]) - np.where(q[..., 1] < L * .5, .0125, .0075), np.abs(q[..., 1] - L * .5) - L * .46)), cilindro(G - unit(np.cross(d, M - G)) * .052, G + unit(np.cross(d, M - G)) * .052, .040, .040, .006), k=.003), *box(S + d * .09, G, r=.08), f'upperarm_{l}', .0058)
        e = unit(M - G); av = togli(lungo(G + e * .03, M - e * .025, cassa(.046, .060, .046, .056, tondo=.016)), lungo(G, M, lambda q, L: np.minimum(np.abs(q[..., 1] - L * .36), np.abs(q[..., 1] - L * .80)) - .0024 + np.maximum(.045 - lung(q[..., [0, 2]]), 0)), k=.002); v('a', av, *box(G, M, r=.09), f'lowerarm_{l}', .0062); v('scuro', lungo(M - e * .035, M + e * .022, lambda q, L: np.maximum(lung(q[..., [0, 2]]) - .034 - .004 * np.cos(q[..., 1] * 420), np.abs(q[..., 1] - L / 2) - L / 2)), *box(M, r=.07), f'lowerarm_{l}', .005)
        nocche = np.mean([J[f'{f}_01_{l}'] for f in ('index', 'middle', 'ring', 'pinky')], 0); lato = unit(V(*J[f'pinky_01_{l}']) - V(*J[f'index_01_{l}'])); v('b', lungo(M + unit(nocche - M) * .012, nocche - unit(nocche - M) * .004, cassa(.019, .019, .034, .046, tondo=.008), lato), *box(M, nocche, r=.07), f'hand_{l}', .0052)
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            q = [V(*J[f'{f}_0{i}_{l}']) for i in (1, 2, 3)]; q.append(q[2] + unit(q[2] - q[1]) * .030); R = .0118 if f != 'pinky' else .0100
            for i in range(3): v('a' if i else 'scuro', lungo(q[i], q[i + 1], cassa(R, R * .94, R, R * .94, .12, .97, .0045)), *box(q[i], q[i + 1], r=.022), f'{f}_0{i + 1}_{l}', .0038, 2); v('scuro', sfera(q[i], R * .92), *box(q[i], r=.018), f'{f}_0{i + 1}_{l}', .0038, 1)
        v('metallo', unisci(sfera(A + V(s * .008, -.01, 0), .066), k=0), *box(A, r=.1), f'thigh_{l}', .0068); g = unit(K - A); cos_ = togli(lungo(A + g * .05, K - g * .045, cassa(.072, .058, .078, .062, tondo=.022)), lungo(A, K, lambda q, L: np.abs(q[..., 1] - L * .62) - .0026 + np.maximum(.05 - lung(q[..., [0, 2]]), 0)), k=.002); v('a', cos_, *box(A, K, r=.11), f'thigh_{l}'); v('b', lungo(A + g * .10 + V(0, 0, .066), K - g * .17 + V(0, 0, .060), cassa(.036, .030, .012, .012, tondo=.006)), *box(A, K, r=.11), f'thigh_{l}', .0058, 2)
        v('metallo', cilindro(K - V(.064, 0, 0), K + V(.064, 0, 0), .047, .047, .008), *box(K, r=.09), f'calf_{l}', .0062); v('a', scatola(K + V(0, .008, .052), (.040, .046, .016), .014), *box(K, r=.10), f'calf_{l}', .006); h = unit(C_ - K)
        v('a', togli(lungo(K + h * .05, C_ - h * .07, cassa(.058, .078, .060, .082, tondo=.02)), lungo(K, C_, lambda q, L: np.minimum(np.abs(q[..., 1] - L * .26), np.abs(q[..., 1] - L * .74)) - .0026 + np.maximum(.05 - lung(q[..., [0, 2]]), 0)), k=.002), *box(K, C_, r=.12), f'calf_{l}'); v('scuro', lungo(K, C_, lambda q, L: np.maximum(lung(q[..., [0, 2]]) - .036 - .004 * np.cos(q[..., 1] * 260), np.abs(q[..., 1] - L * .55) - L * .48)), *box(K, C_, r=.07), f'calf_{l}', .006, 2)
        for dx in (-.038, .038): v('metallo', lungo(K + V(dx, -.02, -.062), C_ + V(dx * .9, .03, -.055), lambda q, L: np.maximum(lung(q[..., [0, 2]]) - np.where(q[..., 1] < L * .45, .008, .0135), np.abs(q[..., 1] - L * .5) - L * .5)), *box(K, C_, r=.10), f'calf_{l}', .0055, 2)
        T = V(*J[f'alluce_{l}']); pie = unit((T - C_) * V(1, 0, 1)); Q = V(C_[0], .036, C_[2]); gp = lambda f: f; v('a', unisci(lungo(Q - pie * .085, Q + pie * .135, cassa(.056, .064, .036, .030, tondo=.016, fuori=0), (0, 1, 0)), sfera(C_ + V(0, .0, 0), .052), k=.016), *box(Q, T, r=.12), f'foot_{l}'); v('b', lungo(Q + pie * .140, Q + pie * .215, cassa(.064, .052, .030, .020, tondo=.014, fuori=-.006), (0, 1, 0)), *box(Q + pie * .17, r=.11), f'ball_{l}', .006); v('scuro', lungo(Q - pie * .09 - V(0, .032, 0), Q + pie * .215 - V(0, .032, 0), cassa(.061, .060, .007, .007, tondo=.004), (0, 1, 0)), *box(Q, T, r=.14), f'foot_{l}', .006, 2)
    c.copri(np.where(TUTTO | (Y < 1.53), 1., 0.)); return c
def due_(f): return doppio(f)

# --- Legno, sciame, palla -------------------------------------------------------------------------------------------------------

def rami(c, colore, partenze, r, lung_=.16, raggio=.010, forcelle=2, su=.5, passo=.0048, fino=2):
    """Rametti che nascono dai punti dati (punto, direzione) e si dividono."""
    for p, d in partenze:
        fs, tip = [], []
        def cresci(p, d, L, R, k):
            q = [p]; x = d
            for _ in range(4): x = unit(x + r.normal(size=3) * .28 + V(0, su * .2, 0)); q.append(q[-1] + x * L / 4)
            fs.append(tubo(curva(q, 4), interpola([R, R * .8, R * .45], 17))); tip.append(q[-1])
            if k:
                for _ in range(2): i = int(r.integers(2, 4)); cresci(q[i], unit(x + r.normal(size=3) * .75), L * r.uniform(.5, .75), R * .6, k - 1)
        cresci(V(*p), unit(V(*d)), lung_ * r.uniform(.8, 1.2), raggio, forcelle); T = np.array(tip); lo, hi = np.minimum(T.min(0), p) - lung_ * .45, np.maximum(T.max(0), p) + lung_ * .45; P, t = superficie(unisci(*fs, k=.004), lo, hi, passo); a, w, W = lega(np.tile(V(*p), (1, 1))); c.aggiungi(colore, P, t, lega=(np.repeat(a, len(P), 0), np.repeat(w, len(P), 0), np.repeat(W, len(P), 0)), tinta=.95); c.fino.append(fino)
@pezzo
def corpo_corteccia():
    """Corpo di legno: fusti intrecciati lungo i muscoli, nodi, radici ai piedi, dita come rami."""
    c = Capo('corpo-corteccia'); p = dal_corpo(1.50 - Y + .012 * rumore3(PB, 9, 2)).dividi(1); x, y, z = p.base.T; b, s = p.c['brac'], p.c['sul']; r = rumore3(p.base, 3.2, 4)
    lungo_ = np.where(s > .5, b * 1.2, y); intorno = np.where(s > .5, np.arctan2(z - .05, y - (1.43 - b * .9)) * .055, np.where(y < .88, np.arctan2(np.abs(x) - .12, z - .02) * .09, np.arctan2(x, z) * .16)); vena = np.abs(np.sin((intorno + .014 * np.sin(lungo_ * 13 + r * 3) + r * .012) * 98)); mani = np.clip(1 - sm(.50, .56, b) * s, 0, 1)
    nodo = np.zeros(len(x)); q = np.random.default_rng(3)
    for i in q.permutation(np.flatnonzero(TUTTO & ~MANI & ~PIEDI))[:16]: d = np.linalg.norm(p.base - PB[i], axis=1); R = q.uniform(.02, .04); nodo += np.exp(-(d / R) ** 2) * .013 - np.exp(-(d / (R * .38)) ** 2) * .017
    p.sposta(.006 + (.021 * vena ** .6 - .005) * (.25 + .75 * mani) + .012 * r * mani + nodo * mani)
    p.metti(c, 'a', 3, tinta=.72 + .42 * vena ** .5); c.copri(1.49 - Y, .0); r2 = np.random.default_rng(8); near = lambda P: [(PB[i] - NB[i] * .004, NB[i]) for i in [np.linalg.norm(PB - V(*q), axis=1).argmin() for q in P]]
    rami(c, 'b', [(a, unit(n + V(0, .9, -.35))) for a, n in near([(.17, 1.49, -.02), (-.18, 1.48, -.03), (.06, 1.44, -.12), (-.07, 1.40, -.13)])], r2, .24, .0135); rami(c, 'b', [(a, unit(n * .8 + V(0, .5, -.5))) for a, n in near([(.34, 1.27, -.01), (-.36, 1.25, -.01), (-.43, 1.17, .07)])], r2, .11, .008, 1)
    for s_ in (1, -1):
        o = V(s_ * .195, .03, .05); fs = [tubo(curva([o + V(0, .03, 0), o + V(math.sin(a) * .07, .012, math.cos(a) * .07), o + V(math.sin(a + .2) * .15, -.008, math.cos(a + .2) * .15), o + V(math.sin(a) * .20, -.022, math.cos(a) * .20)], 5), interpola([.030, .024, .015, .004], 16)) for a in (-.9, -.35, .15, .7, 1.5, 2.7, -2.0)]; c.volume('a', unisci(*fs, k=.012), o - V(.24, .05, .24), o + V(.24, .08, .24), .0068, osso=f"foot_{'l' if s_ > 0 else 'r'}")
    return c
@pezzo
def corpo_sciame():
    """Nuvola fitta di scaglie in tre colori intorno a una sagoma."""
    c = Capo('corpo-sciame'); r = np.random.default_rng(6); ids = np.repeat(np.flatnonzero(TUTTO & ~MANI & ~PIEDI), 2); P = PB[ids] + NB[ids] * r.uniform(-.005, .035, len(ids))[:, None]; n = unit(NB[ids] + r.normal(size=(len(ids), 3)) * .9)
    for col, q in (('a', 1500), ('b', 1000), ('c', 600)): ciuffi(c, col, P, n, q, (.045, .085), .040, r, giu=.1, spess=.35, curva_=.4, K=3, punta=2, sparso=.9, fino=3)
    return c
@pezzo
def corpo_palla():
    """Corpo imbottito a spicchi, come un pallone o una tenda, con le cuciture."""
    c = Capo('corpo-palla'); C = V(0, 1.16, .025); R = V(.262, .315, .232); k = 12
    def f(p): q = (p - C) / R; l = lung(q); a = np.arctan2(q[..., 0], q[..., 2]); return (l - 1 - .035 * np.abs(np.cos(a * k / 2)) * np.clip(1 - np.abs(q[..., 1]), 0, 1) ** .5) * .22
    P, t = superficie(f, C - R * 1.15, C + R * 1.15, .0125); a = np.arctan2(P[t].mean(1)[:, 0], P[t].mean(1)[:, 2] - .025); tc = np.where((np.floor((a / (2 * math.pi) + .5) * k).astype(int) % 2) == 0, COLORI.index('a'), COLORI.index('b')); q, w, _ = lega(P); y = P[:, 1]; W = np.zeros((len(P), len(OSSA))); h = sm(1.0, 1.12, y); g = sm(1.16, 1.30, y); W[:, io('pelvis')] = 1 - h; W[:, io('spine_02')] = h * (1 - g); W[:, io('spine_03')] = h * g
    c.aggiungi('a', P, t, tricol=tc, lega=(q, w, W)); c.fino.append(3); c.volume('scuro', lambda p: np.maximum(np.abs(f(p)) - .0055, np.abs(np.sin(np.arctan2(p[..., 0], p[..., 2] - .025) * k / 2)) * lung(p[..., [0, 2]] - V(0, .025)) / k * 2 - .0078), C - R * 1.15, C + R * 1.15, .0075, fino=2); c.volume('c', lambda p: np.hypot((lung((p[..., [0, 2]] - V(0, .025)) / V(.265, .236)) - 1) * .24, p[..., 1] - 1.155) - .0125, (-.3, 1.12, -.25), (.3, 1.19, .3), .008, fino=3)
    c.copri(np.where((sul < .05) & (Y > .96) & (Y < 1.40) & (ax < .2), 1., 0.)); return c

# --- Semine ------------------------------------------------------------------------------------------------------------------------

SU = NB[:, 1] > .25
ALTO = (Y > 1.28) & TUTTO & ~MANI
SPALLE = (Y > 1.36) & (ax > .07) & (brac < .16) & SOTTO & (NB[:, 1] > -.1)
AVAMB = (sul > .6) & (brac > .30) & (brac < .50)
def semina(c, colore, modello, dove, quanti, scala_, r, fino=2, affonda=.0, sparso=.25, distanza=0., torce=True, su=0.):
    """Copie di un oggettino (punti e triangoli, y in alto) sulla pelle."""
    P0, t0 = modello; ids = r.permutation(np.flatnonzero(dove)); scelti = []
    for i in ids:
        if len(scelti) >= quanti: break
        if distanza and scelti and np.linalg.norm(PB[scelti] - PB[i], axis=1).min() < distanza: continue
        scelti.append(i)
    PP, TT, BB, TI, o = [], [], [], [], 0
    for i in scelti:
        y = unit(NB[i] + r.normal(size=3) * sparso + V(0, su, 0)); x = unit(np.cross(y, r.normal(size=3) if torce else V(0, 0, 1))); z = np.cross(x, y); k = r.uniform(*scala_); Q = PB[i] - NB[i] * affonda + (P0 * k) @ np.stack([x, y, z]); PP.append(Q); TT.append(t0 + o); BB.append(np.tile(PB[i], (len(Q), 1))); TI.append(np.full(len(Q), r.uniform(.8, 1.2))); o += len(Q)
    if PP: c.aggiungi(colore, np.concatenate(PP), np.concatenate(TT), lega=lega(np.concatenate(BB)), tinta=np.concatenate(TI)); c.fino.append(fino)
    return scelti
mod = lambda f, r, p: superficie(f, (-r, -r, -r), (r, r, r), p)
def scheggia(r, n=7): P = np.concatenate([unit(r.normal(size=(n, 3))) * V(.32, .2, .32), [[.05, 1., .02]], [[.22 * math.cos(a), .62, .22 * math.sin(a)] for a in np.linspace(0, 5, 5)]]); return solido(P, 40, r, .02)
@pezzo
def sparsi_piume():
    c = Capo('sparsi-piume'); r = np.random.default_rng(1); m = TUTTO & ~MANI & ~PIEDI; L = lambda a, b: (a, b)
    ciuffi(c, 'a', PB[m & (Y > .5)], NB[m & (Y > .5)], 760, (.065, .11), .056, r, giu=1.1, spess=.2, curva_=.5, K=4, punta=3.5, sparso=.16); ciuffi(c, 'b', PB[m], NB[m], 300, (.055, .09), .048, r, giu=1.1, spess=.2, curva_=.5, K=4, punta=3.5, sparso=.2); g = m & (sul > .5) & (Z < .12); ciuffi(c, 'a', PB[g], NB[g], 110, (.11, .18), .055, r, giu=1.3, spess=.14, curva_=.4, K=5, punta=4, sparso=.15, fino=3); return c
@pezzo
def sparsi_pelo():
    c = Capo('sparsi-pelo'); r = np.random.default_rng(2); m = TUTTO & ~MANI & ~PIEDI; ciuffi(c, 'a', PB[m], NB[m], 900, (.035, .07), .020, r, giu=1.0, spess=.45, curva_=.8, K=4, punta=2, sparso=.25); ciuffi(c, 'b', PB[m & (Y > 1.1)], NB[m & (Y > 1.1)], 220, (.045, .08), .022, r, giu=.9, spess=.45, curva_=.8, K=4, punta=2, sparso=.3); return c
@pezzo
def sparsi_foglie():
    c = Capo('sparsi-foglie'); r = np.random.default_rng(3); m = SPALLE | (ALTO & (Z < 0) & (sul < .5)) | AVAMB; ciuffi(c, 'a', PB[m], NB[m], 150, (.06, .11), .046, r, giu=.1, spess=.13, curva_=.6, K=6, punta=3, sparso=.7); ciuffi(c, 'b', PB[m], NB[m], 90, (.05, .09), .040, r, giu=.0, spess=.13, curva_=.6, K=6, punta=3, sparso=.8); return c
@pezzo
def sparsi_muschio():
    """Cuscini di muschio su spalle, schiena e avambracci."""
    c = Capo('sparsi-muschio'); f = NB[:, 1] * .05 - .018 + .045 * rumore3(PB, 5, 3) + .035 * ((Y > 1.33) & (ax > .05)) - .05 * (Y < .9) - .04 * ((Z > .05) & (ax < .12)) - .2 * ~TUTTO - .2 * MANI; p = dal_corpo(f).dividi(1); h = sm(0, .02, p.c['f']); p.sposta(.004 + h * (.016 + .006 * rumore3(p.base, 40, 5) + .007 * rumore3(p.base, 18, 6))); p.metti(c, 'a', 3, tinta=.8 + .35 * h); r = np.random.default_rng(4); m = f > .012; ciuffi(c, 'b', PB[m] + NB[m] * .016, NB[m], 190, (.012, .026), .007, r, giu=-.2, spess=.5, curva_=.3, K=3, punta=2, sparso=.6, fino=1); return c
@pezzo
def sparsi_funghi():
    c = Capo('sparsi-funghi'); r = np.random.default_rng(5); cap = mod(profilo((0, 0, 0), [(.0, 1.), (.26, .97), (.46, .80), (.52, .62), (.46, .58), (.0, .66)]), 1.1, .07); gam = mod(capsula((0, -.05, 0), (.03, .68, 0), .13, .09), 1.1, .07); m = SPALLE | (ALTO & (Z < -.02) & (sul < .5)) | (AVAMB & (NB[:, 2] < .3)); stato = r.bit_generator.state; semina(c, 'a', cap, m, 34, (.035, .085), r, distanza=.035, su=1., fino=3); r.bit_generator.state = stato; semina(c, 'b', gam, m, 34, (.035, .085), r, distanza=.035, su=1.); return c
@pezzo
def sparsi_sassi(): c = Capo('sparsi-sassi'); r = np.random.default_rng(6); [semina(c, k, solido(unit(r.normal(size=(40, 3))) * V(1, .7, .85), 26, r, .1), SPALLE | AVAMB | (ALTO & (Z < 0)), q, (.018, .042), r, distanza=.045, affonda=.004, fino=3) for k, q in (('a', 16), ('b', 12), ('a', 10))]; return c
@pezzo
def sparsi_cristalli():
    """Grappoli di cristalli su spalle, schiena e avambracci."""
    c = Capo('sparsi-cristalli'); r = np.random.default_rng(7); dorso = (Y > 1.15) & (Y < 1.48) & (Z < -.03) & (sul < .3); [semina(c, k, scheggia(r), m, q, l, r, distanza=.018, affonda=.012, sparso=s, su=su, fino=3) for k, m, q, l, s, su in (('a', SPALLE & SU, 12, (.08, .17), .35, .6), ('b', SPALLE & SU, 9, (.05, .12), .5, .5), ('a', AVAMB & (NB[:, 2] < .4), 8, (.04, .09), .3, .2), ('b', dorso, 8, (.06, .13), .35, .7), ('a', dorso, 6, (.05, .10), .4, .6))]; return c
@pezzo
def sparsi_spine(): c = Capo('sparsi-spine'); r = np.random.default_rng(8); s = mod(tubo(curva([(0, -.1, 0), (0, .4, .03), (.0, 1., .18)], 4), interpola([.17, .11, .012], 9)), 1.15, .055); [semina(c, 'a', s, m, q, l, r, distanza=.03, affonda=.004, sparso=.15, su=.25, fino=3) for m, q, l in ((SPALLE, 20, (.045, .09)), (AVAMB & (NB[:, 2] < .5), 18, (.03, .055)), ((Z < -.04) & (Y > 1.05) & (Y < 1.48) & (ax < .05), 9, (.06, .10)), ((Y < .5) & (Y > .2) & (NB[:, 2] > .2), 12, (.025, .04)))]; return c
@pezzo
def sparsi_scaglie():
    """Scaglie sovrapposte su spalle, petto, braccia e cosce."""
    c = Capo('sparsi-scaglie'); r = np.random.default_rng(9); m = TUTTO & ~MANI & ~PIEDI & ~((ax < .07) & (Z > .05) & (Y > .9) & (Y < 1.3)); ciuffi(c, 'a', PB[m], NB[m], 700, (.040, .058), .044, r, giu=1.5, spess=.22, curva_=.1, K=4, punta=5, sparso=.05); ciuffi(c, 'b', PB[m & (Y > 1.2)], NB[m & (Y > 1.2)], 120, (.045, .062), .046, r, giu=1.4, spess=.22, curva_=.1, K=4, punta=5, sparso=.05); return c
@pezzo
def sparsi_corallo(): c = Capo('sparsi-corallo'); r = np.random.default_rng(10); ids = r.permutation(np.flatnonzero(SPALLE | (ALTO & (Z < -.03) & (sul < .3)))); sc = []; [sc.append(i) for i in ids if len(sc) < 9 and (not sc or np.linalg.norm(PB[sc] - PB[i], axis=1).min() > .06)]; rami(c, 'a', [(PB[i] - NB[i] * .004, unit(NB[i] + V(0, .8, 0))) for i in sc[:5]], r, .13, .013, 2, 1., .0055, 3); rami(c, 'b', [(PB[i] - NB[i] * .004, unit(NB[i] + V(0, .8, 0))) for i in sc[5:]], r, .09, .010, 2, 1., .005, 3); semina(c, 'b', mod(togli(profilo((0, 0, 0), [(.0, .5), (.28, .5), (.5, 0.), (.0, -.1)]), sfera((0, .55, 0), .2)), .8, .07), SPALLE | AVAMB, 26, (.014, .030), r, distanza=.02, fino=2); return c
@pezzo
def sparsi_gocce():
    """Gocce e colature che scendono da spalle, petto e braccia."""
    c = Capo('sparsi-gocce'); r = np.random.default_rng(11); m = np.flatnonzero((SPALLE | AVAMB | ((Y > 1.1) & (Y < 1.42) & (np.abs(NB[:, 1]) < .6))) & TUTTO); fs = []; PP, TT, BB, o = [], [], [], 0; M = CORPO
    for i in r.permutation(m)[:46]:
        L = r.uniform(.05, .15); q = [PB[i] + V(0, .012, 0)]
        for k in np.linspace(0, 1, 7)[1:]: h = M.find_nearest(Vector(PB[i] - V(0, k * L, 0) + NB[i] * .01)); q.append(np.array(h[0]) + np.array(h[1]) * .003)
        R = r.uniform(.004, .0075); q = np.array(q); P, t = superficie(tubo(q, [R, R * 1.05, R * .8, R * .7, R * .75, R * 1.1, R * 1.5]), q.min(0) - .016, q.max(0) + .016, .0042); PP.append(P); TT.append(t + o); BB.append(P); o += len(P)
    c.aggiungi('a', np.concatenate(PP), np.concatenate(TT)); c.fino.append(2); return c
@pezzo
def sparsi_bulloni(): c = Capo('sparsi-bulloni'); r = np.random.default_rng(12); e = cilindro((0, -.3, 0), (0, .55, 0), .62, .58, .08); semina(c, 'a', mod(unisci(interseca(cilindro((0, -.3, 0), (0, .45, 0), .8, .8, .05), lambda p: np.maximum.reduce([np.abs(p[..., 0] * math.cos(a) + p[..., 2] * math.sin(a)) - .62 for a in (0, math.pi / 3, 2 * math.pi / 3)])), cilindro((0, 0, 0), (0, .8, 0), .30, .27, .06), k=.02), 1.1, .075), (SPALLE | AVAMB | ((Y > 1.15) & (Y < 1.45) & (sul < .3)) | ((Y < .85) & (Y > .2))) & TUTTO, 46, (.011, .017), r, distanza=.055, sparso=.03, fino=2); return c
@pezzo
def sparsi_punti():
    """Lumini tondi sparsi sulla pelle."""
    c = Capo('sparsi-punti'); r = np.random.default_rng(13); semina(c, 'a', mod(ellisse((0, 0, 0), (.5, .3, .5)), .6, .12), TUTTO, 90, (.010, .024), r, distanza=.028, sparso=0, fino=2); return c
def avvolge(centro, raggio, lungo__, giri, n=60, fase=0., su=None, fuori=.006):
    """Spirale intorno a un tratto (da, a), appoggiata sulla pelle."""
    a, b = V(*centro), V(*lungo__); d = unit(b - a); x = unit(np.cross(d, V(0, 0, 1))); y = np.cross(d, x); t = np.linspace(0, 1, n); A = fase + t * giri * 2 * math.pi; q = a + np.outer(t, b - a) + np.outer(np.cos(A), x) * raggio + np.outer(np.sin(A), y) * raggio; return sulla(CORPO, q, fuori)
def corda(c, colore, q, r0, fino=3, passo=.0055, fine=.35): q = liscia_linea(q); P, t = superficie(tubo(q, interpola([r0 * fine, r0, r0, r0 * fine], len(q))), q.min(0) - .02, q.max(0) + .02, passo); c.aggiungi(colore, P, t); c.fino.append(fino)
def liscia_linea(q, giri=3):
    q = np.array(q, float)
    for _ in range(giri): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return q
FIANCHI = [((.11, .86, .01), .11, (.15, .24, .04), 2.6), ((-.11, .86, .01), .11, (-.17, .10, .03), 3.)]
@pezzo
def sparsi_viticci():
    """Rampicanti attorcigliati a busto, braccia e una gamba, con le foglie."""
    c = Capo('sparsi-viticci'); r = np.random.default_rng(14); linee = [avvolge((0, 1.0, .01), .2, (0, 1.42, .0), 1.6, 90, .4, fuori=.005)] + [avvolge(J[f'upperarm_{l}'], .07, J[f'hand_{l}'], 3.2, 90, f, fuori=.005) for l, f in (('l', 0.), ('r', 2.))] + [avvolge(*FIANCHI[0][:1], *FIANCHI[0][1:], 80)]
    for i, q in enumerate(linee): corda(c, 'a', q, .0095 if i else .011)
    Q = np.concatenate(linee); k = r.permutation(len(Q))[:90]; n = np.array([np.array(CORPO.find_nearest(Vector(Q[i]))[1]) for i in k]); ciuffi(c, 'b', Q[k], n, 90, (.035, .065), .032, r, giu=-.1, spess=.14, curva_=.5, K=5, punta=3, sparso=.7); return c
@pezzo
def sparsi_cavi():
    """Cavi elastici dal petto alle braccia e dalla schiena ai fianchi."""
    c = Capo('sparsi-cavi'); g = lambda *p: sulla(CORPO, curva([V(*q) for q in p], 10), .0085)
    for s in (1, -1):
        for d in (0, .022): corda(c, 'a', g((s * (.07 + d), 1.33 - d, .13), (s * (.13 + d), 1.42, .09), (s * .20, 1.46 - d, .03), (s * .27, 1.36 - d, -.0), (s * (.36 + d * .5), 1.25, .0)), .0085, fine=.9); corda(c, 'b', g((s * (.04 + d), 1.36, -.13), (s * (.07 + d), 1.22, -.12), (s * (.11 + d), 1.08, -.07), (s * (.15 + d * .4), .98, .03), (s * .13, .93, .10)), .0078, fine=.9)
    return c
@pezzo
def sparsi_fiori():
    c = Capo('sparsi-fiori'); r = np.random.default_rng(15); pet = []; o = 0
    for a in np.arange(5) * 2 * math.pi / 5: d = V(math.cos(a), .35, math.sin(a)); P, t = superficie(gira(ellisse((.55, .18, 0), (.46, .07, .34)), 0, -a, .25), (-1.1, -.4, -1.1), (1.1, .9, 1.1), .11); pet.append((P, t + o)); o += len(P)
    petali = np.concatenate([p for p, _ in pet]), np.concatenate([t for _, t in pet]); st = r.bit_generator.state; m = SPALLE | (ALTO & (Z < .0)) | AVAMB; semina(c, 'a', petali, m, 30, (.018, .032), r, distanza=.035, fino=2); r.bit_generator.state = st; semina(c, 'b', mod(ellisse((0, .22, 0), (.24, .16, .24)), .5, .09), m, 30, (.018, .032), r, distanza=.035, fino=2); ciuffi(c, 'c', PB[m], NB[m], 60, (.03, .05), .026, r, giu=0, spess=.14, K=5, punta=3, sparso=.8); return c
@pezzo
def sparsi_ghiaccio():
    """Ghiaccioli che pendono e punte che salgono."""
    c = Capo('sparsi-ghiaccio'); r = np.random.default_rng(16); semina(c, 'a', scheggia(r), SPALLE & SU, 20, (.06, .13), r, distanza=.02, affonda=.01, sparso=.4, su=.5, fino=3); g = mod(tubo([(0, .1, 0), (0, -.4, 0), (.02, -1., 0)], [.14, .09, .01]), 1.1, .055); ids = (AVAMB | ((sul > .5) & (brac < .3))) & (NB[:, 1] < -.2); semina_giu(c, 'b', g, ids, 24, (.04, .09), r); return c
def semina_giu(c, col, modello, dove, quanti, sc, r):
    ids = r.permutation(np.flatnonzero(dove))[:quanti]; PP, TT, BB, o = [], [], [], 0
    for i in ids: Q = PB[i] + modello[0] * r.uniform(*sc); PP.append(Q); TT.append(modello[1] + o); BB.append(np.tile(PB[i], (len(Q), 1))); o += len(Q)
    c.aggiungi(col, np.concatenate(PP), np.concatenate(TT), lega=lega(np.concatenate(BB))); c.fino.append(2)
@pezzo
def sparsi_placche():
    """Placche dure staccate: petto, spalle, avambracci, cosce, stinchi."""
    c = Capo('sparsi-placche'); m = [(.085, 1.36, .15), (.19, 1.45, .03), (.27, 1.35, .01), (.07, 1.18, .13), (.43, 1.18, .09), (.15, .78, .10), (.15, .62, .09), (.16, .36, .09), (.10, 1.36, -.13), (.09, 1.2, -.11), (.0, 1.29, -.13), (.0, 1.1, -.09)]; r = np.random.default_rng(17)
    for i, q in enumerate(m):
        for s in ((1, -1) if q[0] else (1,)):
            k = np.linalg.norm(PB - V(s * q[0], q[1], q[2]), axis=1).argmin(); R = r.uniform(.045, .065); d = np.linalg.norm((PB - PB[k]) * V(1, .8, 1), axis=1); u = np.flatnonzero((d < R) & (NB @ NB[k] > .2)); pt = np.concatenate([PB[u] + NB[u] * .012, PB[u] - NB[u] * .004, [PB[k] + NB[k] * .03]]); P, t = solido(pt, 26, r, .005); W = B['pesi'][u].mean(0) ** 2; a, w, _ = lega(P); c.aggiungi('a' if i % 3 else 'b', P, t, lega=(a, w, np.tile(W / W.sum(), (len(P), 1)))); c.fino.append(3)
    return c
if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in PEZZI.items():
        if voglio and n not in voglio: continue
        c = f(); c.salva(tri=(20000, 7500, 2600, 1300) if n in ('corpo-macchina', 'corpo-corteccia', 'corpo-sciame') else (14000, 5600, 2400, 1200) if n.startswith('corpo') else (9000, 3200, 900, 240), raggi=20)
