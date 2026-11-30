/* UI: pomoć uz svaku opciju — mala „i" ikonica pored naziva, klik otvara šta opcija radi i kako se podešava.
   Ovaj fajl ide prvi, pa ne koristi pomoćne funkcije iz base.js na nivou fajla. */

// Naslovi za opcije koje nisu u šemi kontrola (dugmad, polja i pregled); kod kontrola iz šeme naslov je njihov naziv.
const HELP_T = {
  npModes: 'Novi non-planar načini',
  profileEditor: 'Kriva profila', secKeys: 'Presek po visini', stlLoad: 'STL model', depthCurves: 'Dubina po visini', calibTable: 'Kalibracione trake',
  texLoad: 'Slika za teksturu ili masku', ringTest: 'Probni prstenovi', wallCmp: 'Jedan ili dva zida', rimView: 'Rub odozgo i slobodan otvor', jointLib: 'Sačuvani spojevi',
  baseLoad: 'STL postolja', joinFit: 'Usklađivanje dna sa postoljem', sampleBest: 'Najizraženiji deo', coolPlan: 'Plan hlađenja', calibResult: 'Rezultat kalibracije',
  tplDrop: 'Šablon iz Bambu Studija', tplCut: 'Šta zadržavaš iz šablona', align: 'Uskladi sa dnom iz šablona', exp2: 'Pregled štampe',
  expWall: 'Samo putanja (.gcode)', expShape: 'Oblik za Bambu Studio (.3mf)', batch: 'Serija porudžbina', batchLoad: 'Učitaj CSV', batchRun: 'Napravi seriju',
  presets: 'Preseti', pexp: 'Izvezi preset', pimp: 'Uvezi preset', projName: 'Naziv projekta', projSave: 'Sačuvaj projekat', projNew: 'Nova verzija',
  projOpen: 'Otvori projekat', projCmp: 'Uporedi sa drugom verzijom', projApprove: 'Odobri verziju za kupce', plog: 'Zapisnik štampe',
  libPhotos: 'Fotografije uzorka', libData: 'Podaci o uzorku', libAdd: 'Sačuvaj uzorak', libCmp: 'Uporedi dva uzorka', libExp: 'Izvezi biblioteku', libImp: 'Uvezi biblioteku',
  'cost-filKg': 'Filament abažura', 'cost-waste': 'Otpad i čišćenje', 'cost-baseG': 'Masa postolja', 'cost-baseH': 'Štampa postolja', 'cost-baseKg': 'Filament postolja',
  'cost-printerHour': 'Struja i habanje', 'cost-assemblyMin': 'Sklapanje', 'cost-hourRate': 'Moj rad', 'cost-batch': 'Serija', 'cost-part': 'Delovi', costWalls: 'Jedan ili dva zida u dinarima',
  animBtn: 'Animacija štampe', vmode: 'Prikaz', lightSeg: 'Sijalica', cmode: 'Boje putanje', ghost: 'Glava', stlOv: 'Original (STL)', decideBtn: 'Za odluku', resetView: 'Pogled', prog: 'Do visine',
  rBase: 'Boja filamenta', rGlow: 'Boja svetla', rOn: 'Sijalica upaljena', rStand: 'Postolje u renderu', rStandCol: 'Boja postolja', rSave: 'Sačuvaj sliku',
  asmAng: 'Ugao preseka', asmSnap: 'Kroz zarez ili između zareza', asmZoom: 'Uvećaj spoj', asmJoin: 'Uvećaj prelaz',
  filNow: 'Filament za ovaj model', filFromTpl: 'Sačuvaj filament iz .gcode.3mf', filMine: 'Moje rolne', filCat: 'Katalog proizvođača', filFilters: 'Filteri',
  filImpBtn: 'Uvezi profil iz Bambu Studija', filExp: 'Izvezi moje rolne', filImp: 'Uvezi moje rolne',
  dvLight: 'Upaljeno ili ugašeno', dvSil: 'Samo silueta', dvStand: 'Postolje na slikama', dvColors: 'Boje na slikama', dvSave: 'Sačuvaj kao jednu sliku',
};

