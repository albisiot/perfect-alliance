"""Quanta luce arriva in ogni punto del corpo (D-110): narici, orecchie, labbra, ascelle. Si lancia dentro Blender."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forme import *
from mathutils.bvhtree import BVHTree
z = np.load(os.path.join(LAVORO, 'neutro.npz')); t = z['base'][z['tri']]; t = t[(t < z['corpo']).all(1)]
p = (z['uomo'] + z['donna']) / 2; n = normali(p, t); o = np.ones(len(p))
metà = np.flatnonzero((p[:, 0] >= -1e-5) & (np.arange(len(p)) < z['corpo'])); albero = BVHTree.FromPolygons(p.tolist(), t.tolist())
o[metà] = ombre(p[metà], n[metà], [albero], 36, .12); r = z['rifl']; o[r[metà]] = o[metà]
np.save(os.path.join(LAVORO, 'ombre.npy'), o); print('ombre', o.min().round(2), o.mean().round(2))
