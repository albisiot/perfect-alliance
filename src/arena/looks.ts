/**
 * Aspetto 3D di ogni eroe nell'arena (D-092), scritto a partire dai ritratti (docs/RITRATTI.md). Una riga per eroe:
 * id, corpo (m, f oppure x se non è umano) con la statura, poi i pezzi. Il significato delle parole sta in `parts.ts`;
 * `fx` è il colore del bordo luminoso e degli effetti. Chi non è umano ha testa e corpo diversi, non solo un accessorio.
 */
const TABLE = `
abat-jour f:.86 s:da8 afro:fc8,edc halo:fc7 robe:636,edc bag:cba orbit:embers,fc6,fd8 fx:fc8
abissa f:1.05 s:532 long:112,224 nude:532 armor:dde,134,4cc scales:3aa crown:111 coral:111,223 orbit:bubbles,9ef,cff fx:4cd
agente-zero m s:eb9 curls:321 beard:321 glasses:ccc jacket:321,222,543 halos:7df,7df fx:7df
airone-bianco f s:a75 short:111 jacket:fff,1a9,1a9 stripe:cde wings:feather,fff,889 fx:dff
ala-cremisi f s:fcb pony:a74 phones:643 suit:c23,922,ddd stripe:eee jet:889,f93 fx:f64
almanacco m:1.08 s:964 afro:777 glasses:c94 robe:125,c94 orbit:papers,fff,fed book:643,edc fx:fd8
ambra f s:b85 bun:a42 jacket:889,2aa,2aa orbs:fb4,fb4 mist:7a6,8b7 fx:fb5
ammiraglio-sereno m:1.05 s:643 buzz:fff beard:eee coat:124,123,fc4 pads:fc4 peak:124,fc4 sash:fc4 fx:adf
anatema f:1.06 s:643 topknot:111,eee iris:fb3 coat:222,111,edc cape:174,edc pads:edc orbit:shards,3e8,2b6 halos:3e8,3e8 fx:4f9
ancora m:1.25 s:556 nude:556 short:222 vest:b52,334 bare:334 cracks:223 fists:445 plates:556,445 orbit:rocks,667,556 fx:99b
antenna f s:b85 bob:211 streak:2af headset:cde,cde jacket:445,334 hooddown:667 halos:4ef,4ef orbit:shards,4ef,fd5 fx:4ef
argano m:1.32 s:e98 short:b63 longbeard:b52,c74 suit:f72,667,eee stripe:eee gloves:643 girder:889 chain:889 fx:fa4
asceta-ilun f s:643 braid:eee robe:778,437 double:6bf ice:def,fff halos:6bf,adf fx:7bf
asteroide m:1.4 s:876 nude:876 head:walrus,876,cba,f93 coat:643,432,a75 stones:876,765 fists:765 orbit:rocks,876,665 fx:f95
astra-nova f s:edd iris:fff short:eee,fff eyes:fff suit:326,99b,fd8 cracks:fe9 cape:f8c,fc6 fx:fda
astrolabio m s:eb9 wild:b85 coat:138,223,db4 halos:db5,fc6 orb:fd6 orbit:stars,def,fd6 fx:fc6
babau x:1.12 trunk:223,112,223 head:shadow,223,112,fe5 fluff:223,334 cape:657,768 hood:657 claws:112 glow:.1 fx:fe6
babele f s:da8 bob:ccd glasses:d22 jacket:da3,556,fff orbit:wind,f6a,6cf halos:fc4,6fa fx:fc6
banchiera f:1.06 s:532 short:ccd glasses:db4 jacket:612,322,cde book:111,ccd orb:def beads:db4 fx:dcb
banchisa f:1.18 s:da8 braids:432,cde coat:765,543 fur:edc half:8ce ice:8cf,bef armr:9df,7be orbit:snow,fff,def fx:9df
barbagianni m:1.06 s:ca7 nude:ca7 head:owl,ca7,fff,211 feathers:ca7,887 wings:feather,ca7,998 cape:463 capemantle:463 fx:7e9
barelliera f s:964 short:111 jacket:135,135,ee3 stripe:ee3 phones:889 halos:9df,9df orb:9df bag:d33 fx:9ef
barlume m s:643 curls:fff beard:fff glow:.12 coat:332,221,db4 scarf:a75,c96 orbs:fd8,fd8 halo:fd8 smoke:223,112 fx:fd8
bastione m:1.12 s:c96 short:221 vest:253,def,def stones:445,556 plates:445,334 fists:445 fx:9b8
becchino m:1.08 s:db9 stache:888 slick:777 hat:222,333 coat:332,221,554 shovel:643,889 double:two,bcd fx:bdc
bidello m:1.18 s:c96 cap:334,223 beard:888 coat:689,443,567 keys:654 wrench:889 fx:9bd
bisestile m:1.5 s:964 curls:111 half:864 vest:125,223,c94 sash:c94 shield:c94,fd6 gloves:c94 fx:fc6
blindato m:1.22 s:667 stache:999 peak:135,124 nude:667 vest:135,124,db4 bolts:aab plates:778,667 fists:667 fx:abd
bombo m:1.1 s:eb9 curls:211 stache:211 blob:fc2,222,eb9 fx:fd3
bonaccia f:1.12 s:532 locs:321,599 robe:dc9,689 beads:def orbit:bubbles,9de,def orb:9df fx:9de
bordata f:1.08 s:222 nude:222 head:crater,333,b63,f93 cracks:f72 coat:611,211,a71 strap:543,c94 fists:f72 sleeves:f72 fx:f82
bordone m:1.5 s:778 nude:778 head:bear,778,667,9df robe:cb9,776 sash:a97 stones:778,667 staff:334,cde orbit:rocks,778,9cf fx:9df
brace f:.92 s:a75 pony:211,f72 jacket:222,223,f72 stripe:f72 orbs:f83,fc3 orbit:fire,f72,fb3 fx:f83
brakk m:1.45 s:a74 nude:a74 head:skull,a74,edc,fb3 horns:edc plates:edc,dcb pads:edc sash:a22 vest:a74,a22 claws:edc fx:fb5
brina f:1.08 s:ecb braids:eee,bdd jacket:679,556,dcb fur:edc orbit:snow,fff,def orb:fa5 fx:cef
bruma f:1.04 s:643 buzz:889 iris:cde coat:222,111,99a fur:edc shield:bef,def ice:cef,def fx:bdf
bullone m s:964 stache:fff glasses:db4 jacket:334,223,fb3 orb:cde orbit:sand,cde,abc strap:543 fx:cde
buriana f:1.05 s:c96 blown:111 coat:222,321,99a fur:edc orbit:wind,bcd,99a leaves:853,743 mist:889,aab fx:cde
bussola f:1.05 s:c96 blown:221,d22 jacket:135,eee,eee stripe:eee orbit:bolts,667,445 halos:e33,def fx:f67
calamita f s:eb9 slick:eee fancy:334,ddd,99a half:334 sleeves:def fists:def orbit:bolts,667,445 fx:def
calice f s:edc bun:ddd eyes:e24 dress:411,711 capemantle:111 cup:99a,c12 orbit:water,c12,811 fx:f24
cambiale f:1.05 s:643 short:ccd glasses:db4 jacket:153,322,db4 beads:db4 cane:111,fc4 orbit:papers,fec,fc5 fx:fc5
cantore-profondo m:1.12 s:568 nude:568 head:whale,568,4ef,bcd spots:4ef sash:243 capemantle:457 halos:4cf,4cf fx:4df
capolinea m:1.08 s:532 stache:fff peak:711,111 coat:711,211,edc gloves:eee halos:c6f,96f staff:222,c6f fx:c7f
caravella x:1.12 swarm:b7f,6af,fae head:jelly,c8f,46d,dff medusa:35c,d4b orbit:bubbles,c8f,8bf fx:c8f
cardo f:.6 s:8b7 nude:8b7 dress:693,472 head:thistle,a4d,8b7,111 wings:insect,cef,cef fx:c6f
carezza f:.92 s:eb9 pony:111 jacket:135,223,edc smoke:425,315 orbs:fad,fbd halos:fbd,fad fx:fad
cartapesta f s:fcb half:fff tails:fed,fcd apron:d44 dress:fed,d44 orbit:papers,fff,fed plates:fff,eee fx:fee
cartografa f s:da8 wild:554,888 glasses:221 coat:b84,246,246 bag:765 staff:edc,8ef orbit:shards,8ef,fd8 fx:8ef
catenaria f:1.05 s:cdf nude:adf glow:.95 head:spark,dff,96f,63d bolts:c9f cables:222 orbit:drones,edc,c9f halos:9cf,a7f fx:9cf
cavaliere-runico m:1.06 s:da8 braid:999,777 beard:888 armor:556,334,4e6 runes:4e6 cape:253 sword:7f9,fff fx:4e6
cavallone m:1.35 s:278 nude:278 glow:.25 alpha:.8 head:horse,278,eff,bff fluff:3ab,eff net:865 tail:bushy,def,fff orbit:water,4bc,eff fx:8ef
caveau x:1.45 blob:153,143,554 head:safe,143,db4,fd6 fists:556 halos:db4,db4 fx:fd6
censore m s:edd slick:ccd iris:dde implant:dee coat:445,334,ccd eyes:dde halo:9bd fx:dee
ceralacca f:1.05 s:ecc bun:622 dress:153,c94 gloves:c12 orbs:e23,e23 orbit:drones,c12,e34 lantern:c94,fc5 fx:f45
cercapersone m:1.08 s:c96 beard:321 lamp:fff jacket:f73,334,eee stripe:eee halos:fc6,fc6 gloves:543 fx:fc6
cerino m s:b85 buzz:fff flames:f83,fd6 jacket:556,333 apron:153 tattoo:111 gloves:211 orbs:f83,f83 fx:f94
cerotto m s:a9b nude:a9b head:frog,a9b,c84,fb3 coat:dcb,766,a55 bag:986 spots:768 fx:cae
cervo-bianco m:1.05 s:643 long:fff,eee eyes:fb3 antlers:edc cape:edc,9a6 fur:fff robe:765,543 moss:685 fx:eec
chiglia f:1.42 s:124 nude:124 head:hull,235,c94,fff wings:ribs,c94 stars:fc5 cracks:4ef plates:c94,125 fx:5ef
chiocciola m:1.3 s:326 nude:326 glow:.15 head:snail,437,68f,fd8 stars:fd8 halo:fd8 orbit:stars,8af,fd8 fx:9bf
chiodo m:1.18 s:eb9 beard:b52 vest:321,322,432 apron:432 strap:211,889 hammer:643,556 fx:9cf
chiromante f s:eb9 bob:111 fringe:111 fancy:155,fff,155 capemantle:325 orb:fd5 orbit:stars,fd5,fe8 fx:fd6
cifra m:.97 s:edc mohawk:211 lens:2ef jacket:223,112,2ef hooddown:223 cables:334 tattoo:2ef fx:2ef
cimice f:.75 s:b85 bob:111 jacket:334,222,445 strap:cb9 staff:cc9 orbit:cubes,164,db4 fx:5e9
circuito m:.96 s:eb9 mohawk:28f,4cf jacket:112,223,2df implant:2df tattoo:2df orbit:shards,2df,28f fx:2df
clessidra f s:643 locs:bbc bun:bbc robe:125,b84 orb:fc4 orbit:sand,fc4,fd7 fx:fc5
coincidenza f s:a75 braid:111 bow:edc cape:711,edc dress:edc,711 halos:f5c,fc5 orbit:shards,f5c,fc5 fx:f7b
colosso-d-acciaio f:1.35 s:da8 short:888 headset:334,222 robot:563,778,fc3 pads:563 fx:fc6
comare-malocchio f:.86 s:ca7 bun:777 veil:111 dress:111,111 capemantle:333 beads:d11 cup:fff,ec4 fx:f45
cometa f s:adf nude:adf glow:.55 long:9df,fe9 eyes:fff capemantle:ccc cape:9df,fe9 ice:cef,fff orbit:snow,fff,cef fx:bef
conchiglia f:.92 s:964 curls:211,eda vest:dc9,3bb,3bb sleeves:6de orbit:water,6de,aef fx:6ef
contatore m s:da8 short:888 glasses:221 stache:666 jacket:da3,554,fff cape:332 beads:db4 orbit:drones,fb3,fd6 halos:fb3,fd6 fx:fc4
contrafforte m:1.5 s:da8 hard:eee beard:888 vest:889,334 smoke:cde,def drips:aaa stones:aaa,998 fists:bba fx:dcb
contrattempo m s:a75 wild:111 coat:125,223,c94 chain:c94 double:fd8 stripe:fc5 fx:fc6
corallina f:1.08 s:643 short:eee nude:643 scales:3aa armor:dde,154,f9a coral:f9a,fff fins:f8a,fff fx:f9b
cordata f s:9cc nude:9cc glow:.4 alpha:.66 beanie:adc goggles:cff,688 eyes:fff jacket:7ab,689,bdd wisp:8bb,acc double:two,8cc fx:aee
coro m:.72 s:8ad nude:8ad head:constellation,8ad,69b,c8f robe:778,667 eyes:c8f orbit:ghosts,b9a,9b8 double:two,b9a fx:c8f
crepaccio m:1.06 s:cc9 slick:211 stache:211 half:9cf coat:111,222,99a fur:edc cracks:85f stars:85f fx:a8f
cronista m s:b85 short:221 streak:fff suit:326,99b,bcd pads:99b double:8ef fx:8ef
cursore m s:eb9 short:edb jacket:223,334,f4c half:f7e,fff orbit:cubes,fff,f4c fx:f6e
deltaplano m s:b85 blown:111 jacket:ca7,288,288 scarf:edc,ca7 wings:glider,edb,333 strap:654,fb4 fx:fc7
diapason f s:b85 tails:211 jacket:637,ccc,ddd phones:334 halos:c8f,8df fx:c8f
diga f:1.15 s:ecb braid:eb5 suit:135,f73,eee stripe:eee orbit:water,6cf,aef pads:f73 fx:6cf
disgelo m s:643 curls:321 long:321 coat:222,332,99a fur:cba flowers:fff,6b4 leaves:5a4,fff orb:bef orbit:water,9df,cef fx:9ed
disturbo m s:edc mohawk:eda jacket:112,223 hooddown:112 implant:4f8 headset:778,556 orbit:wind,8f9,4b6 fx:7f9
divoratrice f:1.1 s:113 nude:114 glow:.12 long:215,337 eyes:fa2 stars:fc6 halo:fa2 mist:215,326 fx:fa4
doc-sutura f s:eb9 bob:112 streak:999 glasses:334 jacket:445,334,f83 gloves:def orbit:sand,def,bcd fx:dee
domatrice-xel f:1.1 s:b74 horns:643 long:111 eyes:b5f coat:315,111,96c pads:426 tattoo:a5f halos:b6f,85f fx:a6f
doppiofondo m s:532 short:221,777 goat:221 vest:334,223,eee case:754,fd6 orbit:cubes,a63,fd6 fx:fd7
dormiveglia m:.94 s:643 afro:111 jacket:135,cdf,edc stripe:99c eye:c9f bag:fff mist:caf,dbf orbit:papers,fff,dcf fx:caf
dottor-morfeo m s:eb9 goat:999 glasses:db5 fancy:613,111,111 smoke:437,759 orbit:stars,86f,b9f fx:86f
dravh m:1.42 s:b63 nude:b63 iris:f82 head:walrus,a53,edc,f82 horns:432 cracks:f82 armor:445,334,f82 cape:711 tusks:edc fx:f82
duna f s:b85 half:dba scarf:db8,ca7 bob:321 goggles:abc,543 jacket:ca7,976,543 orbit:sand,ec8,db7 mist:db8,ec9 eye:fa3 fx:ec8
eclittica f s:c96 curls:b53 cape:cb8,998 dress:cb9,776 pack:876 halos:fd6,fc5 spots:fd6 fx:fd6
edera f s:643 long:253,374 vines:263,485 leaves:263,374 hooddown:543 vest:543,432 capemantle:354 fx:7c5
egida f:.95 s:b85 short:432 fringe:432 jacket:426,99b,bcd shield:4df,aef dome:4df fx:4df
elementa f s:643 short:111 iris:fb3 coat:933,346,b74 orbit:fire,f72,4bf orbs:4bf,f72 halos:9c6,cef fx:fa5
emicrania f:.95 s:edd long:111 fringe:111 band:fff jacket:999,334 hooddown:889 halos:f3b,f5c orbit:shards,f3b,f7d fx:f5c
entropia f s:223 nude:223 eyes:fff cracks:99b long:334,556 coat:ccc,223 orbit:cubes,223,556 mist:556,778 fx:bbd
eone m s:da8 longbeard:fff long:ddd eyes:fc5 robe:125,b84 double:two,edc orbit:bolts,db4,fc6 fx:fc6
esattore m:1.5 s:da8 short:c63 beard:c63 vest:153,222,db4 iris:fd5 fists:da8 orbs:fd6,fd6 fx:fd6
esca f:.92 s:da8 pony:e95 jacket:432,543,c22 scarf:c22,d33 strap:222 bag:654 fx:f65
faglia f:1.18 s:b74 braids:111 vest:643,543 capemantle:d93 cape:d93,b52 pick:643,777 cracks:3d7 orbit:rocks,776,3d7 fx:5e8
falena f:1.04 s:dcb head:moth,dcb,a86,c62 fur:edd capemantle:edd wings:moth,a85,c95,321 vest:332,221,db4 orb:fe8 fx:fd9
faro m s:b85 beard:777 short:554 suit:fff,e93,fb4 shield:fc4,fe9 capemantle:fc6 fx:fd6
ferro-freddo m:1.2 s:da8 beard:222 helmet:556,889 armor:445,334 ice:cef,9cf fists:445 orbit:embers,6af,9cf fx:8bf
fessura f s:db9 bob:111 jacket:334,223,cef hooddown:445 half:9ab,fff orbit:shards,fff,8ef fx:dff
fiocina f:1.05 s:326 nude:326 head:fish,326,64a,eef spots:fff strap:532 pole:889,4ef fx:8bf
firn m s:edd longbeard:ccd,9be long:bbb glasses:99a robe:222,edc fur:edc staff:643,bef fx:bdf
fondale m:1.12 s:89a nude:89a head:fish,99b,46c,113 coat:125,124,ccd spots:7cf gloves:46c fx:7cf
fosforo m s:7ed nude:6db glow:.7 alpha:.85 head:flame,7ed,4e7,fff wisp:6db,4e7 orbit:fire,7ed,4e7 mist:8ba,6a9 fx:7fc
fossile x:1.45 golem:998,a97,cba head:dragon,998,cba,fb4 plates:dcb,cba crystals:def,cba wings:stone,a97,998 tail:998,cba claws:dcb fx:fc6
fratello-sale m s:db9 tonsure:eee beard:eee robe:a97,765 beads:643 orbs:fff,fff orbit:snow,fff,eee fx:fff
fucina m:1.12 s:643 iris:f83 longbeard:887,665 bare:322 apron:532 orbs:f72,f93 hammer:532,667 cracks:f72 fx:f83
fuliggine f:.96 s:554 short:111 eyes:f72 nude:333 vest:222,222 smoke:222,333 mist:222,f62 wisp:222,333 orbit:embers,f62,f93 fx:f73
funambola f s:fcb pony:622 suit:1bb,fed,fd6 pads:3cc,fd6 staff:fd6 halos:fd6,fd6 fx:fd7
fuso m:1.08 s:532 buzz:111 coat:125,223,c94 scarf:c94,b84 tattoo:c94 halos:fc6,68f half:324 fx:fc7
gabbiano m s:c96 curls:eb6 vest:d22,d22 beads:fff wings:feather,fff,99a fx:def
galaverna x:1.32 golem:889,99a,9ab head:crater,9ab,def,def ice:bef,def fur:889 crown:def orbit:snow,fff,def fx:bef
galleria x:1.55 golem:221,112,cb9 head:tunnel,556,dc9,f6c pads:dc9 bolts:a53 smoke:112,223 fists:665 fx:f6c
gargolla x:1.28 golem:998,887,aa9 head:gargoyle,998,887,fb4 wings:stone,887,998 moss:cc3 cracks:fc4 claws:776 fx:fc5
gelicidio m:1.05 s:357 nude:357 glow:.25 alpha:.8 head:glass,468,cff,eff coat:334,223,edc ice:adf,def fx:bef
gelo m:1.06 s:b85 short:221,eff beard:cdd suit:136,def,aef ice:cff,9df orbit:snow,fff,cef fx:9ef
gemma f s:a75 braid:211,f9c robe:889,99a crystals:fac,f8b orb:fbd half:f9b,fff fx:fad
ghiandaia f s:532 afro:111 band:4af phones:223 jacket:457,334,def feather:4af strap:fc4 halos:5af,5af fx:5af
gigante-rossa f:1.18 s:c32 nude:c32 glow:.4 flames:f72,fb4 long:f52,f93 eyes:ffd suit:311,411,f72 cracks:fb4 fx:f74
giocoliera f s:b85 curls:321 bun:321 band:2cc jacket:2aa,223,e73 stripe:e73 orbit:clubs,e73,2cc fx:fb6
giostraia f s:fcb tails:e85,f97 jacket:3aa,edc,fc4 stripe:edc bow:f6a halos:fc6,8df orbit:cubes,e55,fc4 fx:fc9
glossa f s:c96 bob:ccd half:da9 fancy:334,ccd,445 implant:4ef fx:dce
gorgo m:1.15 s:3ab nude:3ab glow:.3 alpha:.72 head:water,3ab,eff,fff hat:553,442 longbeard:eff,fff net:875 orbit:water,4cd,8ee fx:5ee
gramigna f:1.06 s:ac6 nude:9b5 head:grass,ac6,cd7,ef2 crown:865 thorns:cd7 vines:9b5,cd7 plates:8a4,9b5 orbit:leaves,ac6,cd7 fx:cf4
grandine f:.94 s:b85 mohawk:edb jacket:222,223,99a fur:edc orbit:snow,fff,cef stripe:def fx:def
gravis m:1.1 s:643 beard:777 coat:333,222,556 plates:556,445 orbit:rocks,776,554 fx:86f
grimaldello m s:ca7 buzz:888 beard:888 vest:334,223,ddd strap:643,ccd tattoo:4ef fx:4ef
idrante m:1.12 s:ca7 buzz:322 jacket:135,135,f73 stripe:dee gloves:f73 sleeves:6cf orbit:water,6cf,aef fx:6cf
ilse f:1.08 s:eb9 buzz:cb8 lens:fc6 jacket:643,432,a75 hooddown:532 strap:432,4ec xbow:643,889 fx:fc7
imbonitore m:1.05 s:edc slick:111 goat:777 iris:fc4 tophat:111,fc4 fancy:163,fff,fff coat:163,111,fc4 cane:111,def gloves:fff halos:fc4,db3 fx:fc5
inchiostra f s:eb9 mohawk:111,1bb vest:111,223 tattoo:111 orbit:ghosts,223,fc5 tail:112,fc5 fx:4cc
inerzia m:1.16 s:c96 buzz:321 suit:222,445,def pads:cde armor:223,111,def stripe:cde fists:bcd fx:cde
ingegno-base m s:eb9 short:554,887 glasses:abc jacket:334,223,4ef runes:4ef orbit:shards,4ef,2ad fx:4ef
inquilino m s:db9 short:543 iris:eff eyes:dfe jacket:999,335 hooddown:889 double:7a8 smoke:687,576 orbit:ghosts,7a8,9ca fx:9ca
inquisitrice-saal f:1.18 s:a64 nude:a64 horns:432 eyes:b5f third:b5f armor:445,334,b5f capemantle:711 robe:334,711 claws:311 halos:b5f,b5f fx:b5f
insonnia f:.94 s:da8 wild:111 jacket:da3,153 capemantle:da3 cup:edc,fd8 orbit:embers,fd7,fe9 mist:fd8,ec7 fx:fd7
interruttore m s:c96 bob:111 coat:332,222,db4 half:222 orb:fff orbit:embers,fff,fe5 fx:fff
isobara f s:fcb short:c52 jacket:445,334,fb3 implant:6cf smoke:334,556 orbit:water,8cf,ff9 dome:9cf fx:8cf
isotopo m:1.16 s:cfc iris:fff glow:.2 overall:778,fc2 pads:fc2 pack:667 dome:bfb head:glass,cfc,afa,fff cracks:9f6 gloves:556 fx:9f5
ixil m s:eed robe:8cb,eed head:plate3,fed,8cb,2ed armr:c94,c94 orbit:shards,4ed,c94 fx:4ed
kor-vath m:1.3 s:568 iris:abc armor:236,235,b74 stones:568,457 shield:6cf,bdf cracks:457 fx:6bf
krill m:1.05 s:da8 iris:889 buzz:554 beard:554 half:e76 armor:334,445 head:prawn,f87,fa7,111 coral:f9a,fa7 fx:f98
labirinto f s:db9 bun:999 braids:999,aaa glasses:ccd coat:334,223,aab orbit:cubes,cb9,a98 fx:ec9
lampadina f:.95 s:c96 short:321,fd5 flames:fd5,fe8 jacket:da3,333,555 orb:fe6 bag:643 orbit:embers,fe5,fff fx:fe6
lampara f:1.08 s:534 nude:534 head:angler,534,9ff,bee armor:223,423,4cc net:876 claws:cde spots:7ee fx:8ff
lancetta f:.92 s:b85 bob:111 jacket:125,223,c94 chain:c94 stripe:fc5 orbit:embers,fc5,fe9 fx:fc5
lanterna f s:da8 short:221 half:113 coat:543,322 lantern:333,4ec smoke:112,113 mist:112,223 fx:5ec
lega f s:c96 mohawk:334,bbc suit:abc,556,def armor:bcd,667 sleeves:cde fx:def
letargo m:1.45 s:643 nude:643 head:bear,643,987,543 fluff:643,754 cape:68a,edc capemantle:79a orbit:embers,ce6,fd7 claws:221 fx:ce7
leva f:.86 s:c96 wild:211 jacket:135,223 hooddown:889 orbit:rocks,887,776 smoke:85f,63d fx:96f
libeccio m s:ca7 curls:db7,ca6 beard:b95 band:fed vest:edc,865 strap:a86 orbit:wind,fff,def scarf:edc fx:eff
lince-grigia f s:eb9 braid:998,776 jacket:445,334 hooddown:334 gloves:223 fx:bcd
linfa f s:b85 long:5a3,7c4 flowers:fff,fdd dress:edc,cb9 capemantle:573 vines:6a4,fff orb:be5 fx:9e5
locomotiva x:1.5 robot:222,711,f36 head:loco,222,ccc,f36 pads:711,ccc bolts:ccc smoke:334,445 orbit:embers,f62,f36 fists:333 fx:f47
lucerna f:.92 s:da6 glow:.18 curls:321 coat:223,322,db4 halos:fd6,fd6 orbs:fd6,fe9 orbit:embers,fd6,fe9 fx:fd6
lupo-d-argento m:1.1 s:aab nude:99a head:wolf,99a,778,fb2 fluff:99a,bbc coat:411,322,622 claws:222 chain:666 tail:bushy,99a,ccd fx:cde
lusinga f s:b85 bob:211 fancy:aab,fff,ccd mist:fbc,fcd orbit:embers,fac,fbd fx:fad
madama-cromo f s:a75 bun:223,889 fancy:154,111,143 implant:dee gloves:cde cane:889,cde fx:cde
madre-aurel f:.95 s:643 braid:eee,ddd robe:fed,db4 halo:fc4 orbit:stars,fd5,fc3 orbs:fd6,fd6 fx:fd6
maestrale m:.98 s:eb9 blown:111,222 suit:5af,fff,cef stripe:fff orbit:wind,fff,cef cape:cef,fff fx:cef
malasorte f s:fcb bun:765 glasses:221 scarf:da3,c92 coat:454,343 smoke:667,556 orbit:rocks,b64,a53 fx:9ab
mangiaspade m:1.12 s:a75 beard:111 vest:712,322,fc4 half:a64 saber:def chain:889 plates:c85,667 fx:fc6
mano-lunga m:.94 s:643 mohawk:111 jacket:135,223,889 hooddown:889 orbit:cubes,eee,b85 fx:c9f
marconista x:1.14 robot:488,766,fb3 head:radio,864,322,fb3 cables:222 headset:c94,c94 orbit:wind,fd8,8de fx:fc5
maschera m:1.05 s:fff paint:fff,db4 short:222 mask:fff,db4 coat:444,223,334 hood:444 orbs:4bf,f72 gloves:111 fx:8bf
mastino m:1.18 s:db9 jacket:222,223,555 claws:111 fists:db9 fx:f76
megafono m s:edc slick:211 fancy:334,ddd,c22 mega:c94 halos:f62,f83 fx:f73
memento m s:a75 beard:fff short:eee glasses:c94 coat:125,223,c94 bag:643 orb:fd6 orbit:papers,fd8,fec fx:fd6
menhir x:1.5 golem:a96,b97,c85 head:menhir,b96,d83,fb4 moss:d93 runes:875 fx:fb5
meridiana f s:532 short:fff robe:125,db4 halos:fc5,fd8 orbit:shards,fc5,db4 eyes:fc5 fx:fc6
messaggera-tal f:1.1 s:ccd nude:ccd head:constellation,ccd,bbc,335 crest:fbd,8df robe:326,bcd book:643,edc fx:fbe
micelia f s:dcb nude:cb9 long:321 mushrooms:fc8,edc moss:573 robe:543,453 hood:453 tattoo:7ed orbit:embers,7ed,bfc fx:8ed
mina f s:da8 hard:b84,fd6 pony:932 jacket:a97,543,643 strap:222 pads:643 orb:fb3 stones:554,665 fx:fb4
mira-esh f s:b74 half:ca8 horns:643 eyes:fc3 coat:213,212,a71 capemantle:324 fx:fb5
miraggio m s:643 locs:211 jacket:223,112 hooddown:223 double:two,8df orbit:shards,f8d,8fd half:86a fx:c8f
mirino f s:ca7 bob:111 lens:fb3 coat:223,222,445 strap:321 rifle:334,fb3 fx:fb4
molla m s:c96 curls:211 suit:9d2,334,bf4 bag:543 sleeves:c96 cap:334,9d2 fx:be4
mongolfiera f:1.2 s:edc dress:e76,124 head:balloon,e76,edc,fb4 orbit:bubbles,def,fff stars:fd6 gloves:edc fx:fb7
morena x:1.5 golem:99a,68a,ddc head:cairn,99a,68a,9df crystals:4af,8df stones:ddc,765 fx:7cf
morva f s:edc braid:722,511 eye:f22 coat:211,111,ccd strap:321,ccd xbow:432,ccd fx:f35
mozzo m:.78 s:f84 nude:f84 head:bowl,f84,e63,111 antennae:e73,fe8 coat:445,543,865 scarf:c22 stripe:c52 fx:fc6
murena f:1.05 s:782 nude:782 head:eel,782,563,ff8 cape:154,243 scales:bb5 tail:782,563 claws:563 fx:df5
muta f:1.05 s:c96 nude:b84 head:cat,c96,eda,fc2 half:643 feathers:643,a74 fluff:c96,b85 claws:222 antlers:875 tail:bushy,b84,eda fx:fb4
nadir f:1.04 s:ca7 buzz:111 streak:ccd coat:445,223,ccd orbs:def,fff double:bef orbit:ghosts,def,bef fx:def
narvalo m:1.32 s:bbc nude:bbc head:narwhal,bbc,fed,223 armor:234,223,9bd spots:567 fins:778,99a crystals:9bd,cde fx:9cf
nebbia f s:edc bob:999 coat:445,334,556 armr:bbc,ccd mist:ccd,bbc smoke:ccd,bbc wisp:445,ccd fx:cde
necrologio m s:cb8 slick:111,ddd coat:253,222,111 book:222,edc double:two,9cc orbit:papers,ddd,bcd fx:acc
neutrino m s:ca7 curls:211 beard:321 glasses:111 coat:fff,334,fb3 eyes:fe9 orb:ff9 fx:ff9
ninnananna f s:edc long:743 beanie:334 jacket:334,223,c9f orbit:embers,caf,dbf mist:caf,dbf fx:dbf
nonno-tuono m s:ecb tonsure:fff stache:fff suit:263,edc,fd4 jacket:986,263 cane:643,fe5 orbit:embers,fe5,fff fx:fe5
nulla f s:999 iris:777 buzz:777 robe:777,555 mist:444,555 fx:888
oblio m s:edc short:fff glasses:ccd jacket:875,543,322 orbit:papers,def,bcd mist:9bd,bcd fx:bdf
obliteratrice f:1.12 s:fcb bob:667 fringe:667 glasses:ccc jacket:711,322,edc strap:643 gloves:322 hammer:ccc,dde orbit:drones,fd6,ccc fx:fd7
oen-sa f:1.08 s:eef nude:eef iris:85d crest:bdf,ecf robe:236,ccd orb:8cf dome:8cf fx:bcf
oren m s:eb9 topknot:111 robe:225,bbc strap:321 staff:211,fc4 tattoo:fc4 orbit:water,fc4,da2 fx:fc4
orizzonte m:1.03 s:db9 iris:111 long:111 robe:445,334 orb:111 halos:f93,fc6 eyes:f93 fx:f94
ossaia f:1.08 s:edd bun:fff crown:fed robe:112,111 capemantle:edc claws:edc mist:9d9,bfb plates:edc,fed fx:bfb
othul f:1.45 s:79a nude:79a head:walrus,79a,edc,fe8 coat:221,111,a83 keys:222 ice:9cf,bdf pads:a83 fx:9cf
ottavia f:1.04 s:e75 nude:e75 head:octopus,e75,2aa,fc3 coat:124,123,eee spots:2aa tentacles:e75,2aa beads:fff fx:f97
panico m s:edc slick:111,888 fancy:aab,ccd,427 smoke:427,315 mist:427,215 orbit:ghosts,427,539 fx:85c
pantegana f:1.02 s:322 nude:322 head:rat,322,d99,fd8 wild:221 fluff:322,433 scarf:711,611 vest:543,322 keys:cc9 claws:d99 tail:d99,c88 fx:fb8
pantomima f s:eee paint:fff,111 bun:111 vest:222,111,eee stripe:fff gloves:fff tattoo:111 orbit:wind,def,fff fx:fff
paravento m s:c96 short:321 glasses:211 suit:b9d,667,dbf exo:b7f fx:c9f
parelio m s:da7 slick:e96 coat:edc,222,99a fur:edc halo:fd7 double:two,fd8 orbit:snow,fff,fe9 fx:fe8
passeggero m s:9ab nude:8ab glow:.35 alpha:.66 slick:9ab stache:89a eyes:cde coat:789,678,9ab wisp:8ab,9bc case:876 fx:bde
pendolo m:1.08 s:643 beard:fff robe:125,b84 chain:c94 orbit:cubes,85f,4cf fx:86f
penombra f:1.08 s:113 nude:113 glow:.06 alpha:.9 head:shadow,113,224,fd9 dress:114,113 smoke:113,224 mist:113,225 fx:fd9
perla f s:ede nude:ede long:edf,fff ears:fin,dbe eyes:99b dress:fdf,cbe beads:fff orb:fff orbit:bubbles,fdf,def fx:fdf
pettegola f:.96 s:ecb curls:bad curlers:f8a glasses:d4a jacket:da3,86a,fff cup:fff,a63 halos:fad,fad fx:fad
pila m:1.2 s:532 beard:111 buzz:111 jacket:f73,334,eee stripe:eee cables:222 orb:fe8 orbit:embers,fe5,9df fx:fe6
pilastro m:1.3 s:a75 curls:211 beard:211 suit:137,bcd,8cf pads:bcd dome:9cf shield:8cf,cef fx:8cf
plotone m s:db9 buzz:432 armor:889,667 double:two,bcd rifle:334,889 fx:cde
polarita f s:da8 buzz:321 overall:136,236 stripe:f83 orbit:bolts,aab,889 fx:9bf
polena f:1.25 nude:543 trunk:543,432,654 head:wood,543,2aa,db5 bolts:777 plates:654,2aa shield:654,c94 fx:cb8
portinaia f s:db9 bun:999 glasses:db5 coat:535,424,868 capemantle:767 keys:765 book:643,edc double:two,fd8 fx:fd8
prestanome m s:edc nude:edc head:wax,edc,c96,889 fancy:334,edc,153 drips:edc fx:edb
prisma f s:fcb bob:f6a,6cf fringe:fc4 suit:fff,f6a,6cf stripe:fc4 orbit:shards,f6a,6cf fx:fff
protocollo x:1.08 robot:654,445,4ef head:glass,543,4ef,4ef cables:876 orbit:drones,4ef,876 fx:4ef
pulviscolo f s:fd8 nude:fd8 glow:.5 long:fe9,fff eyes:fff capemantle:ccc orbit:stars,fe9,fff mist:fd8,fe9 fx:fe9
quadrante m:1.2 s:124 nude:124 head:arc,124,c94,fff stars:fc5 robe:113,c94 halos:c94,fc5 staff:c94,fc5 fx:fd6
quell m s:a75 iris:fc3 horns:654 long:bbb glasses:dc8 robe:ccc,711 nude:a75 orb:6e4 coat:bbb,334,711 fx:6f6
quiete f s:964 short:bbb glasses:bbb coat:445,c9d,c9d halos:dbf,dbf dome:cbf fx:dbf
raxa f:1.06 s:b74 horns:432 eyes:fc3 nude:b74 braid:111 scales:343 armor:432,321,711 strap:711 tail:b74,343 claws:222 fx:f95
re-basalto x:1.3 golem:334,223,445 head:crater,334,eee,fb4 crown:889 cape:445 longbeard:eee,ddd fx:fb5
re-frattura m s:ecc short:334 crown:bdf,fff coat:213,212,72a cape:315,a5f cracks:c7f orbit:shards,bdf,a5f fx:b6f
refuso m:1.03 s:ddc nude:eed head:paper,eed,111,9bf apron:125 gloves:111 tattoo:111 orbit:papers,fff,111 plates:fed,edc stars:fd6 fx:9bf
regina-nox f s:edc bob:112 eyes:a4f coat:112,112,427 smoke:215,427 mist:215,314 fx:a5f
relitto x:1.55 robot:a53,743,fd5 head:hull,a53,643,fd6 plates:b63,2aa vines:354,463 coral:edc,fba net:654 orbit:ghosts,8df,6cf chain:554 fx:7df
respingente x:1.42 golem:aaa,999,bbb head:miner,999,654,fb4 stripe:edc shield:777,555 pads:556,445 moss:573 fists:999 fx:fc5
riflessa f s:eb9 bob:cbd coat:223,112,cde half:cde orbit:shards,def,cde double:def fx:def
rintocco m:1.15 s:da8 short:999 longbeard:888,aaa suit:863,556,b84 sash:a75 halos:fc5,fc5 fx:fc5
risacca f s:b85 curls:111 vest:58a,ca8,da8 orbit:water,4cc,6de scarf:ca8,da9 fx:5de
riscatto m s:643 short:111 beard:111 glasses:643 vest:153,322,fff orbit:bubbles,fd8,fc6 halos:fd7,fd7 book:edc,fd6 fx:fd7
risorgiva f s:a75 braid:786,9a8 robe:277,3a9 beads:edc capemantle:388 orbit:water,8ef,6cd fx:7ed
ritornello m:1.05 s:c96 short:543 beard:543 coat:125,322,c94 strap:c94,fd6 orbit:shards,fd6,c94 double:fd8 fx:fd6
riverbero m:1.05 s:eb3 nude:eb3 glow:.3 long:fff eyes:fff robe:887,665 orbs:ffd,ffd halos:fe8,fff fx:fe7
rovo f s:c96 short:432 jacket:553,332 vines:352,f8a thorns:463 fx:8c4
ruggine x:1.2 robot:a53,dc6,fa3 head:miner,b84,843,fb3 drill:777,555 strap:432,889 bolts:bbb fx:fb4
rumore-bianco x:1.1 swarm:eee,222,888 head:static,ddd,222,fff cables:222 double:889 fx:fff
ruspa f:1.5 s:eb9 hard:f72 bob:dc7 jacket:e72,135,eee stripe:eee slab:998 fists:da8 stones:998,887 fx:fa6
sala-d-attesa x:1.35 blob:711,643,543 head:room,643,711,fd8 cables:4a3 pads:711 beads:fd8 fx:fd8
salmastra f:.85 s:a75 long:ddd,573 eye:eee capemantle:b84 dress:865,643 smoke:445,667 orbit:water,9bd,ff8 fx:ff9
salterio m:1.15 s:124 nude:124 head:harp,124,db5,fe9 robe:135,db4 stars:fd6 halos:fe8,fe8 fx:fe8
salvavita x:1.28 robot:edc,556,fb3 head:fusebox,edc,222,fb3 cables:864 scarf:322,433 pads:eee fx:fc4
santona f s:eb9 long:543 dress:46a,875 capemantle:654 halo:fd6 flowers:fc4,f8a dome:fd8 fx:fd7
sargasso x:1.42 swarm:986,664,ca5 head:weed,875,664,4ee vines:875,ca5 capemantle:764 leaves:875,664 mist:3aa,4bb fx:6ed
scafandro m:1.08 s:8a8 iris:ce5 short:666 overall:bb3,445 pack:556 mist:bd5,9b4 phones:889 gloves:bb3 fx:cf5
scaleno x:1.2 golem:138,26a,49d head:shard,26b,4ae,fff crystals:4ae,8cf stars:fff orbit:shards,f6a,6f9 fx:9df
scalpello m:1.12 s:c96 beard:999 vest:cba,543 apron:643 armr:889,778 fists:889 pick:643,999 fx:cba
scarica f:.95 s:fcb spikes:432 jacket:222,223,af3 bag:334 stripe:af3 orbit:embers,fe5,af3 strap:223,fe5 fx:cf4
scettro m:1.18 s:c93 nude:c93 head:jewel,b13,fc4,fff cape:125,edc fur:edc stars:fd6 halos:fc4,fc4 fx:fc5
scheggia f:.92 s:c96 mohawk:edb vest:112,223,f4a gloves:223 pack:a75 stripe:f4a fx:f5b
scia m:.92 s:532 mohawk:111 suit:eff,1aa,1cc visor:fb3 fx:3ee
scialuppa m s:643 locs:111 suit:e73,667,ddd stripe:ddd strap:db8 dome:9df shield:9df fx:9df
sciame x:1.1 swarm:fb2,221,865 wings:moth,a86,865,fc3 orbit:bees,fb2,221 fx:fb3
sefira f s:964 long:211 veil:cde,ec5 robe:447,dc7 eye:fc4 double:9ae fx:fd6
segugio m s:da8 wild:666 beard:777 coat:543,322,765 scarf:874,653 saber:7f9 mist:6d7,8e9 fx:7f9
semaforo x:1.32 robot:223,334,f22 head:signal,223 cables:111 girder:445 bolts:778 halos:f22,f22 fx:f43
seppia f:1.03 s:a86 nude:a86 head:cuttle,a86,86a,eda tentacles:86a,a86 spots:eda armr:548,326 cape:86a,eda fx:c9f
sfratto m s:7a8 nude:7a8 glow:.35 alpha:.68 wild:9ba eyes:ffa robe:687,798 wisp:7a8,9ca orbit:cubes,864,c96 fx:cfa
siero m s:dc9 slick:111,777 stache:111 coat:fff,223,cde gloves:fff orb:9f4 mist:9f4,7c3 fx:9f4
silenzio f s:ca7 long:322 streak:fff eyes:cbf coat:457,334,abc halo:cbf fx:cbf
sinapsi f s:c96 bun:211 glasses:222 coat:535,324,a6f halos:a6f,c9f orbit:shards,a6f,c8f fx:b7f
sirena f s:a75 braids:211 headset:334,f73 suit:e43,334,fb7 stripe:eee halos:8ef,8ef fx:8ef
slavina f:1.45 s:da8 bob:432 fringe:432 coat:222,332,99a fur:eee ice:fff,def stones:eef,778 fists:def orbit:rocks,eef,778 fx:def
soglia f:1.08 s:532 iris:fd7 robe:ca8,777 third:fd7 halo:fd7 capemantle:b97 double:fd8 fx:fd8
solitario m:1.2 s:236 nude:236 head:bird,236,c94,dee wings:feather,247,124 feathers:236,124 stars:fd6 tail:bushy,236,124 orbit:ghosts,8df,aef fx:aef
solstizio m s:a75 short:111 beard:111 suit:426,99b,fff bag:876 lamp:fd6 orbs:fd5,fd5 halo:fd6 fx:fd6
sonda x:1.18 robot:9cb,b74,4ee head:bell,9cb,b74,4ee drips:9cb pole:b74,4e8 orbit:drones,4ee,b74 fx:5ef
sonnambula f s:edc wild:211 jacket:889,cdf band:447 stripe:88b double:a5f fx:a6f
sorella-lumen f s:743 veil:fff,ec8 robe:fed,ec8 orbs:ffd,ffd fx:ffd
soriana f:1.05 s:125 nude:125 head:cat,125,124,9e5 stars:fc5 stripe:fc5 tail:bushy,125,fc5 mist:124,236 claws:fc5 halos:fd7,fd7 fx:be6
specchio m s:da8 slick:cb8,edc fancy:868,222,222 orbit:shards,def,bcd fx:dcf
spettro-lieve m s:bef iris:8ff fancy:9cf,def,9cf glow:.45 alpha:.62 long:cef eyes:4ff wisp:9cf,def fx:8ef
spiffero m s:edc slick:211 stache:211 jacket:125,223 scarf:cde,46a half:bdf armr:bef,def orbit:snow,fff,cef fx:cef
spora f s:bac nude:bac robe:354,243 head:mushroom,dcd,bac,3dc mushrooms:ecd,bac orbit:embers,3dc,6ed fx:3ed
stalattite x:1.25 golem:dc9,cb8,c97 head:drip,edb,dc9,4dd drips:edb cape:cb8 crystals:fff,def fx:6ed
stoppino m s:da8 stache:fff cap:554,443 coat:332,221,db4 pole:c94,fb3 tattoo:f72 smoke:556,667 fx:fa4
stormo m s:eb9 mohawk:fe9,db7 lens:2df headset:445,667 jacket:553,334 hooddown:443 orbit:drones,2df,889 fx:2df
strega-di-cenere f s:888 wild:333,f62 coat:222,222,333 cracks:f62 orb:7f4 orbit:embers,f62,7f4 fx:f73
suggeritore m:.92 s:b85 tonsure:999 glasses:db5 jacket:222,333,ddd book:643,edc halos:fd8,c9f fx:dbf
sussurro m s:da8 pony:221 beard:321 scarf:223,334 coat:334,223,556 orb:fc7 double:abd fx:cbe
tagliola x:1.2 robot:333,543,3e7 head:trap,333,998,3f7 chain:667 bolts:a63 fluff:332 tail:444,777 claws:889 fx:4f8
talpa m s:db9 short:543 half:656 fancy:888,ddd,655 halos:a9f,86d fx:a9f
tendone x:1.5 blob:b23,edc,b23 head:tent,b23,edc,fd5 stars:fd6 gloves:864 beads:fd6 fx:fc6
tessa f s:eb9 bun:a42,842 goggles:8de,b84 vest:dcb,543 apron:643 strap:532,7f5 orb:5d6 fx:7e5
tessitrice f:1.05 s:768 nude:768 wild:eee,ccd eyes:111 eyes4:111 arms4:657,546 dress:def,bcd net:eef orbit:wind,fff,def fx:eef
thessik m:1.1 s:ccd nude:ccd head:bowl,ccd,99a,4ee half:a75 suit:99b,ccd drips:dde orbit:water,ccd,99a fx:9ee
titanella f:1.5 s:eb9 short:211 vest:553,222,332 gloves:222 smoke:eef,cde fx:dfa
tor-velun m:1.42 s:933 nude:933 head:fish,933,622,fb2 armor:312,411,f5a horns:432 crystals:a3f,f5a cape:301,a71 fx:f5a
traghettatore m:1.05 s:887 iris:fe8 eyes:fe8 longbeard:999,db5 hood:222 robe:222,333 mist:556,778 lantern:333,bfa fx:cfa
tramontana f s:edc blown:223,889 coat:876,543,a86 iris:889 orbit:wind,def,abc smoke:889,99a ice:def,fff fx:cde
trapezista f s:a75 pony:211 suit:1bb,1bb,def stripe:def staff:ddd orbit:stars,def,8ff fx:8ff
trebbiatrice f:1.25 s:124 nude:124 braid:ec5,fd6 eyes:fd5 crown:ec5,ec5 stars:fc5 vest:432,221 scythe:875,ffd fx:fe7
trefauci m:1.38 s:124 nude:124 head:hounds,124,113,f82 stars:fc5 chain:c94 claws:fc5 tail:bushy,124,f82 fluff:124,236 fx:fa4
tregua f s:a75 curls:999 suit:797,edc,edc coat:7a7,edc,edc cup:fff,def beads:edc fx:cfb
turbina f s:964 mohawk:111 headset:334,f83 suit:334,f83,4bf jet:556,4bf fx:5bf
ul-mar f:1.12 s:b74 horns:532 eyes:fff nude:b74 robe:111,a71 veil:a72,db4 capemantle:a72 mist:889,99a fx:eee
ultima-corsa f:1.05 s:eee blown:ddd eyes:ffd coat:111,711,ccc gloves:222 double:two,79b orbit:ghosts,79b,8ac fx:bdf
umrith f:1.28 s:fee nude:534 head:skull,fee,426,3dd eyes4:3dd crest:b7c,426 robe:213,a83 double:two,869 halos:3dd,3dd fx:4ee
usbergo m:1.18 s:eb9 curls:211 jacket:999,445 hooddown:889 exo:a6f shield:a6f,c9f fx:a6f
varco m s:532 locs:111 jacket:222,223,cde half:ccd,fff bag:334 orbit:cubes,def,abc fx:dee
vecchio-faggio x:1.45 trunk:887,776,665 head:tree,998,c73,fb4 leaves:c73,eb4 moss:573 vines:776,573 fx:fb5
vedetta f:1.08 s:cd8 nude:cd8 head:mantis,cd8,a74,f63 wings:insect,edc,c84 spots:f63 scarf:b43,a32 armr:cd8,edc claws:997 fx:f85
vela-solare f s:da7 short:eb5 suit:326,99b,fd6 wings:sail,fc4,fe9 strap:99b fx:fd5
velo m s:db9 short:543 coat:667,334,223 mist:aab,889 smoke:aab,99a alpha:.85 fx:bbc
ventura f s:c96 pony:211 coat:156,322,db4 beads:fc4 saber:dee pads:db4 fx:4cc
vesk m:1.1 s:a74 nude:a74 head:skull,a74,643,111 horns:532 arms4:a74,853 stones:dcb,ba9 saber:cde claws:321 smoke:315,426 fx:a5f
vespa f:.94 s:eb9 short:743 antennae:134,2cb eyes:2cb wings:insect,cef,234 suit:167,2cb,2cb armr:2a9,189 tail:167,fd3 fx:cf4
veth-kar m:1.1 s:b74 horns:654 iris:fc3 braid:111 armor:222,111,db4 saber:edc orbit:embers,f93,fe9 fx:fa5
vetraia f s:643 short:211 coat:246,223,adf sleeves:cef orbit:shards,cef,fdf crystals:def,cef fx:cef
veyra f s:ca7 braid:ccd,aab robe:326,db4 halo:4e8 orb:4e8 fx:4e8
viandante m s:c96 wild:321 beard:432 coat:643,556,a75 scarf:e63,3ab pack:765 armr:bcc,9aa fx:f94
viatico m:.96 s:a75 tonsure:fff robe:cb8,a96 apron:999 orbs:fe9,fe9 halo:fe9 cup:fff,fe8 fx:fe9
vibrato m s:643 locs:211 bun:211 jacket:222,223,622 bass:223 beads:ccd halos:c6f,95f fx:c6f
vincola f s:edc bun:223,999 robe:111,eee chain:fc4 book:eda,d22 orbit:papers,fec,fdb staff:111,fc4 fx:fc5
vipera f s:da8 braid:111,223 eyes:fc3 suit:112,315,526 scales:234 claws:3b5 fx:7f4
vischio x swarm:9a4,783,ffe head:twig,8a4,ffd,ffb vines:783,ffe leaves:8a4,9b5 orbit:leaves,9b5,3e8 fx:7f8
voce-guida f:1.12 nude:ccc s:ccc head:speakers,edd,333,f5c cables:222 dress:711,edc bolts:edd halos:f6c,f6c fx:f7c
ysel f s:a9c nude:a9c head:constellation,a9c,87a,fff robe:dcc,437 spots:fff orbit:stars,fff,cbf fx:cbf
zavorra m:1.12 s:da8 longbeard:888,777 jacket:843,334,667 chain:667 orbit:rocks,665,554 fists:556 fx:b8f
zecca f:.94 s:fcb short:1bb implant:4ef overall:e83,112 wrench:99a cables:4ef fx:4ef
zenit m:1.08 s:cff nude:9ef glow:.7 head:flame,cff,6df,fff plates:889,667 pads:889,4ef cape:9ef,fff halo:8ef fx:9ff
zephyra f s:8dc iris:26a nude:8dc suit:325,99b,bcd head:fish,8dc,6bd,14a orbit:water,6cf,9ef cape:6be,9ef fx:6ef
zolfo m s:332 nude:332 cracks:fe2 hornlets:554 smoke:ec3,cb2 flames:ec3,fe5 eyes:fe2 fancy:222,333,cb2 tail:332,fe2 fx:fe3
`;

export const LOOKS: Record<string, string> = Object.fromEntries(
  TABLE.trim().split('\n').map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]),
);
