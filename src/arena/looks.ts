/**
 * Aspetto 3D di ogni eroe nell'arena (D-092), confrontato uno per uno con il ritratto (D-099). Una riga per eroe:
 * id, corpo (m, f oppure x se non è umano) con la statura, poi i pezzi. Il significato delle parole sta in `parts.ts`;
 * `fx` è il colore del bordo luminoso e degli effetti. Chi non è umano ha testa e corpo diversi, non solo un accessorio.
 */
const TABLE = `
abat-jour f:.86 s:da8 bob:ddd,bbb halo:fc7 robe:624,edc bag:cba orbit:embers,fc6,fd8 smile fx:fc8
abissa f:1.05 s:532 long:211,322 nude:532 armor:dde,134,4cc scales:3aa crown:da4 coral:111,223 orbit:bubbles,9ef,cff grim fx:4cd
agente-zero m s:eb9 curls:111,222 beard:111 glasses:ccc coat:222,223,444 halos:7df,7df fx:7df
airone-bianco f s:a75 bob:111 jacket:fff,1a9,1a9 stripe:cde wings:feather,fff,889 fx:dff
ala-cremisi f s:fcb pony:c96,db7 phones:643 suit:c23,922,ddd stripe:eee jet:889,f93 smile fx:f64
almanacco m:1.08 s:c96 curls:777,aaa robe:125,c94 orbit:papers,fff,fed book:643,edc smile fx:fd8
ambra f s:b85 curls:822,611 jacket:889,2aa,2aa orbs:fb4,fb4 mist:7a6,8b7 fx:fb5
ammiraglio-sereno m:1.05 s:643 short:eee,fff beard:eee coat:124,123,fc4 pads:fc4 sash:fc4 grim fx:adf
anatema f:1.06 s:643 topknot:111,222 iris:fb3 coat:edc,222,db4 pads:edc orbit:shards,3e8,2b6 halos:3e8,3e8 streak:eee grim fx:4f9
ancora m:1.25 s:556 nude:556 vest:b63,334 cracks:223 fists:445 orbit:rocks,667,556 smile fx:99b
antenna f s:da8 bob:112,28f streak:2af headset:cde,cde jacket:445,334 hooddown:667 halos:4ef,4ef orbit:shards,4ef,fd5 fx:4ef
argano m:1.32 s:eb9 short:b63 beard:b52 suit:f72,667,eee stripe:eee gloves:643 girder:889 chain:889 smile fx:fa4
asceta-ilun f s:a75 braid:eee robe:568,234 double:6bf halos:6bf,adf smile fx:7bf
asteroide m:1.4 s:876 coat:643,432,a75 stones:876,765 fists:765 orbit:rocks,876,665 eyes:f93 grim fx:f95
astra-nova f s:edd iris:fff short:eee,fff eyes:fff suit:99b,536,fd8 cracks:fe9 fx:fda
astrolabio m s:eb9 swept:a74,b85 coat:124,112,db4 halos:db5,fc6 orb:fd6 orbit:stars,def,fd6 smile fx:fc6
babau x:1.12 trunk:223,112,223 head:shadow,223,112,fe5 fluff:223,334 cape:768,546 hood:657 claws:112 glow:.1 capemantle:657 fx:fe6
babele f s:da8 bob:ccd glasses:d22 jacket:da3,556,fff orbit:wind,f6a,6cf halos:fc4,6fa smile fx:fc6
banchiera f:1.06 s:532 curls:ddd,bbb glasses:db4 jacket:612,322,cde book:111,ccd orb:def beads:db4 smile fx:dcb
banchisa f:1.18 s:da8 braid:322,433 coat:322,211 fur:543 ice:8cf,bef armr:9df,7be orbit:snow,fff,def grim fx:9df
barbagianni m:1.06 s:ca7 nude:ca7 head:owl,ca7,fff,211 feathers:ca7,887 wings:feather,ca7,998 cape:463 capemantle:463 fx:7e9
barelliera f s:a75 bob:111 jacket:135,135,ee3 stripe:ee3 phones:889 halos:9df,9df orb:9df bag:d33 fx:9ef
barlume m s:643 short:eee,ccc beard:fff glow:.12 coat:322,211,db4 scarf:a75,c96 orbs:fd8,fd8 halo:fd8 smoke:223,112 smile fx:fd8
bastione m:1.12 s:c96 short:221 vest:253,def,def stones:445,556 plates:445,334 fists:445 grim fx:9b8
becchino m:1.08 s:ec9 stache:888 slick:888,aaa coat:322,211,554 shovel:643,889 double:two,bcd fx:bdc
bidello m:1.18 s:c96 cap:334,223 beard:888 coat:778,445,556 keys:654 wrench:889 grim fx:9bd
bisestile m:1.5 s:964 curls2:111,eee vest:125,223,c94 sash:c94 shield:c94,fd6 gloves:c94 beard:eee smile fx:fc6
blindato m:1.22 s:889 stache:999 peak:222,111 nude:889 vest:222,223,db4 bolts:aab plates:778,667 fists:667 fx:abd
bombo m:1.1 s:eb9 curls:211 stache:211 blob:fc2,222,eb9 smile fx:fd3
bonaccia f:1.12 s:532 locs:211 robe:a98,689 beads:def orbit:bubbles,9de,def orb:9df smile fx:9de
bordata f:1.08 s:222 nude:222 cracks:f72 coat:611,211,a71 strap:543,c94 fists:f72 sleeves:f72 spikes:f72,fb3 eyes:fa3 smile fx:f82
bordone m:1.5 s:778 nude:778 robe:999,665 sash:a97 staff:334,cde orbit:rocks,778,9cf eyes:9df hooddown:999 grim fx:9df
brace f:.92 s:a75 curls:211,321 jacket:222,223,f72 stripe:f72 orbs:f83,fc3 orbit:fire,f72,fb3 pony:211,321 smile fx:f83
brakk m:1.45 s:853 nude:853 head:skull,853,edc,fb3 horns:edc plates:edc,dcb pads:edc scarf:a22,811 vest:853,543 claws:edc fx:fb5
brina f:1.08 s:ecb braids:eee,bdd jacket:679,556,dcb fur:edc orbit:snow,fff,def orb:fa5 smile fx:cef
bruma f:1.04 s:643 short:999,777 iris:cde coat:222,111,99a fur:edc shield:bef,def grim fx:bdf
bullone m s:964 stache:fff glasses:db4 jacket:334,223,fb3 orb:cde orbit:sand,cde,abc strap:543 fx:cde
buriana f:1.05 s:c96 blown:111 coat:222,321,99a fur:edc orbit:wind,bcd,99a mist:889,aab grim fx:cde
bussola f:1.05 s:c96 long:111 jacket:135,eee,eee stripe:eee orbit:bolts,667,445 halos:e33,def streak:d22 fx:f67
calamita f s:eb9 swept:eed,ccb fancy:334,ddd,99a sleeves:def fists:def orbit:bolts,667,445 fx:def
calice f s:edc bun:ddd eyes:e24 dress:411,711 capemantle:111 cup:99a,c12 smile fx:f24
cambiale f:1.05 s:c96 curls:eee,ccc glasses:db4 jacket:153,322,db4 beads:db4 cane:111,fc4 orbit:papers,fec,fc5 smile fx:fc5
cantore-profondo m:1.12 s:47a nude:47a spots:4ef sash:243 capemantle:457 halos:4cf,4cf fins:4ef,38b ears:fin,4ef fx:4df
capolinea m:1.08 s:532 stache:fff peak:711,111 coat:711,211,edc gloves:eee halos:c6f,96f staff:222,c6f fx:c7f
caravella f:1.12 nude:76c head:jelly,c8f,46d,dff medusa:35c,d4b orbit:bubbles,c8f,8bf s:76c glow:.35 alpha:.88 smoke:a7f,46d fx:c8f
cardo f:.6 s:8b7 nude:8b7 dress:693,472 head:thistle,a4d,8b7,111 wings:insect,cef,cef smile fx:c6f
carezza f:.92 s:eb9 pony:111 jacket:135,223,edc smoke:a58,c6a orbs:fad,fbd halos:fbd,fad fringe:111 smile fx:fad
cartapesta f s:fcb curls:fed,fda apron:d44 dress:fed,d44 orbit:papers,fff,fed plates:fff,eee smile fx:fee
cartografa f s:da8 bun:554,776 glasses:211 coat:a63,543,246 bag:765 staff:edc,8ef orbit:shards,8ef,fd8 pins:a73 scarf:246 smile fx:8ef
catenaria f:1.05 s:cdf nude:adf glow:.95 head:spark,dff,96f,63d bolts:c9f cables:222 orbit:drones,edc,c9f halos:9cf,a7f grim fx:9cf
cavaliere-runico m:1.06 s:da8 braid:999,777 beard:888 armor:556,334,4e6 runes:4e6 cape:253 sword:7f9,fff long:999 grim fx:4e6
cavallone m:1.35 s:278 nude:278 glow:.25 alpha:.8 head:horse,278,eff,bff fluff:3ab,eff net:865 tail:bushy,def,fff orbit:water,4bc,eff fx:8ef
caveau x:1.45 blob:153,143,554 head:safe,143,db4,fd6 fists:556 halos:db4,db4 fx:fd6
censore m s:edd slick:ccd iris:dde implant:dee coat:445,334,ccd eyes:dde halo:9bd grim fx:dee
ceralacca f:1.05 s:ecc bun:622 dress:153,c94 gloves:c12 orbs:e23,e23 orbit:drones,c12,e34 lantern:c94,fc5 smile fx:f45
cercapersone m:1.08 s:c96 beard:321 lamp:fff jacket:f73,334,eee stripe:eee halos:fc6,fc6 gloves:543 fx:fc6
cerino m s:b85 short:fed,edb orbit:embers,f83,fd6 jacket:556,333 apron:153 tattoo:111 gloves:211 orbs:f83,f83 smile fx:f94
cerotto m s:a9b nude:a9b head:frog,a9b,c84,fb3 coat:dcb,766,a55 bag:986 spots:768 fx:cae
cervo-bianco m:1.05 s:643 long:fff,eee eyes:fb3 antlers:edc cape:edc,9a6 fur:fff robe:765,543 moss:685 beard:fff fx:eec
chiglia f:1.42 s:124 nude:124 stars:fc5 cracks:4ef plates:c94,125 helmet:236,da4 eyes:8df long:124 grim fx:5ef
chiocciola m:1.3 s:326 nude:326 glow:.15 head:snail,437,68f,fd8 stars:fd8 halo:fd8 orbit:stars,8af,fd8 fx:9bf
chiodo m:1.18 s:eb9 beard:b52 vest:321,322,432 apron:432 strap:211,889 hammer:643,556 smile fx:9cf
chiromante f s:eb9 bob:111 fringe:111 gilet:155,223,eee capemantle:223 orb:fd5 orbit:stars,fd5,fe8 smile fx:fd6
cifra m:.97 s:edc mohawk:111,222 lens:2ef jacket:223,112,2ef hooddown:223 cables:334 tattoo:2ef smile fx:2ef
cimice f:.75 s:b85 bob:111 jacket:334,222,445 strap:cb9 staff:cc9 orbit:cubes,164,db4 smile fx:5e9
circuito m:.96 s:eb9 swept:28f,4cf jacket:112,223,2df implant:2df tattoo:2df orbit:shards,2df,28f fx:2df
clessidra f s:643 locs:bbc bun:bbc robe:125,b84 orb:fc4 orbit:sand,fc4,fd7 smile fx:fc5
coincidenza f s:a75 long:111 cape:b22 dress:eee,711 halos:f5c,fc5 orbit:shards,f5c,fc5 fx:f7b
colosso-d-acciaio f:1.35 s:da8 short:888 headset:334,222 robot:563,778,fc3 pads:563 smile fx:fc6
comare-malocchio f:.86 s:ca7 bun:888,777 dress:111,111 capemantle:333 beads:d11 cup:fff,ec4 smile fx:f45
cometa f s:adf nude:adf glow:.55 blown:bdf,fe9 eyes:fff capemantle:ccc cape:9df,fe9 orbit:snow,fff,cef smile fx:bef
conchiglia f:.92 s:964 curls:211,eda vest:dc9,3bb,3bb sleeves:6de orbit:water,6de,aef smile fx:6ef
contatore m s:da8 short:555,777 glasses:211 stache:666 coat:433,322,fc4 cape:322 beads:db4 orbit:drones,fb3,fd6 smile fx:fc4
contrafforte m:1.5 s:da8 hard:eee beard:888 vest:889,334 smoke:cde,def drips:aaa stones:aaa,998 fists:bba smile fx:dcb
contrattempo m s:a75 short:111 coat:125,223,c94 double:68b stripe:fc5 smile fx:fc6
corallina f:1.08 s:643 short:eee nude:643 scales:3aa armor:dde,154,f9a coral:f9a,fff fins:f8a,fff fx:f9b
cordata f s:9cc nude:9cc glow:.4 alpha:.66 beanie:adc goggles:cff,688 eyes:fff jacket:7ab,689,bdd wisp:8bb,acc double:two,8cc fx:aee
coro m:.72 s:8ad nude:8ad head:constellation,8ad,69b,c8f robe:778,667 eyes:c8f orbit:ghosts,b9a,9b8 double:two,b9a fx:c8f
crepaccio m:1.06 s:cc9 slick:211 stache:211 coat:111,222,99a fur:edc cracks:85f stars:85f patch:85c smile fx:a8f
cronista m s:b85 short:211 streak:fff suit:326,99b,bcd pads:99b double:8ef grim fx:8ef
cursore m s:eb9 short:edb jacket:223,334,f4c half:f7e,fff orbit:cubes,fff,f4c fx:f6e
deltaplano m s:b85 short:111 jacket:765,288,288 scarf:568,765 wings:glider,edb,333 strap:654,fb4 smile fx:fc7
diapason f s:b85 tails:211 jacket:835,ccc,ddd phones:334 halos:c8f,8df smile fx:c8f
diga f:1.15 s:ecb braid:eb5 suit:135,f73,eee stripe:eee orbit:water,6cf,aef pads:f73 grim fx:6cf
disgelo m s:643 curls:321 long:321 coat:222,322,99a fur:cba flowers:fff,6b4 leaves:5a4,fff orb:bef orbit:water,9df,cef fx:9ed
disturbo m s:edc swept:eee,ccc jacket:112,223 hooddown:112 implant:4f8 headset:778,556 orbit:wind,8f9,4b6 fx:7f9
divoratrice f:1.1 s:113 nude:114 glow:.12 long:215,337 eyes:fa2 stars:fc6 halo:fa2 mist:215,326 fx:fa4
doc-sutura f s:eb9 bob:112 streak:999 glasses:334 jacket:445,334,f83 gloves:def orbit:sand,def,bcd smile fx:dee
domatrice-xel f:1.1 s:b74 horns:643 long:111 eyes:b5f coat:315,111,96c pads:426 tattoo:a5f halos:b6f,85f grim fx:a6f
doppiofondo m s:532 short:211,777 goat:211 gilet:334,223,eee case:754,fd6 orbit:cubes,a63,fd6 smile fx:fd7
dormiveglia m:.94 s:643 curls:111,222 jacket:135,cdf,edc stripe:99c eye:c9f bag:fff mist:caf,dbf orbit:stars,fff,dcf smile fx:caf
dottor-morfeo m s:eb9 goat:999 glasses:db5 fancy:613,111,111 smoke:437,759 orbit:stars,86f,b9f smile fx:86f
dravh m:1.42 s:b33 nude:b33 iris:f82 horns:432 cracks:f82 armor:445,334,f82 cape:711 eyes:fc3 grim fx:f82
duna f s:b85 scarf:db8,ca7 bob:321 goggles:abc,543 jacket:ca7,976,543 orbit:sand,ec8,db7 mist:db8,ec9 eye:fa3 patch:db8 smile fx:ec8
eclittica f s:c96 curls:b53 cape:cb8,998 dress:cb9,776 pack:876 halos:fd6,fc5 spots:fd6 smile fx:fd6
edera f s:643 long:253,374 vines:263,485 leaves:263,374 hooddown:543 vest:543,432 capemantle:354 grim fx:7c5
egida f:.95 s:b85 short:643,543 jacket:426,99b,bcd shield:4df,aef smile fx:4df
elementa f s:643 curls:111 iris:fb3 coat:933,346,b74 orbit:fire,f72,4bf orbs:4bf,f72 halos:9c6,cef fx:fa5
emicrania f:.95 s:edd long:111 fringe:111 band:fff jacket:334,223 hooddown:334 halos:f3b,f5c orbit:shards,f3b,f7d grim fx:f5c
entropia f s:223 nude:223 eyes:fff cracks:99b long:334,556 coat:ccc,223 orbit:cubes,223,556 mist:556,778 fx:bbd
eone m s:da8 longbeard:fff long:ddd eyes:fc5 robe:125,b84 orbit:bolts,db4,fc6 grim fx:fc6
esattore m:1.5 s:da8 short:c63 beard:c63 gilet:343,222,eee iris:fd5 fists:da8 orbs:fd6,fd6 grim fx:fd6
esca f:.92 s:da8 pony:e95 jacket:432,543,c22 scarf:c22,d33 strap:222 bag:654 fringe:e95 smile fx:f65
faglia f:1.18 s:b74 braids:111 vest:643,543 capemantle:d93 cape:d93,b52 pick:643,777 cracks:3d7 orbit:rocks,776,3d7 smile fx:5e8
falena f:1.04 s:dcb head:moth,dcb,a86,321 fur:edd capemantle:edd wings:moth,a85,c95,321 vest:322,211,db4 orb:fe8 fx:fd9
faro m s:b85 beard:777 short:999 suit:fff,e93,fb4 shield:fc4,fe9 collar:fa3 fx:fd6
ferro-freddo m:1.2 s:da8 beard:222 helmet:556,889 armor:445,334 fists:445 orbit:embers,6af,9cf grim fx:8bf
fessura f s:db9 bob:111 jacket:334,223,cef hooddown:445 orbit:shards,fff,8ef fx:dff
fiocina f:1.05 s:368 nude:368 spots:fff strap:532 pole:889,4ef crest:48c,6ae armor:334,223,4ef ears:fin,48c eyes:eef smile fx:8bf
firn m s:edd longbeard:ccd,9be long:bbb glasses:99a robe:222,edc fur:edc staff:643,bef fx:bdf
fondale m:1.12 s:89a nude:89a head:fish,99b,46c,113 coat:125,124,ccd spots:7cf gloves:46c fx:7cf
fosforo m s:7ed nude:6db glow:.7 alpha:.85 head:flame,7ed,4e7,fff wisp:6db,4e7 orbit:fire,7ed,4e7 mist:8ba,6a9 fx:7fc
fossile x:1.45 golem:998,a97,cba head:dragon,998,cba,fb4 plates:dcb,cba crystals:def,cba wings:stone,a97,998 tail:998,cba claws:dcb fx:fc6
fratello-sale m s:db9 short:eee,fff beard:eee robe:754,543 beads:643 orbs:fff,fff orbit:snow,fff,eee fx:fff
fucina m:1.12 s:643 iris:f83 longbeard:999,888 bare:322 apron:532 orbs:f72,f93 hammer:532,667 cracks:f72 topknot:999,888 grim fx:f83
fuliggine f:.96 s:554 bob:111 eyes:f72 nude:333 jacket:222,222 smoke:222,333 mist:222,f62 wisp:222,333 orbit:embers,f62,f93 streak:d22 smile fx:f73
funambola f s:fcb pony:622 suit:1bb,fed,fd6 pads:3cc,fd6 staff:fd6 halos:fd6,fd6 smile fx:fd7
fuso m:1.08 s:532 buzz:111 coat:125,223,c94 scarf:333,222 tattoo:c94 halos:fc6,68f fx:fc7
gabbiano m s:c96 curls:eb6 vest:d22,d22 beads:fff wings:feather,fff,99a smile fx:def
galaverna m:1.32 ice:bef,def fur:eee crown:def orbit:snow,fff,def s:bde nude:bde armor:89a,556,8cf spikes:eff,cef eyes:8ef grim fx:bef
galleria x:1.55 golem:222,111,443 head:tunnel,556,dc9,f6c pads:dc9 bolts:a53 smoke:112,223 fists:665 fx:f6c
gargolla x:1.28 golem:998,887,aa9 head:gargoyle,998,887,fb4 wings:stone,887,998 moss:cc3 cracks:fc4 claws:776 fx:fc5
gelicidio m:1.05 s:357 nude:357 glow:.25 alpha:.8 head:glass,468,cff,eff coat:334,223,edc fx:bef
gelo m:1.06 s:b85 short:211,eff beard:cdd suit:136,def,aef orbit:snow,fff,cef grim fx:9ef
gemma f s:a75 long:111 robe:889,99a crystals:fac,f8b orb:fbd ears:elf,a75 smile fx:fad
ghiandaia f s:532 afro:111 band:4af phones:223 jacket:457,334,def feather:4af strap:fc4 halos:5af,5af smile fx:5af
gigante-rossa f:1.18 s:c32 nude:c32 glow:.4 flames:f72,fb4 long:f52,f93 eyes:ffd suit:311,411,f72 cracks:fb4 fx:f74
giocoliera f s:b85 curls:321 bun:321 band:2cc jacket:2aa,223,e73 stripe:e73 orbit:clubs,e73,2cc smile fx:fb6
giostraia f s:fcb bun:c74,b63 jacket:3aa,edc,fc4 stripe:edc halos:fc6,8df orbit:cubes,e55,fc4 smile fx:fc9
glossa f s:c96 bob:ccd fancy:222,ccd,445 implant:4ef smile fx:dce
gorgo m:1.15 s:3ab nude:3ab glow:.3 alpha:.72 head:water,3ab,eff,fff hat:553,442 longbeard:eff,fff net:875 orbit:water,4cd,8ee fx:5ee
gramigna f:1.06 s:ac6 nude:9b5 head:grass,ac6,cd7,ef2 crown:865 thorns:cd7 vines:9b5,cd7 plates:8a4,9b5 orbit:leaves,ac6,cd7 fx:cf4
grandine f:.94 s:b85 swept:eee,fff jacket:222,223,99a fur:edc orbit:snow,fff,cef stripe:def smile fx:def
gravis m:1.1 s:643 beard:777 coat:333,222,556 orbit:rocks,776,554 grim fx:86f
grimaldello m s:ca7 buzz:888 beard:888 gilet:334,223,ddd strap:643,ccd tattoo:4ef smile fx:4ef
idrante m:1.12 s:ca7 buzz:322 jacket:135,135,f73 stripe:f73 gloves:f73 sleeves:6cf orbit:water,6cf,aef smile fx:6cf
ilse f:1.08 s:eb9 buzz:cb8 lens:fc6 jacket:643,432,a75 hooddown:532 strap:432,4ec xbow:643,889 grim fx:fc7
imbonitore m:1.05 s:edc slick:222,999 goat:777 iris:fc4 tophat:111,fc4 fancy:163,fff,fff coat:163,111,fc4 cane:111,def gloves:fff halos:fc4,db3 smile fx:fc5
inchiostra f s:eb9 mohawk:111,1bb vest:111,223 tattoo:111 tail:112,fc5 smile fx:4cc
inerzia m:1.16 s:c96 buzz:321 suit:222,445,def pads:cde armor:223,111,def stripe:cde fists:bcd smile fx:cde
ingegno-base m s:eb9 short:554,887 glasses:abc jacket:334,223,4ef runes:4ef orbit:shards,4ef,2ad grim fx:4ef
inquilino m s:db9 short:543 iris:eff eyes:dfe jacket:334,223 hooddown:334 double:7a8 smoke:687,576 fx:9ca
inquisitrice-saal f:1.18 s:753 nude:753 locs:211 eyes:b5f third:b5f armor:223,112,e33 capemantle:311 claws:311 halos:b5f,b5f grim fx:b5f
insonnia f:.94 s:da8 bob:211 jacket:b82,153 cup:edc,fd8 orbit:embers,fd7,fe9 mist:fd8,ec7 fx:fd7
interruttore m s:c96 long:111 coat:322,222,db4 orb:fff orbit:embers,fff,fe5 smile fx:fff
isobara f s:fcb short:c52 jacket:445,334,fb3 implant:6cf smoke:334,556 orbit:water,8cf,ff9 grim fx:8cf
isotopo m:1.16 s:cfc iris:fff glow:.2 suit:334,445,fc2 pads:fc2 pack:667 cracks:9f6 gloves:556 eyes:efe dome:bfb grim fx:9f5
ixil m s:eed robe:edc,c94 head:plate3,fed,edc,2ed armr:c94,c94 orbit:shards,4ed,c94 fx:4ed
kor-vath m:1.3 s:568 iris:abc armor:236,235,b74 stones:568,457 shield:6cf,bdf cracks:457 mohawk:111,222 fx:6bf
krill m:1.05 s:da8 iris:432 buzz:322 beard:554 armor:334,445 coral:f9a,fa7 stache:322 prawn:f87,fa7 grim fx:f98
labirinto f s:db9 glasses:ccd coat:334,223,aab orbit:cubes,cb9,a98 band:bba slick:999 smile fx:ec9
lampadina f:.95 s:c96 bob:211,fd5 jacket:da3,333,555 orb:fe6 bag:643 orbit:embers,fe5,fff smile fx:fe6
lampara f:1.08 s:534 nude:534 head:angler,534,9ff,bee armor:223,423,4cc net:876 claws:cde spots:7ee fx:8ff
lancetta f:.92 s:b85 bob:111 jacket:125,223,c94 stripe:fc5 orbit:embers,fc5,fe9 smile fx:fc5
lanterna f s:da8 bob:111 coat:322,211 lantern:333,4ec smoke:112,113 mist:112,223 grim fx:5ec
lega f s:c96 swept:bbc,99a suit:abc,556,def armor:bcd,236 sleeves:cde grim fx:def
letargo m:1.45 s:643 nude:643 head:bear,643,987,543 fluff:643,754 cape:68a,edc capemantle:79a orbit:embers,ce6,fd7 claws:211 fx:ce7
leva f:.86 s:c96 curls:211 jacket:223,a22 hooddown:889 orbit:rocks,887,776 smoke:85f,63d grim fx:96f
libeccio m s:ca7 curls:db7,ca6 beard:b95 band:fed vest:765,865 strap:a86 orbit:wind,fff,def grim fx:eff
lince-grigia f s:eb9 braid:cb9,a98 jacket:445,334 hooddown:334 gloves:223 grim fx:bcd
linfa f s:b85 long:5a3,7c4 flowers:fff,fdd dress:edc,cb9 capemantle:573 vines:6a4,fff orb:be5 smile fx:9e5
locomotiva x:1.5 robot:222,711,f36 head:loco,222,ccc,f36 pads:711,ccc bolts:ccc smoke:334,445 orbit:embers,f62,f36 fists:333 fx:f47
lucerna f:.92 s:da6 glow:.18 curls:321 coat:223,322,db4 orbs:fd6,fe9 orbit:embers,fd6,fe9 smile fx:fd6
lupo-d-argento m:1.1 s:aab nude:99a head:wolf,99a,778,fb2 fluff:99a,bbc coat:411,322,622 claws:222 chain:666 tail:bushy,99a,ccd fx:cde
lusinga f s:b85 bob:211 fancy:99a,fff,ccd mist:fbc,fcd orbit:embers,fac,fbd smile fx:fad
madama-cromo f s:a75 bun:223,889 fancy:154,111,143 implant:dee gloves:cde cane:889,cde grim fx:cde
madre-aurel f:.95 s:643 braid:eee,ddd robe:fed,db4 halo:fc4 orbit:stars,fd5,fc3 orbs:fd6,fd6 smile fx:fd6
maestrale m:.98 s:eb9 short:111 suit:5af,fff,cef stripe:fff orbit:wind,fff,cef smile fx:cef
malasorte f s:fcb bun:633,522 glasses:211 scarf:da3,c92 coat:543,322 smoke:667,556 orbit:rocks,b64,a53 fx:9ab
mangiaspade m:1.12 s:a75 beard:111 vest:712,322,fc4 saber:def chain:889 armr:b98,876 smile fx:fc6
mano-lunga m:.94 s:643 flattop:111 jacket:135,223,889 hooddown:889 orbit:cubes,eee,b85 smile fx:c9f
marconista x:1.14 robot:754,543,fb3 head:radio,754,322,fb3 cables:222 headset:c94,c94 orbit:wind,fd8,8de fx:fc5
maschera m:1.05 s:fff paint:fff,db4 mask:fff,db4 coat:444,223,334 orbs:4bf,f72 gloves:111 eyes:4bf grim fx:8bf
mastino m:1.18 s:c86 jacket:222,223,555 claws:111 fists:db9 grim fx:f76
megafono m s:edc swept:211 fancy:334,ddd,c22 mega:c94 halos:f62,f83 goat:211 grim fx:f73
memento m s:a75 beard:fff short:eee glasses:c94 coat:125,223,c94 bag:643 orb:fd6 orbit:embers,fd8,fec smile fx:fd6
menhir x:1.5 golem:a96,b97,a85 head:block,b96,a85,fc6 moss:d93 runes:875 fx:fb5
meridiana f s:532 bob:fff robe:125,db4 halos:fc5,fd8 orbit:shards,fc5,db4 eyes:fc5 fx:fc6
messaggera-tal f:1.1 s:ccd nude:ccd crest:fbd,8df robe:326,bcd book:643,edc iris:536 fx:fbe
micelia f s:dcb nude:cb9 long:321 mushrooms:fc8,edc moss:573 robe:543,453 hood:453 tattoo:7ed orbit:embers,7ed,bfc ears:elf,dcb fx:8ed
mina f s:da8 hard:b84,fd6 pony:932 jacket:a97,543,643 strap:222 pads:643 orb:fb3 fx:fb4
mira-esh f s:b74 horns:643 eyes:fc3 coat:213,212,a71 bun:111 ears:elf,b74 smile fx:fb5
miraggio m s:643 spikes:211,322 jacket:223,112 hooddown:223 double:two,8df orbit:shards,f8d,8fd smile fx:c8f
mirino f s:ca7 bob:111 lens:fb3 coat:223,222,445 strap:321 rifle:334,fb3 fx:fb4
molla m s:c96 curls:211 suit:9d2,334,bf4 bag:543 sleeves:c96 smile fx:be4
mongolfiera f:1.2 s:edc dress:e76,124 head:balloon,e76,edc,fb4 orbit:bubbles,def,fff stars:fd6 gloves:edc fx:fb7
morena x:1.5 golem:99a,68a,ddc head:cairn,99a,68a,9df crystals:4af,8df stones:ddc,765 fx:7cf
morva f s:edc braid:611,400 coat:211,111,ccd strap:321,ccd xbow:432,ccd smile eyes:f22 fx:f35
mozzo m:.78 s:f84 nude:f84 head:bowl,f84,e63,111 antennae:e73,fe8 coat:445,543,865 scarf:c22 stripe:c52 fx:fc6
murena f:1.05 s:782 nude:782 head:eel,782,563,ff8 cape:154,243 scales:bb5 tail:782,563 claws:563 fx:df5
muta f:1.05 s:c96 nude:b84 head:cat,c96,eda,fc2 half:643 feathers:643,a74 fluff:c96,b85 claws:222 antlers:875 tail:bushy,b84,eda fx:fb4
nadir f:1.04 s:ca7 slick:111,999 coat:445,223,ccd orbs:def,fff double:bef fx:def
narvalo m:1.32 s:bbc nude:bbc head:narwhal,bbc,fed,223 armor:234,223,9bd spots:567 fins:778,99a fx:9cf
nebbia f s:edc short:999,bbb coat:223,222,445 mist:ccd,bbc smoke:ccd,bbc wisp:445,ccd fx:cde
necrologio m s:cb8 slick:111,ddd coat:343,222,111 book:222,edc double:two,9cc orbit:papers,ddd,bcd ears:elf,cb8 smile fx:acc
neutrino m s:ca7 curls:211 beard:321 glasses:111 coat:fff,334,fb3 eyes:fe9 orb:ff9 smile fx:ff9
ninnananna f s:edc long:743 beanie:334 jacket:334,223,c9f orbit:embers,caf,dbf mist:caf,dbf fx:dbf
nonno-tuono m s:ecb tonsure:fff stache:fff suit:263,edc,fd4 jacket:986,263 cane:643,fe5 orbit:embers,fe5,fff grim fx:fe5
nulla f s:999 iris:777 short:888,999 robe:777,555 mist:444,555 fx:888
oblio m s:edc swept:ccc,eee glasses:ccd fancy:543,536,324 orbit:papers,def,bcd mist:9bd,bcd smile fx:bdf
obliteratrice f:1.12 s:fcb bob:667 fringe:667 glasses:ccc jacket:711,322,edc strap:643 gloves:322 hammer:ccc,dde orbit:drones,fd6,ccc grim fx:fd7
oen-sa f:1.08 s:eef nude:eef iris:85d crest:bdf,ecf robe:236,ccd orb:8cf ears:elf,eef smile fx:bcf
oren m s:eb9 topknot:111 robe:225,bbc strap:321 staff:211,fc4 tattoo:fc4 orbit:embers,fc4,da2 smile fx:fc4
orizzonte m:1.03 s:db9 iris:111 robe:445,334 orb:f93 hood:445 beard:443 grim fx:f94
ossaia f:1.08 s:edd bun:fff robe:112,111 mist:9d9,bfb pins:edc fan:edc beads:edc smile fx:bfb
othul f:1.45 s:79a nude:79a head:walrus,79a,edc,dc8 coat:211,111,a83 keys:222 pads:a83 orb:cef fx:9cf
ottavia f:1.04 s:6a9 nude:6a9 head:octopus,6a9,e97,fc3 coat:124,123,eee spots:e97 tentacles:6a9,e97 beads:fff fx:f97
panico m s:edc slick:111,888 fancy:aab,ccd,427 smoke:324,213 mist:427,215 smile fx:85c
pantegana f:1.02 s:432 nude:432 head:rat,432,d99,fd8 fluff:432,543 scarf:711,611 vest:543,322 keys:cc9 claws:d99 tail:d99,c88 fx:fb8
pantomima f s:eee paint:fff,111 bun:111 vest:222,111,eee stripe:fff gloves:fff tattoo:111 orbit:wind,def,fff smile fx:fff
paravento m s:c96 short:321 glasses:211 suit:a8c,667,dbf armr:b7f,c9f shield:a6f,d9f smile fx:c9f
parelio m s:da7 slick:e96 coat:223,222,99a fur:edc halo:fd7 double:two,ccb orbit:snow,fff,fe9 smile fx:fe8
passeggero m s:9ab nude:8ab glow:.35 alpha:.66 slick:9ab stache:89a eyes:cde coat:789,678,9ab wisp:8ab,9bc case:876 fx:bde
pendolo m:1.08 s:643 beard:fff robe:125,b84 chain:c94 orbit:cubes,85f,4cf fx:86f
penombra f:1.08 s:113 nude:113 glow:.06 alpha:.9 head:shadow,113,224,fd9 dress:114,113 smoke:113,224 mist:113,225 fx:fd9
perla f s:dde nude:dde long:edf,fff ears:elf,dde eyes:99b dress:dde,bbc beads:fff orb:fff orbit:bubbles,def,eef smile fx:def
pettegola f:.96 s:ecb curls:bad curlers:f8a glasses:d4a jacket:da3,86a,fff cup:fff,a63 halos:fad,fad smile fx:fad
pila m:1.2 s:964 beard:111 buzz:111 jacket:f73,334,eee stripe:eee orb:fe8 orbit:embers,fe5,9df smile fx:fe6
pilastro m:1.3 s:a75 buzz:211 beard:211 suit:137,bcd,8cf pads:bcd shield:8cf,cef smile fx:8cf
plotone m s:db9 short:432 armor:556,334 double:two,778 rifle:334,889 smile fx:cde
polarita f s:b75 buzz:321 overall:235,124 stripe:f83 orbit:bolts,aab,889 fx:9bf
polena f:1.25 nude:754 bolts:777 plates:654,376 shield:654,c94 s:754 swept:532,643 eyes:fb4 armor:543,432,376 fx:cb8
portinaia f s:db9 bun:777,888 glasses:db5 coat:535,424,868 capemantle:767 keys:765 book:643,edc fx:4d9
prestanome m s:edc fancy:334,edc,153 drips:edc iris:777 sidehair:211 smile fx:edb
prisma f s:fcb bob:f6a,6cf fringe:fc4 suit:fff,d33,6cf stripe:fc4 orbit:shards,f6a,6cf smile fx:fff
protocollo m:1.08 head:constellation,334,223,4ef cables:876 orbit:drones,4ef,876 s:334 nude:334 armor:543,334,4ef spots:4ef fx:4ef
pulviscolo f s:edc nude:fd8 glow:.2 eyes:fff capemantle:ccc orbit:stars,fe9,fff mist:fd8,fe9 veil:ddc,edc robe:edc,cb9 smile fx:fe9
quadrante m:1.2 s:124 nude:124 head:arc,124,c94,fff stars:fc5 robe:113,c94 halos:c94,fc5 staff:c94,fc5 fx:fd6
quell m s:a75 iris:fc3 hornlets:654 slick:bbb,999 glasses:222 nude:a75 orb:6e4 coat:dde,334,711 grim fx:6f6
quiete f s:964 short:bbb,ddd glasses:bbb coat:445,c9d,c9d dome:cbf fx:dbf
raxa f:1.06 s:b74 horns:a74 eyes:fc3 nude:b74 swept:211,432 scales:343 armor:432,321,711 strap:711 tail:b74,343 claws:222 grim fx:f95
re-basalto m:1.3 crown:889 cape:667 longbeard:eee,ddd s:334 nude:334 long:eee,fff eyes:fb4 stones:334,223 capemantle:667 grim fx:fb5
re-frattura m s:ecc short:222,333 crown:bdf,fff coat:213,212,72a cape:315,a5f cracks:c7f orbit:shards,bdf,a5f grim fx:b6f
refuso m:1.03 s:ddc nude:eed head:paper,eed,111,9bf apron:125 gloves:111 tattoo:111 orbit:papers,fff,eed stars:fd6 fx:9bf
regina-nox f s:edc bob:112 eyes:a4f coat:112,112,427 smoke:214,112 mist:215,314 fringe:112 smile fx:a5f
relitto x:1.55 robot:743,532,fd5 head:hull,743,532,fd6 plates:b63,2aa vines:354,463 coral:edc,fba net:654 orbit:ghosts,8df,6cf chain:554 fx:7df
respingente x:1.42 golem:aaa,999,bbb head:block,888,777,f93 stripe:edc shield:777,555 pads:556,445 moss:573 fists:999 buffers:777,444 fx:fc5
riflessa f s:eb9 bob:cbd coat:223,112,cde orbit:shards,def,cde double:def pads:cde fx:def
rintocco m:1.15 s:da8 short:999 beard:999 suit:863,556,b84 sash:a75 halos:fc5,fc5 grim fx:fc5
risacca f s:b85 curls:111 dress:479,368 orbit:water,4cc,6de band:cb9 smile long:111 fx:5de
riscatto m s:964 short:111 goat:111 glasses:643 gilet:153,322,eee orbit:bubbles,fd8,fc6 book:edc,fd6 stache:111 fx:fd7
risorgiva f s:a75 braid:897,675 robe:277,3a9 capemantle:388 orbit:embers,7ed,8ef long:897,675 fx:7ed
ritornello m:1.05 s:c96 short:852,643 beard:643 coat:125,322,c94 strap:c94,fd6 orbit:shards,fd6,c94 halo:fc6 smile fx:fd6
riverbero m:1.05 s:eb3 nude:eb3 glow:.3 long:fff eyes:fff robe:887,665 orbs:ffd,ffd hooddown:776 fx:fe7
rovo f s:c96 short:432 jacket:553,322 vines:352,edc thorns:463 flowers:fff fx:8c4
ruggine x:1.2 robot:854,a53,fa3 head:miner,b84,843,fb3 drill:777,555 strap:432,889 bolts:bbb fx:fb4
rumore-bianco m:1.1 head:static,ddd,222,fff cables:222 double:889 s:333 nude:333 scanlines:ddd fx:fff
ruspa f:1.5 s:eb9 hard:f72 bob:dc7 jacket:e72,135,eee stripe:eee slab:998 fists:da8 stones:998,887 grim fx:fa6
sala-d-attesa x:1.35 blob:711,643,543 head:room,643,711,fd8 cables:4a3 pads:711 beads:fd8 fx:fd8
salmastra f:.85 s:c96 wild:ddd,eee eye:eee capemantle:b84 dress:865,643 smoke:445,667 orbit:water,9bd,ff8 bun:ddd fx:ff9
salterio m:1.15 s:124 nude:124 head:harp,124,db5,fe9 robe:135,db4 stars:fd6 halos:fe8,fe8 fx:fe8
salvavita x:1.28 robot:edc,556,fb3 head:fusebox,edc,222,fb3 cables:864 scarf:322,433 pads:eee fx:fc4
santona f s:eb9 bun:522,411 dress:46a,875 capemantle:654 halo:fd6 orb:fd8 smile fx:fd7
sargasso x:1.42 swarm:563,452,784 head:weed,452,673,4ee vines:563,784 capemantle:452 leaves:563,452 mist:3aa,4bb fx:6ed
scafandro m:1.08 s:cb9 iris:ce5 short:777,888 jacket:443,332,bb3 pack:556 mist:bd5,9b4 gloves:443 beard:888 fx:cf5
scaleno x:1.2 golem:138,26a,49d head:prism,26b,4ae,fff crystals:4ae,8cf stars:fff orbit:shards,f6a,6f9 fx:9df
scalpello m:1.12 s:c96 beard:999 vest:654,543 apron:643 armr:889,778 fists:889 pick:643,999 fx:cba
scarica f:.95 s:fcb mohawk:a67,c79 jacket:222,223,af3 bag:334 stripe:af3 orbit:embers,fe5,af3 strap:223,fe5 smile fx:cf4
scettro m:1.18 s:da4 head:jewel,b13,fc4,fff cape:125,edc stars:fd6 halos:fc4,fc4 robe:124,da4 gloves:da4 fx:fc5
scheggia f:.92 s:c96 mohawk:edb vest:112,223,f4a gloves:223 pack:a75 stripe:f4a hooddown:222 smile fx:f5b
scia m:.92 s:532 short:111,222 suit:eff,1aa,1cc goggles:f93,eee fx:3ee
scialuppa m s:643 spikes:211,322 suit:e73,667,ddd stripe:ddd dome:9df shield:9df smile fx:9df
sciame x:1.1 swarm:865,543,b86 orbit:bees,fb2,211 eyes:dc8 fx:fb3
sefira f s:964 long:111 veil:bcd,ec5 robe:236,447 eye:fc4 double:two,9ae fx:fd6
segugio m s:da8 swept:654,777 beard:765 coat:543,322,765 scarf:874,653 saber:7f9 mist:6d7,8e9 grim fx:7f9
semaforo x:1.32 robot:223,112,f22 head:signal,223 cables:111 bolts:778 fx:f43
seppia f:1.03 s:cba nude:cba tentacles:86a,a86 spots:eda cape:86a,eda ears:fin,86a iris:4b6 locs:a89,986 scales:86a smile fx:c9f
sfratto m s:7a8 nude:7a8 glow:.35 alpha:.68 wild:9ba eyes:ffa robe:687,798 wisp:7a8,9ca orbit:cubes,864,c96 smile grim fx:cfa
siero m s:edc slick:111,777 stache:111 coat:fff,223,cde gloves:fff orb:9f4 mist:9f4,7c3 smile fx:9f4
silenzio f s:ca7 long:322,543 eyes:cbf coat:457,334,abc halo:cbf smile fx:cbf
sinapsi f s:c96 bun:211 glasses:222 coat:413,212,a6f halos:a6f,c9f orbit:shards,a6f,c8f fx:b7f
sirena f s:a75 braids:211 headset:334,f73 suit:e43,334,fb7 stripe:eee halos:8ef,8ef fx:8ef
slavina f:1.45 s:da8 bob:432 fringe:432 coat:222,322,99a fur:eee ice:fff,def stones:eef,778 fists:def orbit:rocks,eef,778 smile fx:def
soglia f:1.08 s:532 iris:fd7 robe:ca8,777 third:fd7 halo:fd7 capemantle:b97 fx:fd8
solitario m:1.2 s:236 nude:236 head:bird,236,c94,dee wings:feather,247,124 feathers:236,124 stars:fd6 tail:bushy,236,124 fx:aef
solstizio m s:a75 short:111 beard:111 suit:426,99b,fff bag:876 orbs:fd5,fd5 smile fx:fd6
sonda x:1.18 robot:9cb,b74,4ee head:bell,9cb,b74,4ee drips:9cb pole:b74,4e8 orbit:drones,4ee,b74 fx:5ef
sonnambula f s:edc long:111 jacket:889,cdf band:889 stripe:88b double:a7d fx:a6f
sorella-lumen f s:743 veil:fff,ec8 robe:edc,ec8 orbs:ffd,ffd smile fx:ffd
soriana f:1.05 s:125 nude:125 head:cat,125,124,9e5 stars:fc5 stripe:fc5 tail:bushy,125,fc5 mist:124,236 claws:fc5 halos:fd7,fd7 fx:be6
specchio m s:da8 swept:dcb,eee fancy:524,111,111 orbit:shards,def,bcd beard:ccb smile fx:dcf
spettro-lieve m s:bef iris:8ff fancy:9cf,def,9cf glow:.45 alpha:.62 wild:cef eyes:4ff wisp:9cf,def fx:8ef
spiffero m s:edc slick:211 stache:211 jacket:125,223 scarf:46a,cde armr:bef,def orbit:snow,fff,cef smile fx:cef
spora f s:ccb nude:ccb robe:463,243 head:mushroom,dcd,ccb,3dc mushrooms:ecd,bac orbit:embers,3dc,6ed fx:3ed
stalattite x:1.25 golem:cb8,ba7,dc9 head:drip,edb,dc9,4dd drips:edb cape:cb8 fx:6ed
stoppino m s:d97 stache:fff cap:554,443 coat:432,321 pole:c94,fb3 smoke:556,667 grim fx:fa4
stormo m s:eb9 mohawk:fe9,db7 visor:2df headset:445,667 jacket:553,334 hooddown:443 orbit:drones,2df,889 smile fx:2df
strega-di-cenere f s:888 wild:222,333 coat:222,222,333 cracks:f62 orb:7f4 orbit:embers,f62,7f4 smile fx:f73
suggeritore m:.92 s:da8 tonsure:eee glasses:db5 fancy:222,eee,eee book:643,edc fx:dbf
sussurro m s:da8 swept:211,322 beard:321 scarf:425,334 coat:334,223,556 orb:fc7 double:abd fx:cbe
tagliola x:1.2 robot:333,543,3e7 head:trap,333,998,3f7 chain:667 bolts:a63 fluff:322 tail:444,777 claws:889 fx:4f8
talpa m s:db9 short:543 fancy:888,ddd,655 fx:a9f
tendone x:1.5 blob:b23,edc,b23 head:tent,b23,edc,fd5 stars:fd6 gloves:864 beads:fd6 fx:fc6
tessa f s:eb9 bun:a42,842 goggles:8de,b84 gilet:643,543,edc apron:643 strap:532,7f5 orb:5d6 pins:b84 smile fx:7e5
tessitrice f:1.05 s:657 nude:657 wild:eee,ccd eyes:111 eyes4:111 arms4:546,435 dress:ccd,889 net:eef orbit:wind,fff,def smile fx:eef
thessik m:1.1 s:ccd nude:ccd head:bowl,ccd,99a,4ee fancy:236,c94,222 drips:dde patch:c96 sidehair:432 gloves:ccd fx:9ee
titanella f:1.5 s:eb9 short:211 vest:553,222,322 gloves:222 smoke:eef,cde smile fx:dfa
tor-velun m:1.42 s:a32 nude:a32 armor:457,234,f93 horns:432 cape:222 iris:f72 spikes:421 grim fx:f5a
traghettatore m:1.05 s:887 iris:fe8 eyes:fe8 longbeard:887,db5 hood:222 robe:222,333 mist:556,778 lantern:333,bfa fx:cfa
tramontana f s:edc blown:223,889 coat:445,334,889 iris:889 orbit:wind,def,abc smoke:889,99a fx:cde
trapezista f s:a75 pony:432,321 suit:1bb,1bb,def stripe:def staff:ddd orbit:stars,def,8ff smile fx:8ff
trebbiatrice f:1.25 s:124 nude:124 braid:ec5,fd6 eyes:fd5 crown:ec5,ec5 stars:fc5 vest:432,211 scythe:875,ffd fx:fe7
trefauci m:1.38 s:124 nude:124 head:hounds,124,113,f82 stars:fc5 chain:c94 claws:fc5 tail:bushy,124,f82 fluff:124,236 fx:fa4
tregua f s:a75 curls:999 suit:797,edc,edc coat:7a7,edc,edc cup:fff,def smile scarf:eed,eed fx:cfb
turbina f s:964 mohawk:111,222 headset:334,f83 suit:334,f83,4bf jet:556,4bf smile fx:5bf
ul-mar f:1.12 s:a63 eyes:fff nude:a63 robe:111,a71 mist:889,99a swept:532,843 collar:c93 chain:c94 grim fx:eee
ultima-corsa f:1.05 s:eee blown:ddd eyes:ffd coat:111,711,ccc gloves:222 double:two,79b fx:bdf
umrith f:1.28 s:fee nude:534 head:skull,fee,426,3dd eyes4:3dd crest:b7c,426 robe:213,a83 double:two,869 halos:3dd,3dd fx:4ee
usbergo m:1.18 s:eb9 short:211 armor:a7e,667,d9f hooddown:889 shield:a6f,c9f fx:a6f
varco m s:532 spikes:111,222 jacket:222,223,cde orbit:cubes,def,abc smile pads:99a fx:dee
vecchio-faggio x:1.45 trunk:887,776,665 head:tree,998,c73,fb4 leaves:c73,eb4 moss:573 vines:776,573 fx:fb5
vedetta f:1.08 s:cd8 nude:cd8 head:mantis,cd8,a74,f63 wings:insect,edc,c84 spots:f63 scarf:b43,a32 armr:cd8,edc claws:997 fx:f85
vela-solare f s:da7 short:c96,eb5 suit:326,99b,fd6 wings:sail,ec7,fe9 strap:99b smile fx:fd5
velo m s:db9 short:543 coat:334,223,223 mist:aab,889 smoke:aab,99a alpha:.85 fx:bbc
ventura f s:c96 bun:111 coat:156,322,db4 saber:dee smile fx:4cc
vesk m:1.1 s:865 nude:865 head:skull,865,543,fb4 horns:532 arms4:865,643 saber:cde claws:321 smoke:315,426 fx:a5f
vespa f:.94 s:eb9 bob:743,854 antennae:134,2cb eyes:2cb wings:insect,cef,234 jacket:889,334,aab hooddown:889 fx:cf4
veth-kar m:1.1 s:b74 horns:654 iris:fc3 swept:111,222 armor:222,111,db4 saber:edc orbit:embers,f93,fe9 ears:elf,b74 smile fx:fa5
vetraia f s:643 curls:311,511 jacket:334,223,e62 sleeves:cef orbit:shards,cef,fdf fx:cef
veyra f s:ca7 braid:ccd,aab robe:326,db4 halo:4e8 orb:4e8 fx:4e8
viandante m s:c96 wild:321 beard:432 coat:543,445,a75 scarf:576,465 pack:765 armr:778,556 smile fx:f94
viatico m:.96 s:da8 tonsure:fff robe:cb8,a96 apron:999 orbs:fe9,fe9 cup:fff,fe8 hooddown:ba7 smile fx:fe9
vibrato m s:643 locs:211 jacket:222,223,622 bass:223 halos:c6f,95f fx:c6f
vincola f s:edc bun:111,222 robe:111,eee book:eda,d22 staff:111,fc4 streak:ccc grim fx:fc5
vipera f s:da8 braid:111,223 eyes:fc3 suit:112,315,526 scales:234 claws:3b5 smile fx:7f4
vischio x swarm:9a4,783,ffe head:twig,8a4,ffd,ffb vines:783,ffe leaves:8a4,9b5 orbit:leaves,9b5,3e8 fx:7f8
voce-guida f:1.12 nude:ccc s:ccc head:speakers,edd,333,f5c cables:222 coat:711,222,edc bolts:edd halos:f6c,f6c fx:f7c
ysel f s:a9c nude:a9c robe:ccd,889 spots:fff orbit:stars,fff,cbf ears:elf,a9c hooddown:ccd fx:cbf
zavorra m:1.12 s:da8 beard:777 jacket:843,334,667 chain:667 orbit:rocks,665,554 fists:556 grim fx:b8f
zecca f:.94 s:da8 wild:1aa,2cc implant:4ef overall:e83,112 wrench:99a cables:4ef smile fx:4ef
zenit m:1.08 s:bef glow:.35 plates:889,667 pads:889,4ef halo:8ef swept:fff,cff eyes:eff orbit:shards,bef,8df smile armor:667,8df,8ef fx:9ff
zephyra f s:8dd iris:26a nude:8dd armor:437,324,9cf orbit:water,6cf,9ef cape:6be,9ef blown:8cf,adf ears:fin,6bd scales:adf smile fx:6ef
zolfo m s:322 nude:322 cracks:fe2 hornlets:554 flames:fd4,fa2 eyes:fe2 fancy:222,333,cb2 tail:322,fe2 smile fx:fe3
`;

export const LOOKS: Record<string, string> = Object.fromEntries(
  TABLE.trim().split('\n').map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]),
);
