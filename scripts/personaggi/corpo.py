"""Corpo umano di Cinema 3.0 dal corpo base di MakeHuman (CC0): punti, trama, pesi, giunture e tutte le deformazioni.

    blender --background --factory-startup --python scripts/personaggi/corpo.py

Scrive `modelli-3d/cinema3/corpo.glb`. Le deformazioni sono simmetriche: se ne tiene metà, l'altra si riflette nel gioco.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comune import *

CORPO, DENTI, CIGLIA = range(0, 13380), range(14992, 15128), range(14742, 14992)
TIENE = np.array([*CORPO, *DENTI, *CIGLIA])

# Ogni parametro: (verso il meno, verso il più). I nomi con «l-» valgono per tutti e due i lati.
def coppia(cart, nome, meno='decr', piu='incr', lato=True): return tuple(f"{cart}/{'l-' if lato else ''}{nome}-{x}" for x in (meno, piu))
C = lambda *a, **k: coppia(*a, **k, lato=False)
L = coppia
PARAMETRI = {
    # Corpo
    'spalle': C('torso', 'measure-shoulder-dist'), 'torace': C('torso', 'torso-scale-depth'), 'busto': C('torso', 'torso-scale-horiz'), 'lungoBusto': C('torso', 'torso-scale-vert'),
    'v': C('torso', 'torso-vshape'), 'pettorali': C('torso', 'torso-muscle-pectoral'), 'dorsali': C('torso', 'torso-muscle-dorsi'), 'vita': C('torso', 'measure-waist-circ'),
    'addome': C('stomach', 'stomach-tone'), 'pancia': C('stomach', 'stomach-pregnant'), 'bacino': C('hip', 'hip-scale-horiz'), 'bacinoProf': C('hip', 'hip-scale-depth'), 'glutei': C('buttocks', 'buttocks-volume'),
    'deltoidi': L('arms', 'upperarm-shoulder-muscle'), 'braccia': L('arms', 'upperarm-muscle'), 'bracciaGrasso': L('arms', 'upperarm-fat'), 'avambracci': L('arms', 'lowerarm-muscle'), 'avambracciGrosse': L('arms', 'lowerarm-scale-depth'),
    'lungoBraccio': C('arms', 'measure-upperarm-length'), 'lungoAvambraccio': C('arms', 'measure-lowerarm-length'), 'polsi': C('hands', 'measure-wrist-circ'),
    'cosce': L('legs', 'upperleg-muscle'), 'cosceGrasso': L('legs', 'upperleg-fat'), 'polpacci': L('legs', 'lowerleg-muscle'), 'lungoCoscia': C('legs', 'upperlegs-height'), 'lungoPolpaccio': C('legs', 'lowerlegs-height'), 'caviglie': C('feet', 'measure-ankle-circ'),
    'mani': L('hands', 'hand-scale'), 'dita': L('hands', 'hand-fingers-length'), 'ditaGrosse': L('hands', 'hand-fingers-diameter'), 'piedi': L('feet', 'foot-scale'),
    'collo': C('neck', 'measure-neck-circ'), 'lungoCollo': C('neck', 'neck-scale-vert'), 'nuca': C('neck', 'neck-back-scale-depth'), 'doppioMento': C('neck', 'neck-double'),
    # Cranio
    'testaLarga': C('head', 'head-scale-horiz'), 'testaAlta': C('head', 'head-scale-vert'), 'testaProfonda': C('head', 'head-scale-depth'), 'testaGrassa': C('head', 'head-fat'), 'etaVolto': C('head', 'head-age'),
    'ovale': (None, 'head/head-oval'), 'tondo': (None, 'head/head-round'), 'quadrato': (None, 'head/head-square'), 'rettangolo': (None, 'head/head-rectangular'), 'triangolo': (None, 'head/head-triangular'), 'cuore': (None, 'head/head-invertedtriangular'), 'diamante': (None, 'head/head-diamond'),
    'fronteAlta': C('forehead', 'forehead-scale-vert'), 'fronteAvanti': C('forehead', 'forehead-trans', 'backward', 'forward'), 'tempie': C('forehead', 'forehead-temple'), 'bozza': C('forehead', 'forehead-nubian'),
    # Mandibola, guance
    'mascella': C('chin', 'chin-bones'), 'mentoLargo': C('chin', 'chin-width'), 'mentoAlto': C('chin', 'chin-height'), 'mentoAvanti': C('chin', 'chin-prominent'), 'prognato': C('chin', 'chin-prognathism'), 'fossetta': C('chin', 'chin-cleft'), 'mentoPunta': (None, 'chin/chin-triangle'), 'guanciaCade': C('chin', 'chin-jaw-drop'),
    'zigomi': L('cheek', 'cheek-bones'), 'guance': L('cheek', 'cheek-volume'), 'guanceCave': L('cheek', 'cheek-inner', 'incr', 'decr'), 'zigomiAlti': L('cheek', 'cheek-trans', 'down', 'up'),
    # Naso
    'nasoLungo': C('nose', 'nose-scale-vert'), 'nasoLargo': C('nose', 'nose-scale-horiz'), 'nasoSporge': C('nose', 'nose-scale-depth'), 'nasoGobba': C('nose', 'nose-hump'), 'nasoCurva': C('nose', 'nose-curve', 'concave', 'convex'), 'nasoPunta': C('nose', 'nose-point', 'down', 'up'), 'nasoPuntaLarga': C('nose', 'nose-point-width'), 'narici': C('nose', 'nose-nostrils-width'), 'dorso': C('nose', 'nose-width2'), 'nasoGreco': C('nose', 'nose-greek'), 'nasoVolume': C('nose', 'nose-volume'), 'nasoBasso': C('nose', 'nose-trans', 'up', 'down'),
    # Bocca
    'boccaLarga': C('mouth', 'mouth-scale-horiz'), 'labbroSopra': C('mouth', 'mouth-upperlip-volume'), 'labbroSotto': C('mouth', 'mouth-lowerlip-volume'), 'labbraAlte': C('mouth', 'mouth-scale-vert'), 'boccaAngoli': C('mouth', 'mouth-angles', 'down', 'up'), 'boccaAlta': C('mouth', 'mouth-trans', 'down', 'up'), 'arco': C('mouth', 'mouth-cupidsbow'), 'rughe': C('mouth', 'mouth-laugh-lines', 'out', 'in'), 'boccaAvanti': C('mouth', 'mouth-trans', 'backward', 'forward'),
    # Occhi
    'occhiGrandi': L('eyes', 'eye-scale'), 'occhiAperti': L('eyes', 'eye-height2'), 'occhiLontani': L('eyes', 'eye-trans', 'in', 'out'), 'occhiAlti': L('eyes', 'eye-trans', 'down', 'up'), 'occhiFuoriSu': L('eyes', 'eye-corner2', 'down', 'up'), 'occhiDentroSu': L('eyes', 'eye-corner1', 'down', 'up'), 'palpebra': L('eyes', 'eye-eyefold', 'up', 'down'), 'epicanto': L('eyes', 'eye-epicanthus', 'out', 'in'), 'occhiaie': L('eyes', 'eye-bag'), 'occhiInfossati': L('eyes', 'eye-push1', 'out', 'in'),
    'sopraccigliaSu': C('eyebrows', 'eyebrows-trans', 'down', 'up'), 'sopraccigliaAvanti': C('eyebrows', 'eyebrows-trans', 'backward', 'forward'), 'sopraccigliaAngolo': C('eyebrows', 'eyebrows-angle', 'down', 'up'),
    # Orecchie
    'orecchie': L('ears', 'ear-scale'), 'orecchiePunta': (None, 'ears/l-ear-shape-pointed'), 'orecchieFuori': L('ears', 'ear-wing'), 'lobi': L('ears', 'ear-lobe'), 'orecchieAlte': L('ears', 'ear-scale-vert'),
}
U = 'expression/units/caucasian/'
ESPRESSIONI = {
    'occhiChiusi': ['eye-left-closure', 'eye-right-closure'], 'occhiStretti': ['eye-left-slit', 'eye-right-slit'], 'occhiSpalancati': ['eye-left-opened-up', 'eye-right-opened-up'],
    'cigliaGiu': ['eyebrows-left-down', 'eyebrows-right-down'], 'cigliaSu': ['eyebrows-left-up', 'eyebrows-right-up'], 'cigliaDentroSu': ['eyebrows-left-inner-up', 'eyebrows-right-inner-up'], 'cigliaFuoriSu': ['eyebrows-left-extern-up', 'eyebrows-right-extern-up'],
    'sorriso': ['mouth-corner-puller'], 'sorrisoAperto': ['mouth-parling'], 'boccaAperta': ['mouth-open'], 'boccaGiu': ['mouth-depression'], 'denti': ['mouth-upward-retraction'], 'stretta': ['mouth-compression'], 'labbraTese': ['mouth-retraction'],
    'nasoArricciato': ['nose-left-elevation', 'nose-right-elevation'], 'collo teso': ['neck-platysma'],
}

base, trama, gruppi = leggi_obj(os.path.join(MH, '3dobjs', 'base.obj'))
n = len(base)
T = lambda nome: bersaglio(nome, n)
def lati(nome): return T(nome) + T(nome.replace('/l-', '/r-')) if '/l-' in nome else T(nome)

MAC, MED = 'macrodetails/', 'averagemuscle-averageweight'
GR = {'m': 'male', 'f': 'female'}
dense = {}
for g, G in GR.items():
    for im, mu in enumerate(('minmuscle', 'averagemuscle', 'maxmuscle')):
        for ip, pe in enumerate(('minweight', 'averageweight', 'maxweight')):
            dense[f'{g}{im}{ip}'] = T(f'{MAC}universal-{G}-young-{mu}-{pe}')
    dense[f'{g}-vecchio'] = T(f'{MAC}universal-{G}-old-{MED}') - dense[f'{g}11'] + T(f'{MAC}caucasian-{G}-old') - T(f'{MAC}caucasian-{G}-young')
    dense[f'{g}-bambino'] = T(f'{MAC}universal-{G}-child-{MED}') - dense[f'{g}11'] + T(f'{MAC}caucasian-{G}-child') - T(f'{MAC}caucasian-{G}-young')
    for r, R in (('africa', 'african'), ('asia', 'asian'), ('europa', 'caucasian')): dense[f'{g}-{r}'] = T(f'{MAC}{R}-{G}-young')
    dense[f'{g}-alto'] = T(f'{MAC}height/{G}-young-{MED}-maxheight')
    dense[f'{g}-ideale'] = T(f'{MAC}proportions/{G}-young-{MED}-idealproportions')
for c, x in (('piu', 'maxcup'), ('meno', 'mincup')): dense[f'f-seno-{c}'] = T(f'breast/female-young-{MED}-{x}-averagefirmness')
dense['f-sodo'] = T(f'breast/female-young-{MED}-averagecup-maxfirmness')

# Corpo neutro: metà uomo e metà donna, atletici. Su questo si modellano i vestiti.
NEUTRO = {'m21': .25, 'm11': .25, 'f21': .2, 'f11': .3, 'm-africa': 1 / 6, 'm-asia': 1 / 6, 'm-europa': 1 / 6, 'f-africa': 1 / 6, 'f-asia': 1 / 6, 'f-europa': 1 / 6, 'm-ideale': .35, 'f-ideale': .35, 'f-sodo': .3}
neutro = base + sum(dense[k] * w for k, w in NEUTRO.items())
corpo = neutro[:13380]
scala = 1.8 / (corpo[:, 1].max() - corpo[:, 1].min())
giu = corpo[:, 1].min() * scala
base, neutro = base * scala, neutro * scala
base[:, 1] -= giu; neutro[:, 1] -= giu

# Lo specchio della base: punto → punto dall'altro lato.
specchio = np.arange(n)
lato = np.full(n, 'm')
for r in open(os.path.join(MH, 'mesh_metadata', 'hm08.mirror')):
    t = r.split()
    if len(t) == 3: specchio[int(t[0])] = int(t[1]); lato[int(t[0])] = t[2]

# Il corpo base è un manichino: petto e inguine si spianano, nella forma di partenza e in ogni deformazione allo stesso
# modo (è un'operazione lineare), così nessuna corporatura ha particolari intimi.
tri_corpo = np.array([(q[0], q[k], q[k + 1]) for q, _ in gruppi['body'] for k in range(1, len(q) - 1)])
vic = vicini(n, tri_corpo)
s0, e0 = vic
def spiana():
    f = base + scala * (.3 * dense['f21'] + .7 * dense['f11'] + dense['f-europa'])
    f[:, 1] -= f[:13380, 1].min(); i = np.arange(n) < 13380; zone = []
    # Il centro del petto è dove la rete è più fitta.
    passo = np.array([np.linalg.norm(f[e0[s0[v]:s0[v + 1]]] - f[v], axis=1).mean() if s0[v + 1] > s0[v] else 9 for v in range(13380)])
    petto = np.flatnonzero((f[:, 1] > 1.1) & (f[:, 1] < 1.4) & (f[:, 0] > .04) & (f[:, 0] < .15) & (f[:, 2] > .05) & i)
    cima = np.median(f[petto[passo[petto] < np.percentile(passo[petto], 12)]], 0)
    for s in (1, -1): zone.append((np.linalg.norm(f - cima * [s, 1, 1], axis=1) < .036, True))
    cavallo = f[(np.abs(f[:, 0]) < .004) & (f[:, 1] > .6) & (f[:, 1] < 1) & i]; fondo = cavallo[np.argmin(cavallo[:, 1])]
    basso = (np.abs(f[:, 0]) < .05) & (f[:, 1] < fondo[1] + .1) & (f[:, 1] > fondo[1] - .012) & (f[:, 2] > fondo[2] - .02)
    zone.append((basso | (np.abs(f[:, 0]) < .062 - .030 * np.clip((f[:, 1] - fondo[1] - .09) / .1, 0, 1)) & (f[:, 1] < fondo[1] + .19) & (f[:, 1] > fondo[1] - .004) & (f[:, 2] < fondo[2]), False))
    ombelico = f[(np.abs(f[:, 0]) < .004) & (f[:, 1] > 1) & (f[:, 1] < 1.1) & (f[:, 2] > 0) & i]
    zone.append((np.linalg.norm(f - ombelico[np.argmin(ombelico[:, 2])], axis=1) < .022, True))
    return f, [(np.flatnonzero(z & i), calotta) for z, calotta in zone]
def anelli(z, quanti):
    k, out = set(z.tolist()), []
    for _ in range(quanti):
        q = {u for v in (out or z) for u in e0[s0[v]:s0[v + 1]]} - k; k |= q; out = sorted(set(out) | q)
    return np.array(out, int)
# La zona diventa una calotta morbida che si raccorda con il contorno; è una somma pesata dei punti intorno, quindi vale
# nello stesso modo per la forma di partenza e per ogni deformazione.
FORMA, ZONE = spiana(); MANI = []
for z, calotta in ZONE:
    fermi = anelli(z, 3); primo = {v: i for i, v in enumerate(fermi)}; k = {v: i for i, v in enumerate(z)}
    A, B = np.eye(len(z)), np.zeros((len(z), len(fermi)))
    for i, v in enumerate(z):
        q = e0[s0[v]:s0[v + 1]]
        for u in q:
            if u in k: A[i, k[u]] -= 1 / len(q)
            else: B[i, primo[u]] += 1 / len(q)
    H = np.linalg.solve(A, B)
    if calotta:
        c = FORMA[fermi].mean(0); piano = np.linalg.svd(FORMA[fermi] - c)[2][:2]
        def basi(v): u = (FORMA[v] - c) @ piano.T / .05; x, y = u[:, 0], u[:, 1]; return np.stack([np.ones(len(v)), x, y, x * x, x * y, y * y], 1)
        F = np.linalg.pinv(basi(fermi)); H = basi(z) @ F + H @ (np.eye(len(fermi)) - basi(fermi) @ F)
    MANI.append((z, H, fermi))
def manichino(x):
    y = x.copy()
    for z, H, fermi in MANI: y[z] = H @ x[fermi]
    return y
zona = np.concatenate([z for z, _, _ in MANI])
print('punti spianati', len(zona))
base, neutro = manichino(base), manichino(neutro)
dense = {k: manichino(d) for k, d in dense.items()}

nuovo = np.full(n, -1); nuovo[TIENE] = np.arange(len(TIENE))
rifl = nuovo[specchio[TIENE]]
assert (rifl >= 0).all()
meta = np.array([i for i in range(len(TIENE)) if i <= rifl[i]])  # un punto per coppia, più quelli di mezzo

# Giunture: la media degli otto punti del cubetto che le segna.
rig = json.load(open(os.path.join(MH, 'rigs', 'standard', 'rig.game_engine.json')))
ossa = [b for b in rig if b != 'Root']
def cubo(nome): return sorted({q for f in gruppi[nome] for q in f[0]})
segni = {b: cubo(rig[b]['head']['cube_name']) for b in ossa}
segni.update({'occhio_l': cubo('helper-l-eye'), 'occhio_r': cubo('helper-r-eye'), 'punta_l': cubo('joint-l-finger-3-4'), 'punta_r': cubo('joint-r-finger-3-4'), 'alluce_l': cubo('joint-l-toe-2-4'), 'alluce_r': cubo('joint-r-toe-2-4'), 'cima': cubo('joint-head-2')})
nomi = list(segni)
medie = lambda x: np.array([x[segni[k]].mean(0) for k in nomi])
raggio = np.linalg.norm(neutro[segni['occhio_l']] - neutro[segni['occhio_l']].mean(0), axis=1).mean()

# Bersagli: quelli densi valgono per tutto il corpo, gli altri tengono solo i punti che si muovono.
righe, punti, indici, giunte = [], [], [], []
def aggiungi(nome, d, tipo):
    d = manichino(d) * scala if tipo == 'forma' else d * scala
    e = d[TIENE]
    # Alcuni bersagli hanno piccole asimmetrie: si tiene la media dei due lati.
    e = (e + e[rifl] * [-1, 1, 1]) / 2
    forte = np.linalg.norm(e[meta], axis=1) > 2e-5
    i = meta[forte]
    righe.append([nome, tipo, int(sum(map(len, indici))), len(i)])
    indici.append(i); punti.append(e[i])
    j = medie(d); giunte.append(j)
for k, d in dense.items(): aggiungi(k, d, 'base')
for k, (meno, piu) in PARAMETRI.items():
    if meno: aggiungi('-' + k, lati(meno), 'forma')
    aggiungi('+' + k, lati(piu), 'forma')
for k, l in ESPRESSIONI.items(): aggiungi(k, sum(T(U + x) for x in l), 'espressione')
punti, indici = np.concatenate(punti), np.concatenate(indici)
print('bersagli', len(righe), 'punti mossi', len(punti))

# Superficie: i punti si dividono dove la trama ha un bordo.
quad = [f for g in ('body', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-l-eyelashes-1', 'helper-l-eyelashes-2', 'helper-r-eyelashes-1', 'helper-r-eyelashes-2') for f in gruppi[g]]
visti, tri, parte = {}, [], []
def vert(a, b): return visti.setdefault((int(nuovo[a]), b), len(visti))
for q, t in quad:
    s = [vert(a, b) for a, b in zip(q, t)]
    for k in range(1, len(s) - 1): tri.append((s[0], s[k], s[k + 1]))
chiavi = np.array(list(visti))
tri = np.array(tri)
UV = trama[chiavi[:, 1]]; UV = np.stack([UV[:, 0], 1 - UV[:, 1]], 1)
# Due pagine affiancate: a sinistra il corpo, a destra la testa, con più spazio a occhi, naso e bocca.
def lente(x, centro, sotto, sopra, k):
    d = np.where(x < centro, (centro - x) / (centro - sotto), (x - centro) / (sopra - centro)); d = np.clip(d, 0, 1); g = d * (1 + k) / (1 + k * d)
    c = .5 if k < 0 else (centro - sotto) * (1 + k) / ((centro - sotto) * (1 + k) + (sopra - centro) * (1 + k)); return np.where(x < centro, c * (1 - g), c + (1 - c) * g)
isola = np.arange(len(UV))  # pezzi staccati della mappa: la testa è quello che contiene il mento
while True:
    m = isola[tri].min(1); prima = isola.copy(); np.minimum.at(isola, tri.ravel(), np.repeat(m, 3)); isola = isola[isola]
    if (isola == prima).all(): break
viso = isola == isola[np.hypot(UV[:, 0] - .95, UV[:, 1] - .5155).argmin()]
k = UV[viso]; k = np.stack([lente(k[:, 0], .865, .638, .997, .7), lente(k[:, 1], .5155, .178, .855, 1.5)], 1) * .98 + .01
UV[:, 0] *= .5; UV[viso] = np.stack([.5 + k[:, 0] * .5, k[:, 1]], 1)

pesi = json.load(open(os.path.join(MH, 'rigs', 'standard', 'weights.game_engine.json')))['weights']
W = np.zeros((n, len(ossa)))
for j, b in enumerate(ossa):
    for i, w in pesi.get(b, []): W[i, j] = w
W = W[TIENE]
testa = ossa.index('head')
W[W.sum(1) < 1e-6, testa] = 1  # denti e ciglia
quattro = np.argsort(-W, 1)[:, :4]
val = np.take_along_axis(W, quattro, 1); val /= val.sum(1, keepdims=True)
val8 = np.round(val * 255).astype(int); val8[:, 0] += 255 - val8.sum(1)

# Campi del corpo, usati per dipingere le tute e per tagliare i vestiti: metri lungo il braccio dalla spalla (negativi sul
# busto), quanto la superficie è incavata, quanto un punto appartiene al braccio.
Pn = neutro[TIENE]; J = dict(zip(nomi, medie(neutro))); lato = np.abs(Pn) * [1, 0, 0] + Pn * [0, 1, 1]
segm = [('upperarm_l', 'lowerarm_l'), ('lowerarm_l', 'hand_l'), ('hand_l', 'punta_l')]
quota, inizio, somma, conto = [], 0., 0., 0.
for a, b in segm:
    d = J[b] - J[a]; l = np.linalg.norm(d); quota.append(inizio + (lato - J[a]) @ (d / l)); inizio += l
di = lambda *g: sum(W[:, j] for j, b in enumerate(ossa) if any(b.startswith(x) for x in g))
pa, pf, pm = di('upperarm'), di('lowerarm'), di('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'); pt = np.clip(1 - pa - pf - pm, 0, 1)
braccio = pa * quota[0] + pf * quota[1] + pm * quota[2] + pt * np.minimum(lato[:, 0] - J['upperarm_l'][0], 0)
t3 = chiavi[:, 0][tri]; t3 = t3[(t3 < 13380).all(1)]
uomo = (base + scala * (.55 * dense['m21'] + .45 * dense['m22'] * 0 + sum(dense[f'm-{r}'] for r in ('africa', 'asia', 'europa')) / 3 + .5 * dense['m-ideale']))[TIENE]
nu = normali(uomo, t3); vic = vicini(len(uomo), t3); morb = liscia(uomo, vic, 14, .6); incavo = ((morb - uomo) * nu).sum(1); incavo[13380:] = 0
print('braccio da', braccio.min().round(3), 'a', braccio.max().round(3), 'polso', round(float(np.linalg.norm(J['lowerarm_l'] - J['upperarm_l']) + np.linalg.norm(J['hand_l'] - J['lowerarm_l'])), 3), 'incavo', np.percentile(incavo, [2, 50, 98]).round(4))
# La luce che arriva in ogni punto la calcola `corpo_ombre.py` con Blender; la prima volta non c'è ancora.
buio = os.path.join(LAVORO, 'ombre.npy'); buio = np.load(buio) if os.path.exists(buio) else np.ones(len(Pn))
CAMPI = np.stack([braccio, incavo * 20, pa + pf + pm, buio], 1)
np.savez_compressed(os.path.join(LAVORO, 'neutro.npz'), campi=CAMPI, p=neutro[TIENE], tri=tri, base=chiavi[:, 0], uv=UV, pesi=W, ossa=np.array(ossa), giunture=medie(neutro), nomi=np.array(nomi), corpo=13380, rifl=rifl,
    uomo=(base + scala * (.55 * dense['m21'] + .45 * dense['m11'] + sum(dense[f'm-{r}'] for r in ('africa', 'asia', 'europa')) / 3 + .5 * dense['m-ideale']))[TIENE],
    donna=(base + scala * (.3 * dense['f21'] + .7 * dense['f11'] + sum(dense[f'f-{r}'] for r in ('africa', 'asia', 'europa')) / 3 + .5 * dense['f-ideale']))[TIENE])
M = float(np.abs(punti).max())
peso = scrivi_glb(os.path.join(LAVORO, 'corpo.glb'), [
    ('pelle', {'TEXCOORD_0': UV, '_BASE': chiavi[:, 0].astype('u2')}, tri, None),
    ('punti', {'POSITION': neutro[TIENE], '_ORIGINE': base[TIENE], 'JOINTS_0': quattro.astype('u1'), 'WEIGHTS_0': val8.astype('u1'), '_SPECCHIO': rifl.astype('u2'), '_CAMPI': CAMPI}, None, None),
    ('bersagli', {'POSITION': np.round(punti / M * 32767).astype('i2'), '_I': indici.astype('u2')}, None, None),
    ('giunte', {'POSITION': np.concatenate([medie(base)[None], medie(neutro)[None], np.array(giunte)]).reshape(-1, 3)}, None, None),
], {'scala': M, 'ossa': ['Head' if b == 'head' else b for b in ossa], 'segni': ['Head' if b == 'head' else b for b in nomi], 'bersagli': righe, 'neutro': NEUTRO, 'corpo': 13380, 'denti': [13380, 13516], 'raggioOcchio': float(raggio)})
print('corpo.glb', peso, 'punti', len(chiavi), 'triangoli', len(tri), 'raggio occhio', raggio)
