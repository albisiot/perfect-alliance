"""Armi, attrezzi, ali, code e cose che girano intorno ai personaggi di Cinema 3.0 (D-110).

Gli oggetti in mano si disegnano in piedi (y in alto, impugnatura nell'origine) e poi si mettono nel pugno.

    blender -b --factory-startup -P scripts/personaggi/oggetti.py -- [nomi…]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ornamenti import *
from natura import scheggia, solido, unit, interpola
OGG = {}
def ogg(nome, **k):
    def d(f): OGG[nome] = (f, k); return f
    return d
def presa(l='r'):
    """Centro del pugno e assi: y lungo il manico (verso il pollice), z fuori dal palmo."""
    j = lambda n: V(*J[f'{n}_{l}']); y = unit(j('index_01') - j('pinky_01')); f = unit(j('middle_01') - j('hand')); z = unit(np.cross(f, y)) * (1 if l == 'r' else -1); f = np.cross(y, z); return j('middle_01') * .6 + j('middle_02') * .4, np.stack([f, y, z])
class Arma(Capo):
    """Pezzo tenuto in mano: `v(colore, volume, minimo, massimo)` in coordinate del manico."""
    def __init__(self, nome, lato='r', osso=None, a=None, pende=None, **k): super().__init__(nome, **k); self.lato, self.osso_, self.a, self.pende = lato, osso or f'hand_{lato}', a, pende; self.extra['osso'] = self.osso_
    def v(self, col, f, lo, hi, passo=.005, fino=3, **k): return self.volume(col, f, lo, hi, passo, fino=fino, **k)
    def chiudi(self, tri=(4000, 1500, 450, 130)):
        if self.a: o, M = self.a
        else:
            o, M = presa(self.lato); palmo = M[2]; g = PB[NOMI_ == self.osso_]; lati = (g - o) @ palmo; o = o + palmo * (.030 if abs(lati.min()) < abs(lati.max()) else -.030) if False else o + PALMO[self.lato] * .027
        for q in self.parti: q['P'] = q['P'] @ M + o
        self.extra['ossa'] = [self.osso_]
        if self.pende: self.appendi(np.array(self.pende, float) @ M + o)
        salva(self, tri=tri, segui='libero', fino=self.fino, raggi=20, medie=4)
    def appendi(self, q):
        """Ciò che pende dalla mano ha ossa sue, che restano verticali e dondolano: `q` sono i nodi, dal pugno in giù."""
        n = len(q) - 1; self.extra['catene'] = [{'name': f'pende{i + 1}', 'parent': self.osso_ if i == 0 else f'pende{i}', 'at': [float(x) for x in q[i]], 'kind': 'pendolo', 'along': [float(x) for x in q[i + 1] - q[i]]} for i in range(n)]; self.extra['ossa'] += [f'pende{i + 1}' for i in range(n)]
        for p in self.parti:
            P = p['P']; best = np.full(len(P), 9.); u = np.zeros(len(P))
            for i in range(n): d = q[i + 1] - q[i]; t = np.clip((P - q[i]) @ d / (d @ d), 0, 1); e = np.linalg.norm(P - q[i] - t[:, None] * d, axis=1); m = e < best; best[m] = e[m]; u[m] = (i + t)[m]
            W = np.zeros((len(P), n + 1)); v = np.clip(u + .5, 1, n - 1e-4) if n > 1 else np.ones(len(P)); i = np.minimum(v.astype(int), n - 1 if n > 1 else 1); f = v - i; r = np.arange(len(P)); W[r, i] += 1 - f; W[r, np.minimum(i + 1, n)] += f; p['pesi'] = W
NOMI_ = np.array(B['ossa'])[np.argmax(B['pesi'][:NP], 1)]
def _palmo(l):
    """Direzione in cui si chiudono le dita."""
    j = lambda n: V(*J[f'{n}_{l}']); a = unit(j('middle_02') - j('middle_01')); b = unit(j('middle_03') - j('middle_02')); f = unit(j('middle_01') - j('hand')); d = (a + b) - f * ((a + b) @ f); t = j('thumb_03') - j('middle_01'); t -= f * (t @ f); y = unit(j('index_01') - j('pinky_01')); t -= y * (t @ y); return unit(unit(t) + unit(d - y * (d @ y)) * .5)
PALMO = {l: _palmo(l) for l in 'lr'}
C0 = lambda a, b, r0, r1=None, t=.002: cilindro((0, a, 0), (0, b, 0), r0, r1 or r0, t)
manico = lambda c, a=-.10, b=.07, r=.0135, col='scuro': c.v(col, unisci(C0(a, b, r), *[toro((0, y, 0), r, .0022) for y in np.arange(a + .012, b - .005, .012)], k=.001), (-.03, a - .02, -.03), (.03, b + .02, .03), .0038, 2)
def lama(c, col, y0, y1, w0, w1, sp, punta=.08, curva_=0., filo=None, passo=.0045, seghe=0):
    def f(p):
        y = p[..., 1]; t = np.clip((y - y0) / (y1 - y0), 0, 1); x = p[..., 0] - curva_ * t ** 2; w = (w0 + (w1 - w0) * t) * np.clip((y1 - y) / punta, 0, 1) ** .6; w = w * (1 - seghe * .25 * (np.abs((y * 38) % 1 - .5))) if seghe else w
        return np.maximum(np.maximum(np.abs(x) / np.maximum(w, 1e-4) + np.abs(p[..., 2]) / sp - 1, 0) * sp * .8 + np.minimum(np.abs(x) / np.maximum(w, 1e-4) + np.abs(p[..., 2]) / sp - 1, 0) * sp * .8, np.maximum(y0 - y, y - y1))
    m = max(w0, w1) + abs(curva_) + .02; c.v(col, f, (-m, y0 - .01, -sp - .01), (m, y1 + .01, sp + .01), passo)
def asta_(c, col, a, b, r=.013, passo=.0055): c.v(col, mosso(C0(a, b, r), .0012, 14, 1), (-.04, a - .02, -.04), (.04, b + .02, .04), passo)

# --- Armi -------------------------------------------------------------------------------------------------------------------------
@ogg('spada')
def _(c): manico(c); c.v('metallo', unisci(capsula((-.085, .082, 0), (.085, .082, 0), .010, .010), sfera((0, -.118, 0), .019), sfera((-.085, .082, 0), .0135), sfera((.085, .082, 0), .0135), k=.006), (-.12, -.15, -.03), (.12, .11, .03), .0045); lama(c, 'a', .088, .93, .031, .024, .0075, .13); c.v('b', lambda p: np.maximum(np.abs(p[..., 0]) - .0052, np.maximum(np.abs(p[..., 2]) - .0082, np.maximum(.1 - p[..., 1], p[..., 1] - .70))), (-.015, .09, -.015), (.015, .72, .015), .0036, 2)
@ogg('spada-energia')
def _(c): manico(c, -.12, .05, .0155); c.v('metallo', unisci(C0(.05, .085, .020, .016), C0(-.14, -.118, .018), toro((0, .03, 0), .016, .004), k=.002), (-.04, -.16, -.04), (.04, .1, .04), .0045); c.v('b', capsula((0, .09, 0), (0, .98, 0), .0125, .0085), (-.03, .07, -.03), (.03, 1.01, .03), .0052); c.v('luce', capsula((0, .085, 0), (0, .97, 0), .0062, .004), (-.03, .07, -.03), (.03, 1., .03), .0045, 1)
@ogg('sciabola')
def _(c): manico(c); lama(c, 'a', .07, .84, .021, .019, .0062, .12, -.14); c.v('metallo', unisci(tubo(curva([(0, .078, 0), (.052, .05, 0), (.055, -.05, 0), (0, -.112, 0)], 6), .0062), ellisse((0, .078, 0), (.032, .007, .026)), k=.005), (-.05, -.13, -.04), (.08, .1, .04), .0042)
def katana(c): c.v('scuro', unisci(C0(-.16, .07, .0135, .0135), *[toro((0, y, 0), .0135, .0026, (.35 * (-1) ** i, 1, 0)) for i, y in enumerate(np.arange(-.145, .06, .018))], k=.001), (-.03, -.18, -.03), (.03, .09, .03), .0038, 2); c.v('metallo', C0(.072, .079, .036), (-.05, .06, -.05), (.05, .09, .05), .0036); lama(c, 'a', .08, .86, .0165, .014, .0062, .05, -.06); c.v('b', lambda p: np.maximum(np.maximum(np.abs(p[..., 0] + .06 * np.clip((p[..., 1] - .08) / .78, 0, 1) ** 2 + .0125) - .0042, np.abs(p[..., 2]) - .0062), np.maximum(.085 - p[..., 1], p[..., 1] - .83)), (-.1, .07, -.015), (.02, .85, .015), .0036, 2)
@ogg('katana')
def _(c): katana(c)
SCH = (V(.125, 1.50, -.145), ruota3(0, 0, .62) @ np.diag([1, 1, 1.]))
@ogg('katana-schiena', osso='spine_03', a=(V(-.155, 1.50, -.150), (ruota3(0, 0, .62)).T @ np.eye(3)))
def _(c):
    katana(c); c.parti.pop(); c.fino.pop(); c.parti.pop(); c.fino.pop(); f = lambda p: lung(np.stack([(p[..., 0] + .05 * np.clip((p[..., 1] - .08) / .78, 0, 1) ** 2) / 1.5, p[..., 2]], -1)) - .0135
    for q in c.parti: q['P'] = q['P'] * [1, -1, -1]
    c.v('scuro', lambda p: np.maximum(f(p * [1, -1, -1]), np.maximum(.08 + p[..., 1], -p[..., 1] - .86)), (-.09, -.88, -.03), (.03, -.07, .03), .0052); c.v('b', lambda p: np.maximum(np.abs(f(p * [1, -1, -1]) - .0005) - .0022, np.minimum(np.abs(p[..., 1] + .14) - .008, np.minimum(np.abs(p[..., 1] + .36) - .005, np.abs(p[..., 1] + .84) - .018))), (-.09, -.88, -.03), (.03, -.07, .03), .0042, 2)
@ogg('pugnale')
def _(c): manico(c, -.07, .045, .0115); c.v('metallo', unisci(capsula((-.035, .052, 0), (.035, .052, 0), .007), sfera((0, -.082, 0), .013), k=.003), (-.06, -.1, -.03), (.06, .07, .03), .004); lama(c, 'a', .055, .29, .019, .014, .006, .09)
@ogg('bastone')
def _(c): asta_(c, 'a', -.62, .72, .0135); c.v('metallo', unisci(toro((0, .71, 0), .017, .005), toro((0, .60, 0), .015, .0035), toro((0, -.6, 0), .015, .004), *[tubo(curva([(math.sin(a) * .014, .72, math.cos(a) * .014), (math.sin(a) * .052, .775, math.cos(a) * .052), (math.sin(a) * .040, .845, math.cos(a) * .040)], 5), .0045) for a in (0, 2.09, 4.19)], k=.003), (-.07, -.63, -.07), (.07, .87, .07), .0048); c.v('b', sfera((0, .800, 0), .042), (-.06, .74, -.06), (.06, .86, .06), .006)
@ogg('bastone-nodoso')
def _(c): r = tubo(curva([(0, -.62, 0), (.012, -.3, .006), (-.006, 0, 0), (.010, .3, -.006), (0, .55, .0), (.045, .70, .0), (.10, .74, .0), (.125, .66, .0), (.085, .615, 0)], 6), interpola([.014, .0155, .0145, .0165, .019, .020, .018, .014, .007], 49)); c.v('a', mosso(r, .003, 9, 3), (-.05, -.66, -.05), (.17, .79, .05), .006); c.v('b', sfera((.070, .675, 0), .020), (.04, .64, -.03), (.1, .71, .03), .0045)
@ogg('bastone-passeggio')
def _(c): asta_(c, 'a', -.74, .05, .0098, .0048); c.v('b', unisci(sfera((0, .078, 0), .026), C0(.02, .055, .0125), C0(-.75, -.72, .0125), k=.004), (-.04, -.78, -.04), (.04, .12, .04), .0048)
@ogg('scettro')
def _(c): asta_(c, 'a', -.28, .36, .0115, .0045); c.v('a', unisci(profilo((0, .36, 0), [(.0, -.0), (.03, .01), (.016, .03), (.038, .06), (.0, .07)]), *[tubo(curva([(math.sin(a) * .030, .415, math.cos(a) * .030), (math.sin(a) * .058, .47, math.cos(a) * .058), (math.sin(a) * .016, .535, math.cos(a) * .016)], 5), .0052) for a in np.arange(5) * 1.2566], k=.002), (-.08, .33, -.08), (.08, .56, .08), .0045); c.v('b', ellisse((0, .468, 0), (.034, .044, .034)), (-.05, .41, -.05), (.05, .53, .05), .005)
@ogg('lancia')
def _(c): asta_(c, 'a', -.75, .82, .0125); lama(c, 'metallo', .82, 1.08, .034, .020, .0085, .17); c.v('b', unisci(C0(.79, .835, .0185, .0145), *[toro((0, y, 0), .0145, .0035) for y in (.74, .755, .77)], k=.002), (-.03, .72, -.03), (.03, .85, .03), .004, 2)
@ogg('tridente')
def _(c): asta_(c, 'a', -.75, .74, .0125); c.v('b', unisci(C0(.72, .78, .018, .014), *[tubo(curva([(0, .77, 0), (x, .795, 0), (x * 1.05, .88, 0), (x, 1.02 + .05 * (x == 0), 0)], 5), interpola([.012, .012, .010, .0015], 16)) for x in (-.072, 0, .072)], *[cono((x, .96, 0), (x + d, .925, 0), .007) for x in (-.072, 0, .072) for d in (-.02, .02)], k=.005), (-.11, .7, -.03), (.11, 1.10, .03), .0045)
@ogg('martello')
def _(c): asta_(c, 'scuro', -.24, .36, .0155); c.v('a', togli(unisci(scatola((0, .41, 0), (.125, .060, .060), .012), scatola((0, .41, 0), (.085, .069, .069), .010), k=.006), *[scatola((s * .098, .41, 0), (.004, .08, .08), .001) for s in (1, -1)], k=.002), (-.15, .32, -.09), (.15, .50, .09), .0066); c.v('b', unisci(*[scatola((0, .41, s * .070), (.045, .036, .004), .003) for s in (1, -1)], C0(.47, .495, .020), C0(-.26, -.235, .022), toro((0, .33, 0), .017, .006), k=0), (-.06, -.28, -.09), (.06, .51, .09), .0052, 2)
@ogg('maglio')
def _(c): asta_(c, 'scuro', -.52, .50, .0195); c.v('a', togli(cilindro((-.19, .56, 0), (.19, .56, 0), .108, .108, .014), *[toro((x, .56, 0), .110, .007, (1, 0, 0)) for x in (-.11, .11)], k=.003), (-.23, .42, -.14), (.23, .70, .14), .009); c.v('b', unisci(*[cilindro((x - .018 * s, .56, 0), (x + .016 * s, .56, 0), .116, .116, .006) for x, s in ((-.17, 1), (.17, 1))], C0(.44, .47, .034), C0(-.55, -.51, .028), k=0), (-.22, -.58, -.14), (.22, .70, .14), .009)
@ogg('ascia')
def _(c): asta_(c, 'scuro', -.36, .46, .0155); g = lambda p: np.maximum(np.maximum(lung((p[..., :2] - V(.055, .36)) / V(1, 1.25)) - .125, .070 - lung(p[..., :2] - V(.03, .25)) * .9 - .0), np.maximum(.008 - p[..., 0], np.abs(p[..., 2]) - .019 * np.clip((.19 - p[..., 0]) / .17, .04, 1))); c.v('a', lambda p: np.maximum(g(p), .063 - lung(p[..., :2] - V(.04, .475))), (-.01, .18, -.03), (.22, .55, .03), .0052); c.v('b', unisci(scatola((-.02, .37, 0), (.045, .036, .0215), .008), cono((-.05, .37, 0), (-.105, .375, 0), .018), C0(-.385, -.355, .021), k=.004), (-.13, -.41, -.04), (.04, .42, .04), .005)
@ogg('chiave-inglese')
def _(c): c.v('a', togli(unisci(lastra([(-.018, -.16), (.018, -.16), (.021, .30), (-.021, .30)], .010, tondo=.004), ellisse((0, .36, 0), (.064, .070, .014)), ellisse((0, -.17, 0), (.030, .030, .011)), k=.012), scatola((0, .405, 0), (.0245, .05, .03), .004), sfera((0, -.17, 0), .0125), scatola((0, .07, .0125), (.008, .17, .004), .002), scatola((0, .07, -.0125), (.008, .17, .004), .002), k=.003), (-.08, -.22, -.025), (.08, .45, .025), .005)
@ogg('piccone')
def _(c): asta_(c, 'scuro', -.34, .40, .0165); c.v('a', unisci(tubo(curva([(-.27, .315, 0), (-.13, .405, 0), (0, .425, 0), (.13, .405, 0), (.27, .315, 0)], 6), interpola([.0025, .0165, .0225, .0165, .004], 25)), scatola((0, .42, 0), (.034, .034, .028), .008), k=.008), (-.30, .28, -.05), (.30, .48, .05), .0056)
@ogg('falce')
def _(c): c.v('scuro', mosso(tubo(curva([(0, -.72, 0), (.02, -.3, 0), (-.01, .2, 0), (.01, .80, 0)], 6), .0145), .0015, 10, 2), (-.05, -.76, -.04), (.06, .84, .04), .0058); R = lambda p: np.maximum(np.maximum(lung((p[..., :2] - V(-.28, .47)) / V(1.0, .95)) - .44, .425 - lung((p[..., :2] - V(-.315, .405)) / V(1.03, 1.03))), np.maximum(np.abs(p[..., 2]) - .0075, np.maximum(p[..., 0] - .02, .60 - p[..., 1])) ) * .8; c.v('a', R, (-.74, .58, -.02), (.05, .95, .02), .0056); c.v('b', unisci(C0(.77, .84, .022), capsula((.0, .05, 0), (.0, .05, .07), .010), k=.003), (-.05, .02, -.04), (.05, .86, .09), .005, 2)
@ogg('pala')
def _(c): asta_(c, 'scuro', -.55, .42, .0145); c.v('scuro', tubo([(-.05, -.57, 0), (.05, -.57, 0)], .013), (-.08, -.6, -.03), (.08, -.54, .03), .005); c.v('a', unisci(lastra(arrotonda(np.array([(-.085, .46), (.085, .46), (.085, .62), (0, .74), (-.085, .62)]), .03), .0065, curva=lambda x, y: -6.5 * x ** 2 + .02), C0(.36, .52, .0215, .012), k=.012), (-.11, .34, -.07), (.11, .77, .06), .0055)
@ogg('asta')
def _(c): asta_(c, 'a', -.85, .95, .0135); c.v('b', unisci(*[C0(y, y + .05, .0175) for y in (-.87, -.45, .40, .92)], k=0), (-.03, -.9, -.03), (.03, 1., .03), .0052, 2); c.v('luce', unisci(*[toro((0, y, 0), .0155, .0045) for y in (-.40, .36, .88)], k=0), (-.03, -.43, -.03), (.03, .91, .03), .0045, 2)
def dritto(f): return lambda p: f(np.stack([p[..., 2], p[..., 0], p[..., 1]], -1))
# armi da fuoco fantastiche: la canna va lungo y (fuori dal pugno), il manico scende verso -x
@ogg('pistola')
def _(c): c.v('a', togli(unisci(scatola((.045, .10, 0), (.026, .12, .017), .007), scatola((.028, .035, 0), (.020, .055, .014), .006), k=.006), *[scatola((.045, .05 + i * .016, .0175), (.016, .0035, .002), .0008) for i in range(4)], cilindro((.05, .2, 0), (.05, .25, 0), .0085), k=.0015), (-.0, -.04, -.03), (.09, .24, .03), .0046); c.v('scuro', gira(scatola((-.022, .0, 0), (.052, .020, .0135), .007), 0, 0, -.18), (-.09, -.05, -.03), (.05, .05, .03), .0045); c.v('b', unisci(scatola((.072, .08, 0), (.005, .05, .006), .002), cilindro((.05, .215, 0), (.05, .228, 0), .0145), tubo(curva([(-.0, .025, 0), (-.018, .05, 0), (.014, .075, 0)], 5), .0028), k=0), (-.04, .0, -.03), (.09, .24, .03), .004, 2); c.v('luce', scatola((.045, .145, 0), (.011, .030, .0178), .003), (.02, .1, -.03), (.07, .19, .03), .004, 2)
@ogg('fucile')
def _(c): c.v('a', togli(unisci(scatola((.048, .12, 0), (.032, .17, .021), .009), scatola((.030, -.22, 0), (.030, .15, .016), .010), scatola((.052, .40, 0), (.020, .16, .016), .006), k=.014), *[scatola((.052, .30 + i * .035, .018), (.010, .010, .004), .002) for i in range(6)], *[scatola((.052, .30 + i * .035, -.018), (.010, .010, .004), .002) for i in range(6)], k=.002), (-.02, -.40, -.04), (.10, .60, .04), .0062); c.v('scuro', unisci(gira(scatola((-.025, .0, 0), (.055, .019, .0135), .007), 0, 0, -.18), scatola((-.005, .17, 0), (.050, .022, .012), .005), cilindro((.052, .54, 0), (.052, .70, 0), .0115), scatola((.030, -.375, 0), (.038, .010, .018), .005), k=.002), (-.10, -.41, -.04), (.11, .73, .04), .0058); c.v('metallo', unisci(cilindro((.100, .04, 0), (.100, .21, 0), .0165), *[cilindro((.100, y, 0), (.100, y + .025, 0), .0205) for y in (.03, .195)], *[scatola((.085, y, 0), (.012, .008, .006), .002) for y in (.08, .17)], cilindro((.052, .69, 0), (.052, .74, 0), .0165), k=0), (.02, .0, -.03), (.13, .76, .03), .005, 2); c.v('luce', unisci(scatola((.048, .10, 0), (.012, .055, .0225), .004), cilindro((.100, .222, 0), (.100, .224, 0), .013), k=0), (.02, .03, -.03), (.13, .24, .03), .0045, 2)
@ogg('balestra')
def _(c): c.v('a', unisci(scatola((.035, .08, 0), (.024, .24, .017), .008), scatola((.02, -.20, 0), (.032, .08, .015), .010), k=.012), (-.03, -.30, -.03), (.08, .34, .03), .0056); c.v('b', tubo(curva([(.045, .20, -.29), (.045, .285, -.15), (.045, .31, 0), (.045, .285, .15), (.045, .20, .29)], 6), interpola([.006, .012, .0155, .012, .006], 25)), (.01, .17, -.32), (.08, .34, .32), .006); c.v('metallo', unisci(tubo([(.050, .20, -.29), (.056, .0, 0), (.050, .20, .29)], .0022), tubo([(.064, .0, 0), (.064, .36, 0)], .0055), cono((.064, .345, 0), (.064, .40, 0), .0125), scatola((.06, .0, 0), (.012, .014, .012), .004), k=0), (.02, -.03, -.31), (.09, .42, .31), .0044, 2); c.v('scuro', gira(scatola((-.025, .0, 0), (.055, .019, .0135), .007), 0, 0, -.18), (-.10, -.05, -.03), (.05, .05, .03), .0045)
@ogg('arco', lato='l')
def _(c): c.v('a', tubo(curva([(-.11, -.66, 0), (-.005, -.62, 0), (.055, -.32, 0), (.0, -.06, 0), (0, .06, 0), (.055, .32, 0), (-.005, .62, 0), (-.11, .66, 0)], 7), interpola([.005, .008, .013, .0155, .0155, .013, .008, .005], 50)), (-.15, -.70, -.04), (.10, .70, .04), .0062); c.v('osso', tubo([(-.07, -.645, 0), (-.07, .645, 0)], .0018), (-.09, -.66, -.02), (-.05, .66, .02), .0035, 2); manico(c, -.06, .06, .018)
@ogg('lanterna', pende=[(0, .012, 0), (0, -.20, 0)])
def _(c): g = -.20; c.v('a', unisci(tubo(curva([(0, .012, 0), (.035, -.012, 0), (.045, -.06, 0), (.036, g + .09, 0)], 5), .0042), tubo(curva([(0, .012, 0), (-.035, -.012, 0), (-.045, -.06, 0), (-.036, g + .09, 0)], 5), .0042), profilo((0, g, 0), [(.0, .135), (.018, .128), (.048, .092), (.050, .080), (.0, .078)]), cilindro((0, g - .085, 0), (0, g - .066, 0), .052, .049), *[capsula((math.sin(a) * .044, g - .07, math.cos(a) * .044), (math.sin(a) * .044, g + .085, math.cos(a) * .044), .0042) for a in np.arange(6) * 1.0472], k=.002), (-.07, -.31, -.07), (.07, .03, .07), .0048); c.v('b', ellisse((0, g, 0), (.026, .046, .026)), (-.04, g - .06, -.04), (.04, g + .06, .04), .005)
@ogg('megafono')
def _(c): c.v('a', interseca(guscio(profilo((.07, .05, 0), [(.022, -.13), (.026, -.02), (.095, .17), (.0, .17), (.0, -.13)]), .0035) if False else togli(profilo((.07, .05, 0), [(.0, -.13), (.024, -.13), (.029, -.02), (.100, .18), (.0, .18)]), profilo((.07, .05, 0), [(.0, .02), (.018, .02), (.093, .19), (.0, .19)]), k=.002), lambda p: p * 0 @ V(0, 0, 0) - 1, k=0), (-.05, -.10, -.12), (.19, .25, .12), .0056); c.v('b', unisci(toro((.07, .228, 0), .098, .0062), cilindro((.07, -.10, 0), (.07, -.075, 0), .030), tubo(curva([(.045, .0, 0), (.0, .0, 0), (.0, -.06, 0)], 5), .011), k=.002), (-.05, -.12, -.12), (.19, .25, .12), .0054)
@ogg('libro', lato='l')
def _(c): a = lambda s: gira(scatola((s * .075, 0, .0), (.075, .105, .007), .003), 0, s * -.22, 0); c.v('a', unisci(a(1), a(-1), capsula((0, -.10, -.004), (0, .10, -.004), .010), k=.002), (-.17, -.13, -.05), (.17, .13, .06), .0048); pag = lambda s: gira(scatola((s * .070, 0, .018), (.066, .098, .012), .004), 0, s * -.22, 0); c.v('b', togli(unisci(pag(1), pag(-1), k=.008), *[gira(scatola((s * .070, y, .0305), (.045, .0018, .002), .0005), 0, s * -.22, 0) for s in (1, -1) for y in np.linspace(-.07, .07, 8)], k=0), (-.17, -.12, -.02), (.17, .12, .07), .0042, 2)
@ogg('ventaglio', lato='l')
def _(c):
    n = 13; A = np.linspace(-.95, .95, n); c.v('b', unisci(*[capsula((0, 0, (i - 6) * .0008), (math.sin(a) * .25, math.cos(a) * .25, (i % 2) * .008), .0048, .0042) for i, a in enumerate(A)], k=0), (-.25, -.03, -.03), (.25, .28, .03), .0044, 2); t = np.linspace(0, 1, (n - 1) * 2 + 1); a = -.95 + 1.9 * t; z = (np.arange(len(t)) // 1 % 4 < 2) * .009; P = np.concatenate([np.stack([np.sin(a) * r, np.cos(a) * r, z + k], 1) for r in (.10, .175, .255) for k in (0,)]); m = len(t); q = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(2) for j in range(m - 1)]; c.aggiungi('a', P, np.array([x for u in q for x in ((u[0], u[1], u[2]), (u[0], u[2], u[3]))])); c.fino.append(3)
@ogg('valigetta')
def _(c): c.v('a', togli(scatola((0, .0, -.0) if False else (.085, .0, 0), (.070, .17, .040), .014), scatola((.085, 0, 0), (.09, .2, .0016), .0005), k=.003), (-.0, -.19, -.06), (.17, .19, .06), .0062); c.v('b', unisci(tubo(curva([(.018, -.05, 0), (.0, -.045, 0), (.0, .045, 0), (.018, .05, 0)], 5), .0085), *[scatola((.022, y, 0), (.012, .016, .0435), .004) for y in (-.11, .11)], *[scatola((.15, y * 1., z), (.010, .018, .014), .004) for y in (-.16, .16) for z in (-.03, .03)], k=0), (-.03, -.19, -.06), (.18, .19, .06), .0048, 2)
@ogg('tazza', lato='l')
def _(c): c.v('a', unisci(togli(profilo((.0, .02, 0), [(.0, -.05), (.028, -.05), (.038, .05), (.0, .05)]), profilo((0, .02, 0), [(.0, -.038), (.023, -.038), (.0325, .06), (.0, .06)]), k=.002), toro((.046, .018, 0), .020, .0052, (0, 0, 1)), k=.002), (-.05, -.05, -.05), (.08, .09, .05), .004); c.v('b', C0(.040, .052, .034), (-.045, .03, -.045), (.045, .065, .045), .0045, 2); c.v('luce', unisci(tubo(curva([(.0, .07, 0), (.012, .10, .006), (-.008, .13, 0), (.006, .165, 0)], 5), interpola([.004, .005, .004, .001], 16)), k=0), (-.03, .06, -.03), (.03, .18, .03), .004, 1) if False else None
def globo(c, l): d = PALMO[l] * 1.; o, M = presa(l); q = M @ (d * .060 + (M[0] * .045)); c.v('a', sfera(q, .047), q - .07, q + .07, .006); c.v('b', unisci(*[lambda p, k=k: np.abs(lung(p - q) - .058) - .0022 + np.maximum(np.abs((p - q) @ k) - .004, 0) for k in (unit(V(1, .6, 0)), unit(V(-.5, 1, .8)))], k=0), q - .07, q + .07, .004, 2)
@ogg('globo', lato='l')
def _(c): globo(c, 'l')
@ogg('globo-destro')
def _(c): globo(c, 'r')
AVA = {l: (V(*J[f'lowerarm_{l}']), V(*J[f'hand_{l}'])) for l in 'lr'}
def braccio(l, t=.62, fuori=.0):
    """Terna sull'avambraccio: y verso la mano, z in fuori."""
    a, b = AVA[l]; y = unit(b - a); z = V(1 if l == 'l' else -1, 0, .25); z = unit(z - y * (y @ z)); x = np.cross(y, z); return a + (b - a) * t + z * fuori, np.stack([x, y, z])