// [šta radi, kako se podešava]
const HELP = {
  /* oblik */
  profileMode: ['Kako zadaješ bočni obris lampe. „Jednostavan": prečnik dole, prečnik gore i ispupčenje. „Kriva": tačke po visini koje povlačiš mišem ili prstom.', 'Za valjak, bure ili blagu kupu dovoljan je jednostavan. Za kupolu, tulipan ili pečurku izaberi krivu.'],
  H: ['Visina zida od ploče do gornje ivice, bez talasa.', 'LAMBA abažuri su obično 140–170 mm; P2S štampa do oko 250 mm, a talas dodaje do jedne amplitude iznad. Viši abažur traje srazmerno duže.'],
  dBot: ['Spoljni prečnik zida na dnu.', 'Najviše 246 mm (ploča je 256 mm, uz rezervu). Kod bajoneta dno mora biti bar 15–20 mm šire od zareza, da oko rupe ostane materijala.'],
  dTop: ['Spoljni prečnik zida na vrhu.', 'Kroz gornji otvor se menja sijalica: za A60 treba bar Ø60 i mesto za prste. Stvarnu meru otvora pokazuje „Gornji rub".'],
  bulge: ['Koliko se zid na pola visine ispupči napolje (+) ili uvuče (−) u odnosu na pravu liniju od dna do vrha, u mm po strani.', '5–20 mm daje blago bure. Veliko ispupčenje pravi strm zid pri dnu i vrhu; prati proveru „Nagib zida" (do 45° je bez problema).'],
  profileEditor: ['Bočni obris kao kriva kroz tačke: uspravno je visina, vodoravno prečnik, simetrično oko ose.', 'Prevuci tačku da menjaš prečnik ili visinu, klik na prazno dodaje tačku, dupli klik je briše. Krajnje tačke su dno i vrh. Kriva između tačaka ne pravi talase i ne prelazi najširu tačku.'],
  section: ['Oblik zida gledano odozgo. Krug; poligon sa zaobljenim temenima; cvet sa laticama; „Po visini": dole, u sredini i na vrhu različit presek; STL: oblik iz tvog modela.', 'Kod poligona je prečnik iz profila mera do temena, kod cveta latice idu malo i preko njega. Za oblik koji se menja od dna ka vrhu izaberi „Po visini".'],
  secKeys: ['Ključni preseci na zadatim visinama (0 % je dno, 100 % vrh) koji se glatko pretapaju jedan u drugi. Pogled odozgo crta stvarne obrise na tim visinama, sa rebrima.', 'Za svaki presek izaberi visinu, vrstu i zaokret. Oval: odnos bok/front (0,9 = sa boka 10 % uži). Poligon: broj strana i zaobljenje. Latice: broj i dubina u % poluprečnika. „Dodaj presek" ubacuje novi u najveći razmak, × ga briše; pređi mišem preko reda da istakneš njegov obris.'],
  stlLoad: ['Učitaj STL i Talas uzme njegovu spoljnu površinu oko uspravne ose kao oblik zida.', 'Model treba da stoji uspravno, sa osom u sredini. Unutrašnji delovi, rupe i prepusti se gube jer se štampa jedan zid; uključi „Original" u pregledu da vidiš šta otpada.'],
  stlScale: ['Povećava ili smanjuje STL oko ose (širinu); visinu određuje polje „Visina".', '1 su prave mere iz fajla. Kod dna iz šablona Talas sam podesi razmeru da zid sedne na dno.'],
  sides: ['Broj strana poligona.', '3–12; 6 je šestougao. Više strana daje oblik bliži krugu.'],
  round: ['Koliko su temena poligona zaobljena: 0 su oštra temena, 1 je krug.', '0,2–0,4 daje mekane ivice koje se lepo štampaju u vase modu; oštra temena usporavaju glavu.'],
  lobes: ['Broj latica cveta oko obima.', '5–12 za izražen cvet. Više latica znači sitniji talas po obimu.'],
  lobeDepth: ['Koliko latice idu napolje i unutra, kao deo poluprečnika (0,06 = ±6 %).', '0,04–0,08 za blag cvet. Preko 0,12 latice su duboke i zid se strmo naginje.'],
  secTwist: ['Presek se okreće sa visinom, u stepenima po mm (poligon, cvet i presek po visini).', '0,1–0,4 °/mm daje spiralu: 0,25 °/mm na 150 mm je okret od 37,5°. Prevelik okret pravi strm bočni nagib.'],
  /* rebra i dubina */
  ribDepth: ['Dubina širokih rebara u mm. Pozitivno: rebra idu napolje. Negativno: udubljeni nabori.', '−3 do −5 mm za široke nabore kao na opalnom abažuru; 0 isključuje velika rebra. Gde su najdublja, određuje kriva „Dubina po visini".'],
  ribN: ['Koliko širokih rebara ili nabora ima oko obima.', '4–8 za izražene nabore. Uz tri latice na vrhu dobro se slaže 6 nabora, po dva na laticu.'],
  ribShape: ['Presek jednog rebra. „Meko": kao talas. „Oštar žleb": zaobljena polja sa uskim žlebom između. „Trougao": ravni bokovi.', 'Za opal i meko svetlo izaberi meko. Oštar žleb jače hvata senku, ali glava usporava u svakom žlebu.'],
  fineDepth: ['Dubina sitnih uspravnih linija u mm, preko velikih rebara.', '0,2–0,5 mm za fine linije. Preko 1 mm liče na velika rebra i usporavaju štampu; 0 ih isključuje.'],
  fineN: ['Koliko finih linija ima oko obima.', '40–120. Razmak između linija je obim podeljen brojem; kad je manji od oko 3 mm, linije se slabije razlikuju.'],
  fineShape: ['Presek jedne fine linije: meko, oštar žleb ili trougao.', 'Oštar žleb daje najjasniju liniju pod svetlom.'],
  ribTwist: ['Rebra se okreću sa visinom, u stepenima po mm, pa idu dijagonalno.', '0 su uspravna rebra; 0,2–0,6 °/mm daje blagu spiralu. Dublje rebro i jače uvrtanje daju strmiji bok; Talas upozori kad nagib zida pređe 45° i ponudi ispravku.'],
  depthCurves: ['Kriva množioca po visini (od 0 do 1,5×) za velika rebra, fina rebra i, posebno, amplitudu talasa po Z. Druge dve krive su isprekidane, radi poređenja.', 'Uspravno je visina lampe, vodoravno množilac: 1× je puna dubina iz polja iznad, 0 znači bez rebara na toj visini. Prevuci tačku, klik dodaje, dupli klik briše. „Talas po Z" važi kad je uključena kvačica ispod kartica; crtanje te krive je sama uključi.'],
  /* šara */
  pattern: ['Kako se slojevi talasaju po Z. Paralelni talasi: uspravne pruge. Twist: dijagonalne. Riblja kost: dijagonale koje menjaju smer na svakoj traci. Mreža: dve dijagonale u dijamante. Organski šum: nepravilne mrlje. Trake: talas koji raste i nestaje po visini. Otvorena mreža: zid sa rupama, red dodiruje prethodni samo u čvorovima, a između ide kroz vazduh (može i sa kapima). Radijalna mreža: slojevi ostaju ravni, a linija ide napolje i unutra, pa se susedni slojevi seku u čvorovima (sa više slojeva u redu to su ljuske). Kapi u stubovima: dizna stoji i istiskuje kap, pa brzo skoči do sledećeg stuba. Kovrdže: slojevi su ravni, a linija pravi petlje u ravni sloja. Pruge sa ravnom osnovom: pruga počinje ravno, na kraju talas raste samo naviše, a sledeća pruga leži na vrhovima, pa između ostaju otvori. Kalibracija: trake sve veće amplitude.', 'Talas po Z ne menja oblik zida, nego visinu sloja, pa se vidi kao igra svetla. Za početak: paralelni talasi, 18 po krugu, 0,8 mm. Otvorene načine (mreža, radijalna mreža, kapi) prvo probaj na probnom prstenu iz preseta.'],
  meshPitch: ['Koliko se mreža penje po krugu: jedan red okaca je visok oko dve visine reda. Talas u redu je visok visina reda minus dodir, pa sledeći red tačno sedne na vrhove prethodnog.', '1,6–2,6 mm za nit Ø0,5. Veća visina daje veća okca i strmije niti (prati „Nagib niti" i „Sudar glave"); okca viša od 7 mm se ugibaju.', '0,6–6 mm'],
  meshNode: ['Koliko je nova nit iznad prethodne u čvoru, gde se redovi dodiruju. Manje od debljine niti znači da se niti stope.', '0,3–0,4 mm za nit Ø0,5 (oko 0,6–0,8 debljine niti). Ako se redovi na probi odvajaju, smanji; ako se dizna vuče kroz čvorove, povećaj.', '0,1–1,2 mm'],
  meshStrand: ['Koliko je debela nit koja ide kroz vazduh. Od nje se računa protok: zapremina niti po dužini, a ne debljina sloja.', '0,45–0,6 mm sa diznom 0,4. Deblja nit je jača i manje se ugiba, ali sporije se hladi.', '0,3–1,2 mm'],
  meshV: ['Brzina dizne duž niti (u prostoru, i gore i dole). Spora nit stigne da se stvrdne pre sledećeg čvora.', '8–15 mm/s za PLA i PETG uz ventilator 100%. Ako niti vise ili se kidaju, smanji; puni zid pri dnu i rubu ide brzinom zida.', '3–60 mm/s'],
  meshSolid: ['Koliko mm od dna ostaje pun zid pre nego što počne mreža (posle toga „Ulaz talasa" postepeno otvara okca).', '3–4 mm za probni prsten, 6–10 mm za abažur sa bajonetom, da spoj i dno budu čvrsti. Na vrhu ravan rub („Gornji rub") zatvara mrežu punim zidom.', '0–30 mm'],
  drops: ['U svakom čvoru dizna stane i istisne kap, pa mreža izgleda kao niz perli povezanih tankim nitima.', 'Kapi dodaju vreme (oko 0,4 s po kapi) i jače spajaju redove. Prvo probaj „Probni prsten – kapi".'],
  dropVol: ['Koliko materijala ide u jednu kap, u mm³; 1,5 mm³ je kuglica oko Ø1,4 mm.', '1–2 mm³ za nit Ø0,5. Prevelika kap se razlije i spoji susedna okca.', '0,2–6 mm³'],
  dropThin: ['Koliko je debela nit između kapi, kao deo pune niti. Manje znači tanja, rastegnuta nit između perli.', '50–70 %. Ispod 40 % nit može da pukne pre sledeće kapi.', '20–100 %'],
  wave: ['Profil jednog talasa: sinus (mekan), trougao (ravni bokovi, oštri vrhovi), trapez (ravni vrhovi i doline), testera (blag uspon i strm pad), kvadrat (plato i dolina sa strmim bokovima), asimetričan (sinus nagnut na jednu stranu).', 'Sinus najlepše prelama svetlo. Trougao ima oko trećinu manji nagib putanje od sinusa iste amplitude, pa dozvoljava više talasa. U otvorenoj mreži trougao daje prave niti (cik-cak, kao čvrsta mreža), a sinus zaobljena okca. Testera, kvadrat i asimetričan talas su za šare u ravni (radijalna mreža, trake); kod talasa po visini imaju strme bokove, pa prati „Nagib putanje" i „Sudar glave". U otvorenoj mreži testera i asimetričan rade kao trougao.'],
  nWaves: ['Koliko talasa ima jedan sloj oko obima.', '12–24 za abažure Ø120–200 mm. Više talasa na istoj amplitudi znači strmiju putanju; prati proveru „Nagib putanje". Preko 60 ima smisla samo za otvorene načine i velike prečnike. U otvorenoj mreži to je broj okaca po krugu (stvarno ide pola talasa više, da se redovi smenjuju); okce je široko obim / broj.'],
  amp: ['Koliko sloj ide gore i dole od ravne visine, u mm; vrh–dolina je dvostruko.', '0,4–0,9 mm. Granicu postavlja glava: dizna viri ispod bloka samo par mm, a „Sudar glave" kaže koliko sme. Kalibracija amplitude daje tačnu granicu za tvoj štampač.'],
  twist: ['Koliko se talas pomera po obimu sa visinom, u stepenima po mm (twist, riblja kost, mreža).', '0,3–0,8 °/mm. Veći pomeraj daje strmije dijagonale; ako „Debljina sloja" upozori, smanji ga ili produži ulaz talasa.'],
  bandH: ['Visina jedne trake: kod riblje kosti posle nje se menja smer, kod traka je to razmak između dva najjača pojasa talasa, a kod kalibracije visina jedne amplitude.', 'Riblja kost 15–30 mm, trake 20–40 mm, kalibracija 5–8 mm.'],
  noiseScale: ['Veličina mrlja organskog šuma, uglavnom po visini, u mm.', '20–50 mm. Manje mrlje su nemirnije i daju strmiju putanju.'],
  noiseDetail: ['Koliko sitnijih talasa se dodaje preko osnovnih mrlja.', '2–4. Više detalja daje grublju i nemirniju površinu.'],
  noiseSeed: ['Broj koji bira raspored mrlja; isti broj uvek daje istu šaru.', 'Menjaj dok ne dobiješ raspored koji ti se sviđa; ostala podešavanja ostaju ista.'],
  calibBands: ['Koliko traka sa različitom amplitudom ima kalibracioni prsten.', '5–7 je dovoljno da se nađe granica.'],
  calibStart: ['Amplituda najniže trake.', 'Počni ispod očekivane granice, na primer 0,25 mm.'],
  calibStep: ['Za koliko je svaka sledeća traka veća.', '0,2–0,25 mm. Manji korak daje tačniju granicu, ali treba više traka.'],
  calibTable: ['Visina i amplituda svake trake kalibracionog prstena.', 'Za vreme štampe prati glavu i zaustavi štampu kad dizna zastruže. Poslednju čistu traku izaberi u „Štampač i glava → Rezultat kalibracije".'],
  rampIn: ['Na kolikoj visini od dna talas raste od nule do pune amplitude.', '6–10 mm. Talas sam produži ulaz na bar dve amplitude, da dolina nikad ne zaroni u dno. U otvorenoj mreži to je visina na kojoj se okca otvaraju posle punog zida pri dnu.'],
  /* gornji rub */
  rim: ['Kako izgleda gornja ivica. „Prati talas": ivica ide gore-dole sa talasom. „Ravan": talas i reljef se smiruju pri vrhu i ivica je ravna. „Blago uvučen": zid se pri vrhu uvuče ka osi, a ivica je ravna.', 'Za opal i čist izgled ravan rub od 6–10 mm. Uvučen rub bolje skriva sijalicu odozgo, ali smanjuje otvor.'],
  rampOut: ['Kod ruba koji prati talas: na kolikoj visini pred vrhom talas postepeno nestaje.', '0 znači da ivica potpuno prati talas. Svaka vrednost iznad nule daje ravnu ivicu sa blagim prelazom.'],
  rimH: ['Na kolikoj visini pred vrhom se talas i reljef smiruju (ravan i uvučen rub); kod uvučenog to je i dužina uvlačenja.', '6–10 mm. Kraća visina daje oštriji prelaz, a uvučen rub sa kratkom visinom postaje strm.'],
  rimIn: ['Koliko se zid pri vrhu uvuče ka osi, u mm po strani.', '2–5 mm. Nagib uvlačenja piše ispod pogleda odozgo; drži ga ispod 45° (povećaj visinu ruba).'],
  rimView: ['Vrh abažura odozgo: obris zida, najširi deo lampe (isprekidano), slobodan otvor (zeleni krug) i sijalica (žuto).', 'Slobodan otvor je najveći krug na osi koji prolazi kroz vrh. Ako je crven, sijalica ne prolazi uz rezervu za prste.'],
  /* tekst i tekstura */
  text: ['Natpis reljefom na zidu, na primer ime za porudžbinu. Ivice slova su omekšane da slojevi ne preskaču.', 'Do 40 znakova. U seriji porudžbina ovo polje se zamenjuje imenima sa liste.'],
  textFont: ['Slova bez serifa (čista, moderna) ili sa serifima (klasična).', 'Za slova niža od 15 mm bolje se čitaju slova bez serifa.'],
  textSize: ['Visina velikih slova u mm.', '15–30 mm. Manja slova traže manju dubinu reljefa, inače „Reljef" upozori na skok između slojeva.'],
  textZ: ['Na kojoj visini od ploče je sredina natpisa.', 'Obično na najširem i najravnijem delu zida; izbegavaj ulaz talasa i gornji rub.'],
  textAngle: ['Gde je natpis oko obima, u stepenima: −90° je spreda (prednja strana ploče), 90° pozadi.', 'Okreni natpis na stranu koja će gledati u prostoriju.'],
  textDepth: ['Koliko slova izlaze iz zida (+) ili su utisnuta (−), u mm.', '0,4–0,8 mm za izdignuta slova. Skok između dva sloja sme biti do 45 % širine linije; Talas upozori i pokaže mesto.'],
  tex: ['Bez teksture ili reljef iz slike koja se namota oko zida.', 'Svetlo na slici ide napolje, tamno unutra.'],
  texLoad: ['Učitaj PNG ili JPG. Kao tekstura se pretvara u reljef zida, a kao maska talasa određuje gde je talas pun (belo) i gde najslabiji (crno).', 'Najbolje rade slike sa mekim prelazima (kamen, drvo, talasi). Oštre ivice daju skokove između slojeva.'],
  texDepth: ['Ukupna razlika između najsvetlijeg i najtamnijeg dela slike na zidu, u mm.', '0,3–0,8 mm. Kod opalnog abažura sa sijalicom iznutra već 0,4 mm se jasno vidi.'],
  texRepU: ['Koliko puta se slika ponovi oko obima.', 'Biraj tako da jedno ponavljanje bude približno kvadratno: obim podeljen ovim brojem je oko visine podeljene ponavljanjem uvis.'],
  texRepV: ['Koliko puta se slika ponovi po visini.', 'Uskladi sa ponavljanjem oko obima, da se slika ne razvuče.'],
  /* zid i dno */
  base: ['Odakle dolazi dno. „Iz šablona": dno iz Bambu Studija, Talas nastavlja zid. „Sopstveno": Talas pravi puno dno, sa rupom ili bajonetom. „Bez dna": samo zid, kao prsten (uzorci, kalibracija).', 'Za LAMBA abažur na postolju izaberi „Sopstveno" sa bajonetom E27.'],
  z0: ['Visina na kojoj se završava dno iz šablona i počinje non-planar zid.', 'Postavi se samo kad učitaš šablon. Menjaj samo ako znaš da je dno u šablonu drugačije debljine.'],
  bottomH: ['Debljina sopstvenog dna u mm.', '1,6 mm je proverena debljina za bajonet LAMBA lampi. Kad spoj prođe probu, ne menjaj je; zato postoji „Zaključaj spoj".'],
  hole: ['„Puno": dno bez rupe (vaza). „Rupa": okrugla rupa. „Bajonet E27": rupa sa zarezima kroz koje prolaze zupci postolja, pa se abažur okretom zaključa.', 'Za abažur na LAMBA postolju izaberi bajonet.'],
  holeD: ['Prečnik okrugle rupe, bez zareza.', '55,8 mm prelazi preko prstena E27 grla Ø54. Za drugo grlo izmeri prsten i dodaj oko 1,5–2 mm.'],
  notchD: ['Do kog prečnika idu zarezi bajoneta.', '62 mm za zupce LAMBA postolja; zarez mora biti malo veći od spoljne ivice zubaca.'],
  notches: ['Koliko zareza ima bajonet; mora biti isto kao broj zubaca na postolju.', '3 za LAMBA postolje.'],
  notchW: ['Ugaona širina jednog zareza.', '26° za zupce od 25°; zarez treba da bude 1–2° širi od zupca.'],
  bayClear: ['Dodaje se poluprečniku rupe i zareza: +0,2 mm proširi rupu za 0,4 mm u prečniku.', 'Počni od 0. Ako abažur teško ide na postolje ili se klati, odštampaj probne prstenove i upiši zazor koji prolazi bez klaćenja.'],
  ringTest: ['Četiri mala diska sa istom rupom i zazorima −0,2 / 0 / +0,2 / +0,4 mm, svaki u svom fajlu (.zip).', 'Štampaju se za par minuta. Isprobaj ih na postolju, pa zazor onog koji prolazi i zaključava se bez klaćenja upiši u „Zazor rupe".'],
  doubleWall: ['Zid se štampa kao dve linije: spojene (jači, manje providan zid) ili sa razmakom (dva zida spojena rebrom na šavu, za moare).', 'Za jači spoj sa grlom uključi ga samo u donjoj zoni („Dupli zid do visine"); za moare zadaj „Razmak između zidova".'],
  dwZone: ['Do koje visine je zid dupli; iznad je jedan zid.', '0 znači dupli po celoj visini. 10–20 mm ojača spoj, a svetlo i vreme ostaju skoro isti.'],
  wallCmp: ['Izračuna vreme i grame za jedan zid, dupli zid u zoni i ceo dupli zid.', 'Pogledaj razliku pre odluke; cenu u dinarima daje „Trošak lampe".'],
  /* spoj i sklop */
  jointLib: ['Mere rupe i dna (prečnici, zarezi, zazor, debljina dna) sačuvane pod imenom, na primer „LAMBA E27 – postolje A".', 'Kad probni prsten prođe, sačuvaj spoj i zaključaj ga: tada menjaš oblik i talase, a rupa ostaje ista, i kroz presete. Označi „Fizički proveren" kad ga isprobaš na štampi.'],
  baseLoad: ['Učitaj STL postolja: Talas nađe gde abažur naleže, izmeri zazore spoja i crta celu lampu.', 'Postolje treba da stoji uspravno, sa osom u sredini modela.'],
  joinStyle: ['Kako se spoljna ivica dna abažura spaja sa obodom postolja: „U istoj liniji" (površine se nastavljaju), „Abažur preko" (abažur malo širi od postolja) ili „Vidi se obod" (postolje šire, odozgo se vidi tanak obod).', 'Za bakarno postolje i opalni abažur: „Vidi se obod" 1–2 mm. Primenjuje se dugmetom „Uskladi dno abažura sa postoljem".'],
  joinGap: ['Za koliko mm po strani abažur prelazi preko postolja, ili koliko oboda postolja ostaje vidljivo.', '1–2 mm. Ispod 0,5 mm razlika izgleda kao greška, a ne kao namera.'],
  joinFit: ['Meri obod postolja (gornjih 8 mm do naleganja) i dno abažura i pokaže razliku.', 'Dugme menja samo prečnik dna (kod krive njenu prvu tačku). Ako je postolje mnogo uže od abažura, dno se mnogo smanji, pa proveri siluetu; „Poništi" vraća.'],
  seatAuto: ['Talas sam traži visinu postolja na koju naleže dno abažura (iz STL-a postolja).', 'Ostavi uključeno. Isključi samo ako postolje ima više stepenika i Talas izabere pogrešan.'],
  seatZ: ['Ručno zadata visina, od dna postolja, na kojoj leži dno abažura.', 'Izmeri je na modelu postolja i prati crvenu isprekidanu liniju u preseku sklopa.'],
  holder: ['Model E27 grla u postolju, za presek sklopa i proveru sijalice.', 'Aling-Conel E27 sa spoljnim navojem je grlo LAMBA lampi.'],
  holderTop: ['Koliko je vrh grla, gde počinje staklo sijalice, iznad dna abažura.', 'Izmeri na sklopljenoj lampi ili u preseku sklopa. Od ove mere zavise udaljenost sijalice od zida i svetlo u renderu.'],
  bulb: ['Koja sijalica ide u lampu: njene mere služe za proveru zamene i razmaka od zida.', 'A60 je klasična. Za drugu izaberi „Moja sijalica" i upiši prečnik i dužinu.'],
  bulbD: ['Najveći prečnik tvoje sijalice.', 'Izmeri šublerom najširi deo stakla.'],
  bulbL: ['Ukupna dužina sijalice, sa E27 navojem.', 'Izmeri od vrha stakla do dna navoja.'],
  bulbMargin: ['Koliko mesta po strani treba između sijalice i otvora da je uhvatiš pri zameni.', '10–15 mm ako sijalicu vadiš prstima kroz vrh; 0 proverava samo da li uopšte prolazi.'],
  /* uzorak */
  sample: ['Štampa samo isečak pravog abažura, kao prsten iste krivine, talasa i broja zidova.', 'Za probu boje, svetla i debljine pre štampe od više sati. Provere i export tada važe za uzorak.'],
  sampleZ: ['Visina u dizajnu od koje počinje isečak.', '„Izaberi najizraženiji deo" nađe deo sa najjačim talasom, reljefom ili naborima.'],
  sampleH: ['Koliko je isečak visok.', '20–30 mm je dovoljno da se vide talas i svetlo.'],
  sampleBest: ['Bira visinu na kojoj su talas, reljef, rebra i prepust najizraženiji.', 'Klikni, pa u 3D proveri da li je to deo koji želiš da vidiš.'],
  /* hlađenje */
  coolPlan: ['Raspored ventilatora po slojevima i koliko slojeva je usporeno, za trenutni dizajn.', 'Vrednosti dolaze iz filamenta u šablonu; menjaj ih samo ako ti Bambu profil ne odgovara.'],
  fanOff: ['Broj prvih slojeva bez ventilatora, radi boljeg prianjanja za ploču.', '1–3 (PLA obično 1, PETG 2–3).'],
  fanAuto: ['Ventilator se menja prema trajanju sloja, kao u Bambu profilu: kratki slojevi dobijaju najviše vazduha, dugi najmanje.', 'Ostavi uključeno. Isključeno znači stalan ventilator iz „Ventilator za zid".'],
  fanMin: ['Ventilator za duge slojeve, duže od „Najmanji ventilator iznad".', 'Iz profila filamenta; PETG obično 30–40 %, PLA 100 %.'],
  fanMax: ['Ventilator za kratke slojeve, kraće od „Sloj traje bar".', 'Iz profila filamenta.'],
  fanCoolTime: ['Slojevi duži od ovoliko sekundi dobijaju najmanji ventilator; između ove vrednosti i „Sloj traje bar" ventilator se menja postepeno.', 'Iz profila filamenta (PETG oko 30 s).'],
  fanWall: ['Stalna brzina ventilatora za zid kad je „Ventilator prema vremenu sloja" isključen.', 'Za PLA 100 %, za PETG 30–50 %.'],
  ovhOn: ['Slojevi sa prepustom dobijaju jači ventilator.', 'Ostavi uključeno za kupole i ispupčenja.'],
  ovhThr: ['Od kolikog pomeranja zida napolje u jednom sloju, u % širine linije, pali se jači ventilator.', 'Iz profila filamenta; vrednost zavisi od materijala.'],
  ovhFan: ['Brzina ventilatora na prepustu.', 'Iz profila filamenta.'],
  slowOn: ['Kad je sloj kraći od „Sloj traje bar", glava uspori da se sloj ohladi pre sledećeg.', 'Uključeno; najviše utiče na male predmete i vrh uskih vaza.'],
  minLayerTime: ['Najkraće trajanje jednog sloja, u sekundama.', 'Iz profila filamenta (na primer 12 s za PETG HS).'],
  minSpeed: ['Usporavanje zbog hlađenja ne ide ispod ove brzine.', '20 mm/s; presporo štampanje pravi kapljice na zidu.'],
  temp2: ['Temperatura dizne posle prvog sloja; 0 ostavlja temperaturu iz šablona.', 'Uglavnom 0, jer profil filamenta već ima obe temperature.'],
  bed2: ['Temperatura ploče posle prvog sloja; 0 ostavlja temperaturu iz šablona.', 'Uglavnom 0.'],
  /* štampa */
  layer: ['Za koliko se spirala podigne u jednom krugu, tj. prosečna debljina sloja.', '0,24–0,28 mm za abažure: deblji sloj je brži i bolje sakriva linije pod svetlom. Talas po Z menja debljinu oko ove vrednosti; prati proveru „Debljina sloja".'],
  lineW: ['Širina linije zida, a time i debljina zida (jedan zid je jedna linija).', '0,5 mm za mlaznicu 0,4 daje čvrst zid koji lepo propušta svetlo. Šira linija traži veći protok.'],
  vxy: ['Brzina štampe zida duž obima, u mm/s.', 'Talas sam usporava gde treba (Z brzina, protok, hlađenje). Sa Generic PLA (12 mm³/s), slojem 0,28 i linijom 0,5 protok ograničava već iznad oko 85 mm/s.'],
  firstV: ['Brzina prvog sloja: dno ili prvi krug prstena.', '20–40 mm/s za dobro prianjanje.'],
  cx: ['X koordinata ose predmeta na ploči.', '128 je sredina P2S ploče. Kod dna iz šablona Talas sam postavi centar dna.'],
  cy: ['Y koordinata ose predmeta na ploči.', '128 je sredina P2S ploče. Kod dna iz šablona Talas sam postavi centar dna.'],
  /* štampač i glava */
  clearance: ['Koliko vrh dizne viri ispod grejnog bloka. Materijal pored dizne sme biti najviše toliko visok (minus rezerva), inače ga blok udari.', 'Izmeri šublerom na hladnoj glavi ili odštampaj kalibraciju amplitude i izaberi rezultat ispod. Podrazumevano je 2,5 mm, ali proveri na svom štampaču.'],
  ductH: ['Visina donje ivice ventilatora (kanala za vazduh) iznad vrha dizne.', 'Izmeri šublerom; mora biti bar koliko i „Dizna viri ispod bloka".'],
  clearMeasured: ['Potvrda da su mere glave izmerene na tvom štampaču. Dok nije uključena, „Sudar glave" je samo upozorenje.', 'Uključi kad izmeriš glavu ili izabereš rezultat kalibracije.'],
  calibResult: ['Izbor poslednje čiste trake sa kalibracionog prstena: Talas upiše granicu glave i potvrdi mere.', 'Izaberi traku ispod one na kojoj je dizna počela da struže.'],
  margin: ['Sigurnosna rezerva koja se oduzima od svih mera glave pri proveri sudara.', '0,3–0,5 mm. Veća rezerva je sigurnija, ali traži manju amplitudu.'],
  noseR: ['Poluprečnik vrha dizne (konusa), dela glave najbližeg materijalu.', 'Oko 3 mm za standardnu diznu.'],
  coneAngle: ['Ugao bočne strane konusa dizne prema ploči; određuje koliko visok materijal sme da bude blizu dizne.', 'Oko 40°; izmeri na slici dizne sa strane.'],
  blockR: ['Koliko je grejni blok širok od ose dizne; do te udaljenosti važi „Dizna viri ispod bloka".', 'Oko 10 mm.'],
  headR: ['Do koje udaljenosti od dizne se proverava sudar (ventilator i kućište glave).', '25 mm; veća vrednost je strožija provera.'],
  slopeMax: ['Najveći dozvoljeni nagib putanje, tj. koliko strmo dizna ide gore-dole dok ide napred, u stepenima.', '20°. Strmija putanja slabije pritiska sloj ispod i može da struže; to je granica za proveru „Nagib putanje".'],
  vzMax: ['Najveća brzina po Z osi; ako talas traži bržu, Talas uspori ceo pokret.', 'Iz šablona (P2S 20 mm/s).'],
  flowMax: ['Najveći protok filamenta u mm³/s; iznad njega Talas usporava.', 'Iz rolne („Filament i rolne") ili aktivnog filamenta u šablonu: Generic PLA 12, Bambu PLA Basic oko 21.'],
  accel: ['Ubrzanje glave po XY, za procenu vremena kao u firmveru.', 'Iz šablona; ne menjaj ručno osim ako znaš da štampač radi drugačije.'],
  accelZ: ['Ubrzanje po Z osi, za procenu vremena.', 'Iz šablona.'],
  jerkXY: ['Najveća promena brzine bez kočenja po X i Y; određuje koliko glava usporava na oštrim uglovima i žlebovima.', 'Iz šablona (P2S 9 mm/s).'],
  jerkZ: ['Isto za Z osu.', 'Iz šablona.'],
  maxH: ['Najveća visina štampe; Talas upozori ako predmet pređe.', 'P2S oko 250 mm.'],
  density: ['Gustina filamenta, za računanje mase iz zapremine.', 'Iz rolne ili filamenta u šablonu: PLA oko 1,24, PETG 1,27 g/cm³.'],
  /* šablon i export */
  tplDrop: ['Isečen fajl iz Bambu Studija. Iz njega Talas uzima start i kraj G-koda, limite štampača, aktivni filament i hlađenje, a dno samo ako tako izabereš.', 'U Bambu Studiju: Slice, pa File → Export → Export plate sliced file. Prevuci fajl ovde ili klikni.'],
  tplCut: ['Koji deo šablona ostaje u gotovom fajlu: samo start i kraj (Talas pravi dno ili bez dna), dno do izabranog sloja, ili ceo predmet sa non-planar zidom na vrhu.', 'Za LAMBA abažur: „Samo start i kraj · Talas pravi dno". Dno iz šablona biraj samo kad ti treba baš to dno.'],
  align: ['Podesi centar i prečnik dna tako da zid tačno sedne na dno iz šablona.', 'Vidi se kad je izabrano dno iz šablona; klikni ga posle svake promene prečnika dna.'],
  exp2: ['Sklopi ceo G-code (šablon i zid) i simulira svaki pokret sa celom glavom. Tek kad je pregled spreman pojavljuje se „Preuzmi .gcode.3mf", i u pregledu i u gornjoj traci.', 'Pregledaj crvene pokrete i upozorenja, pa fajl otvori i u Bambu Studiju pre slanja na štampač.'],
  expWall: ['Samo putanja zida u običnom .gcode fajlu, za proveru u drugom programu.', 'Nije za štampu: nema start, kraj ni hlađenje.'],
  expShape: ['Geometrija abažura kao 3MF model, za proveru proporcija u Bambu Studiju.', 'Štampa se iz .gcode.3mf, ne iz ovog fajla.'],
  batch: ['Isti abažur sa različitim imenima: jedno ime po redu ili CSV sa imenima u prvoj koloni.', 'Imena idu kao tekst na zid, sa podešavanjima iz „Tekst i tekstura". Svaki fajl prolazi proveru i simulaciju; u .zip idu samo ispravni, a za ostale dobiješ razlog.'],
  batchLoad: ['Učitava listu imena iz CSV ili TXT fajla (prva kolona).', ''],
  batchRun: ['Pravi jedan .gcode.3mf po imenu, proveri ga i spakuje sve u .zip.', 'Za odbijena imena napiše razlog i visinu.'],
  presets: ['Sačuvaj trenutni oblik i šaru pod imenom u ovom pregledaču. Pojavljuje se u galeriji iznad (Moji preseti), u meniju „Preseti" gore i u pretrazi.', 'Preset ne menja mere štampača i hlađenje iz šablona, a zaključan spoj ostaje.'],
  pexp: ['Snima trenutna podešavanja u .json fajl, za drugi uređaj ili rezervu.', ''],
  pimp: ['Učitava preset iz .json fajla.', ''],
  /* projekat */
  projName: ['Ime projekta u .talas fajlu i na listu za odluku.', 'Na primer LAMBA_Opal; verzije dobijaju V01, V02… automatski.'],
  projSave: ['Čuva sve: parametre, izvorne fajlove (STL, sliku), postolje, šablon sa filamentom, verziju Talasa i zapisnik štampe.', 'Isti .talas fajl na drugom uređaju daje istu putanju.'],
  projNew: ['Povećava broj verzije (V02, V03…) i čuva projekat.', 'Koristi pre većih izmena, da prethodna verzija ostane za poređenje.'],
  projOpen: ['Otvara .talas fajl i vraća sva podešavanja i fajlove.', 'Talas proveri da li i dalje daje istu putanju kao kad je sačuvan.'],
  projCmp: ['Učita drugi .talas i pokaže razlike: tabelu (visina, otvor, presek, rebra, rub, zid, spoj, vreme, masa) i boje u 3D gde se oblik razlikuje.', ''],
  projApprove: ['Označi trenutnu verziju kao odobrenu i zapamti otisak njene putanje.', 'Kasnije Talas upozori ako otvoren projekat više ne daje istu putanju.'],
  plog: ['Beleška o svakoj stvarnoj štampi: stvarno vreme (npr. 2:25), da li je uspela, napomena i fotografija.', 'Čuva se u .talas fajlu, a stvarno vreme se poredi sa procenom Talasa.'],
  /* biblioteka */
  libPhotos: ['Dve fotografije istog uzorka: sa ugašenom i sa upaljenom sijalicom.', 'Slikaj sa iste udaljenosti i pri istom svetlu u sobi, da se uzorci mogu porediti.'],
  libData: ['Filament, zidovi, linija, sijalica i napomena uz fotografije.', 'Upiši tačan naziv i boju filamenta; to ćeš kasnije tražiti.'],
  libAdd: ['Čuva fotografije i podatke u biblioteku ovog pregledača.', 'Izvezi biblioteku povremeno, da je ne izgubiš.'],
  libCmp: ['Prikazuje dva izabrana uzorka jedan pored drugog, ugašeno i upaljeno.', 'Označi tačno dva uzorka u listi.'],
  libExp: ['Pakuje sve uzorke i fotografije u .zip, za rezervu ili drugi uređaj.', ''],
  libImp: ['Dodaje uzorke iz .zip biblioteke; postojeći uzorci ostaju.', ''],
  /* filament i rolne */
  filNow: ['Rolna izabrana za ovaj model, sa podešavanjima koja Talas koristi, i provera da li je šablon isečen za isti filament.', 'Talas iz rolne uzima protok, gustinu, hlađenje i temperaturu od drugog sloja. Start i prvi sloj (zagrevanje) dolaze iz šablona, pa šablon mora biti isečen za isti materijal; crvena poruka znači da nije.'],
  filFromTpl: ['Čuva aktivni filament iz učitanog .gcode.3mf kao tvoju rolnu: profil, štampač i diznu, temperature, ploču, protok, gustinu, hlađenje i boju.', 'Posle čuvanja upiši naziv koji ćeš prepoznati, na primer „V12 – providni crveni". Rolna se odmah koristi za ovaj model.'],
  filMine: ['Tvoje rolne, svaka sa svojim podešavanjima i oznakom porekla: „Moj profil" (iz tvog fajla ili uvezen), „Zvanični P2S profil" ili „Preporuka proizvođača".', 'Postavi AMS slot rolne da te Talas podseti na mapiranje pri slanju. „Koristi za ovaj model" primeni rolnu.'],
  filCat: ['Zvanični profili iz Bambu Studija za P2S i diznu 0,4 (Bambu Lab i Generic) i preporuke proizvođača AzureFilm.', 'AzureFilm ne objavljuje P2S profile: temperature su sa stranice proizvoda, a protok, gustina i hlađenje iz Bambu Generic profila istog materijala. „Dodaj u moje rolne" pravi rolnu sa tvojim nazivom i bojom.'],
  filFilters: ['Sužavaju katalog proizvođača: proizvođač, materijal i pretraga po nazivu. Moje rolne se uvek vide sve.', 'Izbor „ASA" prikazuje ASA proizvode svih proizvođača.'],
  filImpBtn: ['Uvozi profil filamenta izvezen iz Bambu Studija (.json ili .zip sa više profila).', 'Ako profil nasleđuje drugi koji nije zvanični P2S profil, izaberi oba fajla odjednom; Talas spoji osnovni profil i izmene.'],
  filExp: ['Snima sve tvoje rolne u .json fajl, za rezervu ili drugi uređaj.', ''],
  filImp: ['Učitava rolne iz .json fajla; rolna sa istom oznakom se zameni novom.', ''],
  /* trošak */
  'cost-filKg': ['Cena kilograma filamenta za abažur.', 'Upiši stvarnu cenu kalema; Talas je množi sa masom abažura iz dizajna.'],
  'cost-waste': ['Dodatak na masu filamenta za čišćenje dizne, probe i neuspele štampe.', '5–10 %.'],
  'cost-baseG': ['Masa postolja u gramima.', 'Prepiši iz Bambu Studija.'],
  'cost-baseH': ['Vreme štampe postolja u satima.', 'Prepiši iz Bambu Studija.'],
  'cost-baseKg': ['Cena kilograma filamenta za postolje, na primer Silk Dark Copper.', ''],
  'cost-printerHour': ['Trošak jednog sata rada štampača: struja i potrošni delovi (dizna, ploča, remenje).', 'Proceni iz računa za struju i cena delova; računa se za abažur i postolje.'],
  'cost-assemblyMin': ['Koliko minuta treba da se sklopi i spakuje jedna lampa.', ''],
  'cost-hourRate': ['Cena tvog sata rada; množi se sa vremenom sklapanja.', ''],
  'cost-batch': ['Za koliko lampi se računa serija u tabeli ispod.', ''],
  'cost-part': ['Cene kupljenih delova po lampi: grlo, kabl, prekidač, ambalaža.', 'Upiši 0 za delove koje ne koristiš.'],
  costWalls: ['Računa masu, vreme i cenu po lampi za jedan zid, dupli zid u zoni i ceo dupli zid.', ''],
  /* 3D pregled */
  vmode: ['Izgled: lampa kakva će biti, sa svetlom iznutra, ugašena ili upaljena. Putanja: tehnički prikaz linije dizne, obojen po visini, nagibu, brzini ili debljini sloja, uz glavu iznad rizičnog mesta. G-code: ceo fajl sa startom, dnom, zidom, krajem i praznim hodovima, posle „Pregled štampe".', 'Dok oblikuješ abažur ostani u Izgledu: odmah vidiš kako svetlo ističe talas i rebra. Putanju otvori kad proveravaš nagib, brzinu ili sudar glave. Prevlačenje okreće pogled, desni klik ili Shift pomera, točkić ili dva prsta zumiraju.'],
  lightSeg: ['Ugašena: dnevni izgled abažura. Upaljena: tamna soba i sijalica koja svetli iznutra, pa se vidi kako zid propušta svetlo.', 'Boje filamenta i svetla, postolje i čuvanje slike su iza dugmeta pored.'],
  cmode: ['Šta boje putanje znače. Visina: boja se menja od dna ka vrhu. Nagib: koliko strmo ide putanja (crveno preko granice). Brzina: gde Talas usporava. Debljina: tanji i deblji slojevi.', 'Broj krugova spirale, najveći nagib i vrh–dolina su na vrhu kartice Provere ispod pregleda.'],
  ghost: ['Crta glavu (dizna, blok, ventilator) iznad najrizičnijeg mesta ili tačke koju si izabrao u proverama.', 'Crvena glava znači da tu udara u materijal.'],
  stlOv: ['Preko putanje crta ivice originalnog STL-a, da vidiš šta se gubi jer se štampa samo spoljni zid.', ''],
  decideBtn: ['Cela lampa spreda, sa boka, odozgo i iz ugla sedeće osobe; upaljeno, ugašeno ili samo silueta. Sve četiri slike mogu u jedan PNG.', 'Dok ne učitaš STL postolja, crta se probno postolje koje prati izabrani prelaz.'],
  resetView: ['Vraća kameru na početni ugao i veličinu.', 'Isto radi i dupli klik na 3D pregled.'],
  prog: ['Prikazuje putanju samo do izabranog dela, da vidiš unutrašnje slojeve i redosled štampe.', ''],
  rBase: ['Boja filamenta u renderu.', 'Za opal izaberi toplu belu (oko #f3ede2).'],
  rGlow: ['Boja svetla sijalice.', 'Topla bela je oko #ffc27a, neutralna oko #fff1dc.'],
  rOn: ['Upaljeno: tamna soba i abažur koji svetli iznutra. Ugašeno: dnevno svetlo.', ''],
  rStand: ['Prikazuje postolje ispod abažura: tvoj STL ili probno postolje dok STL nije učitan.', ''],
  rStandCol: ['Boja postolja u renderu.', 'Za Silk Dark Copper oko #8b4a2b.'],
  rSave: ['Slika 1600 × 1600 iz trenutnog ugla, za oglas ili poruku kupcu.', ''],
  /* presek sklopa */
  asmAng: ['Pod kojim uglom ravan kroz osu preseca lampu.', 'Za bajonet su najvažnija dva preseka: dugmad „Kroz zarez" i „Između zareza".'],
  asmSnap: ['„Kroz zarez": presek kroz zarez bajoneta, gde prolaze zupci. „Između zareza": presek kroz punu ploču dna.', ''],
  asmZoom: ['Uvećava rupu i zupce bajoneta, sa radijalnim zazorom i razmakom ispod zubaca.', ''],
  asmJoin: ['Uvećava spoljnu ivicu dna abažura i obod postolja, sa razlikom u mm.', 'Za proveru prelaza („u istoj liniji", „abažur preko", „vidi se obod").'],
  /* pregled za odluku */
  dvLight: ['Upaljeno: tamna soba i abažur koji svetli. Ugašeno: dnevno svetlo, vide se oblik i boja.', ''],
  dvSil: ['Sve crno na belom, samo obris lampe.', 'Za proporcije i ravnotežu oblika, bez uticaja boje i svetla.'],
  dvStand: ['Uključuje ili isključuje postolje na slikama.', ''],
  dvColors: ['Boje abažura i postolja samo za ove slike; render u aplikaciji ostaje isti.', ''],
  dvSave: ['Sve četiri slike na jednom listu, sa merama, vremenom, masom i datumom (PNG).', ''],

  /* otvorena mreža: dodatno */
  meshLayers: ['Koliko slojeva ima jedan red mreže. Prvi sloj reda ide kroz vazduh i sedne na vrhove reda ispod, a ostali leže na njemu, pa je nit traka umesto jedne linije.', '1 za laganu mrežu. 2–3 daje jaču mrežu i oštrije ivice okaca; vreme raste srazmerno. Svi redovi imaju istu visinu talasa, a prelaz iz reda u red oko šava traje tri talasa.', '1–6'],
  meshFan: ['Ventilator dok se štampa mreža (posle prvih slojeva).', '100 % za PLA, da se nit stvrdne u vazduhu. Za PETG 60–80 % ako se redovi ne lepe u čvoru.', '0–100 %'],
  meshSlow: ['Koliki deo niti se štampa sporije, „Brzinom u sporoj zoni": pola tog dela je oko čvorova, pola oko vrhova. Čvor bolje sedne, a vrh se ne povuče.', '20–30 % kad se čvorovi odvajaju. 0 isključuje.', '0–60 %'],
  meshNodeV: ['Brzina dizne u sporoj zoni oko čvorova i vrhova.', '4–8 mm/s. Sporije od niti, ali ne toliko da nit kaplje.', '1–30 mm/s'],
  meshNodeFlow: ['Koliko materijala ide u čvor, u odnosu na nit. Više materijala jače spaja redove.', '110–140 % kad se redovi na probi odvajaju; 100 % je bez promene.', '50–250 %'],
  meshOver: ['Vrh niti se štampa malo više, jer se nit u vazduhu ugne pre nego što se stvrdne. Sledeći red se i dalje meri od zamišljenog vrha.', 'Izmeri na tornju: uključi „Toranj", odštampaj i vidi u kom delu čvorovi najbolje naležu (0, ⅓, ⅔ ili puno nadvišenje).', '0–2 mm'],
  meshOverCal: ['Probni toranj: deo mreže između punog zida i ruba deli se na četiri jednaka dela po visini, sa 0, ⅓, ⅔ i punim nadvišenjem.', 'Štampaj „Mreža – toranj za nadvišenje" i upiši nadvišenje dela koji izgleda najbolje.'],
  /* radijalna mreža i ljuske */
  radAmp: ['Koliko linija ide napolje i unutra od zida, u mm. Susedni slojevi idu na suprotne strane i seku se u čvorovima.', '1–1,5 mm sa linijom 0,5. Otvori se tek kad se slojevi razmaknu više od širine linije (2 × pomeraj > širina).', '0–5 mm'],
  radOut: ['Linija ide samo napolje od zida, a unutrašnja strana ostaje ravna.', 'Uključi kad unutra treba glatka površina (npr. oko sijalice) ili za izraženije ljuske spolja.'],
  radLayers: ['Koliko slojeva ide zajedno pre nego što se talas okrene. Sa 1 sloj je mreža, sa više slojeva ljuske.', '1 za mrežu, 2–4 za ljuske. Prvi sloj svakog reda premošćava preko praznog dela ispod.', '1–8'],
  radShape: ['Ravna ljuska: svi slojevi reda imaju isti pomeraj. Zaobljena: pomeraj se smanjuje kroz red, pa ljuska ima zaobljen rub.', 'Zaobljena izgleda kao krljušt, ravna kao trake.'],
  radV: ['Brzina dizne u delu sa mrežom (između čvorova sloj premošćava).', '12–20 mm/s uz jak ventilator. Pun zid pri dnu i rubu ide brzinom zida.', '3–80 mm/s'],
  radFan: ['Ventilator dok se štampa radijalna mreža.', '80–100 % za PLA.', '0–100 %'],
  /* kapi u stubovima */
  blobPattern: ['Kako stubovi kapi idu uvis: pravo, nagnuto, cik-cak, talasasto, ili parovi koji se spajaju i razilaze (dijamanti sa ravnim, kapljice sa zaobljenim stranama).', 'Kod dijamanata i kapljica susedni stubovi se u čvoru preklope, ali dizna nikad ne silazi u susednu kap.'],
  blobSpacing: ['Razmak između stubova po obimu, u mm. Broj stubova je obim / razmak (zaokružen; kod dijamanata paran).', '3–5 mm. Kap treba da bude uža od razmaka (prati proveru „Kapi u stubovima").', '1,5–15 mm'],
  blobH: ['Koliko stub poraste sa svakom kapi (uspon po krugu).', '0,8–1,2 mm. Manje daje gušće kapi i duže štampanje.', '0,3–3 mm'],
  blobTime: ['Koliko dugo dizna stoji i istiskuje jednu kap. Kap = protok × trajanje.', '0,6–1 s za kap od 2–3 mm³. Duže kapi su veće i okruglije, ali se sporije hlade.', '0,1–4 s'],
  blobFlow: ['Stalan protok tokom cele štampe kapi: i kad dizna stoji (kap) i kad skače (tanka nit). Pritisak u dizni se ne menja, pa su kapi iste.', '2–4 mm³/s. Ne iznad limita filamenta; uz brz skok nit je tanka kao dlaka.', '0,5–20 mm³/s'],
  blobRise: ['Koliko se dizna podigne dok istiskuje kap. Kap tako raste ispod dizne umesto da se razlije.', '0,5–0,7 mm uz uspon 1 mm. Manje od uspona, da sledeća kap počne malo iznad prethodne.', '0–2 mm'],
  blobAmp: ['Koliko se stubovi pomeraju po obimu (cik-cak, talas, dijamanti, kapljice).', '2–4 mm. Kod dijamanata se sam smanji tako da se susedni stubovi samo preklope u čvoru.', '0–12 mm'],
  blobPeriod: ['Na kolikoj visini se pomeraj stubova ponavlja.', '16–30 mm. Kraći period daje strmije stubove; nagib preko oko 30° se teško štampa.', '4–80 mm'],
  blobDrift: ['Koliko se stub pomeri po obimu sa svakom kapi (nagnuti stubovi).', '0,2–0,4 mm po kapi daje nagib oko 15–20°.', '−2 do 2 mm'],
  blobTop: ['Koliko ravnih linija na vrhu zatvara stubove. Vrhovi svih stubova se prvo izravnaju.', '2–3 linije daju čvrst rub; prva ide sporo jer premošćava između stubova.', '0–8'],
  blobHopV: ['Brzina skoka od kapi do kapi. Brz skok uz stalan protok izvuče samo tanku nit.', '100–150 mm/s. Z brzina štampača može da ga uspori (dizna se spušta do sledeće kapi).', '20–400 mm/s'],
  blobFan: ['Ventilator dok se štampaju kapi.', '100 % za PLA, da kap zadrži oblik.', '0–100 %'],
  // Non-planar (v4.2)
  npModes: ['Dugmad za gotove načine: svako menja šaru i nekoliko njenih opcija, a oblik abažura ostaje. Posle klika podešavanja tog načina stoje ispod, u ovoj sekciji, i gore u „Šara".', 'Promenu vraćaš sa „Poništi". Nijedan način nije proban na štampaču: kreni od malog prstena.'],
  radShift: ['Koliko je svaki sledeći sloj (ili red ljuski) pomeren po obimu, kao deo talasa. 50 % daje mrežu (talas nad dolinom), 0 % rebra (talas nad talasom), a vrednosti između kosa tkanja.', '50 % za mrežu, 25–33 % za koso tkanje, 0 % za rebra bez otvora.', '0–100 %'],
  radScalePat: ['Koje ćelije dobijaju ljusku. Sve: svaka. Dijagonale, cik-cak i dijamanti: ljuske samo u tom rasporedu, ostatak je ravan zid. Linija je uvek pomerena samo napolje.', 'Broj talasa po krugu neka bude deljiv veličinom rasporeda, inače se šara na šavu ne poklopi.'],
  radScaleSize: ['Koliko ćelija (i redova) traje jedan korak rasporeda.', '4 za sitnu šaru, 6–8 za krupnu.', '2–12'],
  radScaleInv: ['Zamenjuje ćelije sa ljuskom i ravne ćelije.', 'Probaj oba: jedan je uglavnom zid sa retkim ljuskama, drugi obrnuto.'],
  radPlain: ['Posle svakog reda ljuski ide ovoliko običnih, ravnih krugova. Zid je čvršći, a redovi su razdvojeni.', '1–3 za ljuske. 0 = redovi jedan na drugom.', '0–10'],
  radSink: ['U dolini talasa linija se dodatno uvlači u zid za ovoliko. Čvor se bolje zalepi za sloj ispod jer linija legne preko njega.', '0,2–0,5 mm kad se slojevi u čvoru slabo drže. 0 isključuje.', '0–3 mm'],
  radTwist: ['Ćelije se po visini pomeraju u stranu pod ovim uglom, pa šara ide u spiralu.', '10–25° za blagu spiralu. Uz veliki ugao most postaje duži.', '−45 do 45°'],
  radTwistMode: ['Pravo: spirala ide u jednu stranu do vrha. Cik-cak: menja stranu na svakih „Visina cik-caka".', 'Cik-cak izgleda kao riblja kost u ravni.'],
  radTwistH: ['Visina na kojoj uvrtanje menja stranu.', '10–30 mm.', '2–80 mm'],
  radWeaveMask: ['Maska određuje gde je mreža, a gde rebra: na beloj su susedni slojevi pomereni (otvori), na crnoj stoje jedan nad drugim (pun, rebrast zid). Maska se bira u „Drugi talas i maska".', 'Šum ili ćelije daju polja mreže u rebrastom zidu. Slika iz „Tekstura" crta oblik otvorima.'],
  radBulge: ['Pomeraj u sredini reda je veći (plus) ili manji (minus) nego na krajevima, pa je red po visini ispupčen ili uvučen.', '30–60 % za trake sa stomakom. 0 = ravno.', '−80 do 200 %'],
  radRandom: ['Svaki red dobija svoj nasumičan pomeraj po obimu, do ovog dela talasa.', '20–40 % za neuredno tkanje. 0 isključuje.', '0–100 %'],
  radFlow: ['Šara blago luta po obimu prema šumu, za najviše ovoliko mm, pa talasi nisu u pravoj liniji.', '1–3 mm. Više od pola talasa pravi duge mostove.', '0–6 mm'],
  radFlowSize: ['Veličina mrlja šuma po kom šara luta.', '30–60 mm za spore, široke pokrete.', '5–120 mm'],
  radSeed: ['Druga varijanta nasumičnog pomeraja i lutanja.', 'Menjaj dok ti se šara ne dopadne.', '1–99'],
  curlW: ['Širina petlje: koliko kovrdža izlazi iz zida. Petlja je krug ovog prečnika koji dodiruje zid.', '2–4 mm. Preko 8 mm petlja visi bez oslonca i spušta se.', '0,6–12 mm'],
  curlLen: ['Razmak između kovrdža po obimu. Petlja se zatvara kad je širina veća od koraka / 3.', 'Malo veći od širine (npr. 4 mm za širinu 3): petlje se dodiruju, a ne gomilaju.', '0,8–20 mm'],
  curlShift: ['Koliko je svaki sloj pomeren po obimu, kao deo koraka. 0 %: petlje stoje jedna nad drugom i čine cevčice. 50 %: svaka leži između dve donje.', '0 % je najsigurnije, jer svaka petlja ima oslonac. 50 % daje gušću, pletenu površinu.', '0–100 %'],
  curlIn: ['Petlje idu ka unutra umesto napolje. Spolja je zid gladak, a tekstura je iznutra.', 'Za abažur: napolje se vidi i rasipa svetlo.'],
  curlV: ['Brzina linije dok pravi kovrdže. Petlja je mali krug, pa glava stalno menja pravac.', '20–30 mm/s. Brže: petlje se razvlače i ne zatvaraju.', '3–120 mm/s'],
  curlFan: ['Ventilator za kovrdže.', '100 % za PLA, da petlja ostane gde je položena.', '0–100 %'],
  ribLayers: ['Od koliko slojeva je jedna pruga. Donji slojevi su ravni, a u poslednjim talas raste samo naviše.', '12–16 uz 8 slojeva rasta. Mora biti bar 2 više od slojeva rasta.', '3–60'],
  ribGrow: ['Kroz koliko slojeva talas naraste do pune visine. Na vrhu talasa svaki od tih slojeva je deblji za (2 × amplituda) / broj slojeva.', 'Toliko da sloj na vrhu ne pređe 0,7 × širina linije: provera „Pruge" kaže koliko treba. Uz sloj 0,2 i amplitudu 0,5 dovoljno je 8.', '1–30'],
  ribV: ['Brzina za slojeve u kojima talas raste i za ravnu liniju koja premošćava doline.', '10–15 mm/s uz jak ventilator. Most duži od 10 mm se ugiba.', '3–80 mm/s'],
  ribFan: ['Ventilator za pruge.', '100 % za PLA: most mora odmah da se stegne.', '0–100 %'],
  meshRow: ['Talas: red mreže je talas izabranog oblika. Kandže: red ima ravno stopalo na čvoru, luk naviše, plato na vrhu i silazak, pa nit duže leži na čvoru i na vrhu.', 'Kandže kad se čvorovi mreže odvajaju. Strmiji luk traži manje okaca po krugu: prati „Sudar glave".'],
  clawFoot: ['Deo talasa u kom nit leži ravno na čvoru.', '10–20 %. Više = bolji spoj, ali strmiji luk.', '0–45 %'],
  clawTop: ['Deo talasa u kom je nit ravna na vrhu; na nju seda stopalo sledećeg reda.', '10–20 %.', '0–45 %'],
  clawSkew: ['Zakrivljenost luka: 0 % je prava kosa nit, više = nit se diže naglo pa polako prilazi vrhu, a silazi obrnuto.', '10–30 %. Veće vrednosti prave strm početak luka.', '0–100 %'],
  clawArcFlow: ['Materijal na usponu od stopala do platoa, u odnosu na običnu nit.', '100 %. 110–130 % ako se nit na usponu istanji.', '30–300 %'],
  clawDropFlow: ['Materijal na silasku sa platoa do stopala.', '100 %. Manje ako se na silasku pravi višak.', '30–300 %'],
  blobAccel: ['Ubrzanje glave za skokove između kapi. Skok kreće i staje iz mesta: manje ubrzanje znači sporiji skok i deblju nit. Upisuje se kao M204 pre prvih kapi i vraća na kraju.', '0 = isto kao za zid. 2000–5000 mm/s² za mirnije skokove.', '0–20000 mm/s²'],
  wavePeakZone: ['Deo talasa oko vrha koji se štampa „Brzinom na vrhu". Na vrhu je sloj najdeblji i linija najviše visi.', '15–25 % kad se vrhovi razlivaju. 0 isključuje.', '0–60 %'],
  wavePeakV: ['Brzina u zoni oko vrha talasa.', 'Oko pola brzine zida.', '2–150 mm/s'],
  waveValleyZone: ['Deo talasa oko doline koji se štampa „Brzinom u dolini". U dolini je sloj najtanji.', '10–20 % kad se u dolini linija kida ili ne lepi. 0 isključuje.', '0–60 %'],
  waveValleyV: ['Brzina u zoni oko doline talasa.', 'Oko pola brzine zida.', '2–150 mm/s'],
  maskAmp: ['Kad je uključeno, maska slabi talas (kao do sada). Isključi ako maska treba da menja samo debljinu linije, a talas ostaje svuda isti.', 'Ostavi uključeno, osim kad koristiš samo „Maska menja debljinu linije".'],
  maskLine: ['Maska menja i širinu linije: na beloj je linija uža i brža, na crnoj šira i sporija, pa materijal u sekundi ostaje isti. U providnom filamentu šira linija je tamnija.', '20–40 % za sliku koja se vidi kad lampa svetli. Ne radi sa duplim zidom.', '0–60 %'],
  mask2Type: ['Drugi sloj maske koji se meša sa prvim: npr. šum pomnožen prugama.', 'Bez, dok ti jedna maska nije dovoljna.'],
  mask2Blend: ['Kako se dva sloja mešaju. Množenje: talas ostaje samo gde su oba svetla. Sabiranje i Svetlije: gde je bar jedan svetao. Oduzimanje: drugi sloj buši prvi. Tamnije: manja vrednost. Prosek: sredina.', 'Množenje za „šaru u šari", Svetlije za spajanje dve šare.'],
  mask2Op: ['Koliko drugi sloj utiče. 0 % = samo prvi sloj.', '100 % za pun efekat.', '0–100 %'],
  mask2Scale: ['Veličina mrlja ili ćelija drugog sloja.', 'Uzmi dosta drugačiju od prvog sloja, npr. dvostruko veću.', '4–120 mm'],
  mask2Seed: ['Druga varijanta šuma ili ćelija drugog sloja.', '', '1–99'],
  mask2Count: ['Broj pruga drugog sloja.', '', '1–40'],
  mask2Angle: ['Ugao pruga drugog sloja.', '', '−180 do 180°'],
  seamAngle: ['Ugao na kom spirala počinje, gde se menja zid kod duplog zida i gde su prelazi redova. 0° je desno (+X), 90° pozadi, 270° napred.', '90° da šav bude pozadi. Rebro duplog zida sa razmakom je takođe na ovom uglu.', '0–355°'],
  purgeStart: ['Početak putanje i šav okreću se ka prednjoj ivici ploče, gde Bambu štampači povlače liniju za čišćenje. Prvi prazan hod je najkraći, pa nit ne prelazi preko dna.', 'Uključi ako ti nit sa početka ostaje na dnu. Šav je tada napred, pa ga isključi ako šav hoćeš pozadi.'],
  roofOn: ['Posle zida spirala se nastavlja ka sredini i zatvara vrh. Svaki krug je uvučen za deo širine linije i leži uz prethodni. Talas ili kos rub nastavljaju se u krov i smanjuju ka sredini.', 'Za nagib ispod 20° krov visi u vazduhu: radi za otvore do oko 25 mm, veći se spuštaju. Za veći otvor stavi nagib 30–45° (kupa). Ne radi sa otvorenim šarama ni kad dupli zid ide do vrha.'],
  roofIncline: ['Ugao krova od horizontale. 0° je ravan krov, 45° kupa. Uz veći nagib korak ka unutra postaje manji (sloj / tan nagiba), pa krug bolje leži na prethodnom.', '30–45° za siguran krov. Ispod 20° samo za male otvore.', '0–75°'],
  roofHole: ['Prečnik otvora koji ostaje u sredini krova. 0 zatvara do sredine.', 'Ostavi 10–40 mm za toplotu sijalice, ili 0 za zatvoren vrh.', '0–120 mm'],
  roofSpacing: ['Korak ka sredini po krugu, kao deo širine linije. Manje = krugovi se više preklapaju i bolje drže, ali krov traje duže.', '80–90 %. 70 % ako se krugovi odvajaju.', '40–100 %'],
  roofV: ['Brzina štampe krova.', '15–25 mm/s uz jak ventilator.', '3–120 mm/s'],
  roofMinV: ['Brzina u samoj sredini krova, gde su krugovi mali. Prelaz počinje na 8 mm od sredine.', '5–10 mm/s.', '1–60 mm/s'],
  roofFlow: ['Materijal na krovu u odnosu na običnu liniju. Linija leži uz prethodnu, bez sloja ispod, pa malo više materijala pomaže da se spoje.', '100–110 %.', '50–200 %'],
  roofFan: ['Ventilator dok se štampa krov.', '100 % za PLA.', '0–100 %'],
  roofShoulder: ['Kroz koliko krugova zid postepeno prelazi u krov. 0 = oštar prelom.', '3–6 za zaobljeno rame.', '0–30'],
  roofStitch: ['Linija krova se naizmenično zavlači u prethodni krug za ovoliko, uvek na istim mestima po obimu, pa nastaju zraci koji drže krugove zajedno.', '0,2–0,4 mm. 0 isključuje.', '0–1,5 mm'],
  roofStitchN: ['Koliko puta po krugu linija zalazi u prethodni krug.', '16–32.', '3–120'],
  ovhFlat: ['Gde zid leži jako (flanša, obod), sloj se tanji dok korak ka spolja ne ostane kao na uglu iz „Tanji slojevi na prepustu", sve do 10 % sloja. Linija tada leži uz prethodnu i dobija materijal za traku širine koraka.', 'Za kratke, skoro ravne obode. Linija visi uz prethodnu, pa se donja strana spušta: probaj prvo na malom delu. Ugao od kog tanjenje počinje je „Od nagiba zida" u „Zid i dno".'],
  wavyBase: ['Talas zida kreće već od dna, bez ravnog ulaza. Slojevi dna (osim prvog) pri ivici postaju deblji na vrhu talasa i tanji u dolini, pa gornja površina dna ima oblik prvog kruga zida.', 'Radi uz tanak sloj: sa 0,2 mm i dnom od 1,6 mm staje oko ±0,75 mm. Provera „Talasasto dno" kaže koliko je stalo.'],
  wavyFlat: ['Deo poluprečnika oko sredine koji ostaje ravan. Od te granice talas raste do ivice. Isto važi za gornju površinu punog predmeta.', '50–70 %, da rupa i bajonet ostanu u ravnom delu.', '0–95 %'],
  dwOuter: ['Isti: oba zida imaju istu šaru. Spoljni sa šarom u ravni: spoljni zid talasa napolje i unutra (visina iz „Pomeraj napolje i unutra", pomeraj reda iz „Pomeraj reda"), a u dolini dodiruje unutrašnji. Ravan spoljni ili unutrašnji: talas po visini je samo na jednom zidu.', 'Talas na jednom zidu radi samo uz razmak zidova veći od širine linije. Spoljni sa šarom u ravni je kao mreža preko punog zida.'],
  openWall: ['Zid nije zatvoren krug: po visini ostaje prorez, a slojevi idu napred-nazad od jedne do druge ivice proreza. Nema praznih hodova; na ivici se glava samo podigne za sloj.', 'Za paravan ili abažur sa otvorom. Ivice proreza su jedna linija i lako se odvajaju: uključi kapi na ivicama. Ne radi sa duplim zidom.'],
  slotAngle: ['Ugao sredine proreza. 0° je desno (+X), 90° pozadi, 270° napred.', '90° da prorez bude pozadi, kod kabla.', '0–355°'],
  slotWidth: ['Širina proreza po obimu na najširem delu abažura.', '10–30 mm.', '1–200 mm'],
  slotBlobs: ['Na svakom okretu, na ivici proreza, dizna stane i istisne kap. Kapi se slažu u stub koji ojačava ivicu.', 'Uključi za tanak zid.'],
  slotBlobVol: ['Zapremina kapi na ivici.', '1–2 mm³.', '0,2–10 mm³'],
  solid: ['Umesto vaze štampa se pun predmet: slojevi sa perimetrima i ispunom od dna do vrha, kao iz slajsera. Gornje pune kore mogu da prate talasastu površinu (talasi po krugu iz „Šara", ravna sredina iz „Ravna sredina dna").', 'Za postolja, poklopce i čepove. Šara zida se ne koristi. Rupa iz „Zid i dno" ide kroz ceo predmet. Traži sopstveno dno.'],
  solidPerims: ['Broj linija po obimu svakog sloja.', '2–3.', '1–8'],
  solidInfill: ['Gustina ispune između dna i gornjih kora. Linije su prave, naizmenično pod ±45°.', '10–20 % za lagan predmet, 100 % za pun.', '3–100 %'],
  solidTop: ['Broj punih slojeva na vrhu. Talasasta gornja površina deli se na ove slojeve, pa više kora prima viši talas.', '4–6. 0 = bez kora (otvorena ispuna).', '0–12'],
  solidV: ['Brzina perimetara punog predmeta. Ispuna ide do 1,5× brže, uz limit protoka.', '40–80 mm/s.', '5–300 mm/s'],
  solidSkinV: ['Brzina gornjih kora.', '20–30 mm/s za lepu površinu.', '5–200 mm/s'],
  /* drugi talas i maska */
  wave2On: ['Deo amplitude ide na drugi talas sa drugim brojem talasa po krugu, pa šara postaje bogatija (dva talasa jedan preko drugog). Ukupna visina talasa ostaje ista.', 'Uzmi broj koji nije delilac osnovnog (npr. 18 i 7), da se šara ne ponavlja prečesto.'],
  wave2N: ['Koliko talasa po krugu ima drugi talas.', '3–9 za krupnu šaru preko sitne, ili više od osnovnog za sitnu „teksturu".', '1–60'],
  wave2Mix: ['Koliki deo amplitude ide na drugi talas.', '25–45 %. 50 % je podjednako, 100 % je samo drugi talas.', '0–100 %'],
  maskOn: ['Maska određuje gde je talas pun, a gde slabiji ili ga nema. Sam zid ostaje isti, menja se samo talas po Z.', 'Za organske lampe: ćelije ili šum. Za natpis ili logo: slika (iz „Tekstura").'],
  maskType: ['Šum: nepravilne mrlje. Ćelije: okrugla polja kao saće. Pruge: kose ili uspravne pruge. Prelaz po visini: talas raste od dna ka vrhu. Svetla tačka: talas samo oko jednog mesta. Slika: belo je pun talas, crno najslabiji.', 'Za sliku se u „Tekst i tekstura" pojavi dugme „Učitaj sliku"; ista slika može da bude i tekstura. Dok slika nije učitana, provere to kažu, a talas je pun.'],
  maskScale: ['Veličina mrlja ili ćelija maske, u mm.', '20–40 mm za abažur Ø140.', '4–120 mm'],
  maskSeed: ['Druga varijanta istog šuma ili ćelija.', 'Menjaj dok raspored ne bude lep.', '1–99'],
  maskCount: ['Koliko pruga maske ide oko obima.', '4–12.', '1–40'],
  maskAngle: ['Ugao pruga od uspravnog, ili ugao oko ose gde je svetla tačka.', '0° za uspravne pruge, 20–45° za kose.', '−180 do 180°'],
  maskZ: ['Na kojoj visini je sredina svetle tačke.', 'Obično sredina abažura ili visina sijalice.', '0–250 mm'],
  maskR: ['Koliko je velika svetla tačka (poluprečnik, u mm po zidu).', '20–50 mm.', '3–150 mm'],
  maskLow: ['Koliko talasa ostaje tamo gde je maska crna (0 % = ravan zid).', '0–20 % za jak kontrast, 40–60 % za blag.', '0–95 %'],
  maskInvert: ['Obrne masku: pun talas tamo gde je bila crna.', ''],
  /* pruge debljine */
  stripes: ['Naizmenično uža i šira linija u trakama slojeva. Oblik zida ostaje isti, a u providnom filamentu šira linija je tamnija pri svetlu, pa se vide pruge.', 'Probaj sa „Abažur – pruge debljine". Ne radi uz dupli zid, pravi obris STL-a ni otvorene načine.'],
  stripeW: ['Širina šire linije u prugama (uža je „Širina linije" iz Štampe).', '0,7–0,8 mm sa diznom 0,4 (do 2 × dizna). Šira linija ide sporije, „Brzinom šire linije".', '0,3–1,2 mm'],
  stripeA: ['Koliko slojeva ima traka sa užom linijom.', '3–6.', '1–40'],
  stripeB: ['Koliko slojeva ima traka sa širom linijom.', '3–6.', '1–40'],
  stripeV: ['Brzina dizne za širu liniju (između: srazmerno širini). Široka linija traži više materijala, pa ide sporije.', '25–40 mm/s; protok i dalje ograničava „Protok, najviše".', '5–200 mm/s'],
  stripeSpiral: ['Koliko kosih pruga ide oko obima; 0 su vodoravne trake. Znak menja smer.', '0 za vodoravne, 2–6 za spirale.', '−12 do 12'],
  stripeTrans: ['Koliko slojeva traje prelaz između uže i šire linije.', '0,3–1 sloj za oštre pruge, 2–4 za meke.', '0,05–10 slojeva'],
  stripeAlign: ['Koja strana zida ostaje ravna kad se linija širi: spolja (širenje ide unutra), sredina, ili iznutra (širenje ide napolje).', 'Spolja: glatka spoljna strana i pruge samo pri svetlu. Iznutra: pruge se vide i kao reljef spolja.'],
  /* gornja ivica, STL, dno, dupli zid, prepust */
  rimTop: ['Oblik gornje ivice: ravna, kos rez, sedlo (dva niža i dva viša mesta), talasi, ili iz STL modela. Najviša tačka ostaje na „Visini", a slojevi se u zoni pri vrhu postepeno naginju do tog oblika. Važi za pun zid; otvorena mreža, radijalna mreža i kapi imaju svoj rub.', 'Slojevi na nižoj strani postaju tanji, nikad deblji; zonu prelaza Talas bira sam tako da sloj ostane debeo bar 0,45 sloja. „Iz STL-a" traži presek STL i model čiji vrh nije ravan.'],
  rimTopAmp: ['Koliko je najniže mesto ivice ispod najvišeg, u mm.', 'Do oko pola visine. Veći spust traži višu zonu prelaza (Talas je bira sam).', '0,5–80 mm'],
  rimTopN: ['Koliko talasa ima gornja ivica.', '3–6.', '2–24'],
  rimTopAngle: ['Na kom uglu oko ose je najviše mesto ivice.', 'Okreni tako da kos rez gleda gde treba (npr. ka zidu).', '−180 do 180°'],
  rimTopZone: ['Na kolikoj visini pred vrhom se slojevi naginju do oblika ivice. 0 znači da je Talas bira sam.', 'Ostavi 0; ručno samo ako želiš duži, blaži prelaz.', '0–200 mm'],
  stlMode: ['Najdalja tačka: oblik je spoljna površina oko ose (duboki nabori i udubljenja se gube). Pravi obris: zid ide tačno po obrisu svakog preseka, i kroz duboke nabore, a talas se raspoređuje po dužini obrisa.', 'Pravi obris za modele sa naborima i laticama; ne radi uz dupli zid ni otvorene načine. Dno i prvi sloj prate isti obris. Tekst, tekstura, rebra i uvučen rub se uz pravi obris ne primenjuju (provere to kažu). Na oštrim unutrašnjim uglovima talas po Z je strmiji, pa tu smanji amplitudu ako provera glave upozori.'],
  bottomShape: ['Sopstveno dno prati zid ili je krug malo širi od najšireg dela zida na dnu.', 'Krug kad presek ima šiljke, latice ili nabore, pa dno bolje drži ploču i lakše se odvaja.'],
  bottomMargin: ['Koliko je kružno dno šire od najšireg dela zida na dnu.', '0,5–2 mm.', '0–20 mm'],
  dwSpace: ['Razmak između dva zida. 0 su spojeni zidovi; veći razmak daje dva odvojena zida spojena kosim rebrom na šavu.', '2–4 mm za moare (dva talasa jedan iza drugog); prelaz preko razmaka je kratak most.', '0–12 mm'],
  dwPhase: ['Koliko je talas unutrašnjeg zida pomeren u odnosu na spoljni, u delu talasne dužine. Pri svetlu se dva talasa prepliću u moare. Radi samo kad su zidovi razmaknuti.', '50 % je najjači moare; oko šava oba zida imaju srednji pomeraj, da se rebro lepo slaže.', '0–100 %'],
  ovhThin: ['Gde zid jako leži (prepust), sloj se stanji, pa se ivica po sloju pomera manje i zid bolje drži.', 'Uključi za kupole i tulipane kad prepust prelazi oko 40°.'],
  ovhThinFrom: ['Od kog nagiba zida (od uspravnog) se slojevi tanje. Iznad njega se debljina smanjuje tako da korak napolje po sloju ostane isti.', '30–40°.', '10–70°'],
  ovhThinMin: ['Najtanji sloj, kao deo „Visine sloja".', '50–70 %. Tanji sloj traje duže.', '30–95 %'],
  animBtn: ['Pušta štampu kao film: lampa ili putanja rastu redom kojim ih štampač pravi, a u Putanji glava prati diznu. Brzina je koliko puta brže od stvarnog vremena (iz planera, sa ubrzanjima i kapima).', '×100 za proveru redosleda, ×1000 za ceo abažur. Klizač „Do visine" zaustavlja i premotava; u G-code prikazu ide redom kroz ceo fajl.'],
};

const hEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Ikonica pomoći; title je naziv opcije (za čitač ekrana i naslov u oblačiću).
function infoBtn(key, title) {
  if (!HELP[key]) return '';
  const t = title || HELP_T[key] || key;
  return `<button type="button" class="info" data-help="${hEsc(key)}" data-title="${hEsc(t)}" aria-label="Pomoć: ${hEsc(t)}" aria-expanded="false" aria-controls="tip"></button>`;
}
// zamena oznaka <i data-info="ključ"> u statičnoj stranici
function decorateHelp(root) {
  (root || document).querySelectorAll('i[data-info]').forEach((el) => { el.outerHTML = infoBtn(el.dataset.info, el.dataset.title || null); });
}

const tipEl = document.createElement('div');
tipEl.className = 'tip'; tipEl.id = 'tip'; tipEl.hidden = true;
tipEl.setAttribute('role', 'dialog'); tipEl.setAttribute('aria-labelledby', 'tipT');
tipEl.innerHTML = '<div class="tiphead"><b id="tipT"></b><button type="button" class="tipx" aria-label="Zatvori pomoć">×</button></div><div id="tipB"></div>';
document.body.appendChild(tipEl);
let tipFor = null;

// opseg i podrazumevana vrednost za kontrole iz šeme
function helpRange(key) {
  if (typeof ITEMS === 'undefined' || !window.NP) return '';
  const it = ITEMS.find((x) => x.k === key), d = window.NP.DEFAULTS[key];
  if (!it || d === undefined) return '';
  const num = (v) => String(+Number(v).toFixed(4)).replace('.', ',').replace(/^-/, '−'), u = it.u ? ' ' + it.u : '';
  if (it.min != null) return `Od ${num(it.min)} do ${num(it.max)}${u} · podrazumevano ${num(d)}${u}`;
  if (it.type === 'check') return `Podrazumevano ${d ? 'uključeno' : 'isključeno'}`;
  if (it.opts) { const o = it.opts.find((x) => x[0] === d); return o ? `Podrazumevano: ${o[1]}` : ''; }
  return '';
}
function showHelp(btn) {
  const key = btn.dataset.help, h = HELP[key];
  if (!h) return;
  if (tipFor) tipFor.setAttribute('aria-expanded', 'false');
  tipFor = btn;
  btn.setAttribute('aria-expanded', 'true');
  document.getElementById('tipT').textContent = btn.dataset.title || HELP_T[key] || key;
  const rg = helpRange(key);
  document.getElementById('tipB').innerHTML = `<p><b>Šta radi.</b> ${hEsc(h[0])}</p>` + (h[1] ? `<p><b>Kako podesiti.</b> ${hEsc(h[1])}</p>` : '') + (rg ? `<p class="mini">${hEsc(rg)}</p>` : '');
  // u otvorenom <dialog> ostatak stranice nije dostupan, pa oblačić ide u sam prozor
  const host = document.querySelector('dialog[open]') || document.body;
  if (tipEl.parentElement !== host) host.appendChild(tipEl);
  tipEl.hidden = false;
  placeTip();
}
function placeTip() {
  if (!tipFor || tipEl.hidden) return;
  const r = tipFor.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight;
  tipEl.style.maxWidth = Math.min(340, vw - 16) + 'px';
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = Math.min(Math.max(8, r.left - 12), vw - w - 8), y = r.bottom + 6;
  if (y + h > vh - 8 && r.top - h - 6 > 8) y = r.top - h - 6;
  tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
}
function hideHelp(focusBack) {
  if (tipEl.hidden) return;
  tipEl.hidden = true;
  if (tipFor) { tipFor.setAttribute('aria-expanded', 'false'); if (focusBack) tipFor.focus(); }
  tipFor = null;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button.info');
  if (b) { e.preventDefault(); e.stopPropagation(); if (tipFor === b && !tipEl.hidden) hideHelp(); else showHelp(b); return; }
  if (e.target.closest && e.target.closest('.tipx')) { hideHelp(true); return; }
  if (!tipEl.hidden && !tipEl.contains(e.target)) hideHelp();
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !tipEl.hidden) { e.stopPropagation(); e.preventDefault(); hideHelp(true); } }, true);
// pri pomeranju stranice ili panela oblačić prati ikonicu; zatvara se tek kad ikonica izađe iz vidnog polja
function followTip(e) {
  if (tipEl.hidden || !tipFor || (e && e.target instanceof Node && tipEl.contains(e.target))) return;
  const r = tipFor.getBoundingClientRect();
  if (!tipFor.isConnected || r.bottom < 0 || r.top > window.innerHeight || (!r.width && !r.height)) { hideHelp(); return; }
  placeTip();
}
document.addEventListener('scroll', followTip, true);
window.addEventListener('resize', () => followTip());
decorateHelp();
