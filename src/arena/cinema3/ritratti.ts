/**
 * Ritocchi a mano di Cinema 3.0 (D-110), uno per personaggio, scritti guardando il suo ritratto. Le parole sono spiegate in
 * `parole.ts`; chi non ha una riga esce solo dalla sua descrizione in `looks.ts` e resta «assemblato» nel registro.
 */
const TABLE = `
voltaria-base -long -gloves =suit:1f666c,e8e6e0,c8713a scelta:taglio=6,collo=1,gin=1 corpo:atletico volto:regale eta:.15 origine:europa pelle:f0c8ae capelli:mossi-alti,c9561c,f0a050 efelidi:.5,b8643a occhi:6a9440,0 ciglia:1,.5,.12 umore:sorriso=.5,cigliaGiu=.15 labbra:c4705c,.35 forma:mascella=.15,zigomi=.3,spalle=.1 -veste-guanti* -veste-cintura* +veste-collo-alto:1f666c/tecnico,c8713a/cuoio,c8713a/cuoio +veste-stivali-tuta:e8e6e0/cuoio,c8713a/cuoio,c8713a/cuoio +veste-cintura:174d52/cuoio,c8713a/cuoio,metallo=c8713a/oro ~saetta:ff8a5a {"y":[1.29,1.62],"arm":[-1,0.13],"shape":"fianchi","s":[0.088,0,1.3],"color":"e8e6e0","matter":"kevlar","relief":1.4,"edge":[0.005,"c8713a"]} {"y":[0.99,1.24],"arm":[-1,0.02],"shape":"fianchi","s":[0.085,0.022,1.1],"color":"e8e6e0","matter":"kevlar","relief":1.2,"edge":[0.005,"c8713a"]} {"arm":[0.3,0.53],"color":"e8e6e0","matter":"kevlar","relief":1.2,"edge":[0.005,"c8713a"]} {"y":[0.5,0.9],"shape":"esterno","s":[0.62],"color":"e8e6e0","matter":"kevlar","relief":1.2,"edge":[0.005,"c8713a"]}
voltaria-overload =suit:1f666c,e8e6e0,ffc46a scelta:taglio=6,collo=1,gin=1 corpo:atletico volto:regale eta:.15 origine:europa pelle:f0c8ae capelli:al-vento,c4521c,ffc45a efelidi:.5,b8643a occhi:9df0ff,.9 ciglia:1.1,.2,.3 umore:cigliaGiu=.5,stretta=.3 forma:mascella=.15,zigomi=.3,spalle=.1 +veste-collo-alto:1f666c/tecnico,ffb454/energia,ffb454/energia +veste-stivali-tuta:e8e6e0/cuoio,ffb454/energia/.6,ffb454/energia/.6 -veste-guanti* ~saetta:ffd08a ~vene-braccia:bfe8ff ~saetta-petto:ffd08a {"y":[1.29,1.62],"arm":[-1,0.13],"shape":"fianchi","s":[0.088,0,1.3],"color":"e8e6e0","matter":"kevlar","relief":1.4,"edge":[0.005,"ffb454",1.2]} {"y":[0.99,1.24],"arm":[-1,0.02],"shape":"fianchi","s":[0.085,0.022,1.1],"color":"e8e6e0","matter":"kevlar","relief":1.2,"edge":[0.005,"ffb454",1.2]} {"y":[0.5,0.9],"shape":"esterno","s":[0.62],"color":"e8e6e0","matter":"kevlar","relief":1.2,"edge":[0.005,"ffb454",1.2]}
golem-di-fonte -testa-golem corpo:gigante forma:spalle=.5,braccia=.4,torace=.4 -corpo-ciottoli +testa-monolito:8b8d90/pietra,5f7a26/muschio,luce=0f9a50/energia/.3*1.1 +corpo-pietre:8b8d90/pietra,74767c/pietra,6a6c72/pietra +sparsi-muschio:5a7524/muschio,6f8f2e/muschio +sparsi-rivolo:a9dcec/vetro,f4fcff/seta
lama-neon -suit -eye -capemantle =jacket:16151d,14141b,2a2833 scelta:aperta=4,felpa=0 corpo:atletico volto:regale origine:africa pelle:85573b eta:.15 capelli:rasati,1c1210 occhi:5a2c1c,0 ciglia:.9,.6,.25 umore:sorriso=.3,occhiStretti=.15 labbra:7a4438,.5 trucco:.6,2a1a1a forma:labbraAlte=.45,zigomi=.5,mascella=.1 +veste-giacca:17161f/cuoio,22202b/cuoio,2c2a36/cuoio +veste-collo-alto:17161f/cuoio,2c2a36/cuoio,2c2a36/cuoio +veste-calzoni-tattici:1b1a22/tecnico,121218/tecnico +veste-anfibi:131318/cuoio,2a2a33/gomma +veste-cintura:0f0f14/cuoio +volto-innesti:8a8f9c/titanio,35e6ff/vetro,luce=35e6ff/energia/1.8 +mano-katana-schiena:17161f/cuoio,ff3ea5/energia/1.6,35e6ff/energia/1.4,luce=ff3ea5/energia/1.8 +veste-scialle:cfd8ff/iridato,ffb0e0/iridato,cfd8ff/iridato +veste-cappuccio-giu:cfd8ff/iridato,ffb0e0/iridato +veste-guanti:121218/cuoio,2a2a33/gomma {"y":[1.73,1.80],"side":1,"pattern":"circuiti","q":[40,0.05,3],"color":"2e1a12","matter":"pelle","relief":-0.5}
barbagianni -cape -capemantle -nude pelle:c09a68,piume,no +testa-gufo:c09a68/pelo,f6f0e4/panno,8a5f38/piume,occhi=0a0808/occhio,pupilla=040404/occhio,osso=d8c49a/ceramica +sparsi-piume:b98e5c/piume,8f7a60/piume,efe4cf/piume +ali-piume:b88a56/piume,8a7f74/piume,efe4cf/piume +mani-artigli:3a3230/osso +veste-scialle:5d8038/lana,4c6a2e/lana,4c6a2e/lana^.03 +veste-cappuccio-giu:5d8038/lana,4c6a2e/lana^.012 +veste-ghianda:b08a4a/legno,5c3c22/legno,5d8038/lana^.085 +corpo-zampe:d9b98a/squame,3a3230/osso {"color":"c09a68","matter":"piume","relief":1} {"y":[0.8,1.52],"shape":"centro","s":[0.10,0.05,1.1],"front":1,"color":"f0e7d6","matter":"piume","relief":0.6} {"pattern":"macchie","q":[34,0.16,4],"color":"8a6a48","matter":"piume","relief":0.2} {"y":[-1,0.4],"color":"c9a878","matter":"squame","relief":0.8}
lucerna -orbs -coat =jacket:1c2438,2a2430,1c2438 scelta:aperta=0,felpa=0 corpo:minuto volto:fanciullo eta:-.35 origine:medioriente pelle:b87248,pelle,umana capelli:ricci-ariosi,2a1c18 occhi:ffb52e,.55 ciglia:1.25,.7,-.1 efelidi:.45,ffd873,1.2 umore:sorriso=.5,sorrisoAperto=.9,cigliaSu=.3 labbra:b8553f,.4 forma:occhiGrandi=.35,nasoLungo=-.3 +veste-giacca-aperta:1c2438/panno,283250/panno,283250/panno,metallo=d9a83f/oro +veste-maglietta:3a2434/tessuto +veste-calzoni-lunghi:20212b/tessuto +veste-anfibi:241a16/cuoio,1a1614/gomma ~lentiggini:ffd873
bastione -vest =suit:1f4a32,1f4a32,ece8dc scelta:taglio=6,collo=0,gin=1 corpo:massiccio volto:duro eta:.2 pelle:c08a62 ombra:.35 umore:cigliaGiu=.5,stretta=.3 forma:mascella=.6,collo=.5,spalle=.4 -veste-guanti* -sparsi-sassi {"y":[1.0,1.50],"arm":[-1,0.06],"shape":"scollo","s":[1.26,0.5],"color":"ece8dc","matter":"kevlar","relief":1.2,"edge":[0.004,"ece8dc"]} {"arm":[0.05,0.8],"pattern":"piastre","q":[24,0.1,3],"color":"74767b","matter":"pietra","relief":2.5} {"y":[1.47,1.56],"pattern":"piastre","q":[30,0.1,3],"color":"74767b","matter":"pietra","relief":2.5} {"y":[1.55,1.665],"side":-1,"shape":"esterno","s":[0.42],"pattern":"piastre","q":[34,0.1,3],"color":"74767b","matter":"pietra","relief":2.5} -plates -stones -fists capelli:corti-puliti,1f1a17 +mani-pugni:6b6f72/pietra,55595c/pietra
lince-grigia corpo:snello volto:spigoloso origine:europa pelle:e0b494 capelli:crocchia,a99a80 occhi:8fa4ae,0 umore:cigliaGiu=.4,sorriso=.15 =jacket:2b3038,23262c,23262c scelta:aperta=4,felpa=0,giacca=1 +veste-guanti:17181c/cuoio
ingegno-base -runes corpo:atletico volto:aquilino eta:.5 origine:europa pelle:e0b494 capelli:indietro,8c8c8a barba:nessuna occhi:5a7a8c,0 +volto-occhiali-quadri:26262b/titanio,9fdcf0/vetro =jacket:17181c,20222a,e2b04a scelta:aperta=0,giacca=0,felpa=0 +veste-maglietta:24262c/tessuto +veste-collo-alto:17181c/tecnico,e2b04a/energia/.5
ingegno-armor corpo:corazzato volto:aquilino eta:.5 origine:europa pelle:e0b494 capelli:indietro,8c8c8a barba:nessuna occhi:5a7a8c,0 +volto-occhiali-quadri:26262b/titanio,9fdcf0/vetro {"y":[1.0,1.5],"front":1,"shape":"disco","s":[0,1.30,0.045,0],"color":"4eeeff","matter":"energia","glow":1.2,"relief":0.8}
sorella-lumen corpo:atletico volto:tondo origine:africa eta:.2 capelli:corti-ricci,1a1210 occhi:4a2c1c,0 umore:sorriso=.6 labbra:8a4a3c,.3 pelle:7a4a30
silenzio corpo:snello volto:felino origine:medioriente pelle:b98560 capelli:lunghi-mossi,1d181a occhi:dcc0ff,1.3,3 trucco:.5,2a1a30 umore:sorriso=.35 labbra:94504a,.4 scelta:chiuso=4,cappotto=2 {"y":[0.9,1.545],"arm":[-1,0.5],"color":"16233c","matter":"elastico","relief":0.5}
ala-cremisi -phones -stripe =suit:b41c28,7c1219,dfe2e8 scelta:taglio=6,collo=1,gin=1 corpo:atletico volto:regale origine:europa pelle:e8b592 capelli:coda-bassa,b98a4c,7a1a20 occhi:5a8a5a,0 umore:sorriso=.5 labbra:b04a44,.4 {"y":[1.16,1.40],"arm":[-1,0.02],"shape":"fianchi","s":[0.045,0.02,1.25],"color":"e6e8ec","matter":"kevlar","relief":1.2,"edge":[0.004,"e6e8ec"]} {"y":[1.25,1.50],"arm":[0,0.1],"color":"c4c8d0","matter":"satinato","relief":1.3,"edge":[0.004,"c4c8d0"]} {"y":[0.45,0.92],"shape":"esterno","s":[0.6],"color":"e6e8ec","matter":"kevlar","relief":1,"edge":[0.004,"e6e8ec"]}
titanella corpo:muscoloso volto:regale origine:europa pelle:d09a74 capelli:corti-sciolti,16110f occhi:5a3a24,0 umore:sorriso=.3,cigliaGiu=.2
scia =suit:e9edf0,139490,139490 scelta:taglio=6,collo=0,gin=1 corpo:velocista volto:fanciullo eta:-.25 origine:africa umore:sorriso=.4 -goggles +volto-occhialoni-su:f4f6f8/plastica,f08a20/vetro +veste-cappuccio-giu:eef1f4/tecnico {"y":[1.44,1.545],"arm":[-1,0.01],"color":"139490","matter":"tecnico","relief":0.8} {"y":[0.9,1.5],"shape":"centro","s":[0.05,0.12,1.1],"color":"139490","matter":"kevlar","relief":1.2,"edge":[0.004,"139490"]} {"y":[0.45,0.92],"shape":"esterno","s":[0.6],"color":"139490","matter":"kevlar","relief":1,"edge":[0.004,"139490"]} capelli:corti-ricci,14100f pelle:6b4129
rovo corpo:snello volto:spigoloso origine:europa pelle:c48e66 capelli:corti-sciolti,3a2416 occhi:6a7a3a,0 umore:cigliaGiu=.5 scelta:aperta=0,giacca=1,felpa=0 ~cicatrice:6a8a3a -vines +sparsi-viticci:3a4a24/corteccia,5f8a34/foglia
agente-zero corpo:atletico volto:eroe origine:europa pelle:dca684 eta:.15 capelli:corti-mossi,15110f barba:corta,15110f occhi:5a3a24,0 scelta:chiuso=4,cappotto=2 +veste-maglione:15161a/lana umore:cigliaGiu=.35,stretta=.3
mastino corpo:massiccio volto:rozzo eta:.4 origine:europa pelle:b98468 capelli:nessuno barba:nessuna umore:cigliaGiu=.9,nasoArricciato=.5,stretta=.4 forma:collo=.8,mascella=.7,nuca=.6,spalle=.3 scelta:giacca=2,aperta=0 -fists
gelo =suit:163763,163763,e6f1fa scelta:taglio=6,collo=1,gin=1 corpo:muscoloso volto:eroe origine:medioriente pelle:b07c56 capelli:corti-sciolti,14171f occhi:bfeaff,1.2 {"y":[1.16,1.40],"arm":[-1,0.02],"shape":"fianchi","s":[0.03,0.02,1.25],"color":"e6f1fa","matter":"kevlar","relief":1.2,"edge":[0.004,"e6f1fa"]} {"y":[1.25,1.50],"arm":[0,0.16],"color":"eaf6ff","matter":"ghiaccio","relief":1.3,"edge":[0.004,"eaf6ff"]} +sparsi-ghiaccio:e4f6ff/ghiaccio ombra:.5 barba:nessuna
veyra corpo:snello volto:matrona eta:.5 origine:europa pelle:c89470 capelli:treccia-davanti,d6d3d2,c9a24a occhi:5aa868,.2 umore:sorriso=.3 +veste-cappuccio-giu:3a2358/panno,c9a24a/seta +veste-mantellina:3a2358/panno,c9a24a/oro,metallo=c9a24a/oro,luce=2fe07c/energia
cavaliere-runico corpo:corazzato volto:duro eta:.6 origine:europa pelle:cf9a78 capelli:treccia-davanti,9a9a98 barba:corta,a4a3a0 occhi:5a6a70,0 umore:cigliaGiu=.5 =armor:4a4e52,2c2e32,6a6e72 {"y":[1.1,1.42],"arm":[-1,0.5],"front":1,"pattern":"rune","q":[20,0.03,2],"color":"4ee668","matter":"energia","glow":0.5,"relief":0.4}
viandante corpo:atletico volto:eroe eta:.2 origine:europa pelle:c58c64 capelli:corti-sciolti,2e1d13 occhi:4a2e1a,0 scelta:cappotto=2,chiuso=4 barba:nessuna ombra:1 umore:sorriso=.7
strega-di-cenere corpo:snello volto:maligno eta:.35 origine:europa pelle:8c8a8a,pelle,umana capelli:selvaggi,1b191b,e0561c occhi:f0782a,1 labbra:2a1a1e,.7 trucco:.8,1a1214 umore:sorriso=.8,cigliaGiu=.5 +veste-cappuccio-giu:141214/panno,1e1a1c/panno
sefira corpo:snello volto:regale origine:india pelle:94603f capelli:lunghi,120e10 occhi:4f7fe0,.6 occhio:f2b632,.9 labbra:8a4a40,.35 +veste-cappuccio:9fb2bc/fantasma,9fb2bc/fantasma
lupo-d-argento scelta:chiuso=4,cappotto=2 corpo:muscoloso
spettro-lieve corpo:snello volto:malinconico capelli:corti-mossi,d6f2ff occhi:8ff4ff,1.3 umore:cigliaGiu=.4 -fancy =gilet:4a5c94,3c4a78,d6f2ff +veste-cravatta:eaf8ff/seta
re-frattura corpo:atletico volto:aquilino eta:.15 origine:europa pelle:dcd4da capelli:indietro,15121b occhi:5a3a8a,.3 umore:sorriso=.45,cigliaGiu=.4 labbra:8a6a78,.3 +veste-collo-alto:17141d/panno,3a1c56/seta scelta:chiuso=1 -crown +copri-corona:aeb8d0/cristallo,luce=c8d4ff/cristallo,metallo=aeb8d0/cristallo
regina-nox -fringe corpo:atletico volto:felino eta:.15 origine:europa pelle:ead2c4 capelli:caschetto-frangia,121016 occhi:a45cff,.9 labbra:5a2038,.7 trucco:.7,2a1634 umore:sorriso=.3 scelta:cappotto=2,chiuso=4 +veste-collo-alto:131218/cuoio,3a1c56/cuoio {"y":[0.9,1.545],"arm":[-1,0.5],"color":"141219","matter":"cuoio","relief":0.5}
nox-redenta corpo:atletico volto:felino eta:.15 origine:europa pelle:ead2c4 capelli:caschetto-frangia,121016 labbra:7a3048,.5 trucco:.5,2a1634 umore:sorriso=.3 +veste-collo-alto:e8e2f0/cuoio,c9a24a/seta
circuito corpo:snello volto:delicato eta:-.1 origine:europa pelle:ecccc0 capelli:di-lato,1f7fe8,4cd0ff occhi:5ad8ff,1 umore:sorriso=.4 scelta:giacca=2,aperta=0,felpa=0 +veste-collo-alto:15161c/cuoio,2dd4ff/energia/.6 {"y":[1.60,1.70],"side":1,"pattern":"circuiti","q":[48,0.03,3],"color":"ff5ad0","matter":"energia","glow":0.9,"relief":0.2}
colosso-d-acciaio corpo:massiccio volto:matrona eta:.45 origine:europa pelle:dca88a capelli:corti-sciolti,8d8d90 occhi:7a9aa8,0 umore:sorriso=.35
dottor-morfeo corpo:atletico volto:aquilino eta:.45 origine:europa pelle:dca88a capelli:nessuno barba:pizzetto,8c8884 +volto-occhiali:c9a24a/oro,e8f4ff/vetro umore:sorriso=.6 +veste-maglione:121215/lana +veste-giacca-aperta:6a1226/seta,4a0c1a/seta,4a0c1a/seta -veste-cravatta -veste-papillon
vipera corpo:atletico volto:felino origine:europa pelle:dca898 capelli:treccia-davanti,121016 occhi:f6c02a,.9,1 trucco:.7,2a1634 labbra:7a2a48,.6 umore:sorriso=.3 scelta:collo=1,taglio=6 -scales {"y":[1.0,1.5],"pattern":"squame","q":[60,0.2,3],"color":"241634","matter":"squame","relief":0.6}
doc-sutura -streak corpo:snello volto:orientale eta:.15 origine:asia pelle:e4b896 capelli:caschetto-frangia,17161a,b8b8ba +volto-occhiali-quadri:aab0b8/titanio,e8f4ff/vetro umore:sorriso=.4 scelta:aperta=4,giacca=1,felpa=0 -veste-guanti*
polarita -stripe corpo:atletico volto:spigoloso origine:europa pelle:b9805c capelli:rasati,2c1e18 occhi:5a3a24,0 umore:cigliaGiu=.3 +sparsi-bulloni:8a8d94/acciaio =jacket:22304e,1c263e,e8782a scelta:aperta=4,giacca=1,felpa=0 -overall +veste-bandoliera:e8782a/tessuto,2a2a2e/gomma
specchio corpo:atletico volto:eroe eta:.35 origine:europa pelle:dca07a capelli:spazzolati,dccfae barba:pizzetto,dcd2b8 umore:sorriso=.9 +veste-giacca-aperta:5a2140/panno,431830/panno,431830/panno +veste-camicia:1a1216/seta -veste-cravatta -veste-papillon
astra-nova =suit:4a2c86,c2c6d6,e6e8f2 scelta:taglio=6,collo=1,gin=0 corpo:atletico volto:spigoloso origine:europa pelle:eed2c6 capelli:corti-sciolti,f4efe4 occhi:ffffff,1.3,3 umore:cigliaGiu=.4 {"y":[1.0,1.50],"arm":[-1,0.06],"shape":"scollo","s":[1.24,0.8],"color":"c8ccd8","matter":"satinato","relief":1.2,"edge":[0.004,"c8ccd8"]} {"y":[1.25,1.50],"arm":[0,0.1],"color":"c8ccd8","matter":"satinato","relief":1.3,"edge":[0.004,"c8ccd8"]} +veste-collo-alto:c8ccd8/satinato,4a2c86/tecnico -cracks {"y":[1.655,1.74],"pattern":"crepe","q":[20,0.03,5,0.0],"color":"ffe6b0","matter":"energia","glow":0.9,"relief":0.2}
kor-vath corpo:gigante volto:duro pelle:55636f,pietra,no capelli:cresta,15161a occhi:9ab4c4,.3 umore:cigliaGiu=.8,stretta=.5 forma:collo=.6,mascella=.5 -cracks {"y":[1.45,1.8],"pattern":"crepe","q":[14,0.03,5,-0.1],"color":"2c363e","matter":"pietra","relief":-0.8}
zephyra -nude corpo:snello volto:elfico capelli:al-vento,7fd4f4,d8f6ff occhi:2a5ac8,.3 umore:sorriso=.5 pelle:8fdde8,pelle,no -scales {"y":[1.45,1.72],"shape":"guancia","pattern":"puntini","q":[70,0.3,2],"color":"dffaff","matter":"umida","glow":0.3,"relief":0.3}
divoratrice -nude =dress:0b0d1a,070812 corpo:snello volto:felino capelli:lunghi-mossi,1a2358,4a4ac0 occhi:ffb02a,1.5,0,120c08 {"pattern":"stelle","q":[46,1.2,3],"color":"9fc4ff","matter":"energia","glow":1.2,"relief":0,"y":[1.3,1.8]} labbra:ffb02a,.3 pelle:1a2456,oscura,no umore:sorriso=.3
ixil corpo:androide scelta:veste=0 =hood:dfe6df +veste-sciarpa:9fc8c0/tessuto,7fa8a0/tessuto
gravis corpo:massiccio volto:largo eta:.45 origine:africa capelli:nessuno umore:cigliaGiu=.7 scelta:cappotto=2,chiuso=0 forma:collo=.5 barba:corta,8a8682 pelle:6b4430
cronista -pads =suit:3a2260,2a1848,c2c6d0 scelta:taglio=2,collo=1,gin=1 corpo:atletico volto:eroe origine:europa pelle:c98f6c capelli:corti-puliti,15120f,e8e8ea occhi:7a8a7a,0 umore:stretta=.3 {"y":[1.25,1.50],"arm":[0,0.1],"color":"c2c6d0","matter":"satinato","relief":1.3,"edge":[0.004,"c2c6d0"]}
krill corpo:muscoloso volto:aquilino eta:.35 origine:europa pelle:d09a7c capelli:rasati,2c2420 barba:tricheco,2c2420 umore:cigliaGiu=.8 forma:mascella=.5
madre-aurel corpo:robusto volto:matrona eta:.8 origine:india pelle:8a5a3a capelli:treccia-davanti,eeeae4,c9a24a occhi:6a4424,0 umore:sorriso=.7
argano corpo:massiccio volto:pieno eta:.15 origine:europa pelle:e0a484 barba:corta,b8521c occhi:5a8ab0,0 umore:sorriso=.8,sorrisoAperto=.7,denti=.3 capelli:ciuffo,c05a1e
rintocco corpo:muscoloso volto:duro eta:.55 origine:europa pelle:cf9674 capelli:corti-puliti,8a8a88 barba:corta,a8a8a4 umore:cigliaGiu=.8,boccaAperta=.6
airone-bianco corpo:atletico volto:delicato origine:india capelli:caschetto,15110f occhi:4a2c1a,0 umore:sorriso=.2 scelta:aperta=4,giacca=0,felpa=0 =jacket:e9eef0,1c6470,c4ced2 pelle:b07252 +veste-collo-dritto:1c6470/tecnico
faro corpo:muscoloso volto:eroe eta:.5 origine:medioriente pelle:b87c58 capelli:corti,8a8a88 barba:corta,a0a09c occhi:5a3a24,0 umore:sorriso=.3 +veste-collare:c8862c/satinato,luce=ffb43a/energia/1.6^.01*1.1
abissa -nude corpo:atletico volto:regale eta:.2 origine:africa capelli:lunghi-mossi,1a1310 occhi:7a9a8a,.2 umore:cigliaGiu=.4,stretta=.2 -crown +copri-diadema:c89a3a/oro,luce=ffd88a/cristallo pelle:6e4632 +copri-corona-alta:b8862c/oro,metallo=b8862c/oro,luce=4ae4d8/cristallo
corallina -nude corpo:atletico volto:regale origine:africa capelli:corti-sciolti,eef0f2 occhi:8fd4d8,.4 umore:cigliaGiu=.4 labbra:7a4438,.3 pelle:6e4632 -fins +orna-pinne:f0a8b0/umida,ffd8d8/umida
murena -cape volto:maligno pelle:7f9a3a,squame,no occhi:f2f06a,.5,0,e8e48a +veste-cappuccio-giu:1f3a30/panno,16281f/panno +veste-scialle:1f3a30/panno,16281f/panno umore:boccaAperta=.35,occhiSpalancati=.4 forma:occhiGrandi=1,testaLarga=.4 {"y":[1.0,1.66],"front":1,"shape":"centro","s":[0.03,0.05,1.5],"color":"d4cf8a","matter":"umida","relief":0.2} =vest:2c4438,1c2c26
cantore-profondo corpo:muscoloso volto:regale pelle:3a72a8,umida,no capelli:nessuno occhi:bfe8f4,.4 +veste-calzoni-larghi:1a2c4c/panno,c9a86a/oro
brace corpo:velocista volto:delicato eta:-.1 origine:africa pelle:84502f capelli:ricci-ariosi,1a110e occhi:4a2818,0 umore:sorriso=.9,sorrisoAperto=.5 scelta:aperta=0,giacca=2,felpa=0 +veste-maglietta:f26a14/elastico labbra:8a4636,.3
velo corpo:atletico volto:eroe eta:.2 origine:europa pelle:d6a688 capelli:corti-puliti,3c2a1e occhi:6a7a84,0 scelta:cappotto=1,chiuso=4 +veste-camicia:3a3a42/tessuto +veste-cravatta:17171b/seta +veste-collo-alto:4a4a4e/tessuto =coat:4a4a4e,1e1e22,3a3a3e
ilse corpo:atletico eta:.2 origine:europa pelle:dca888 capelli:rasati,c4b48c umore:cigliaGiu=.6 scelta:giacca=2,aperta=4,felpa=0 -volto-lente volto:spigoloso +volto-occhialoni:6a4a24/oro,2a3a30/vetro,luce=1d2a24/vetro -strap +veste-bandoliera:3a2a1c/cuoio,9aa49c/ceramica,luce=b8c8c0/ceramica
fratello-sale corpo:robusto volto:saggio eta:.9 origine:europa pelle:cfa084 capelli:corti-puliti,dcdcd8 barba:corta,e6e4de occhi:7a94a0,0 umore:cigliaDentroSu=.3 +veste-cappuccio-giu:6a5a48/panno,54473a/panno
muta corpo:snello +veste-cappuccio-giu:33291f/cuoio,261e17/cuoio =jacket:33291f,2a221a -head volto:felino pelle:8a5f3c,pelo,no occhi:ffc62a,1,1 capelli:corti-sciolti,1c1512 +orna-orecchie-lunghe:8a5f3c/pelo,c99a7a/pelle +orna-palchi:5a4630/osso*.8 {"y":[1.5,1.8],"pattern":"tigre","q":[14,0.3,2],"color":"4a2f1c","matter":"pelo","relief":0.3}
tessa corpo:snello volto:delicato origine:europa pelle:e4ab88 capelli:crocchia,8a3f1c occhi:5a8a4a,0 umore:sorriso=.5 efelidi:.3,a05a38 -volto-occhialoni +volto-occhialoni-su:5a3a22/cuoio,3a6a58/vetro
spora corpo:snello volto:elfico pelle:bdb0c8,pelle,no occhi:4a3a5a,.2 umore:sorriso=.4 +veste-cappuccio-giu:46602c/muschio,39502a/muschio -flowers =robe:4a5a34,39482a labbra:6a4a7a,.5
cardo corpo:minuto volto:fanciullo eta:0 efelidi:.6,c86a4a umore:sorriso=.6 forma:occhiGrandi=.8,orecchiePunta=1 =dress:5c7a34,46602a pelle:8ba85a,pelle,no capelli:punte,6a5a3a,9a5ab0
linfa corpo:atletico volto:delicato origine:india umore:sorriso=.5 +veste-scialle:4a6a2c/muschio,3c5826/muschio pelle:c08a62 capelli:lunghi-mossi,557f34
oren corpo:marziale volto:orientale origine:asia pelle:d8a67e capelli:crocchia-alta,15120f occhi:3a2418,0 umore:sorriso=.3 -cracks scelta:veste=0,fascia=1 =robe:262a4c,1a1d38
traghettatore corpo:robusto volto:maligno eta:.9 pelle:7d7a86,pelle,umana barba:lunga,8f8c88 capelli:lunghi,7f7c78 occhi:f2ee7a,1.1 umore:sorriso=.3
sussurro corpo:atletico volto:aquilino eta:.3 origine:medioriente pelle:b88464 capelli:medi-sciolti,1e1816 occhi:4a3020,0 umore:palpebra=.3 scelta:cappotto=2,chiuso=4 barba:nessuna ombra:1
stormo corpo:snello volto:spigoloso origine:europa pelle:e6b89c capelli:ciuffo,ece2c4 umore:sorriso=.8 scelta:felpa=1,aperta=4
scheggia corpo:velocista volto:fanciullo eta:-.15 origine:europa pelle:d09a70 capelli:ciuffo,ecdcae occhi:4a2c1a,0 umore:sorriso=.9,sorrisoAperto=.7 +mano-valigetta:c09060/carta,metallo=2a2220/cuoio
madama-cromo corpo:atletico volto:matrona eta:.45 origine:india pelle:a8704e capelli:crocchia,1a1718,a8a8ac occhi:4a2c1a,0 umore:sorriso=.3 +veste-giacca-aperta:0f4a38/seta,0a3629/seta,0a3629/seta -veste-cravatta -veste-papillon labbra:7a3440,.5
martello corpo:massiccio eta:.35 origine:europa pelle:c98e6e capelli:rasati,241a16 barba:nessuna ~cicatrice:a85a48 umore:cigliaGiu=.9,stretta=.5 forma:mascella=.8,collo=.8 +volto-impianto:4a4440/ferro,ff7a1a/energia/1.4 volto:largo
mirino corpo:atletico volto:regale origine:india capelli:caschetto,121013 occhi:5a3a24,0 umore:cigliaGiu=.2 scelta:cappotto=2,chiuso=4 +veste-collo-alto:17171b/cuoio,2a2a30/cuoio {"y":[0.9,1.545],"arm":[-1,0.5],"color":"17171b","matter":"cuoio","relief":0.5} +volto-lente:3a3f48/satinato,luce=ff4a6a/energia pelle:cf9a76
varco corpo:snello volto:delicato origine:africa barba:mosca,14100f umore:sorriso=.6 scelta:giacca=2,aperta=4,felpa=0 =jacket:23242b,1b1c22,a8acb4 capelli:rasta-raccolti,14100f pelle:7a4c32 +arma-spallacci:b0b4bc/acciaio,22242a/kevlar {"arm":[0.12,0.5],"pattern":"quadri","q":[26,0.4,3],"color":"c8ccd4","matter":"acciaio","relief":0.6}
isobara corpo:snello volto:spigoloso origine:europa pelle:edc2a6 capelli:corti-sciolti,c04a1c efelidi:.5,c07a50 occhi:5a8aa4,0 umore:cigliaGiu=.5 scelta:giacca=0,aperta=4,felpa=0 +veste-collo-alto:3a4250/tecnico,e89a2c/tecnico =jacket:2f3a4e,262f40,c8862c
vecchio-faggio corpo:gigante volto:saggio eta:1 pelle:8d8b86,corteccia,no occhi:c8641e,.3 forma:naso=.5,mascella=.5,zigomi=.5
rumore-bianco -scanlines pelle:17181c,oscura,no occhi:ffffff,1.6,3 {"pattern":"righe","q":[120,0.3],"color":"8a8d94","matter":"fantasma","glow":0.25,"relief":0.1} +volto-respiratore:1c1d22/gomma,3a3c44/satinato
fuliggine corpo:snello volto:felino pelle:77737a,pelle,umana capelli:caschetto-frangia,121115 occhi:ff7a22,1.3 trucco:.8,1a1418 labbra:2c2228,.7 umore:sorriso=.6,cigliaGiu=.4 =jacket:1b1a1f,18171b,7a1c26 scelta:aperta=0,giacca=2,felpa=0
tor-velun corpo:gigante volto:duro pelle:9c3a2c,pelle,no occhi:ff8a1c,1 -horns -spikes +orna-spine-testa:4a3a30/osso,8a6a50/osso =armor:3f5a70,243442,b07a3c umore:cigliaGiu=.9 forma:mascella=.8,collo=.8 +sparsi-cristalli:7fb8dc/cristallo,cfe8ff/cristallo
mira-esh corpo:atletico volto:felino origine:india pelle:b8784e,pelle,no capelli:crocchia-alta,3a1d16 occhi:ffc62a,1,1 trucco:.8,2a1410 labbra:8a3a34,.6 umore:sorriso=.6 =coat:15201f,14171a,b07a3c scelta:cappotto=2,chiuso=0 +veste-collo-alto:15201f/cuoio,b07a3c/oro -horns +orna-cornetti:7a4a34/osso
vesk corpo:creatura volto:maligno occhi:ffb44a,1 scelta:corna=0 +veste-calzoni-larghi:2c2638/tessuto,1c1826/cuoio +veste-cintura:3a2a20/cuoio,c8b890/osso pelle:6a5038,osso,no
quell corpo:atletico volto:aquilino eta:.6 pelle:a9764e,pelle,no capelli:coda-bassa,b8b4aa occhi:ffc62a,.6,1 -glasses +volto-lente:6a4a2a/ferro,luce=1a1a1c/vetro -hornlets +orna-spine-testa:7a5a42/osso,6a4a34/osso*.7 =coat:d8dcdc,2a2a30,6a2028 scelta:cappotto=1,chiuso=4 umore:cigliaGiu=.6
ysel corpo:snello volto:delicato pelle:a99ac0,pelle,no capelli:nessuno umore:occhiChiusi=.74 -spots {"y":[1.72,1.85],"pattern":"stelle","q":[60,1.1,3],"color":"ffffff","matter":"energia","glow":1.6,"relief":0} labbra:7a6a90,.4 =robe:cfcfda,55507a
riverbero corpo:atletico volto:regale pelle:e0aa3a,oro,no capelli:lunghi-indietro,f2eee4 occhi:fff2c0,1.5,3 =robe:7a6a54,5c4e3e scelta:veste=0
nulla corpo:atletico volto:regale eta:.3 pelle:9a9a9a,pelle,no capelli:corti-sciolti,b8b8b8 occhi:7a7a7a,0 labbra:787878,.6 scelta:veste=0
coro corpo:snello scelta:veste=0
vela-solare corpo:atletico volto:delicato origine:europa pelle:dca27c capelli:corti-sciolti,e0b45c =suit:3a2470,a9aebc,d8dae4 scelta:taglio=2,collo=1,gin=1 umore:sorriso=.5 occhi:5a8a5a,0 -wings +ali-insetto:ffdc8c/fantasma,c8923a/oro
risacca corpo:atletico volto:felino origine:india pelle:a8704a capelli:lunghi-mossi,15110f umore:sorriso=.8 occhi:6a9a6a,.2 scelta:abito=1 =dress:3a6a86,b08a54
brina corpo:robusto volto:matrona eta:.75 origine:europa pelle:e8bca4 capelli:treccia-davanti,f0efec occhi:8ab8d8,.1 =jacket:33507a,2a3d5c,5a7fa8 scelta:aperta=4,giacca=1 +veste-pelliccia:6a5a4c/pelo umore:sorriso=.7 forma:pancione=.3
salmastra corpo:minuto volto:saggio eta:1 origine:india pelle:b07c54 capelli:lunghi-mossi,ddd8cc -dress =robe:8a6a34,6a4e26 +veste-scialle:a87a2c/panno,7a5a20/panno umore:sorriso=.6 scelta:veste=0
gorgo corpo:gigante volto:duro pelle:2c7c8a,umida,no -hat +copri-cappello:46585c/panno,2e3a3e/cuoio {"y":[0,1.6],"pattern":"vene","q":[7,0.06,3],"color":"bfeee8","matter":"umida","glow":0.3,"relief":0.4} +veste-calzoni-larghi:22505a/panno,16343a/cuoio +veste-cintura:4a3a28/cuoio,8a8a80/ferro
re-basalto corpo:massiccio volto:regale pelle:24252a,pietra,no barba:piena,f4f4f4 occhi:ffb02a,1.2 -crown capelli:corti-sciolti,f2f2f2 +veste-calzoni-larghi:4a4c5a/panno,2c2e38/cuoio +veste-stivali:2a2b33/cuoio,6a6c78/acciaio +veste-cintura:2c2e38/cuoio,a8a8b0/argento +copri-corona-alta:4a4c54/pietra,metallo=5a5c66/pietra,luce=3a3c44/pietra*1.06
duna corpo:atletico volto:regale origine:medioriente pelle:b5794e capelli:treccia-davanti,2a1a12 occhi:ffa52a,1.5 occhio:4a2c18,0 -goggles =jacket:a8814e,6a5236,7a5c38 scelta:aperta=4,giacca=1
scalpello corpo:massiccio volto:largo eta:.5 origine:europa pelle:cf9a78 capelli:nessuno barba:piena,a8a6a0 umore:cigliaGiu=.7 =vest:5c4c3c,3c3028 -fists -armr +mani-pugni:8b9096/pietra,74787e/pietra {"arm":[0.26,0.6],"color":"8b9096","matter":"pietra","relief":2}
gemma corpo:snello volto:delicato origine:india pelle:b07850 capelli:treccia-davanti,1c1214 {"y":[1.5,1.70],"side":1,"shape":"guancia","pattern":"piastre","q":[60,0.1,2],"color":"f0a8cc","matter":"cristallo","glow":0.3,"relief":0.8} =robe:8a8a9c,c8b8cc +copri-diadema:e8a8c8/cristallo,luce=ffd0e8/cristallo labbra:a8586a,.4 umore:sorriso=.5 scelta:veste=2
vincola corpo:snello volto:aquilino eta:.35 origine:europa pelle:e6c0a8 capelli:crocchia,16141a,d8d8dc occhi:5a8a9a,.2 -staff -book +mano-penna:16141a/piume,c9a24a/oro =robe:15151a,24242c +veste-collo-dritto:17171c/panno,f0f0ec/tessuto labbra:8a4a50,.5 umore:stretta=.3,cigliaGiu=.3 scelta:veste=0
lanterna corpo:snello volto:felino origine:medioriente pelle:b88868 capelli:caschetto,1a1412 occhi:6adfe8,.8 =coat:3a2e26,231e1a scelta:cappotto=2,chiuso=4 umore:cigliaGiu=.5 +veste-pelliccia:3a2e26/pelo +mano-lanterna:4a3420/ferro,ffb84a/energia
quiete corpo:snello volto:matrona eta:.55 origine:india pelle:8f5c42 capelli:corti-sciolti,d8d4d0 +volto-occhiali:b0a8a0/titanio,e8e8f4/vetro =coat:4c4c58,3a3a44,b8a0cc scelta:cappotto=1,chiuso=4 umore:sorriso=.25
leva corpo:minuto volto:fanciullo eta:-.35 origine:india pelle:b87c58 capelli:ricci-ariosi,1c1416,d84a9a =jacket:20283c,1c2230,8a2430 scelta:aperta=0,giacca=1,felpa=0 +veste-cappuccio-giu:8a2430/panno umore:cigliaGiu=1,nasoArricciato=.5,denti=.5
babele corpo:snello volto:matrona eta:.6 origine:europa pelle:dca684 capelli:caschetto,dcdcdc -glasses +volto-occhiali:b01c1c/plastica,f4e8e8/vetro umore:sorriso=.4 =jacket:d0962a,3c3e48,f4f0e8 scelta:aperta=0,giacca=1,felpa=0 +veste-camicia:f4f0ea/tessuto
sonnambula corpo:snello volto:malinconico origine:europa pelle:dcc4c0 capelli:lunghi-mossi,131118 umore:occhiChiusi=.9 -band =jacket:6a6a74,3a3050,4a3a66 scelta:aperta=0,giacca=1,felpa=0 +copri-fascia:8a8694/seta*1.06
disturbo corpo:snello origine:europa pelle:dcc8c0 capelli:ciuffo,ececec,9a9aa0 umore:cigliaDentroSu=.3 =jacket:17171d,1c1c24 scelta:aperta=4,giacca=1,felpa=1 trucco:.5,4a3a44 eta:0 volto:classico
lusinga corpo:snello volto:regale origine:medioriente pelle:b47e58 capelli:caschetto,1e1412 umore:sorriso=.4 =fancy:a4a8b2,f0f0f4,c8ccd6 labbra:9a4a48,.5 scelta:collo=1,completo=2
lega corpo:atletico volto:spigoloso origine:europa pelle:c8966e capelli:di-lato,c4c6cc,8a8c94 =suit:25406e,1c3058,d8dce4 =armor:c2c8d2,2a4470,e4e8ee umore:cigliaGiu=.6 scelta:taglio=0 eta:0
isotopo corpo:corazzato volto:duro pelle:b8f0b0,pelle,no capelli:nessuno occhi:eaffe4,2,3 umore:cigliaGiu=.9 =suit:3c3e46,2a2c33,d0a020
ambra corpo:snello volto:delicato origine:europa pelle:cc8e68 capelli:ricci-ariosi,8a2e18 efelidi:.5,8a4a30 =jacket:77767a,2a6a72,2a8a90 scelta:aperta=0,giacca=1,felpa=0 umore:sorriso=.4,cigliaDentroSu=.5
nebbia corpo:snello volto:malinconico origine:europa pelle:c4c0c4 capelli:corti-sciolti,a8a6ac =coat:25242a,1e1d22,45434c scelta:cappotto=1,chiuso=0 occhi:8a8a94,.2
meridiana corpo:snello volto:regale origine:africa pelle:5a3a2a capelli:caschetto,f4f4f4 occhi:f4c04a,1 =robe:16285a,c29a40 scelta:veste=2
clessidra corpo:snello volto:regale eta:.4 origine:africa pelle:6a4430 capelli:rasta-raccolti,b8b6b4 =robe:182a58,b8903c umore:sorriso=.45 scelta:veste=0
pendolo corpo:atletico volto:saggio eta:.45 origine:africa pelle:6e4632 capelli:nessuno barba:pizzetto,ececec =robe:17305e,b8903c umore:cigliaGiu=.3 scelta:veste=2
eone corpo:atletico volto:saggio eta:.65 origine:europa pelle:cf9a76 capelli:lunghi-indietro,d4d2cc barba:lunga,e8e6e0 occhi:ffc23a,1.2 =robe:161d38,b08a3c umore:cigliaGiu=.8 scelta:veste=0
ventura corpo:atletico volto:felino origine:medioriente pelle:c08a66 capelli:crocchia,17131a =coat:1b4a44,1c2226,c29a4a scelta:cappotto=2,chiuso=0 umore:sorriso=.7
ancora corpo:gigante volto:largo pelle:4a4c52,ferro,no capelli:rasati,1c1d21 umore:sorriso=.8,denti=.5 =vest:a84824,2a2c32
fiocina corpo:atletico volto:felino pelle:2c4a8a,umida,no umore:sorriso=.7 -crest capelli:punte,8fc8f4,d8f0ff
zecca corpo:snello volto:atletica origine:europa pelle:d8a080 =overall:c85a1e,1a1a1e umore:sorriso=.6 capelli:medi-sciolti,1f8a84,2aa8a0 {"y":[1.625,1.655],"side":-1,"pattern":"macchie","q":[60,0.3,3],"color":"7a5444","relief":0}
zenit corpo:atletico volto:eroe pelle:c8ecff,energia,no capelli:corti-mossi,f0fcff,a8e4ff occhi:ffffff,1.6 umore:sorriso=.5 -halo +ali-luce:bfefff/energia,ffffff/energia =armor:2a3040,4a5468,8ef
ul-mar corpo:guerriero volto:regale origine:africa pelle:8a5236 occhi:ffffff,1.8,3 =robe:17141a,9a7030 umore:cigliaGiu=.5 capelli:punte,6a3420,8a4c2c +veste-collare:a87a34/oro,6a4a20/oro
pulviscolo corpo:snello volto:delicato origine:europa pelle:f0cf98,pelle,no capelli:medi-mossi,f4d68c -veil +veste-cappuccio:cfc9c0/panno,b4aea4 umore:sorriso=.6 -capemantle +veste-scialle:cfc9c0/panno,b4aea4/panno
pilastro corpo:massiccio volto:eroe origine:africa pelle:8a5a3e =suit:1c3f82,c8ccd6,e4e8f0 umore:sorriso=.5 capelli:corti-puliti,17120f barba:corta,17120f
maestrale corpo:velocista volto:orientale eta:-.2 origine:asia pelle:e0b08a =suit:3f8ed0,f0f4f8,d4e8f8 umore:sorriso=.8 scelta:taglio=2 capelli:ciuffo,14131a,2a2a36
talpa corpo:atletico volto:spigoloso origine:europa pelle:d8a888 ombra:.35 =fancy:4c4d54,ececf0,2c2e36 umore:cigliaGiu=.3 capelli:spazzolati,3c2a1e scelta:collo=1,completo=0
idrante corpo:massiccio volto:eroe origine:europa pelle:c8946e capelli:corti-puliti,241c18 ombra:.6 =jacket:1c2c50,1a2440,e8702a scelta:aperta=4,giacca=0 umore:sorriso=.5 +veste-giacca:1c2c50/tecnico,e8702a/tecnico,e8702a/tecnico
ottavia corpo:snello volto:felino pelle:4f9a88,umida,no occhi:f0c03a,1,2 =coat:17203c,151a30,e0e0e0 scelta:cappotto=2,chiuso=0 umore:sorriso=.5
panico corpo:atletico volto:spigoloso eta:.2 origine:europa pelle:dcb8a0 capelli:spazzolati,16161a,7a7a80 =fancy:8a8a94,d8d8e0,3a2050 umore:sorriso=.3,cigliaGiu=.4 scelta:collo=1,completo=0
molla corpo:snello volto:eroe eta:-.15 origine:medioriente pelle:bf8a62 =suit:86cc2a,3c4450,a8e04a umore:sorriso=1,cigliaSu=.6 capelli:corti-ricci,2a1a14
malasorte corpo:snello volto:delicato origine:europa pelle:e0b494 capelli:crocchia-alta,5a3826 =coat:4a443c,3a3630 scelta:cappotto=0,chiuso=4 umore:sorriso=.3,cigliaDentroSu=.7 efelidi:.3,a86a50
sirena corpo:atletico volto:regale origine:africa pelle:7c4c34 capelli:trecce,17110f =suit:c8301f,2a2c34,e0603a scelta:taglio=4 umore:cigliaGiu=.2
scafandro corpo:massiccio volto:eroe eta:.45 origine:europa pelle:a8a48c,pelle,umana capelli:corti-sciolti,8a8a86 barba:corta,8c8a84 =jacket:5c5c2a,2c2c28,a8a83a scelta:aperta=4,giacca=0 umore:sorriso=.3
narvalo corpo:gigante
perla corpo:snello volto:delicato pelle:e4e0ec,iridato,no capelli:lunghi-mossi,ece0f4,ffffff =dress:dcd8e6,b8b4c8 occhi:b8b8d8,.4 umore:cigliaDentroSu=.5
prisma corpo:atletico volto:delicato eta:-.1 origine:europa pelle:e8bc98 capelli:caschetto,f08ac0,6ac8e8 -fringe =suit:f2f2f4,c02c30,5ab8e0 scelta:taglio=4,collo=1 umore:sorriso=.7
glossa corpo:snello volto:orientale eta:.35 origine:asia pelle:dcb090 capelli:caschetto,dadade =fancy:1e1f26,c8c8cc,30323c umore:sorriso=.45 scelta:collo=1,completo=0
grimaldello corpo:atletico volto:eroe eta:.4 origine:europa pelle:cc9670 capelli:corti-puliti,8a8a88 barba:corta,8e8c88 umore:sorriso=.5
maschera corpo:atletico =coat:24242e,16161c,2c2c38 scelta:cappotto=2,chiuso=4 -paint -mask pelle:eeeae2,ceramica,no occhi:5ac0ff,2,3 occhio:ff8a2a,2 {"y":[1.56,1.85],"pattern":"crepe","q":[13,0.03,4,0.05],"color":"2a2622","relief":-0.3}
nonno-tuono corpo:massiccio volto:largo eta:.9 origine:europa pelle:e0ac8c capelli:chierica,f4f4f4 barba:manubrio,f8f8f8 =suit:1f5a34,e8dcc0,d8b040 =jacket:5a4030,3c2c22 scelta:aperta=0,giacca=1,felpa=0 umore:cigliaGiu=.9
vespa corpo:snello volto:delicato eta:-.2 origine:europa pelle:e6b898 capelli:caschetto,5c3422 =jacket:77777e,24252c,8a8a92 scelta:aperta=4,giacca=1,felpa=1 occhi:3ab8e8,.8 umore:cigliaGiu=.4
libeccio corpo:atletico volto:eroe origine:europa pelle:cf9868 capelli:ricci-ariosi,d8bc82 barba:corta,a07c50 umore:cigliaGiu=.5
banchisa corpo:robusto volto:duro origine:europa pelle:d89c80 capelli:trecce,241c1c =coat:3a2e2a,241c1a scelta:cappotto=2,chiuso=0 +sparsi-ghiaccio:9fd8f4/ghiaccio,dff4ff/ghiaccio umore:cigliaGiu=.9
mina corpo:robusto volto:tondo origine:europa pelle:dca080 capelli:coda-bassa,8c3a20 =jacket:7c6244,54422e,5a4630 scelta:aperta=4,giacca=1 umore:sorriso=.6 efelidi:.5,a05a3a +volto-occhialoni-su:6a4c2a/oro,2a2a30/vetro
fucina corpo:gigante volto:largo eta:.4 origine:europa pelle:8c5a42 capelli:coda-alta,5c5854 barba:vichinga,6a645c umore:cigliaGiu=1 occhi:ff7a20,1.6
nadir corpo:snello volto:spigoloso origine:europa pelle:cc9a7c capelli:spazzolati,17161b,8a8a90 =coat:26262e,2a1c34,55555f scelta:cappotto=2,chiuso=4 umore:cigliaGiu=.3
morva corpo:snello volto:felino origine:europa pelle:dcc0b8,pelle,umana capelli:treccia-davanti,4c1620 =coat:221a1c,181214 scelta:cappotto=2,chiuso=4 umore:sorriso=.7,cigliaGiu=.4 labbra:8a1a28,.8 trucco:.8,2a1418
edera corpo:atletico volto:felino origine:africa pelle:7a5236 capelli:lunghi-mossi,2f5226,4a7a34 umore:cigliaGiu=.5 +veste-maglietta:3c4a26/tessuto
cervo-bianco corpo:massiccio volto:largo eta:.7 origine:africa pelle:7c4e36 capelli:lunghi-mossi,f2f0ea barba:piena,f4f2ee umore:cigliaGiu=.5 occhi:f4b030,1
elementa corpo:snello volto:atletica origine:africa pelle:7c4e34 capelli:ricci,15110f =coat:8a3420,24384a,b87a3c scelta:cappotto=1,chiuso=4 +veste-sciarpa:9a3a22/lana umore:sorriso=.4
calice corpo:snello volto:regale eta:.2 origine:europa pelle:e0ccc8,pelle,umana capelli:crocchia,e0dce0 =dress:5c0f1e,7a1626 occhi:c8202c,.8 labbra:6a0f1c,1 trucco:.8,3a1a24 umore:sorriso=.4 +veste-collo-alto:17141a/panno,7a1420/seta
miraggio corpo:velocista volto:classico eta:-.2 origine:africa pelle:7a4c34 =jacket:1c1c26,14141c scelta:aperta=4,giacca=1,felpa=1 umore:sorriso=.5 capelli:rasta-raccolti,17110f
antenna corpo:snello volto:delicato eta:-.2 origine:medioriente pelle:c8926c capelli:caschetto-frangia,16161e,2a7ae0 =jacket:54565e,24252c,6a6c74 scelta:aperta=0,giacca=1,felpa=1 umore:occhiChiusi=.85
inerzia corpo:massiccio volto:duro origine:europa pelle:cf9a78 capelli:rasati,2a1e1a =suit:22232a,8a8e98,c8ccd6 umore:sorriso=.5,denti=.7,cigliaGiu=.8 scelta:taglio=4
siero corpo:snello volto:aquilino eta:.35 origine:europa pelle:dcb8a4 capelli:indietro,15151a,8a8a8a barba:baffi,17171a =coat:f0f2f2,1e1e24,d8dce0 scelta:cappotto=1,chiuso=4 umore:sorriso=.3,cigliaGiu=.5
turbina corpo:atletico volto:atletica origine:africa pelle:8a5638 capelli:cresta,15131a =suit:3c3e48,e8702a,5ab8ff scelta:taglio=2 umore:sorriso=.6
bullone corpo:massiccio volto:largo eta:.6 origine:africa pelle:7c4e36 capelli:nessuno =jacket:44464e,2c2e36,d08a30 scelta:aperta=4,giacca=1 umore:sorriso=.4 +volto-occhiali:5a5a60/titanio,e0e0e8/vetro -glasses barba:corta,f0f0ee
usbergo corpo:massiccio volto:pieno eta:-.3 origine:europa pelle:e0aa88 capelli:corti-mossi,1e1614 =armor:a86cf0,6a38c0,e0b4ff umore:cigliaDentroSu=.8 +veste-felpa:3c3c44/panno forma:pancione=.35
carezza corpo:snello volto:orientale eta:-.3 origine:asia pelle:eab896 capelli:coda-alta,14121a -fringe =jacket:1c2644,24305a,d8c8a8 scelta:aperta=0,giacca=1,felpa=0 +veste-camicia:f0eee8/tessuto +veste-cravatta:1c2850/seta umore:sorriso=.5
vibrato corpo:snello volto:regale origine:africa pelle:7c4c34 capelli:rasta,24160f =jacket:1c1c22,16161a,6a2030 scelta:aperta=0,giacca=2,felpa=0 umore:sorriso=.4
oblio corpo:snello volto:regale eta:.5 origine:europa pelle:dcac90 capelli:indietro,dcdcdc =fancy:4a342c,54323c,3a2048 scelta:collo=1,completo=0 umore:sorriso=.5
dravh corpo:gigante volto:duro pelle:8a3c24,pelle,no -horns =armor:3a3c46,2a2a32,ff7a2a umore:cigliaGiu=1 forma:mascella=.8 -orna-corna +orna-corna-toro:4a3024/osso,2a1a14/osso
raxa corpo:atletico volto:felino pelle:a86444,squame,no capelli:treccia-davanti,17110f -horns umore:cigliaGiu=.5 +orna-cornetti:8a6040/osso*1.2
orizzonte corpo:snello volto:malinconico pelle:a8a4a4,pelle,umana capelli:lunghi,17171a barba:corta,1a1a1c =robe:3c3f46,2c2e34 umore:cigliaDentroSu=.5 scelta:veste=0
soglia corpo:snello volto:regale origine:africa pelle:5c3828 capelli:nessuno =robe:a89474,7a6a52 -capemantle +veste-scialle:9a8460/panno,7a6444/panno umore:sorriso=.3 -halo scelta:veste=0
lancetta corpo:minuto volto:delicato eta:-.3 origine:india pelle:b8805a capelli:caschetto-frangia,13131c scelta:aperta=0,giacca=1,felpa=0 umore:sorriso=.9,denti=.4 =jacket:1e3a70,1a2a50,17171c
memento corpo:atletico volto:saggio eta:.75 origine:africa pelle:8c5c40 capelli:corti-puliti,f0f0ee =coat:1f3f72,1c2f54,c29a40 scelta:cappotto=0,chiuso=0 umore:sorriso=.45 barba:corta,f4f4f2
bordata corpo:atletico volto:felino pelle:24222a,lava,no capelli:cresta,c8501e,ff8a2a umore:sorriso=1,denti=.6 =coat:7a1c1c,2a1416,c8a050 scelta:cappotto=2,chiuso=4
cerotto corpo:creatura
egida corpo:snello volto:atletica eta:-.15 origine:india pelle:b0784e capelli:ciuffo,38241a =jacket:45286c,2c2c38,9a9cb0 scelta:aperta=0,giacca=2,felpa=0 umore:sorriso=.6
ammiraglio-sereno corpo:massiccio volto:regale eta:.6 origine:africa pelle:5e3a28 capelli:corti-puliti,f0f0f0 =coat:16264c,121c38,d8b048 scelta:cappotto=0,chiuso=0 umore:cigliaGiu=.3 barba:corta,f4f4f4
funambola corpo:acrobata volto:delicato origine:europa pelle:ecc0a4 capelli:coda-alta,7a2418 =suit:2aa0a0,f0e8d8,d8b860 scelta:taglio=2,collo=1 umore:sorriso=.4 efelidi:.2,a86048
bombo volto:tondo origine:europa pelle:e8b090 capelli:ricci,2c1a14 umore:cigliaDentroSu=.6 -blob {"y":[0.98,1.5],"arm":[-1,0.34],"color":"e0a51e","matter":"lana","relief":0.5} {"y":[0,0.98],"color":"2a2630","matter":"tessuto","relief":0} {"y":[0.98,1.5],"arm":[-1,0.34],"pattern":"righe","q":[9,1,1],"color":"1c1a1c","matter":"lana","relief":0} +veste-scarpe:3a2a20/cuoio,1c1816/gomma corpo:robusto forma:pancione=1,pancia=1,addome=1,vita=1.2,doppioMento=1,guance=1,testaGrassa=1,cosce=.9,braccia=.8,torace=.8 +veste-cintura:2a1a12/cuoio,metallo=8a7a50/acciaio
inchiostra corpo:atletico volto:felino origine:asia pelle:d8a888 capelli:di-lato,14141a,1f9a84 umore:sorriso=.35
imbonitore corpo:snello volto:aquilino eta:.3 origine:europa pelle:dcb8a4 capelli:spazzolati,24242a,9a9a9a barba:pizzetto,8a8680 umore:sorriso=.7,cigliaGiu=.3 =coat:1a5a34,15301f,d8b048 scelta:cappotto=1,chiuso=4
contrafforte corpo:gigante volto:duro eta:.3 origine:europa pelle:d09c78 capelli:corti,5a5048 ombra:1 umore:sorriso=.5 =vest:8a8a88,4a4a4c barba:nessuna
ghiandaia corpo:snello volto:delicato origine:africa pelle:7a4a30 capelli:afro,17110f =jacket:3a5f88,2a4060,2a4468 scelta:aperta=0,giacca=1,felpa=0 umore:sorriso=.5
babau corpo:creatura pelle:15151d,pelo,no umore:sorriso=1,denti=1 occhi:ffe24a,2,3
seppia corpo:snello occhi:6ac48a,.5 umore:sorriso=.35 -tentacles -spots +orna-pinne:8a6ab0/umida,c8a8d8/umida {"y":[0,1.5],"pattern":"macchie","q":[9,0.4,4],"color":"7a5a9c","matter":"umida","relief":0.3} =dress:6a4a88,c8a8d8 eta:0 capelli:nessuno volto:elfico -locs pelle:dcccd8,umida,no {"y":[1.70,1.9],"pattern":"macchie","q":[16,0.5,4],"color":"8a6aa8","matter":"umida","relief":0.3}
tregua corpo:snello volto:matrona eta:.35 origine:india pelle:b07c56 capelli:ricci,b4b0ac =suit:6e9468,ece0c4,ece0c4 -coat umore:sorriso=.55 scelta:taglio=4
gabbiano corpo:atletico volto:eroe origine:europa pelle:d09a6c capelli:corti-ricci,d0a050 umore:sorriso=.8 =vest:c8201f,2a3a62
zolfo corpo:snello volto:maligno umore:sorriso=.9,cigliaGiu=.6 scelta:collo=1,completo=0 occhi:ffe82a,2,3
becchino corpo:atletico volto:aquilino eta:.5 origine:europa pelle:b8a898,pelle,umana capelli:indietro,5c5a58,9a9894 barba:tricheco,8a8680 =coat:28221e,1c1816 scelta:cappotto=2,chiuso=4 umore:cigliaDentroSu=.4
comare-malocchio corpo:minuto volto:matrona eta:1 origine:medioriente pelle:b88a68 capelli:crocchia-alta,8a8680 -dress =robe:17161a,2a282c -capemantle +veste-scialle:2a282e/lana,1c1a1e/lana umore:sorriso=.6 scelta:veste=0
tramontana corpo:snello volto:malinconico origine:europa pelle:dcb8a4 capelli:al-vento,24262c =coat:3c4c64,2c3a50 umore:cigliaDentroSu=.9,boccaAperta=.15 scelta:cappotto=0,chiuso=0
menhir corpo:gigante
portinaia corpo:snello volto:aquilino eta:.7 origine:europa pelle:cc9c7c capelli:crocchia,5c5a60,a8a6a8 =coat:3c2434,281824 -capemantle +veste-scialle:4a2c40/panno umore:cigliaGiu=.4 scelta:cappotto=0,chiuso=0
tessitrice corpo:snello volto:felino pelle:6a4a80,pelle,no capelli:medi-mossi,f0eef4 =robe:c8c4cc,8a8898 -dress umore:sorriso=.4 scelta:veste=2 +veste-sciarpa:c8c4cc/lana -net
segugio corpo:atletico volto:duro eta:.25 origine:europa pelle:c8946e capelli:corti-sciolti,54463a,7a7268 barba:corta,6a5a4a =coat:4c3422,36261a scelta:cappotto=2,chiuso=4 umore:cigliaGiu=.6
conchiglia corpo:snello volto:delicato eta:-.2 origine:africa pelle:8a583c capelli:ricci,241510 umore:sorriso=.45 occhi:7ae0e8,.6 =vest:b89a68,3a8a8c,e0cfa0 forma:busto=-.4
inquilino corpo:snello volto:malinconico origine:europa pelle:d8a888 capelli:corti-sciolti,4c3626 =jacket:2c2c34,24242c scelta:aperta=4,giacca=1,felpa=1
cifra corpo:snello volto:spigoloso origine:europa pelle:d4b4b0 capelli:ciuffo,17172a =jacket:20202e,17171f,2ad8e8 scelta:aperta=4,giacca=1,felpa=1 umore:sorriso=.4
mano-lunga corpo:snello volto:classico eta:-.25 origine:africa pelle:744428 capelli:piatti,17110f =jacket:1c2c50,24242c,2c2c34 scelta:aperta=0,giacca=1,felpa=1 umore:sorriso=.4
sinapsi corpo:snello volto:regale origine:medioriente pelle:c08c68 capelli:crocchia,2c1a20 =coat:541c40,3a142c scelta:cappotto=0,chiuso=0 umore:sorriso=.25
calamita corpo:atletico volto:spigoloso origine:europa pelle:e4bca0 capelli:corti-puliti,ece4cc =fancy:22222a,1a1a20,2c2c34 scelta:collo=1,completo=1 umore:cigliaGiu=.3 {"arm":[0.05,0.72],"color":"c8ccd4","matter":"acciaio","relief":0}
scarica corpo:snello volto:atletica origine:europa pelle:dca886 capelli:cresta,a0607c,c87a98 =jacket:1e1e24,1a1a20,a8e03a scelta:aperta=4,giacca=0 umore:sorriso=.8
neutrino corpo:snello volto:classico origine:medioriente pelle:cc9a74 capelli:corti-ricci,241814 barba:corta,2c1e18 =coat:e8e6e0,2c2c34,c87a30 scelta:cappotto=1,chiuso=4 umore:sorriso=.4,cigliaDentroSu=.4
ninnananna corpo:snello volto:delicato origine:europa pelle:e0bca8 capelli:lunghi-mossi,54342c =jacket:2c2c3c,22222e scelta:aperta=4,giacca=1,felpa=1 umore:occhiStretti=.6,boccaAperta=.35
plotone corpo:corazzato volto:duro origine:europa pelle:d09c78 capelli:corti-puliti,3a2a20 =armor:5c6068,34363e umore:sorriso=.4,cigliaGiu=.5
vetraia corpo:snello volto:felino origine:africa pelle:7a4a30 capelli:ricci,2c1612 =jacket:34363c,26282e,d8622a scelta:aperta=4,giacca=0 {"arm":[0.10,0.72],"color":"d8eef8","matter":"cristallo","relief":0.3} umore:cigliaGiu=.3
banchiera corpo:robusto volto:tondo eta:.5 origine:africa pelle:6a4028 capelli:corti-ricci,c8c4c4 =jacket:701c38,541428,f0e8dc scelta:aperta=0,giacca=1,felpa=0 umore:sorriso=.5 +veste-camicia:f0e8dc/seta forma:pancione=.3
zavorra corpo:massiccio volto:largo eta:.25 origine:europa pelle:cc9a78 capelli:nessuno barba:piena,7a7874 =jacket:5c2c20,2c2a2c,7a3a28 scelta:aperta=4,giacca=2 umore:cigliaGiu=.8
messaggera-tal corpo:snello volto:elfico -crest =robe:3c2468,a8a8c0 scelta:veste=2 capelli:fiamma,d8b8f0,a8d8f4 pelle:c8c8d8,iridato,no
cometa corpo:snello volto:delicato pelle:a8ccf8,energia,no capelli:al-vento,d8ecff,fff0b0 umore:sorriso=.7,boccaAperta=.2 =robe:a8b8cc,dcecff scelta:veste=2
ritornello corpo:atletico volto:eroe origine:europa pelle:cf9a70 capelli:corti-sciolti,7a4c2c barba:corta,6a4428 =coat:1f3050,182640,b88c3c scelta:cappotto=0,chiuso=0 umore:sorriso=1,denti=.5 -halo
inquisitrice-saal corpo:atletico volto:regale origine:africa pelle:5c3226,pelle,no capelli:rasta,1c1216 =armor:24242c,16161c,8a1c2c umore:cigliaGiu=.8 -claws
brakk corpo:gigante volto:duro -horns +orna-placche-ossee:e4dcc4/osso
riflessa corpo:snello volto:delicato origine:europa pelle:e0bcac capelli:caschetto,b8a4d0 =coat:24242c,17171d,c8d0dc scelta:cappotto=2,chiuso=4 umore:cigliaDentroSu=.3
solstizio corpo:atletico volto:eroe origine:medioriente pelle:b07a52 capelli:corti-puliti,17130f barba:corta,17130f =suit:3c2470,a8acbc,d8dce4 umore:sorriso=.4 scelta:taglio=4,collo=1
entropia corpo:snello volto:malinconico pelle:3a3c44,pietra,no capelli:crocchia,1c1c22 =coat:c8ccce,26262c scelta:cappotto=1,chiuso=4 umore:cigliaDentroSu=.5 -cracks
mozzo corpo:creatura =coat:5c5a44,3c2c20,7a6a4c scelta:cappotto=2,chiuso=4
chiromante corpo:snello volto:orientale eta:-.2 origine:asia pelle:e8b898 capelli:caschetto-frangia,14121a -fringe =gilet:1c5458,26282e,f0ece4 umore:sorriso=.5
trapezista corpo:acrobata volto:atletica origine:india pelle:a86c44 capelli:coda-alta,241612 =suit:2a9ca0,20888c,d8ecf0 umore:sorriso=.9,denti=.3 {"y":[1.0,1.5],"pattern":"stelle","q":[90,1,2],"color":"ffffff","matter":"energia","glow":0.5,"relief":0}
cartapesta corpo:snello volto:delicato origine:europa pelle:ecc0a4 capelli:ricci-bob,f4ece4,f0b8b8 {"y":[1.5,1.85],"side":1,"shape":"meta","color":"f4f0ea","matter":"carta","relief":0.5} -dress +veste-tunica:f0ece4/carta,e4dcd0/carta umore:sorriso=.6 +veste-scarpe:c8402c/cuoio
pantomima corpo:snello volto:classico origine:europa pelle:f2f2f0,pelle,umana -paint -tattoo capelli:crocchia,121218 labbra:121216,1 trucco:1,101014 =vest:17171c,17171c umore:sorriso=.25 {"arm":[0.02,0.5],"pattern":"righe","q":[30,0.5,1],"color":"17171c","matter":"tessuto","relief":0}
diga corpo:robusto volto:atletica origine:europa pelle:dca480 capelli:treccia-davanti,d8b060 =suit:1c2c4c,e8702a,e4e8ec umore:cigliaGiu=.5 scelta:taglio=4
pettegola corpo:robusto volto:matrona eta:.8 origine:europa pelle:e8b498 capelli:ricci,b894b8 =jacket:c89430,6a4470,a87424 scelta:aperta=0,giacca=1,felpa=0 umore:sorriso=1,denti=.3 forma:pancione=.5
paravento corpo:atletico volto:classico eta:-.1 origine:medioriente pelle:c08a62 capelli:corti-sciolti,2c1c14 =suit:9a6cc8,5c5c6c,c8a0f0 umore:sorriso=.5 scelta:collo=1
spiffero corpo:snello volto:aquilino origine:europa pelle:dcb49c barba:manubrio,241c1c =jacket:1c2640,17171f scelta:aperta=4,giacca=2 umore:sorriso=.4 capelli:corti-sciolti,241c1c
cercapersone corpo:massiccio volto:duro origine:europa pelle:c0845c capelli:rasati,2c1e18 barba:corta,2c1e18 =jacket:d8641e,3c3c40,e8e4d8 scelta:aperta=4,giacca=0 umore:cigliaDentroSu=.4
megafono corpo:snello volto:aquilino origine:europa pelle:d8a888 barba:pizzetto,241818 =fancy:26262c,1c1c22,b81c24 scelta:collo=1,completo=0 umore:sorriso=.6,boccaAperta=.5,cigliaGiu=.8 capelli:spettinati,2a1a1a
ferro-freddo corpo:corazzato volto:duro origine:europa pelle:c89470 capelli:medi-mossi,17130f barba:piena,17130f =armor:4c5058,2c2e36 umore:cigliaGiu=.8 -helmet +copri-elmetto:4c5058/ferro,2c2e36/cuoio
santona corpo:snello volto:malinconico origine:europa pelle:dca888 capelli:crocchia,5c2c20 -dress =robe:46607c,6a5440 -capemantle +veste-scialle:5a4634/lana umore:sorriso=.4,cigliaDentroSu=.8 scelta:veste=0 -halo +orna-aureola:ffdc8a/energia
galaverna corpo:gigante volto:spigoloso pelle:a4c8d8,ghiaccio,no umore:cigliaGiu=.7
risorgiva corpo:robusto volto:matrona eta:.6 origine:india pelle:a8744e capelli:treccia-davanti,9a948a =robe:2c5a6e,5c4636 -capemantle -long +veste-scialle:2f7078/lana,5a4a38/lana scelta:veste=0
labirinto corpo:snello volto:regale eta:.6 origine:europa pelle:dcae90 capelli:treccia-alta,a8a6a4 =coat:22222a,17171d,8a8a92 -band umore:sorriso=.5 scelta:cappotto=2,chiuso=0
ossaia corpo:snello volto:regale eta:.1 origine:europa pelle:dcd6d8,pelle,umana capelli:crocchia-alta,f4f4f4 =robe:17171c,e0d8c4 labbra:3a2436,1 trucco:.9,4a2c54 umore:sorriso=.35 scelta:veste=3 -pins
micelia corpo:snello volto:elfico pelle:e0cbb4,pelle,no capelli:lunghi-mossi,38261a {"y":[1.5,1.85],"pattern":"crepe","q":[16,0.02,5,0.06],"color":"b87a3c","relief":-0.2}
chiodo corpo:massiccio volto:largo origine:europa pelle:dca080 capelli:rasati,b06a30 barba:corta,b0601e =vest:4c3424,36241a,5a3e2a umore:sorriso=.9,denti=.5
cartografa corpo:snello volto:matrona eta:.45 origine:medioriente pelle:b8825c capelli:crocchia-alta,4a3c38,8a8682 =jacket:a8763a,4c3a28,2c4868 scelta:aperta=4,giacca=1 umore:sorriso=.5 -pins
fosforo corpo:snello volto:maligno umore:sorriso=1,denti=.8 occhi:ffffff,2,3
stoppino corpo:robusto volto:largo eta:.8 origine:europa pelle:dca488 barba:tricheco,f2f2ee =coat:3c2a22,2a1e18 scelta:cappotto=2,chiuso=4 umore:cigliaGiu=.9
barelliera corpo:atletico volto:felino origine:medioriente pelle:b07a54 capelli:corti-sciolti,15121a =jacket:1c3360,1a2c50,e0b030 scelta:aperta=4,giacca=0 umore:sorriso=.3
pila corpo:gigante volto:largo origine:medioriente pelle:9c6840 capelli:corti-puliti,1c1814 barba:piena,17130f =jacket:d8641e,3c3c40,e8e03a scelta:aperta=4,giacca=0 umore:sorriso=.8
diapason corpo:snello volto:delicato eta:-.3 origine:africa pelle:8a5636 capelli:codini,24121a =jacket:c4c4ca,6a1c44,7a2450 scelta:aperta=4,giacca=0 umore:occhiChiusi=.9,sorriso=.5
censore corpo:snello volto:aquilino eta:.3 origine:europa pelle:dcc8c0,pelle,umana capelli:indietro,c8ccd0 =coat:4c4e58,3a3c44 scelta:cappotto=0,chiuso=0 umore:cigliaGiu=.4
cursore corpo:atletico volto:eroe origine:europa pelle:e0b090 capelli:corti-sciolti,ecd8a8 =jacket:1a1a22,22222a,f43cb8 scelta:aperta=0,giacca=2,felpa=0 umore:sorriso=.5
blindato corpo:gigante volto:duro umore:cigliaGiu=.9
fessura corpo:snello volto:felino origine:asia pelle:e0b498 capelli:caschetto-frangia,121218 =jacket:2c2c34,1c1c22 scelta:aperta=4,giacca=1,felpa=1 umore:cigliaGiu=.4,sorriso=.3
deltaplano corpo:velocista volto:eroe eta:-.2 origine:medioriente pelle:b87c54 capelli:ciuffo,17130f =jacket:9a8460,3a5a5c,7a6444 scelta:aperta=4,giacca=1 umore:sorriso=1,denti=.4
oen-sa corpo:snello volto:delicato pelle:e0e0ec,iridato,no capelli:lunghi-indietro,1c1e38 -crest +orna-pinne:bcd8f8/iridato,e4ccff/iridato umore:sorriso=.4 =robe:1c2858,ccd0dc scelta:veste=3 +copri-corona-alta:bcd8f8/iridato,metallo=e4ccff/iridato,luce=bcd8f8/energia
astrolabio corpo:atletico volto:eroe eta:-.1 origine:europa pelle:dca884 capelli:corti-sciolti,a07444 =coat:1a2848,151f3a,c29a40 scelta:cappotto=2,chiuso=0 umore:sorriso=.6
asteroide corpo:gigante volto:duro pelle:847c70,pietra,no capelli:nessuno umore:sorriso=.6,cigliaGiu=.6 {"y":[0,1.85],"pattern":"puntini","q":[14,0.3,3],"color":"5c564c","matter":"pietra","relief":-1.5} =coat:3c342c,28221c scelta:cappotto=2,chiuso=4
domatrice-xel corpo:atletico volto:felino origine:india pelle:9c5e40,pelle,no capelli:lunghi-indietro,17121c =coat:3c2054,1c1224,8a5cc0 -horns +orna-cornetti:7a4a38/osso*1.3 scelta:cappotto=2,chiuso=0 umore:cigliaGiu=.5 labbra:5a2030,.6
veth-kar corpo:atletico volto:spigoloso pelle:b06c40,pelle,no capelli:indietro,17130f -horns +orna-cornetti:7a5638/osso*1.3 =armor:1c1c24,2a241c,c8983c umore:sorriso=.5,denti=.3
asceta-ilun corpo:minuto volto:matrona eta:.9 origine:asia pelle:b07c58 capelli:treccia-davanti,f4f2f0 umore:occhiChiusi=.9 =robe:6a7288,2a3550 scelta:veste=0
contrattempo corpo:snello volto:atletica origine:medioriente pelle:c08a60 capelli:corti-mossi,14141c =coat:1f3358,182640,b89040 scelta:cappotto=0,chiuso=4 umore:sorriso=.6
scialuppa corpo:atletico volto:eroe origine:africa pelle:744428 capelli:rasta-raccolti,241610 barba:mosca,17110f -dome =suit:d8682a,70747c,e4e4e4 umore:sorriso=.7 scelta:taglio=4
protocollo corpo:androide -head +testa-androide:2e3038/titanio,1c1e24/carbonio,luce=4ae4ff/energia
gigante-rossa corpo:atletico volto:felino pelle:d83420,lava,no capelli:fiamma,ff5a1c,ffc04a occhi:fff4d8,2,3
bruma corpo:snello volto:regale eta:.2 origine:africa pelle:6a4636 capelli:corti-sciolti,9a989e =coat:1e1e26,15151c,7a7a84 scelta:cappotto=2,chiuso=0 umore:cigliaGiu=.5
slavina corpo:gigante volto:tondo origine:europa pelle:d09a78 capelli:caschetto-frangia,3a2620 -fringe =coat:1e1e26,2a2a32,8a8a92 scelta:cappotto=2,chiuso=0 +sparsi-ghiaccio:eef6ff/ghiaccio,c8e0f4/ghiaccio umore:sorriso=.9,denti=.4 forma:pancione=.3
morena corpo:gigante
cordata corpo:atletico volto:malinconico capelli:corti-sciolti,3a5058
parelio corpo:atletico volto:spigoloso origine:europa pelle:dcaa80 capelli:corti-puliti,e0a060 =coat:1e1e24,15151a,8a8a90 scelta:cappotto=0,chiuso=0 umore:sorriso=.4 -halo +orna-aureola:ffe6a0/energia
buriana corpo:atletico volto:felino origine:europa pelle:d09a7c capelli:lunghi-mossi,14141a =coat:221e22,3a2c22 scelta:cappotto=2,chiuso=0 umore:boccaAperta=1,denti=.5,cigliaGiu=1
grandine corpo:snello volto:atletica eta:-.1 origine:india pelle:b0744c capelli:ciuffo,f0ecd8 =jacket:22222a,1a1a22 scelta:aperta=4,giacca=2 umore:sorriso=.9,denti=.3
firn corpo:snello volto:saggio eta:.85 origine:europa pelle:e0c0b0 capelli:medi-mossi,c8c8c8 barba:lunga,cfe0f0,8ab8e0 =robe:22222a,e0dccc scelta:veste=0
letargo corpo:gigante =robe:56789a,ece0c8 scelta:veste=0 forma:pancione=.7,pancia=.9,vita=.9,addome=.6,braccia=.6,cosce=.5,torace=.5
disgelo corpo:snello volto:malinconico origine:india pelle:8c5638 =coat:24242a,1a1a20 scelta:cappotto=0,chiuso=0 umore:cigliaDentroSu=.9 capelli:mossi-alti,1c1410
crepaccio corpo:snello volto:aquilino origine:europa pelle:d0ccb0,pelle,umana capelli:indietro,17131a barba:manubrio,17131a =coat:17171e,1e1e26 scelta:cappotto=0,chiuso=0 umore:sorriso=.5
gelicidio corpo:snello volto:regale =coat:24283c,1a1c2c,e4dccc scelta:cappotto=0,chiuso=4 -head capelli:nessuno pelle:6a7c98,cristallo,no occhi:eaf6ff,1.4,3
contatore corpo:robusto volto:pieno eta:.5 origine:europa pelle:dca484 capelli:corti-puliti,5c5a58,8a8886 barba:baffi,6a6662 =coat:3c3428,2c261e,c8902c scelta:cappotto=0,chiuso=4 umore:sorriso=.4 forma:pancione=.6
barlume corpo:snello volto:saggio eta:.8 origine:africa pelle:7c4c34 capelli:corti-ricci,f0f0ee barba:corta,f4f4f2 =coat:302820,241e18,c8a050 scelta:cappotto=0,chiuso=4 umore:sorriso=.6 -halo
falena corpo:creatura
interruttore corpo:atletico volto:orientale origine:asia pelle:dca884 capelli:medi-sciolti,14141a =coat:24242c,1c1c22 scelta:cappotto=0,chiuso=4 umore:sorriso=.5
mangiaspade corpo:massiccio volto:eroe origine:medioriente pelle:b87c50 capelli:nessuno barba:pizzetto,17130f =vest:7a1f2c,3a2a20,d8a840 umore:sorriso=.5,denti=.4
giostraia corpo:snello volto:delicato origine:europa pelle:ecbc9c capelli:crocchia,d08848 =jacket:2f9c98,ece0cc,d8b048 scelta:aperta=4,giacca=1 umore:sorriso=.8,denti=.2 {"y":[0,0.98],"color":"ece0cc","matter":"tessuto","relief":0} efelidi:.3,b8684a
suggeritore corpo:snello volto:aquilino eta:.9 origine:europa pelle:dcae90 capelli:chierica,dcdad4 =fancy:1c1c22,f0e8d8,f0e8d8 scelta:collo=0,completo=0 umore:boccaAperta=.12
lampara corpo:creatura
fondale corpo:robusto
dormiveglia corpo:snello volto:orientale eta:-.1 origine:india pelle:80503a capelli:corti-mossi,1a1418 =jacket:1e2848,d8d0e4,b8b8d8 scelta:aperta=0,giacca=1,felpa=0 umore:occhiStretti=.8,sorriso=.5 +veste-camicia:d0c8e0/tessuto
bidello corpo:massiccio volto:largo eta:.45 origine:europa pelle:cc9470 capelli:corti,8a8886 ombra:1.1 =coat:6a7078,4a5058 scelta:cappotto=1,chiuso=0 umore:cigliaGiu=.9
cambiale corpo:robusto volto:tondo eta:.6 origine:india pelle:9c6444 capelli:ricci-bob,ece8e0 scelta:aperta=4,giacca=1 +veste-collo-alto:f0ece0/seta umore:sorriso=.5 =jacket:17452c,1c2c20,c29a40 forma:pancione=.35
necrologio corpo:snello volto:aquilino eta:.25 origine:europa pelle:c8b494,pelle,umana capelli:indietro,17171a =coat:2c3c2c,1e281e scelta:cappotto=2,chiuso=4 umore:sorriso=.6 -ears
esattore corpo:gigante volto:duro origine:europa pelle:dca080 capelli:corti-puliti,b4602a barba:corta,b05c28 =gilet:2c4430,20301f,ece8dc umore:cigliaGiu=.9
gargolla corpo:gigante
cerino corpo:snello volto:eroe eta:-.2 origine:europa pelle:d09c74 capelli:ciuffo,f4ecd0,f4a04a =jacket:5a5a50,44443c,6a6a60 scelta:aperta=4,giacca=1 +veste-grembiule:2c6a30/tessuto,1f4a22/cuoio -apron umore:sorriso=1,denti=.5
sfratto corpo:snello volto:maligno eta:.6 umore:sorriso=1,denti=.9,occhiSpalancati=.8 capelli:selvaggi,8aa49a
penombra corpo:snello capelli:fiamma,161c3c,2a3468
prestanome corpo:atletico volto:spigoloso origine:europa pelle:f0e0c0,ceramica,no capelli:nessuno -sidehair =fancy:16301f,f4f0e8,15151a scelta:collo=1,completo=0 umore:sorriso=.5 -drips
ceralacca corpo:snello volto:regale origine:europa pelle:ecccc0 capelli:crocchia,5c1c1c =dress:17452c,c29a40 labbra:8a2428,.7 umore:cigliaGiu=.3 +veste-collo-alto:17452c/panno,f0ece0/seta
insonnia corpo:snello volto:malinconico eta:-.15 origine:asia pelle:e4bca0 capelli:caschetto-frangia,17131a =jacket:b8862c,2a5a34,8a6420 scelta:aperta=0,giacca=1,felpa=0 umore:occhiStretti=.6,cigliaDentroSu=.6 trucco:.6,5a3a4a
riscatto corpo:robusto volto:tondo origine:india pelle:a06c48 capelli:corti-puliti,17130f barba:baffi,17130f =gilet:1c5a30,26282c,f0ece0 umore:cigliaDentroSu=.7,sorriso=.2 forma:pancione=.45
bisestile corpo:gigante volto:eroe eta:.3 origine:africa pelle:7c4c32 capelli:ricci-ariosi,17130f,ececea barba:corta,ececea umore:sorriso=1,denti=.5 =vest:1c2c54,18243f
fuso corpo:snello volto:regale origine:africa pelle:4e3020 capelli:rasati,121012 =coat:1c2c50,16203a,b08a3c scelta:cappotto=2,chiuso=4 -tattoo umore:cigliaDentroSu=.2
almanacco corpo:robusto volto:pieno eta:.5 origine:europa pelle:d8a080 capelli:ricci,7c7c7e =robe:1e3260,b08c40 umore:sorriso=1,occhiSpalancati=.3 scelta:veste=0 forma:pancione=.55
polena corpo:atletico volto:regale pelle:6a4430,legno,no capelli:crocchia,4c3022
vedetta corpo:snello +orna-carapace:a8b468/aliena,7a8a44/aliena +arma-gonnellino:8a3028/cuoio,5a2018/cuoio,c8a05a/oro =vest:7a2c26,54482c,8a7a4a
faglia corpo:robusto volto:tondo origine:america pelle:a8683e capelli:trecce,17120f -cape -capemantle +veste-scialle:c8922a/lana,a86c20/lana +copri-fascia:9a3a28/tessuto umore:sorriso=.9,denti=.4 -cracks =vest:e0d4b8,6a4a2c forma:busto=-.4 +veste-maglietta:e0d4b8/tessuto +veste-panciotto:5a6a4a/cuoio,metallo=b89a5a/oro
stalattite corpo:gigante barba:lunga,ece0b8
cavallone corpo:gigante volto:largo +veste-calzoni-larghi:1c4a58/panno,14343e/cuoio +veste-cintura:5a4028/cuoio,c8a860/oro
bonaccia corpo:robusto volto:regale origine:africa pelle:6c4028 capelli:rasta,17120f =robe:9c9484,5a7490 umore:sorriso=.4,occhiStretti=.5 scelta:veste=0
capolinea corpo:atletico volto:duro eta:.7 origine:africa pelle:54342a barba:manubrio,f0f0ee capelli:corti,e8e8e8 =coat:8a1c24,26181a,ece0c8 scelta:cappotto=0,chiuso=0 umore:cigliaGiu=.4
voce-guida corpo:androide =coat:7a1c26,26282c,c8a060 scelta:cappotto=2,chiuso=4
coincidenza corpo:snello volto:felino origine:india pelle:b07650 capelli:lunghi-mossi,17131a -cape +veste-mantello-corto:8a1c2c/panno,5c1420/panno =dress:ece0cc,7a1c28 umore:sorriso=.4 scelta:abito=1
obliteratrice corpo:massiccio volto:largo eta:.5 origine:europa pelle:e4b8a0 capelli:caschetto-frangia,77777c -fringe =jacket:8a1c26,26181c,ece0cc scelta:aperta=4,giacca=1 umore:cigliaGiu=1,stretta=.4 forma:pancione=.35
ultima-corsa corpo:snello volto:regale pelle:dcdce0,pelle,umana capelli:lunghi-indietro,dcdcdc =coat:1c1a20,4c1c24,8a8a90 scelta:cappotto=2,chiuso=4 umore:cigliaGiu=.2
catenaria corpo:snello volto:elfico =suit:a8bce8,6a7cc0,d8ecff +veste-collare:2a2a30/gomma,c9a87a/ceramica
passeggero corpo:robusto volto:malinconico eta:.55 capelli:chierica,a8bccc =coat:7c90a4,6a7c90 scelta:cappotto=0,chiuso=4 umore:cigliaDentroSu=1,boccaGiu=.5
pantegana corpo:snello
bordone corpo:gigante volto:duro pelle:74747c,pietra,no capelli:nessuno umore:cigliaGiu=1,boccaGiu=.4 =robe:8c8a84,5c5a54 scelta:veste=0
eclittica corpo:snello volto:delicato origine:europa pelle:cc8e62 capelli:ricci-bob,a85c2c efelidi:.7,f0c070,.5 =dress:b8ac8c,6a6050 scelta:abito=1 umore:sorriso=.4
viatico corpo:robusto volto:pieno eta:.7 origine:europa pelle:d89c7c capelli:chierica,f0f0ee =robe:b8a078,8a744c umore:sorriso=1 scelta:veste=0 forma:pancione=.6
umrith corpo:snello volto:elfico pelle:ece4e8,ceramica,no -head -crest -hair capelli:nessuno +orna-pinna-dorsale:5a3a68/umida,2c1c34/umida*1.3 +orna-pinne:5a3a68/umida,2c1c34/umida*1.2 occhi:5affee,1.6,3 {"y":[1.755,1.9],"color":"3a2244","matter":"squame","relief":0.6}
othul corpo:gigante
thessik corpo:snello volto:regale pelle:b8c0d0,argento,no -head -sidehair capelli:di-lato,3a2418 {"y":[1.5,1.85],"side":1,"shape":"meta","color":"b88058","matter":"pelle"} occhi:eafcff,1.6,3 -drips
tagliola corpo:gigante
esca corpo:snello volto:delicato eta:-.35 origine:europa pelle:ecbc9c capelli:coda-alta,d88a44 -fringe efelidi:.7,a85c34 =jacket:4a3022,38241a,a82428 scelta:aperta=4,giacca=2 umore:sorriso=.9,denti=.4
caravella corpo:snello =dress:5a48b0,c060d0 +sparsi-corallo:c87ae0/umida,7a9af0/umida
cimice corpo:minuto volto:delicato origine:asia pelle:d0966c capelli:caschetto,14121a =jacket:2e3036,1e2026 scelta:aperta=4,giacca=0 umore:sorriso=.4,cigliaGiu=.4
doppiofondo corpo:snello volto:classico origine:africa pelle:6e442c capelli:corti-ricci,1e1814,8a8a8a barba:mosca,1a1512 =gilet:2c2e38,1e2028,ece8e0 +veste-cravatta:1c1c22/seta umore:sorriso=.4,cigliaDentroSu=.4
quadrante corpo:atletico volto:regale
scettro corpo:snello volto:regale +copri-corona-alta:e8b838/oro,metallo=e8b838/oro,luce=c02030/cristallo
trefauci corpo:creatura volto:largo +arma-gonnellino:1c2040/cuoio,12142a/cuoio,c9a23c/oro
chiglia corpo:gigante volto:regale umore:cigliaGiu=.9 -helmet +copri-diadema:c9a23c/oro,luce=8ad8ff/energia*1.05 capelli:indietro,16203c occhi:a8e4ff,1.8,3 =armor:24386c,1a2848,c9a23c
trebbiatrice corpo:atletico volto:regale capelli:treccia-davanti,d8b050
mongolfiera corpo:robusto -head +testa-mongolfiera:ee7766/seta,b=eeddcc/seta,c=c89a5a/cuoio,luce=ffbb44/energia/1.2*0.74
salterio corpo:snello volto:regale umore:occhiChiusi=.9
lampadina corpo:snello eta:-.2 origine:asia pelle:d8a078 capelli:caschetto-frangia,1a1416,ffd84a =jacket:c8902a,2c2c30,8a6420 scelta:aperta=0,giacca=1,felpa=0 umore:sorriso=1,denti=.6,occhiSpalancati=.3 volto:delicato
abat-jour corpo:minuto volto:matrona eta:.95 origine:europa pelle:e0ae90 capelli:caschetto,d4d2d4 =robe:6a2444,e8d8cc umore:sorriso=.5 -halo scelta:veste=0
giocoliera corpo:atletico volto:atletica origine:india pelle:a46a44 capelli:codini,241612 -bun =jacket:1f8a8c,26344c,d86a2c scelta:aperta=0,giacca=1,felpa=0 umore:sorriso=.8
anatema corpo:atletico volto:regale origine:africa pelle:5c3a2a capelli:rasta-raccolti,15111a,ececec =coat:e4dccc,1c1c20,c29a40 scelta:cappotto=0,chiuso=4 umore:cigliaGiu=.9
bussola corpo:atletico volto:felino origine:india pelle:b47c56 capelli:lunghi-mossi,15121a,c02430 =jacket:1c2c54,ececf0,ececf0 scelta:aperta=4,giacca=0 umore:cigliaGiu=.3
ruspa corpo:gigante volto:atletica origine:europa pelle:dca07c capelli:caschetto,d8bc70 =jacket:d8641e,1e2c48,ece8e0 scelta:aperta=4,giacca=0 umore:stretta=.5,cigliaDentroSu=.3
emicrania corpo:snello volto:malinconico origine:asia pelle:e4c0b0 -fringe =jacket:3c3c44,2a2a32 scelta:aperta=4,giacca=1,felpa=1 umore:occhiStretti=.7,cigliaGiu=.6 capelli:lunghi-indietro,15131c
gramigna corpo:snello volto:maligno umore:sorriso=.9,cigliaGiu=.6 =dress:7a7434,5a4a24 +veste-sciarpa:8a7a3a/corteccia
respingente -head +testa-robot:aaa89e/pietra,6a6a5c/satinato,luce=ffa62a/energia -stripe
galleria -golem +corpo-blocchi:26242a/pietra,1a181e/pietra,3c3a44/pietra
soriana -dress {"y":[0,1.5],"arm":[-1,0.55],"color":"16203c","matter":"pelo","relief":0.6} =suit:16203c,1c2848,c9a23c
chiocciola -halo +orna-aureola:bcd8ff/energia
refuso +veste-calzoni:1c2444/tessuto,141a30/tessuto +veste-camicia:e6dabc/carta
`;

export const PORTRAITS: Record<string, string> = Object.fromEntries(
  TABLE.trim().split('\n').filter(Boolean).map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]),
);