@ogg('scudo', osso='lowerarm_l', a=braccio('l', .55, .060))
def _(c): v = arrotonda(np.array([(-.17, -.23), (0, -.27), (.17, -.23), (.175, .06), (0, .31), (-.175, .06)]), .05); cu = lambda x, y: -1.15 * x ** 2 - .35 * y ** 2; c.v('a', lastra(v, .010, curva=cu), (-.2, -.3, -.07), (.2, .34, .04), .0072); c.v('b', togli(lastra(v, .0155, curva=cu), lastra(v * .88, .05, curva=cu), k=.003), (-.2, -.3, -.08), (.2, .34, .05), .0072); c.v('metallo', unisci(ellisse((0, .0, .012), (.050, .050, .024)), lastra([(-.012, -.21), (.012, -.21), (.012, .24), (-.012, .24)], .013, curva=cu), lastra([(-.14, -.012), (.14, -.012), (.14, .012), (-.14, .012)], .013, curva=cu), k=.005), (-.17, -.24, -.05), (.17, .27, .05), .0058, 2)
@ogg('scudo-tondo', osso='lowerarm_l', a=braccio('l', .55, .055))
def _(c): cup = lambda p: lung(p - V(0, 0, -.30)) - .345; c.v('a', lambda p: np.maximum(np.abs(cup(p)) - .0075, lung(p[..., :2]) - .215), (-.24, -.24, -.10), (.24, .24, .07), .0075); c.v('b', unisci(lambda p: np.hypot(lung(p[..., :2]) - .215, cup(p)) - .0115, lambda p: np.hypot(lung(p[..., :2]) - .115, cup(p) - .005) - .0075, k=0), (-.24, -.24, -.10), (.24, .24, .07), .0066); c.v('metallo', interseca(gonfia(sfera((0, 0, .025), .052), 0), lambda p: -cup(p), k=.004), (-.07, -.07, .0), (.07, .07, .1), .0058)
@ogg('trave', osso='spine_03', a=(V(-.19, 1.575, .01), np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)])))
def _(c): c.v('a', togli(unisci(scatola((0, .05, .055), (.062, .62, .010), .003), scatola((0, .05, -.055), (.062, .62, .010), .003), scatola((0, .05, 0), (.010, .62, .055), .003), k=.004), *[cilindro((-.03, y, 0), (.03, y, 0), .022) for y in np.linspace(-.45, .55, 6)], k=.002), (-.08, -.60, -.08), (.08, .70, .08), .0085); c.v('b', unisci(*[sfera((x, y, s * .066), .0075) for x in (-.042, .042) for y in np.linspace(-.52, .62, 8) for s in (1, -1)], k=0), (-.06, -.56, -.09), (.06, .66, .09), .0055, 1)
@ogg('lastra', osso='spine_03', a=(V(-.20, 1.62, .0), np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)])))
def _(c): c.v('a', mosso(scatola((0, 0, 0), (.16, .36, .055), .012), .010, 3, 3, 'sassi'), (-.2, -.4, -.09), (.2, .4, .09), .0095)
@ogg('chitarra', osso='spine_02', a=(V(.02, 1.10, .17), ruota3(0, .12, -1.02).T))
def _(c): corpo = lambda p: unisci(lambda q: lung(q[..., :2] / V(1, .92)) - .125, lambda q: lung(q[..., :2] - V(0, .17)) - .092, k=.05)(p); c.v('a', lambda p: np.maximum(np.maximum(corpo(p), np.abs(p[..., 2]) - .022), .05 - lung(p[..., :2] - V(.115, .225))), (-.16, -.15, -.05), (.16, .29, .05), .0072); c.v('scuro', unisci(scatola((0, .46, .020), (.020, .27, .0075), .003), scatola((0, -.06, .025), (.030, .012, .006), .003), scatola((0, .065, .025), (.030, .009, .005), .002), k=0), (-.05, -.09, -.0), (.05, .75, .05), .005); c.v('b', unisci(scatola((-.006, .77, .014), (.036, .060, .0085), .006), *[cilindro((s * .030, .735 + i * .032, .014), (s * .052, .735 + i * .032, .014), .006) for s in (1, -1) for i in range(3)], scatola((0, .02, .0235), (.085, .05, .0016), .001), k=0), (-.10, -.06, -.02), (.10, .85, .05), .0048, 2); c.v('metallo', unisci(*[capsula((x, -.06, .033), (x * .8, .72, .029), .0011) for x in (-.0125, -.004, .004, .0125)], k=0), (-.03, -.09, .01), (.03, .75, .05), .0032, 1)
@ogg('arpa', osso='spine_03', a=(V(.20, 1.30, .17), ruota3(0, .5, .12).T))
def _(c): c.v('a', unisci(tubo(curva([(-.13, -.28, 0), (-.16, .0, 0), (-.13, .26, 0), (-.06, .33, 0), (.03, .28, 0), (.12, .30, 0), (.15, .24, 0)], 6), interpola([.015, .014, .016, .018, .014, .015, .008], 37)), tubo(curva([(-.13, -.28, 0), (.0, -.08, 0), (.13, .22, 0)], 6), interpola([.018, .024, .014], 13)), k=.01), (-.2, -.32, -.05), (.2, .37, .05), .0064); c.v('b', unisci(*[capsula((-.13 + .024 * i, -.255 + .0365 * i, 0), (-.13 + .024 * i, .30 - .01 * abs(i - 3), 0), .0013) for i in range(1, 11)], k=0), (-.15, -.28, -.02), (.16, .33, .02), .0034, 1)
@ogg('incudine')
def _(c): c.v('a', unisci(profilo((0, .0, 0), [(0, 0)]) if False else scatola((.10, .0, 0), (.035, .11, .042), .01), cono((.095, .09, 0), (.085, .22, 0), .036, .006), scatola((.165, 0, 0), (.030, .05, .030), .012), scatola((.20, 0, 0), (.018, .085, .050), .008), k=.02), (.03, -.14, -.07), (.24, .25, .07), .0068); c.v('scuro', tubo(curva([(.07, -.045, 0), (.0, -.03, 0), (.0, .03, 0), (.07, .045, 0)], 5), .0095), (-.03, -.07, -.03), (.09, .07, .03), .0045, 2)
@ogg('frusta')
def _(c): manico(c, -.10, .08, .013); c.v('a', tubo(curva([(0, .08, 0), (.04, .20, .02), (.15, .18, .05), (.20, .02, .03), (.12, -.14, -.02), (-.03, -.18, .0), (-.11, -.04, .04), (-.05, .10, .06), (.08, .08, .07), (.13, -.06, .05), (.08, -.28, .04), (.10, -.48, .03)], 7), interpola([.010, .009, .0085, .008, .0075, .007, .0065, .006, .0055, .005, .004, .002], 78)), (-.15, -.52, -.06), (.24, .25, .11), .0056)
def anello_(o, a, b, n): return lambda p: np.hypot(lung(np.stack([np.maximum(np.abs((p - o) @ a) - .008, 0), (p - o) @ b], -1)) - .0095, (p - o) @ n) - .0036
@ogg('catena-mano', pende=[(0, .0, 0), (.03, -.24, .02), (.02, -.44, .0), (.06, -.66, .03)])
def _(c): q = curva([(0, .06, 0), (.0, -.06, 0), (.03, -.24, .02), (.02, -.44, .0), (.06, -.60, .03)], 10); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); s = np.arange(0, l[-1], .026); Q = np.stack([np.interp(s, l, q[:, i]) for i in range(3)], 1); T = unit(np.gradient(Q, axis=0)); c.v('a', unisci(*[anello_(o, t, unit(np.cross(t, V(1, 0, 0) if i % 2 else V(0, 0, 1))), unit(np.cross(t, np.cross(t, V(1, 0, 0) if i % 2 else V(0, 0, 1))))) for i, (o, t) in enumerate(zip(Q, T))], k=0), (-.05, -.64, -.04), (.11, .09, .07), .0042); c.v('b', unisci(sfera((.06, -.655, .03), .040), *[cono(V(.06, -.655, .03) + d * .035, V(.06, -.655, .03) + d * .068, .010) for d in unit(np.array([(1, 0, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (.7, .7, 0), (-.7, .7, 0), (.6, -.6, .6), (-.6, -.6, -.6), (0, .7, .7), (0, .7, -.7)], float))], k=.003), (-.03, -.74, -.06), (.15, -.57, .12), .0052)
@ogg('rete', pende=[(.03, .02, 0), (.03, -.18, 0), (.03, -.38, 0), (.03, -.58, 0)])
def _(c): q = []; n = 15; u = np.linspace(-1, 1, 9); f = lambda a, b: V(.03 + .14 * a * (.3 + .7 * (b + 1) / 2), .02 - .30 * (b + 1), .05 * math.sin(a * 2.3 + b) + .04 * a * b); fs = [tubo([f(a, b) for b in np.linspace(-1, 1, n)], .0024) for a in u] + [tubo([f(a, b) for a in np.linspace(-1, 1, n)], .0024) for b in np.linspace(-.85, 1, 11)]; c.v('a', unisci(*fs, k=.001), (-.16, -.62, -.12), (.22, .06, .12), .005); c.v('b', unisci(*[sfera(f(a, 1), .0125) for a in u], k=0), (-.16, -.63, -.12), (.22, -.53, .12), .005, 2)
@ogg('penna')
def _(c): c.v('a', capsula((.02, -.10, .01), (-.01, .22, 0), .004, .0025), (-.03, -.12, -.02), (.04, .24, .03), .0032); P = np.array([(x * .030 * math.sin(min(1, t * 1.25) * math.pi * .86) - .01 * t, .03 + t * .27, .012 * abs(x) + .03 * t ** 2) for t in np.linspace(0, 1, 14) for x in np.linspace(-1, 1, 5)]); q = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(13) for j in range(4)]; c.aggiungi('b', P, np.array([x for u in q for x in ((u[0], u[1], u[2]), (u[0], u[2], u[3]))])); c.fino.append(3)

