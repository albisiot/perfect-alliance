"""Attrezzi comuni alla modellazione dei personaggi di Cinema 3.0 (D-110). Girano dentro Blender, che ha già numpy.

Spazio di lavoro: metri, y in alto, sguardo verso +z, sinistra del personaggio a x positiva; la posa è quella di
MakeHuman, con le braccia a mezz'altezza. I pezzi si modellano sul corpo NEUTRO e seguono poi ogni corporatura.
"""
import gzip, json, os, struct
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(os.path.dirname(QUI))
MH = os.path.join(RADICE, 'modelli-3d', 'makehuman')
LAVORO = os.path.join(RADICE, 'modelli-3d', 'cinema3')
os.makedirs(LAVORO, exist_ok=True)
DM = 0.1  # MakeHuman lavora in decimetri

# --- Corpo di MakeHuman ------------------------------------------------------------------------------------------------

def leggi_obj(path):
    """Punti, coordinate della trama e facce per gruppo: {gruppo: [(punti, trame)]}."""
    v, vt, gruppi, cur = [], [], {}, None
    for r in open(path, encoding='utf8'):
        t = r.split()
        if not t: continue
        if t[0] == 'v': v.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt': vt.append([float(x) for x in t[1:3]])
        elif t[0] == 'g': cur = gruppi.setdefault(t[1], [])
        elif t[0] == 'f':
            c = [x.split('/') for x in t[1:]]
            cur.append(([int(x[0]) - 1 for x in c], [int(x[1]) - 1 for x in c]))
    return np.array(v) * DM, np.array(vt), gruppi

def bersaglio(nome, n):
    """Spostamenti di un bersaglio di MakeHuman, su tutti i punti della base."""
    d = np.zeros((n, 3))
    with gzip.open(os.path.join(MH, 'targets', nome + '.target.gz'), 'rt', encoding='utf8', errors='replace') as f:
        for r in f:
            t = r.split()
            if len(t) == 4 and t[0].isdigit(): d[int(t[0])] = [float(x) for x in t[1:]]
    return d * DM

def normali(p, tri):
    n = np.zeros_like(p)
    a, b, c = p[tri[:, 0]], p[tri[:, 1]], p[tri[:, 2]]
    f = np.cross(b - a, c - a)
    for k in range(3): np.add.at(n, tri[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def vicini(n, tri):
    """Liste compresse dei vicini di ogni punto: (inizio, elenco)."""
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    e = np.unique(np.sort(np.concatenate([e, e[:, ::-1]]), axis=1), axis=0)
    e = np.concatenate([e, e[:, ::-1]])
    e = e[np.argsort(e[:, 0], kind='stable')]
    return np.searchsorted(e[:, 0], np.arange(n + 1)), e[:, 1]

def liscia(x, vic, giri=5, k=0.5, fermi=None):
    """Media con i vicini, per `giri` volte; `fermi` sono i punti che non si muovono."""
    s, e = vic
    righe = np.repeat(np.arange(len(s) - 1), np.diff(s))
    conta = np.maximum(np.diff(s), 1)
    x = x.copy()
    for _ in range(giri):
        m = np.stack([np.bincount(righe, x[e, j], len(conta)) for j in range(x.shape[1])], 1) / conta[:, None]
        y = x + (m - x) * k
        if fermi is not None: y[fermi] = x[fermi]
        x = y
    return x

# --- Scheletro del gioco ------------------------------------------------------------------------------------------------

def leggi_glb(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    return json.loads(d[20:20 + n]), d[20 + n + 8:]

def quat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def scheletro():
    """Ossa del gioco nella posa a T: {nome: (padre, matrice 4×4)}."""
    j, _ = leggi_glb(os.path.join(RADICE, 'src', 'arena', 'assets', 'personaggi.glb'))
    nodi = j['nodes']
    padre = {c: i for i, n in enumerate(nodi) for c in n.get('children', [])}
    def locale(n):
        m = np.eye(4)
        m[:3, :3] = quat(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1]))
        m[:3, 3] = n.get('translation', [0, 0, 0])
        return m
    def mondo(i): return (mondo(padre[i]) if i in padre else np.eye(4)) @ locale(nodi[i])
    ossa = j['skins'][0]['joints']
    return {nodi[i]['name']: (nodi[padre[i]].get('name') if i in padre else None, mondo(i)) for i in ossa}

# --- Scrittura dei pezzi -------------------------------------------------------------------------------------------------

TIPI = {'f4': 5126, 'u4': 5125, 'u2': 5123, 'i2': 5122, 'u1': 5121, 'i1': 5120}
FORME = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}

def scrivi_glb(path, pezzi, extras=None):
    """`pezzi`: [(nome, {attributo: array}, indici o None, extras)]. I punti senza indici diventano un elenco di punti."""
    buf, viste, acc, mesh, nodi = bytearray(), [], [], [], []
    def metti(a, indici=False):
        a = np.ascontiguousarray(a)
        if a.dtype.kind == 'f': a = a.astype('f4')
        if a.ndim == 1: a = a[:, None]
        k = a.dtype.str[1:]
        larg = a.dtype.itemsize * a.shape[1]
        if not indici and larg % 4:  # glTF vuole righe di quattro byte in quattro
            a = np.concatenate([a, np.zeros((len(a), (4 - larg % 4) // a.dtype.itemsize), a.dtype)], 1)
        while len(buf) % 4: buf.append(0)
        viste.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes})
        buf.extend(a.tobytes())
        d = {'bufferView': len(viste) - 1, 'componentType': TIPI[k], 'count': len(a), 'type': FORME[a.shape[1]]}
        if a.dtype.kind == 'f': d['min'], d['max'] = a.min(0).astype(float).tolist(), a.max(0).astype(float).tolist()
        acc.append(d)
        return len(acc) - 1
    for nome, attr, indici, ex in pezzi:
        p = {'attributes': {k: metti(v) for k, v in attr.items()}, 'mode': 0 if indici is None else 4}
        if indici is not None: p['indices'] = metti(np.asarray(indici).astype('u4').reshape(-1), True)
        mesh.append({'name': nome, 'primitives': [p], **({'extras': ex} if ex else {})})
        nodi.append({'name': nome, 'mesh': len(mesh) - 1})
    while len(buf) % 4: buf.append(0)
    j = {'asset': {'version': '2.0', 'generator': 'Perfect Alliance: scripts/personaggi'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodi)))}],
         'nodes': nodi, 'meshes': mesh, 'accessors': acc, 'bufferViews': viste, 'buffers': [{'byteLength': len(buf)}], **({'extras': extras} if extras else {})}
    t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode()
    t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(t) + 8 + len(buf)))
        f.write(struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
    return os.path.getsize(path)