# --- Mani speciali ---------------------------------------------------------------------------------------------------------------------
def dita(l): return [(f, V(*J[f'{f}_02_{l}']), V(*J[f'{f}_03_{l}'])) for f in ('index', 'middle', 'ring', 'pinky', 'thumb')]
def sulle_mani(nome, tri=(4000, 1500, 450, 130)):
    def d(f):
        def fai(): c = Capo(nome); f(c); c.salva(tri=tri, raggi=20)
        OGG[nome.replace('mani-', 'mani-')] = (fai, None); return f
    return d
@sulle_mani('mani-artigli')
def _(c):
    for l in 'lr':
        for f, a, b in dita(l): u = unit(b - a); p = PALMO[l]; c.volume('a', tubo(curva([b + u * .006, b + u * .040 - p * .004, b + u * .078 + p * .016], 4), interpola([.0105, .0082, .0008], 9)), b - .10, b + .10, .0036, osso=f'{f}_03_{l}', fino=3)
@sulle_mani('mani-pugni', (5000, 1800, 500, 150))
def _(c):
    r = np.random.default_rng(3); MN = np.array([n.split('_')[0] in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb') for n in NOMI_])
    for l in 'lr':
        m = MN & ((X > 0) == (l == 'l')); ce = PB[m].mean(0)
        for k, (d, R) in enumerate([((0, 0, 0), .070)] + [(unit(r.normal(size=3)) * .048, r.uniform(.040, .055)) for _ in range(9)]): P, t = solido(ce + d + unit(r.normal(size=(60, 3))) * R * V(1, .95, 1), 24, r, .007); c.aggiungi('a' if k % 3 else 'b', P, t, osso=f'hand_{l}', tinta=r.uniform(.85, 1.15)); c.fino.append(3)
        pol = V(*J[f'hand_{l}']); g = V(*J[f'lowerarm_{l}']); u = unit(g - pol)
        for i in range(5): a = i * 1.2566; w = unit(np.cross(u, V(0, 0, 1))); z = np.cross(u, w); q = pol + u * .05 + (w * math.cos(a) + z * math.sin(a)) * .045; P, t = solido(q + unit(r.normal(size=(50, 3))) * r.uniform(.030, .038), 22, r, .005); c.aggiungi('b' if i % 2 else 'a', P, t, osso=f'lowerarm_{l}'); c.fino.append(3)
        c.copri(np.where(m, 1., 0.))
@sulle_mani('mani-maglio', (5000, 1800, 500, 150))
def _(c):
    """Pugni meccanici: blocchi d'acciaio con nocche e pistoni."""
    for l in 'lr':
        o, M = presa(l); pol = V(*J[f'hand_{l}']); g = V(*J[f'lowerarm_{l}']); y = unit(pol - g); z = M[1] - y * (y @ M[1]); z = unit(z); R = np.stack([np.cross(y, z), y, z]); w = lambda f: (lambda p: f((p - pol) @ R.T)); lo, hi = pol - .22, pol + .22; c.volume('a', w(togli(unisci(scatola((0, .085, 0), (.056, .070, .066), .016), k=0), *[scatola((0, .15, k), (.07, .03, .0022), .0008) for k in (-.033, 0, .033)], k=.003)), lo, hi, .0068, osso=f'hand_{l}'); c.volume('b', w(unisci(*[scatola((.0, .158, k), (.040, .010, .0125), .005) for k in (-.049, -.0165, .0165, .049)], cilindro((0, -.10, 0), (0, .012, 0), .058, .052, .006), *[capsula((.060 * s, -.08, 0), (.060 * s, .05, 0), .009) for s in (1, -1)], k=.002)), lo, hi, .006, osso=f'hand_{l}'); m = (np.linalg.norm(PB - (pol + y * .08), axis=1) < .14) & (brac > .50); c.copri(np.where(m, 1., 0.))
@sulle_mani('mani-trapano', (4500, 1600, 450, 130))
def _(c):
    l = 'r'; pol = V(*J['hand_r']); g = V(*J['lowerarm_r']); y = unit(pol - g); x = unit(np.cross(y, V(0, 0, 1))); R = np.stack([x, y, np.cross(x, y)]); w = lambda f: (lambda p: f((p - g) @ R.T)); lo, hi = np.minimum(g, pol + y * .4) - .12, np.maximum(g, pol + y * .4) + .12; c.volume('b', w(unisci(cilindro((0, .04, 0), (0, .22, 0), .060, .068, .01), cilindro((0, .22, 0), (0, .27, 0), .050, .044, .006), *[toro((0, k, 0), .066, .006) for k in (.08, .18)], k=.003)), lo, hi, .007, osso='lowerarm_r')
    def pv(p): a = np.arctan2(p[..., 0], p[..., 2]); r = lung(p[..., [0, 2]]); k = p[..., 1]; R0 = .062 * np.clip((.54 - k) / .27, 0, 1) ** .85; return np.maximum(r - R0 * (1 + .20 * np.abs(((a / 6.2832 + k * 13) % 1) * 2 - 1)) , np.maximum(.265 - k, k - .54)) * .6
    c.volume('a', w(pv), lo, hi, .0055, osso='lowerarm_r'); c.copri(np.where((X < 0) & (brac > .44) & (sul > .5), 1., 0.))
@sulle_mani('mani-braccio-gigante', (6000, 2200, 600, 160))
def _(c):
    """Un braccio destro corazzato, grande il doppio dell'altro."""
    S, g, pol = (V(*J[f'{n}_r']) for n in ('upperarm', 'lowerarm', 'hand'))
    def seg(a, b): y = unit(b - a); x = unit(np.cross(y, V(0, 0, 1))); R = np.stack([x, y, np.cross(x, y)]); return lambda f: (lambda p: f((p - a) @ R.T))
    w = seg(S, g); c.volume('a', unisci(sfera(S + V(-.02, .01, 0), .125), k=0), S - .18, S + .18, .0095, osso='upperarm_r'); c.volume('scuro', w(cilindro((0, .08, 0), (0, .30, 0), .060, .064, .01)), np.minimum(S, g) - .1, np.maximum(S, g) + .1, .0078, osso='upperarm_r'); w = seg(g, pol); lo, hi = np.minimum(g, pol) - .18, np.maximum(g, pol) + .18; c.volume('a', w(togli(profilo((0, 0, 0), [(.0, -.03), (.075, -.03), (.098, .07), (.108, .17), (.088, .245), (.0, .245)]), toro((0, .09, 0), .102, .006), toro((0, .18, 0), .108, .006), k=.004)), lo, hi, .009, osso='lowerarm_r'); c.volume('b', w(unisci(toro((0, .235, 0), .086, .013), toro((0, -.02, 0), .076, .012), *[scatola((0, .13, s * .102), (.022, .055, .012), .006) for s in (1, -1)], k=.002)), lo, hi, .0078, osso='lowerarm_r'); c.volume('b', w(unisci(toro((0, .265, 0), .066, .0125), scatola((0, .33, 0), (.055, .055, .066), .02), *[capsula((.0, .37, k), (.035, .43, k), .0165) for k in (-.05, -.0165, .0165, .05)], k=.006)), lo - .25, hi + .25, .009, osso='hand_r'); c.volume('luce', w(unisci(*[sfera((.0, .13, s * .114), .0135) for s in (1, -1)], k=0)), lo, hi, .0055, osso='lowerarm_r', fino=2); c.copri(np.where((X < 0) & (sul > .5) & (brac > .02), 1., 0.))
@sulle_mani('mani-luce', (3000, 1000, 300, 90))
def _(c):
    """Fiammelle che escono dalle mani."""
    r = np.random.default_rng(5); m = np.flatnonzero(np.array([n.split('_')[0] in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb') for n in NOMI_])); [ciuffi(c, k, PB[m], NB[m], q, L, .017, r, giu=-1.2, spess=.4, K=5, punta=1.5, sparso=.3, curva_=-.6, fino=3) for k, q, L in (('a', 90, (.05, .10)), ('b', 60, (.06, .13)))]

def foglio(c, col, contorno, curva_, passo=.03, fino=3, tondo=.02):
    """Lamina sottile: sagoma vista di fronte (x, y), con la profondità data da `curva_`(x, y)."""
    v = np.array(contorno, float); v = arrotonda(v, tondo, 5) if tondo else v; lo, hi = v.min(0) - passo, v.max(0) + passo; nx, ny = np.ceil((hi - lo) / passo).astype(int) + 1; g = np.stack(np.meshgrid(np.linspace(lo[0], hi[0], nx), np.linspace(lo[1], hi[1], ny), indexing='ij'), -1).reshape(-1, 2); i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); a = (i * ny + j).ravel(); p = Panno(np.column_stack([g, np.zeros(len(g))]), np.concatenate([np.stack([a, a + ny, a + ny + 1], 1), np.stack([a, a + ny + 1, a + 1], 1)])).taglia(-poligono2(g, v)); P = p.P.copy(); P[:, 2] = curva_(P[:, 0], P[:, 1]); c.aggiungi(col, P, p.tri, uv=P[:, :2].copy()); c.fino.append(fino)
# --- Ali --------------------------------------------------------------------------------------------------------------------------------
AL = V(.075, 1.40, -.105)
def ali(nome, tri=(9000, 3400, 900, 220), tipo='ala'):
    """Le ali si disegnano a sinistra (x > 0) e si riflettono; due ossa per lato."""
    def d(f):
        def fai():
            c = Capo(nome); f(c); k = len(c.parti); c.extra['osso'] = 'spine_03'; c.extra['catene'] = []; c.extra['ossa'] = ['spine_03']
            for l, s in (('l', 1), ('r', -1)):
                c.extra['catene'] += [{'name': f'ala1_{l}', 'parent': 'spine_03', 'at': [s * AL[0], AL[1], AL[2]], 'kind': tipo}, {'name': f'ala2_{l}', 'parent': f'ala1_{l}', 'at': [s * .42, 1.52, -.20], 'kind': tipo}]; c.extra['ossa'] += [f'ala1_{l}', f'ala2_{l}']
            for q in c.parti[:k]:
                P = q['P']; W = np.zeros((len(P), 5)); g = sm(.30, .52, P[:, 0]); W[:, 1] = 1 - g; W[:, 2] = g; q['pesi'] = W; W2 = W[:, [0, 3, 4, 1, 2]]; c.parti.append({**q, 'P': P * [-1, 1, 1], 'tri': q['tri'][:, ::-1], 'pesi': W2})
            c.fino = c.fino * 2; salva(c, tri=tri, segui='libero', fino=c.fino, raggi=16, medie=4, buio=.5)
        OGG[nome] = (fai, None); return f
    return d
def penna(a, b, w, su, n=7, punta=3.5, conca=.10):
    """Penna piatta con il calamo in rilievo, da `a` a `b`."""
    a, b = V(*a), V(*b); u = unit(b - a); s = unit(np.cross(u, su)); m = np.cross(s, u); t = np.linspace(0, 1, n); W = w * np.minimum(1, .45 + t * 2.2) * (1 - t ** punta) ** .7; A = a + np.outer(t, b - a) + np.outer(-conca * np.linalg.norm(b - a) * t ** 2, m) * 1.; P = np.stack([A - s * (W * .42)[:, None] - m * .004, A + m * .005, A + s * (W * .58)[:, None] - m * .004], 1).reshape(-1, 3); q = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(n - 1) for j in range(2)]; T = np.array([x for z in q for x in ((z[0], z[1], z[2]), (z[0], z[2], z[3]))]); uv = np.stack([np.tile([0, w * .42, w], n), np.repeat(t * np.linalg.norm(b - a), 3)], 1); return P, T, uv
def file(c, col, l, fino=3):
    PP, TT, UU, TI, o = [], [], [], [], 0; r = np.random.default_rng(len(l))
    for P, T, uv in l: PP.append(P); TT.append(T + o); UU.append(uv + r.random()); TI.append(np.full(len(P), r.uniform(.85, 1.15))); o += len(P)
    c.aggiungi(col, np.concatenate(PP), np.concatenate(TT), uv=np.concatenate(UU), tinta=np.concatenate(TI)); c.fino.append(fino)
BR = curva([(.075, 1.40, -.11), (.22, 1.58, -.17), (.42, 1.66, -.20), (.66, 1.60, -.19), (.86, 1.50, -.17)], 8)
def lungo_ala(t): i = t * (len(BR) - 1); k = min(int(i), len(BR) - 2); return BR[k] + (BR[k + 1] - BR[k]) * (i - k)
@ali('ali-piume', (12000, 4600, 1200, 280))
def _(c):
    dz = V(0, 0, -1.); N = 17; c.volume('a', tubo(BR, interpola([.030, .034, .028, .020, .010], len(BR))), (.02, 1.34, -.25), (.92, 1.72, -.05), .0085)
    def remi(n, da, L0, L1, w, dir0, dir1, z, t0=.12, t1=1.): return [penna(lungo_ala(t) + dz * z, lungo_ala(t) + dz * z + unit(V(*dir0) * (1 - q) + V(*dir1) * q) * (L0 + (L1 - L0) * q), w, V(0, 0, -1)) for q, t in ((i / (n - 1), t0 + (t1 - t0) * i / (n - 1)) for i in range(n))]
    file(c, 'b', remi(15, 0, .34, .66, .105, (.12, -1, .05), (.80, -.62, 0), .004)); file(c, 'a', remi(17, 0, .24, .40, .085, (.10, -1, .05), (.72, -.70, 0), .016, .08, .97)); file(c, 'a', remi(19, 0, .13, .20, .070, (.05, -1, .05), (.66, -.75, 0), .026, .04, .94)); file(c, 'c', remi(17, 0, .07, .10, .050, (.1, -1, -.1), (.6, -.8, -.1), .033, .03, .90), 2)
def membrana(c, col, dita_, n=8, fino=3, conca=.05):
    """Pelle tesa fra più dita (file di punti): superficie a festoni."""
    D = [curva(d, 5) for d in dita_]; m = min(len(d) for d in D); D = [np.stack([np.interp(np.linspace(0, 1, 14), np.linspace(0, 1, len(d)), d[:, i]) for i in range(3)], 1) for d in D]; G = []
    for a, b in zip(D[:-1], D[1:]):
        for k in range(n + (1 if b is D[-1] else 0)): t = k / n; q = a * (1 - t) + b * t; f = 4 * t * (1 - t); s = np.linspace(0, 1, 14)[:, None]; q = q + (q[0] - q) * (f * .20 * s ** 2) + V(0, 0, -1) * conca * f * s * .6; G.append(q)
    G = np.array(G); A, B_ = G.shape[:2]; i, j = np.meshgrid(np.arange(A - 1), np.arange(B_ - 1), indexing='ij'); a = (i * B_ + j).ravel(); c.aggiungi(col, G.reshape(-1, 3), np.concatenate([np.stack([a, a + B_, a + B_ + 1], 1), np.stack([a, a + B_ + 1, a + 1], 1)])); c.fino.append(fino)
DRA = [[(.075, 1.42, -.11), (.10, 1.20, -.14), (.12, .98, -.15)], [(.40, 1.72, -.21), (.38, 1.34, -.23), (.34, .90, -.20)], [(.40, 1.72, -.21), (.58, 1.36, -.24), (.66, .96, -.20)], [(.40, 1.72, -.21), (.74, 1.52, -.23), (.96, 1.20, -.18)], [(.40, 1.72, -.21), (.76, 1.76, -.20), (1.10, 1.56, -.14)]]
@ali('ali-drago')
def _(c): D = [[(.075, 1.42, -.11), (.10, 1.20, -.14), (.12, .98, -.15)]] + DRA[1:]; membrana(c, 'b', [[(.075, 1.42, -.11), (.24, 1.60, -.17), (.40, 1.72, -.21)][::1] if False else D[0]] + D[1:]); c.volume('a', unisci(tubo(curva([(.06, 1.40, -.10), (.20, 1.55, -.16), (.40, 1.72, -.21)], 6), interpola([.032, .026, .024], 13)), *[tubo(curva(d, 6), interpola([.016, .011, .003], 13)) for d in D[1:]], cono((.40, 1.72, -.21), (.43, 1.82, -.19), .014), k=.008), (0, .86, -.30), (1.15, 1.86, -.05), .0095)
@ali('ali-falena')
def _(c):
    zc = lambda z: (lambda x, y: z - .10 * np.clip(x, 0, 9) ** 1.5 + .006 * np.sin(y * 22 + x * 9)); foglio(c, 'b', [(.06, 1.36), (.34, 1.30), (.62, 1.06), (.54, .80), (.30, .74), (.10, 1.02)], zc(-.130), tondo=.12); foglio(c, 'a', [(.06, 1.34), (.10, 1.50), (.52, 1.84), (.92, 1.86), (.80, 1.50), (.58, 1.22), (.24, 1.22)], zc(-.118), tondo=.12)
    for (x, y), R in (((.62, 1.60), .070), ((.40, .98), .052)):
        for q, k, h in ((1., 'c', .008), (.62, 'scuro', .011), (.28, 'c', .014)):
            for sg in (1, -1): A = np.linspace(0, 6.2832, 21)[:-1]; foglio(c, k, np.stack([x + np.cos(A) * R * q, y + np.sin(A) * R * q], 1), lambda X_, Y_, sg=sg, h=h: (-.118 if y > 1.2 else -.130) - .10 * np.clip(X_, 0, 9) ** 1.5 + .006 * np.sin(Y_ * 22 + X_ * 9) + sg * h * .5, .014, 2, 0)
    c.volume('c', unisci(*[tubo(curva([V(*p) + V(0, 0, 0) for p in q], 5), interpola([.0065, .005, .002], 11)) for q in ([(.07, 1.44, -.118), (.30, 1.66, -.13), (.86, 1.85, -.196)], [(.07, 1.40, -.118), (.40, 1.50, -.142), (.80, 1.58, -.188)], [(.08, 1.30, -.128), (.34, 1.14, -.148), (.54, .92, -.168)])], k=0), (.03, .86, -.24), (.92, 1.90, -.09), .0062, fino=2)
@ali('ali-insetto', tipo='insetto')
def _(c):
    for a, L, w, o in ((.38, .78, .100, (.05, 1.42, -.115)), (-.28, .62, .084, (.05, 1.33, -.122))):
        t = np.linspace(0, 1, 15); bordo = lambda k: np.stack([t * L, k * w * np.sin(np.clip(t * 1.02, 0, 1) ** .8 * math.pi) ** .55 * (.45 + .6 * t)], 1); R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]); pos = lambda q: (q @ R.T) + V(o[0], o[1]); v = pos(np.concatenate([bordo(1.), bordo(-.85)[::-1][1:-1]])); zc = lambda x, y: o[2] - .20 * np.clip(x - .05, 0, 9); foglio(c, 'a', v, zc, .028, tondo=0); ve = [pos(np.stack([t * L * .97, k * bordo(1.)[:, 1]], 1)) for k in (.96, .45, 0, -.42, -.82)] + [pos(np.array([[u * L, bordo(1.)[int(u * 14), 1] * .95], [u * L - .03, 0], [u * L, -bordo(1.)[int(u * 14), 1] * .8]])) for u in (.35, .55, .75)]
        for q in ve: P = np.column_stack([q, zc(q[:, 0], q[:, 1])]); c.volume('b', tubo(P, interpola([.0062, .0045, .0022], len(P))), P.min(0) - .012, P.max(0) + .012, .0058, fino=2)
@ali('ali-vela')
def _(c): v = np.array([(.06, 1.52), (.34, 1.86), (.92, 1.72), (.78, 1.30), (.60, .88), (.10, 1.14)]); foglio(c, 'a', v, lambda x, y: -.12 - .16 * x + .02 * np.sin(y * 9), .04, tondo=.05); c.volume('b', unisci(*[tubo(curva([V(.07, 1.40, -.125), V(*(q * .55 + V(.07, 1.40) * .45), -.13 - .16 * q[0] * .6), V(*q, -.12 - .16 * q[0])], 5), interpola([.011, .009, .0035], 11)) for q in v[1:5]], *[tubo([V(*a, -.12 - .16 * a[0]), V(*b, -.12 - .16 * b[0])], .0062) for a, b in zip(v[1:4], v[2:5])], k=.002), (.0, .84, -.32), (.98, 1.90, -.06), .0078)
@ali('ali-aliante')
def _(c): v = np.array([(.05, 1.50), (.48, 1.62), (1.02, 1.52), (.92, 1.40), (.62, 1.33), (.34, 1.20), (.06, 1.04)]); foglio(c, 'a', v, lambda x, y: -.135 - .12 * x - .05 * np.clip(1.5 - y, 0, 1) ** 2, .035, tondo=.01); c.volume('b', unisci(tubo(curva([(.04, 1.50, -.135), (.48, 1.625, -.19), (1.03, 1.52, -.255)], 7), interpola([.0155, .014, .006], 15)), *[tubo([(a[0], a[1], -.135 - .12 * a[0]), (b[0], b[1], -.135 - .12 * b[0])], [.0085, .004]) for a, b in (((.18, 1.545), (.34, 1.21)), ((.48, 1.61), (.62, 1.34)), ((.76, 1.58), (.91, 1.41)))], *[capsula((.05, y, -.125), (.05, y - .12, -.120), .018) for y in (1.46, 1.26)], k=.002), (.0, 1.02, -.30), (1.07, 1.68, -.08), .0076); c.volume('luce', unisci(*[sfera((x, 1.60 - .12 * abs(x - .5), -.15 - .12 * x), .011) for x in (.3, .6, .95)], k=0), (.2, 1.5, -.3), (1.02, 1.65, -.14), .0058, fino=2)
@ali('ali-pietra')
def _(c):
    r = np.random.default_rng(7); c.volume('b', tubo(BR, interpola([.040, .046, .038, .028, .014], len(BR))), (.0, 1.32, -.27), (.94, 1.74, -.04), .0095)
    for i in range(11):
        t = .10 + .9 * i / 10; o = lungo_ala(t); d = unit(V(.15 + .55 * t, -1 + .35 * t, 0)); L = .22 + .34 * t; w = .050; s = V(-d[1], d[0], 0); P = np.concatenate([o + np.outer(r.uniform(0, .15, 8), d) * L + np.outer(r.uniform(-1, 1, 8), s) * w + np.outer(r.choice([-.030, -.006], 8), V(0, 0, 1)), o + np.outer(r.uniform(.55, .8, 8), d) * L + np.outer(r.uniform(-1, 1, 8), s) * w * 1.1 + np.outer(r.choice([-.026, -.006], 8), V(0, 0, 1)), [o + d * L + V(0, 0, -.014)]]); Q, T = solido(P, 30, r, .006); c.aggiungi('a' if i % 3 else 'b', Q, T, tinta=r.uniform(.85, 1.15)); c.fino.append(3)
@ali('ali-costole')
def _(c): c.volume('a', unisci(*[tubo(curva([(.05, 1.44 - .075 * i, -.115), (.30 + .03 * i, 1.64 - .10 * i, -.24), (.60 - .03 * i, 1.56 - .13 * i, -.20), (.74 - .07 * i, 1.28 - .12 * i, -.06)], 7), interpola([.016, .0145, .0105, .0015], 22)) for i in range(5)], k=0), (.0, .76, -.32), (.80, 1.74, .0), .0085)
@ali('ali-luce')
def _(c): file(c, 'a', [penna(V(.07, 1.44 - .03 * i, -.12), V(.07, 1.44 - .03 * i, -.12) + unit(V(math.cos(a), math.sin(a), -.18)) * L, .085, V(0, 0, -1), 8, 2., -.05) for i, (a, L) in enumerate(((.95, .78), (.62, .86), (.28, .82), (-.06, .70), (-.42, .56), (-.80, .42)))])

# --- Code ------------------------------------------------------------------------------------------------------------------------------
def coda(nome, punti, tri=(4500, 1700, 500, 140)):
    def d(f):
        def fai():
            c = Capo(nome); q = curva(punti, 6); f(c, q); n = len(punti); c.extra['osso'] = 'pelvis'; c.extra['catene'] = [{'name': f'coda{i + 1}', 'parent': 'pelvis' if i == 0 else f'coda{i}', 'at': list(map(float, p)), 'kind': 'coda', 'along': (np.array(punti[i + 1]) - np.array(p)).round(4).tolist()} for i, p in enumerate(punti[:-1])]; c.extra['ossa'] = ['pelvis'] + [f'coda{i + 1}' for i in range(n - 1)]
            for x in c.parti:
                P = x['P']; W = np.zeros((len(P), n)); u = np.linalg.norm(P[:, None] - q[None], axis=-1).argmin(1) / 6; i = np.minimum(u.astype(int), n - 2); k = u - i; W[np.arange(len(P)), i + 1] = 1 - .5 * np.maximum(0, .5 - k) ; W[np.arange(len(P)), i] += .5 * np.maximum(0, .5 - k); x['pesi'] = W
            salva(c, tri=tri, segui='libero', fino=c.fino, raggi=16, medie=4)
        OGG[nome] = (fai, None); return f
    return d
CL = [(0, .965, -.085), (0, .86, -.20), (0, .66, -.33), (0, .46, -.47), (0, .36, -.64), (0, .42, -.80)]
@coda('coda-lunga', CL)
def _(c, q): R = interpola([.046, .040, .032, .024, .016, .004], len(q)); c.volume('a', tubo(q, R), (-.08, .28, -.86), (.08, 1.04, .0), .0085); c.volume('b', unisci(*[cono(q[i] + V(0, .6, -.8) * R[i] * .8, q[i] + V(0, .75, -.75) * (R[i] + .032), R[i] * .55) for i in range(3, len(q) - 3, 3)], k=0), (-.08, .28, -.88), (.08, 1.06, .0), .0062, fino=2)
@coda('coda-sottile', CL)
def _(c, q): c.volume('a', tubo(q, interpola([.020, .016, .0125, .0095, .007, .0035], len(q))), (-.05, .28, -.86), (.05, 1.02, .0), .0062)
@coda('coda-folta', CL, (7000, 2600, 700, 180))
def _(c, q):
    R = interpola([.036, .058, .078, .080, .062, .012], len(q)); f = mosso(tubo(q, R), .006, 9, 2); P, t = superficie(f, (-.12, .24, -.90), (.12, 1.06, .0), .013); c.aggiungi('a', P, t, tinta=.85); c.fino.append(3); n = normali(P, t); T = unit(np.gradient(q, axis=0)); i = np.linalg.norm(P[:, None] - q[None], axis=-1).argmin(1); r = np.random.default_rng(2); g = T[i]; n2 = unit(n * .6 + g); dx = i > len(q) * .72
    for col, m, k in (('a', ~dx, 330), ('b', dx, 130)): ciuffi(c, col, P[m], n2[m], k, (.06, .11), .030, r, da_corpo=False, giu=0, spess=.35, K=4, punta=2.2, sparso=.18, curva_=.1, fino=3)
@coda('coda-piume', CL, (5000, 1800, 500, 140))
def _(c, q): file(c, 'a', [penna(V(s * .02 * k, .97, -.09), V(s * (.05 + .075 * k), .46 + .05 * k, -.42 - .03 * (2 - k)), .085, V(0, .6, -1)) for s in (1, -1) for k in range(4)]); file(c, 'b', [penna(V(s * .015 * k, .98, -.09), V(s * (.03 + .06 * k), .70 + .03 * k, -.30), .070, V(0, .6, -1)) for s in (1, -1) for k in range(4)], 2)
@coda('coda-pesce', CL)
def _(c, q): R = interpola([.060, .052, .038, .026, .018, .010], len(q)); c.volume('a', tubo(q, R), (-.10, .28, -.86), (.10, 1.06, .0), .0088); [pinna(c, s, (0, .40, -.74), [.20, .16, .10], (-25, 62) if s > 0 else (-25, 62), 1.1, ('a', 'b'), curva_=.2) for s in (1, -1)]; c.volume('b', lambda p: np.maximum(np.abs(p[..., 0]) - .004, np.minimum.reduce([lung((p[..., 1:] - V(q[i][1], q[i][2])) ) - R[i] - .045 * math.sin(i / len(q) * 3.1) for i in range(4, len(q) - 4, 2)])), (-.02, .28, -.86), (.02, 1.06, .0), .0078, fino=2)

# --- Cose che girano intorno --------------------------------------------------------------------------------------------------------------
def orbita(nome, colori, quanti, raggio=(.50, .66), alto=(.50, 1.40), tri=(3000, 1100, 320, 90)):
    def d(f):
        def fai():
            c = Capo('orbita-' + nome); r = np.random.default_rng(len(nome) * 7 + quanti); c.extra['osso'] = 'spine_01'; c.extra['catene'] = [{'name': 'orbita', 'parent': 'spine_01', 'at': [0., 1.05, 0.], 'kind': 'orbita'}]; c.extra['ossa'] = ['spine_01', 'orbita']; per = {}
            for i in range(quanti):
                a = i / quanti * 6.2832 + r.uniform(-.2, .2); R = r.uniform(*raggio); o = V(math.sin(a) * R, r.uniform(*alto), math.cos(a) * R); M = ruota3(*r.uniform(-3, 3, 3)); tg = V(math.cos(a), 0, -math.sin(a)); out = f(i, r, o, tg); parti = out if isinstance(out, list) else [(colori[i % len(colori)], out)]
                for col, (P, t) in parti: Q = P + o if getattr(f, 'dritto', False) else P @ M + o; per.setdefault(col, []).append((Q, t))
            for col, l in per.items(): k = np.cumsum([0] + [len(x[0]) for x in l]); P = np.concatenate([x[0] for x in l]); W = np.zeros((len(P), 2)); W[:, 1] = 1; c.aggiungi(col, P, np.concatenate([t + o for (_, t), o in zip(l, k)]), pesi=W); c.fino.append(3)
            salva(c, tri=tri, segui='libero', fino=c.fino, raggi=12, medie=4)
        OGG['orbita-' + nome] = (fai, None); return f
    return d
dr = lambda f: (setattr(f, 'dritto', True), f)[1]
pezzetto = lambda f, r, p: superficie(f, (-r, -r, -r), (r, r, r), p)
@orbita('sassi', 'ab', 11)
def _(i, r, o, t): return solido(unit(r.normal(size=(40, 3))) * r.uniform(.035, .075) * V(1, .8, .9), 24, r, .005)
@orbita('schegge', 'ab', 14)
def _(i, r, o, t): P, q = scheggia(r); return P * r.uniform(.08, .15) * V(.8, 1, .35), q
@orbita('cubi', 'ab', 12)
def _(i, r, o, t): k = r.uniform(.022, .042); return pezzetto(scatola((0, 0, 0), (k, k, k), .005), k * 1.4, k * .22)
@orbita('fogli', 'ab', 12)
def _(i, r, o, t): u, v = np.meshgrid(np.linspace(-1, 1, 6), np.linspace(-1, 1, 7)); k = r.uniform(.8, 1.1); P = np.stack([u.ravel() * .065 * k, v.ravel() * .088 * k, .022 * np.sin(u.ravel() * 1.6 + r.random() * 6) + .014 * v.ravel() ** 2], 1); a = (np.arange(6)[:, None] * 6 + np.arange(5)).ravel(); return P, np.concatenate([np.stack([a, a + 1, a + 7], 1), np.stack([a, a + 7, a + 6], 1)])
def esa(r_, h): return interseca(cilindro((0, -h, 0), (0, h, 0), r_ * 1.15, r_ * 1.15, .001), lambda p: np.maximum.reduce([np.abs(p[..., 0] * math.cos(a) + p[..., 2] * math.sin(a)) - r_ for a in (0, 1.0472, 2.0944)]), k=.001)
@orbita('bulloni', 'ab', 14)
def _(i, r, o, t): return pezzetto(togli(esa(.022, .010), cilindro((0, -.03, 0), (0, .03, 0), .0115), k=.001), .036, .0045) if i % 2 else pezzetto(unisci(esa(.020, .007), cilindro((0, 0, 0), (0, .05, 0), .0095), *[toro((0, .018 + k * .008, 0), .0095, .0018) for k in range(4)], k=.001), .06, .0052)
def dro(i, r, o, t): return [('a', pezzetto(unisci(ellisse((0, 0, 0), (.030, .013, .030)), *[capsula((0, 0, 0), (x, .004, z), .0045) for x in (-.042, .042) for z in (-.042, .042)], *[toro((x, .008, z), .019, .0032) for x in (-.042, .042) for z in (-.042, .042)], k=.003), .07, .0055)), ('b', pezzetto(sfera((0, -.006, .026), .0085), .04, .004))]
orbita('droni', 'ab', 8, alto=(.9, 1.42))(dr(dro))
@orbita('braci', 'ab', 26, (.34, .62), (.5, 1.85))
def _(i, r, o, t): k = r.uniform(.006, .014); return solido(unit(r.normal(size=(20, 3))) * k * V(.7, 1.3, .7), 14, r, 0)
@orbita('neve', 'ab', 24, (.34, .64), (.4, 1.85))
def _(i, r, o, t): k = r.uniform(.014, .024); return pezzetto(unisci(*[capsula(-V(math.cos(a), math.sin(a), 0) * k, V(math.cos(a), math.sin(a), 0) * k, k * .11) for a in (0, 1.0472, 2.0944)], *[capsula(V(math.cos(a), math.sin(a), 0) * k * .6, V(math.cos(a + .5), math.sin(a + .5), 0) * k * .95, k * .09) for a in np.arange(6) * 1.0472], k=0), k * 1.3, k * .17)
def stella_(k, n=4): return lambda p: np.maximum(lung(p[..., :2]) - k * (.34 + .66 * np.abs(np.cos(np.arctan2(p[..., 1], p[..., 0]) * n / 2)) ** 5), np.abs(p[..., 2]) - k * .22 * np.clip(1 - lung(p[..., :2]) / k, .08, 1)) * .6
@orbita('stelle', 'ab', 16)
def _(i, r, o, t): k = r.uniform(.022, .042); return pezzetto(stella_(k), k * 1.15, k * .13)
@orbita('bolle', 'ab', 16)
def _(i, r, o, t): k = r.uniform(.016, .050); return pezzetto(sfera((0, 0, 0), k), k * 1.3, k * .24)
@orbita('sabbia', 'ab', 70, (.30, .66), (.25, 1.6), (2200, 900, 300, 90))
def _(i, r, o, t): k = r.uniform(.006, .016); return solido(unit(r.normal(size=(16, 3))) * k, 12, r, 0)
def scia(i, r, o, t, w=.014, L=.9): n = 15; a0 = math.atan2(o[0], o[2]); R = math.hypot(o[0], o[2]); s = np.linspace(0, 1, n); a = a0 + s * L * r.uniform(.7, 1.3); W = w * np.sin(s * math.pi) ** .7 + .0008; A = np.stack([np.sin(a) * R, .05 * np.sin(s * 5 + i), np.cos(a) * R], 1) - V(o[0], 0, o[2]); P = np.concatenate([A + V(0, 1, 0) * W[:, None], A + unit(A + V(o[0], 0, o[2])) * W[:, None] * .5, A - V(0, 1, 0) * W[:, None]]); k = np.arange(n - 1); return P, np.concatenate([np.stack([k, k + 1, k + n + 1], 1), np.stack([k, k + n + 1, k + n], 1), np.stack([k + n, k + n + 1, k + 2 * n + 1], 1), np.stack([k + n, k + 2 * n + 1, k + 2 * n], 1)])
orbita('vento', 'ab', 14, (.46, .68), (.45, 1.38))(dr(lambda i, r, o, t: scia(i, r, o, t)))
def acq(i, r, o, t): n = 22; a0 = math.atan2(o[0], o[2]); R = math.hypot(o[0], o[2]); s = np.linspace(0, 1, n); a = a0 + s * 1.5; A = np.stack([np.sin(a) * R, .09 * np.sin(s * 6 + i), np.cos(a) * R], 1) - V(o[0], 0, o[2]); f = unisci(tubo(A, .006 + .020 * np.sin(s * math.pi) ** .8 * (1 + .25 * np.sin(s * 17 + i))), *[sfera(A[int(j)] + r.normal(size=3) * .04, r.uniform(.006, .013)) for j in r.integers(0, n, 5)], k=.01); return superficie(mosso(f, .003, 11, i), A.min(0) - .12, A.max(0) + .12, .009)
orbita('acqua', 'ab', 7, (.48, .62), (.55, 1.34), (5000, 1800, 500, 130))(dr(acq))
def fia(i, r, o, t): k = r.uniform(.05, .09); return superficie(tubo(curva([(0, -k * .5, 0), (k * .12, 0, 0), (-k * .08, k * .7, 0), (k * .10, k * 1.5, 0)], 5), interpola([k * .30, k * .48, k * .26, .001], 16)), (-k, -k * 1.3, -k), (k, k * 1.7, k), k * .12)
orbita('fuochi', 'ab', 9)(dr(fia))
def fan(i, r, o, t): k = r.uniform(.8, 1.15); f = scala(unisci(ellisse((0, .02, 0), (.055, .062, .050)), tubo(curva([(0, 0, 0), (.0, -.06, 0), (.035, -.12, 0), (.015, -.17, 0)], 5), interpola([.048, .042, .022, .002], 16)), k=.02), k); g = V(*(o * V(1, 0, 1))); g = unit(g); s = V(g[2], 0, -g[0]); return [('a', superficie(f, (-.09, -.21, -.09), (.09, .11, .09), .0095)), ('b', superficie(unisci(*[ellisse(g * .046 * k + s * x + V(0, .03, 0), (.010, .014, .010)) for x in (-.02, .02)], ellisse(g * .050 * k + V(0, -.004, 0), (.009, .014, .009)), k=0), (-.08, -.03, -.08), (.08, .07, .08), .005))]
orbita('fantasmi', 'ab', 5, (.56, .68), (.8, 1.38))(dr(fan))
def fog(i, r, o, t): P, T, _ = penna((0, 0, 0), (.0, r.uniform(.06, .10), .0), .052, V(0, 0, 1), 6, 2.2, .25); return P, T
orbita('foglie', 'ab', 18)(fog)
def ape(i, r, o, t): M = np.stack([t, V(0, 1, 0), np.cross(t, V(0, 1, 0))]); m = lambda q: (q[0] @ M, q[1]); return [('a', m(pezzetto(ellisse((0, 0, 0), (.0185, .012, .012)), .026, .0042))), ('b', m(pezzetto(unisci(*[interseca(ellisse((0, 0, 0), (.0195, .0128, .0128)), lambda p, x=x: np.abs(p[..., 0] - x) - .0024, k=.0005) for x in (-.007, .003)], sfera((.019, .002, 0), .0075), k=0), .03, .0034))), ('luce', m(pezzetto(unisci(*[gira(ellisse((-.002, .015, s * .012), (.008, .0016, .014)), s * .5) for s in (1, -1)], k=0), .032, .0038)))]
orbita('api', 'ab', 18, (.38, .64), (.6, 1.45), (4500, 1600, 420, 120))(dr(ape))
def cla(i, r, o, t): return [('a', pezzetto(profilo((0, 0, 0), [(.0, -.12), (.013, -.12), (.010, -.04), (.030, .06), (.022, .115), (.0, .125)]), .15, .009)), ('b', pezzetto(unisci(cilindro((0, .02, 0), (0, .05, 0), .031, .031), cilindro((0, -.13, 0), (0, -.11, 0), .016), k=0), .15, .009))]
orbita('birilli', 'ab', 6, alto=(.9, 1.36))(dr(cla))
def ane(i, r, o, t): R = .46 + .10 * i; A = np.linspace(0, 6.2832, 73); q = np.stack([np.sin(A) * R, .10 * np.sin(A + i * 2.2), np.cos(A) * R], 1); q0 = q - V(o[0], 0, o[2]) + V(0, 1.10 + .18 * i - o[1], 0); return superficie(tubo(q0, .0075), q0.min(0) - .02, q0.max(0) + .02, .0088)
orbita('anelli', 'ab', 2, tri=(5000, 2000, 600, 160))(dr(ane))
def nub(i, r, o, t): k = r.uniform(.05, .09); return superficie(mosso(unisci(*[sfera(r.normal(size=3) * k * V(.8, .35, .8), k * r.uniform(.5, .9)) for _ in range(5)], k=k * .4), k * .06, 9, i), (-k * 3, -k * 2.2, -k * 3), (k * 3, k * 2.2, k * 3), k * .26)
orbita('nuvole', 'ab', 9, (.34, .55), (.05, .95), (4500, 1600, 420, 120))(dr(nub))
if __name__ == '__main__':
    voglio = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, (f, k) in OGG.items():
        if voglio and not any(n == v or v.endswith('*') and n.startswith(v[:-1]) for v in voglio): continue
        if k is None: f()
        else: c = Arma('mano-' + n, **k); f(c); c.chiudi()
