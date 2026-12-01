# Talas

Web alat za **non-planar** vaze i abažure u vase modu, pravljen za **Bambu Lab P2S**. Slojevi zida idu talasasto po Z osi, pa dobijaš efekat koji običan slajser ne pravi.

**Alat:** https://luka5715.github.io/Talas-3D/ (može da se instalira kao aplikacija i radi bez interneta)

> ⚠️ **Eksperimentalno.** Export u `.gcode.3mf` je za sada proveravan samo na test-fajlovima, ne na stvarnoj štampi. Pre štampe uvek pregledaj fajl u alatu i u Bambu Studiju, i prvi put budi pored štampača. Alat koristiš na sopstvenu odgovornost (vidi [LICENSE](LICENSE)).

## Šta ume

**Raspored**
- **Vodič** (prvi u traci, otvara se sam pri prvom dolasku): pet koraka od polaznog dizajna do štampe — Dizajn → Oblik → Šara → Zid i dno → Štampa. U svakom koraku su samo glavne opcije, uz **Nazad / Dalje**; „Sve opcije" vodi u pun radni prostor. Vodič koristi iste kontrole kao radni prostori, pa se ništa ne podešava dvaput.
- Levo **radni prostori**: Oblik, Šara, Lampa, Filament, Štampa, Projekat. Desno su samo podešavanja izabranog, umesto jedne duge kolone.
- **Šara se bira karticom sa sličicom** (12 šara), uz opis izabrane u jednoj rečenici; kalibracija amplitude je posebno dugme ispod.
- **Grupe sa podnaslovom**: svaka sekcija je podeljena u grupe (npr. Dno · Otvor za grlo · Zid · Prepust); vide se glavne opcije, a ostale su iza „Još N opcija" te grupe. Grupe koje ne važe za izabranu šaru se ne prikazuju.
- Sekcija **Non-planar** je u grupama koje se otvaraju klikom na naslov; naslov nosi oznaku „uključeno" kad je opcija aktivna, a grupa izabrane šare se otvara sama. Iz „Zid i dno" i ispod kartica šare vode **prečice** do odgovarajuće grupe.
- **Pretraga podešavanja i radnji** (Ctrl+K ili /): npr. „ubrzanje", „bajonet" ili „sačuvaj projekat", i bez kvačica. Otvori pravi radni prostor i sekciju, istakne polje i stavi kursor u njega.
- **Osnovno / Sve**: „Sve" otvara sporedne opcije u svim grupama odjednom (glava, ubrzanja, jerk, pojedinačne vrednosti hlađenja, ručno naleganje); u „Osnovno" svaka grupa ima svoje „Još N opcija"
- **Iznad modela tri prikaza: Izgled · Putanja · G-code.** Početni je **Izgled**: lampa sa svetlom iznutra, uz izbor **Ugašena / Upaljena** (boje, postolje i PNG slika su iza dugmeta pored). **Putanja** je tehnički prikaz po visini, nagibu, brzini ili debljini sloja, sa glavom iznad rizičnog mesta. **G-code** je ceo fajl posle pregleda štampe.
- **Gornja traka**: stanje provera (klik vodi na listu), preseti, undo/redo i **Pregled štampe**; kad je fajl spreman, isto dugme postaje **Preuzmi .gcode.3mf**. Glavna akcija je u boji interfejsa, a crvena znači samo grešku.
- Ispod modela samo **vreme, masa i mere (Ø × visina)**; krugovi spirale, najveći nagib i vrh–dolina su na vrhu kartice Provere
- Ispod 3D pregleda **kartice**: Provere, Zid izbliza, Presek sklopa, Vreme (i Poređenje kad ga uključiš)
- **Galerija preseta** u radnom prostoru Projekat: mala slika lampe iz istog ugla (presek, rebra, talas po Z), naziv i mere, npr. Ø 164 × 160 mm; tvoji preseti su na vrhu i mogu da se obrišu. Isti spisak je u meniju gore i u pretrazi.
- Prozori (pregled za odluku, potvrde, fotografije) su modalni `<dialog>`, iznad panela i navigacije i na telefonu
- **Telefon i tablet**: radni prostori su dole, podešavanja se izvlače kao list, a 3D se smanji iznad lista da se promena vidi odmah. Položeno, list je sa desne strane. Kad je pregled štampe gotov, list se zatvara i pregled dolazi na ekran, da dodir ne pogodi pogrešno dugme.
- Pamti poslednji radni prostor, karticu i režim

**Oblik**
- Jednostavan profil (prečnik dole i gore, ispupčenje) ili **kriva** sa tačkama koje povlačiš mišem ili prstom
- Presek: krug, poligon, cvet (sa uvrtanjem) ili **STL**: učitaš postojeći model, a alat uzme **najdalju tačku po uglu** ili **pravi obris** svakog preseka: zid tada ide i kroz duboke i podsečene nabore, talas se raspoređuje po dužini obrisa, a dno i prvi sloj (prsten, uzorak) prate isti obris. Početak obrisa na svakom nivou prati nivo ispod, pa rade i uvrnuti modeli. Tekst, tekstura, rebra i uvučen rub se uz pravi obris ne primenjuju, i provere to kažu.
- **Presek po visini**: dole, u sredini i na vrhu različit oblik (krug, oval, poligon, latice, sa zaokretom), koji se glatko pretapa; pogled odozgo sa pravim merama
- **Rebra**: velika (npr. 6 širokih nabora) i fina (npr. 60 linija) zajedno, meka, sa oštrim žlebom ili trouglasta, sa uvrtanjem. Rebra menjaju sam oblik zida (presek, dno, 3MF), a talas po Z ostaje odvojen.
- **Dubina po visini**: kriva koju crtaš za velika rebra, fina rebra i, posebno, amplitudu talasa po Z (npr. nabori najizraženiji malo iznad sredine, fine linije blede ka vrhu)
- **Gornji rub**: prati talas, ravan ili blago uvučen; pogled odozgo i stvarna mera slobodnog otvora (najveći krug na osi koji prolazi), uz poređenje sa sijalicom
- **Oblik gornje ivice**: ravna, **kos rez**, **sedlo**, **talasi** ili **iz STL modela**. Najviša tačka ostaje na zadatoj visini, a slojevi se u zoni pri vrhu postepeno naginju; zonu Talas bira sam tako da sloj na nižoj strani ostane bar 0,45 sloja (nikad deblji od sloja)

**Šare po Z osi**
- Paralelni talasi, twist, riblja kost, **mreža (dijamanti)**, **organski šum**, trake
- Talas sinus, trougao ili trapez; ulaz talasa se sam produži ako je prekratak, pa dolina nikad ne zaroni u dno
- **Kalibracija amplitude**: prsten sa trakama sve veće amplitude. Posle štampe izabereš poslednju čistu traku i alat upiše stvarnu granicu za tvoju glavu.
- **Drugi talas**: deo amplitude ide na talas sa drugim brojem po krugu (npr. 18 i 7), ukupna visina ostaje ista
- **Maska talasa**: šum, ćelije, pruge, prelaz po visini, svetla tačka ili slika; belo je pun talas, crno zadat najslabiji deo. Ne deluje na kalibraciju amplitude.
- **Pruge debljine**: naizmenično uža i šira linija u trakama slojeva ili u spiralnim trakama, sa prelazom i posebnom brzinom šire linije; spolja, po sredini ili iznutra ravno. U providnom filamentu se pri svetlu vide pruge, a oblik ostaje isti.

**Otvorena mreža i kapi**
- Zid sa rupama: svaki red dodiruje prethodni samo u čvorovima, a između ide kroz vazduh. Po krugu ide broj okaca + ½ talasa, pa se redovi sami smenjuju: doline reda sedaju na vrhove prethodnog.
- Linija vrhova raste po krugu za dodir + 2A, a red je `z = vrhovi prethodnog reda + dodir + A·(1 + talas)`, pa je dodir u čvoru uvek tačan, i dok se okca otvaraju (ulaz talasa) i dok se zatvaraju (ravan rub)
- Podešavanja: visina reda, dodir u čvoru, debljina niti, brzina niti, pun zid pri dnu; trougao daje prave niti (cik-cak), sinus zaobljena okca
- Protok niti se računa iz preseka niti i 3D dužine, a ne iz debljine sloja; nit ide zadatom brzinom duž putanje, pun zid pri dnu i rubu brzinom zida; ventilator 100 %
- **Kapi**: u svakom čvoru istiskivanje u mestu (`G1 E… F…`, 4 mm³/s), tanja nit između kapi; vreme kapi je u raspodeli vremena
- Provere: okca, dodir prema debljini niti, dužina niti od čvora do vrha, nagib niti; sudar dizne sa nitima proverava „Sudar glave"
- Izgled prikazuje niti kao cevčice i kapi kao kuglice; galerija i pregled za odluku isto
- Preseti: **Probni prsten – mreža**, **Probni prsten – kapi** (Ø80 × 30 mm, prvo njih) i **Abažur – otvorena mreža** sa bajonetom
- **Redovi od više slojeva**: prvi sloj reda ide kroz vazduh i sedne u čvoru, ostali leže na njemu (traka umesto niti). Po krugu ide okaca + 1/(2L) talasa, pa se posle L krugova talas sam okrene, a spirala nema skok. Prvi sloj cilja visinu iznad linije vrhova prethodnog reda, pa svi redovi imaju istu visinu talasa i kad je ulaz talasa kratak.
- **Nadvišenje vrha** (nit se ugne dok se hladi; sledeći red se meri od zamišljenog vrha) i **toranj** sa četiri dela: 0, ⅓, ⅔ i puno nadvišenje
- **Spora zona** (zadati deo niti: pola oko čvorova, pola oko vrhova), **više materijala u čvoru**, poseban ventilator za mrežu

**Radijalna mreža i ljuske**
- Slojevi su ravni, a linija ide napolje i unutra (ili samo napolje); susedni slojevi idu na suprotne strane i seku se u čvorovima, a između premošćavaju
- Sa više slojeva u redu to su **ljuske**, ravne ili zaobljene; prelaz između redova ide zajedno sa pomerajem talasa, bez skoka
- Provera: da li se slojevi stvarno razdvoje (pomeraj prema širini linije) i koliki je most između čvorova; provera ploče računa i pomeraj napolje

**Kapi u stubovima**
- Pun zid pri dnu, pa stubovi kapi: dizna stoji i polako se diže dok istiskuje kap, zatim brzo skoči do sledećeg stuba. Protok je **stalan** i tokom skoka (zapremina skoka = protok × stvarno vreme poteza iz planera), pa pritisak u dizni ne skače i između kapi ostane tanka nit.
- Raspored: pravo, nagnuto, cik-cak, talasasto, **dijamanti** i **kapljice** (susedni stubovi se u čvoru preklope, a dizna nikad ne silazi u susednu kap)
- Prva kap svakog stuba počinje tik iznad zida i veća je za visinu do svog reda (zid se penje za sloj po krugu, a kapi za uspon kapi), pa svi stubovi imaju isti oslonac
- Vrhovi svih stubova se izravnaju (poslednja kap je manja), a ravne linije na vrhu kreću od poslednjeg stuba; pun zid pri dnu se sam skrati da stanu bar jedan red kapi i linije
- U G-kodu je kap uspravan pokret `G1 X Y Z E F` (isti X i Y); simulacija i provera glave ga vide kao istiskivanje
- Preseti: **Probni prsten – kapi u stubovima** i **Abažur – kapi, dijamanti**

**Non-planar (v4.2, sve isključeno dok ne uključiš)**

Sve ovo je u sekciji **Non-planar** u radnom prostoru Šara. Stari dizajni daju isti G-kod kao pre. Ništa odavde nije probano na štampaču: kreni od malog prstena.

- **Novi načini** (dugmad na vrhu sekcije): Kovrdže, Pruge sa ravnom osnovom, Trake u ravni, Ljuske – dijamanti, Mreža sa kandžama, Zatvoren vrh, Otvoren zid
- **Kovrdže**: slojevi su ravni, a linija pravi petlje u ravni sloja (širina, korak, pomeraj po sloju, ka spolja ili unutra)
- **Pruge sa ravnom osnovom**: pruga od N slojeva počinje ravno, u poslednjim slojevima talas raste samo naviše, a sledeća pruga leži na vrhovima i premošćava doline; provera kaže koliko slojeva rasta treba da sloj na vrhu talasa ne bude predebeo
- **Radijalna mreža**: pomeraj reda u % (mreža, koso tkanje ili rebra), raspored ljuski (dijagonale, cik-cak, dijamanti), ravni krugovi između redova, dolina uvučena u zid, uvrtanje ćelija (pravo ili cik-cak), nasumičan pomeraj, lutanje šare, ispupčenje reda i **tkanje po maski** (bela = mreža, crna = rebra)
- **Oblici talasa**: testera, kvadrat i asimetričan talas (uz sinus, trougao i trapez)
- **Mreža sa kandžama**: red ima ravno stopalo na čvoru, luk, plato na vrhu i silazak, sa svojim protokom na luku i silasku
- **Spore zone** na vrhu i u dolini običnog talasa; **ubrzanje skoka** kod kapi (M204)
- **Maska**: drugi sloj sa mešanjem (množenje, sabiranje, oduzimanje, svetlije, tamnije, prosek) i maska koja menja **debljinu linije i brzinu** (materijal u sekundi ostaje isti)
- **Ugao šava** i **start od linije za čišćenje** (šav ka prednjoj ivici ploče)
- **Zatvoren vrh**: spirala se posle zida nastavlja ka sredini (nagib, razmak linija, otvor u sredini, rame, šavovi, svoja brzina, protok i ventilator); talas ili kos rub se nastavljaju u krov
- **Rame na prepustu**: gde zid leži gotovo ravno, krug se pomera ka spolja uz mali uspon, a linija dobija materijal za traku širine koraka
- **Talasasto dno**: talas kreće već od dna; slojevi dna pri ivici su deblji na vrhu talasa i tanji u dolini (G-kod dna tada nosi Z)
- **Dupli zid sa različitim zidovima**: spoljni sa šarom u ravni, ili talas samo na jednom zidu
- **Otvoren zid**: prorez po visini, slojevi idu napred-nazad bez praznih hodova, kapi na ivicama proreza
- **Pun predmet**: slojevi sa perimetrima i ispunom od dna do vrha, pune kore, a gornja površina može biti talasasta

**Reljef**
- **Tekst na zidu** (npr. ime za porudžbinu), izdignut ili utisnut, sa zamućenim ivicama da slojevi ne preskaču
- **Tekstura iz slike**: svetlo na slici ide napolje, tamno unutra

**Zid i dno**
- Dno iz šablona (Bambu Studio), **sopstveno dno** bilo kog preseka sa rupom ili **bajonetom za E27 grlo**, ili bez dna
- **Zazor rupe** i **probni prstenovi** (−0,2 / 0 / +0,2 / +0,4 mm): mali diskovi sa istom rupom, svaki u svom fajlu
- **Dupli zid** ceo ili samo u donjoj zoni, uz spoj sa grlom; prelaz na jedan zid bez tankih mesta. Dugme **Uporedi** pokaže vreme i grame za jedan zid, zonu i ceo dupli zid.
- **Dupli zid sa razmakom**: dva odvojena zida spojena kosim rebrom na šavu, uz **pomeren talas unutrašnjeg zida** (moare pri svetlu, samo kad su zidovi razmaknuti); oko šava oba zida imaju srednji pomeraj, pa se rebro lepo slaže
- **Kružno dno**: krug malo širi od najšireg dela zida, kad presek ima šiljke, latice ili nabore; prelaz na postolje i poređenje verzija mere taj krug
- **Tanji slojevi na prepustu**: iznad zadatog nagiba sloj se tanji tako da korak napolje po sloju ostane isti (do zadatog minimuma)
- **Uzorak**: isečak od 10–40 mm sa izabrane visine, iste krivine, dubine talasa i broja zidova, za probu boje i svetla pre štampe od više sati

**Šablon iz Bambu Studija**
- Čita se **filament koji se stvarno štampa** (npr. filament 2 na ploči), ne prvi u listi: protok, gustina, temperature i hlađenje, i prikazuju se pored exporta
- Šablon koji nije spiral vase: biraš **do kog sloja zadržavaš dno** ili „samo start i kraj"; slaganje zida na ceo predmet samo ako ga izričito izabereš. Zadržani deo se vidi u drugoj boji, uz poruku „Zadržavaš 7 slojeva šablona do 1.64 mm".
- **Veliki fajlovi** (proveravano na 120 MB G-koda, 5,2 miliona linija) se čitaju, sklapaju i simuliraju u pozadini, sa napretkom i dugmetom **Otkaži**; 3D pregled je proređen, a provere i export rade nad svim linijama
- Kraj šablona: Z se pomera i u lučnim komandama (G2/G3, spiralno podizanje glave), brisanje dizne iz šablona se izbacuje

**Hlađenje**
- Kao u Bambu profilu: ventilator ugašen u prvih slojevima, zatim između najmanje i najveće brzine prema vremenu sloja, jači na prepustu; temperatura dizne i ploče posle prvog sloja
- **Najkraće vreme sloja**: kratki slojevi se usporavaju (ne ispod najmanje brzine), pa se vreme i kvalitet slažu sa slajserom
- Pomoćni ventilatori i hlađenje komore po sloju, prepisani iz šablona; raspored ventilatora po slojevima u panelu i u pregledu

**Provere**
- **Model glave**: konus dizne, blok i ventilator; najrizičnije mesto se vidi u 3D, sa glavom iznad
- Cela glava se proverava i u **praznim hodovima**: dolazak, prelaz sa dna na zid i parkiranje na kraju
- Nagib, Z brzina i protok (alat sam usporava gde treba), debljina sloja, nagib zida, ploča, skok reljefa
- **Procena vremena** kao u firmveru: ubrzanje, posebno ubrzanje po Z i jerk po osama

**Pregled i export**
- **Pregled celog G-koda pre preuzimanja**: start, dno, zid i kraj sa svim praznim hodovima. Crveno je svaki pokret koji prolazi kroz odštampano ili ide iznad maksimalne visine.
- Export u `.gcode.3mf` sa novim MD5, vremenom, težinom i sličicom za ekran štampača
- **Serija porudžbina**: lista imena ili CSV; svaka stavka prolazi iste provere i simulaciju kao pojedinačni export, u `.zip` idu samo one koje prođu, a za ostale dobijaš razlog i visinu
- **Oblik za Bambu Studio** (`.3mf` sa geometrijom), za proveru proporcija; kod STL-a alat upozori koliko modela se gubi (štampa se samo spoljni obris) i može da prikaže original preko putanje
- **Render sa svetlom iznutra** i PNG slika za oglase, pre nego što išta odštampaš
- **Animacija štampe** (dugme ▶ pored klizača): lampa ili putanja rastu redom kojim ih štampač pravi, po vremenu iz planera (×30 do ×3000); u Putanji glava prati diznu, a u G-code prikazu animacija ide kroz ceo fajl
- Preseti, undo/redo, pamćenje podešavanja; računanje u Web Workeru da klizači ne seckaju
- **Pomoć uz svaku opciju**: ikonica „i" pored naziva kaže šta opcija radi i kako se podešava, uz opseg i podrazumevanu vrednost

**Sklop, spoj i sijalica**
- **Presek sklopa** ispod 3D pregleda: abažur, postolje iz STL-a, grlo E27 i sijalica, pod bilo kojim uglom (kroz zarez ili između zareza), uz uvećanje spoja
- Mere spoja iz STL-a postolja: gde abažur naleže, radijalni zazor u ploči dna, razmak ispod zubaca, da li zupci prolaze kroz zareze, koliko materijala ostaje oko rupe
- **Zaključan spoj**: sačuvaš ga pod imenom (npr. „LAMBA E27 – postolje A") i označiš kad je proveren na štampi; posle toga menjaš širinu, visinu i talase, a rupa, zarezi, zazor i dno ostaju isti, i kroz presete
- **Zamena sijalice** (A60, A67, ST64, G80, G95, G125 ili tvoje mere): prolazi li kroz gornji otvor, gde je prolaz najuži i koliko je sijalica udaljena od zida
- **Prelaz abažur – postolje**: u istoj liniji, abažur preko postolja ili vidljiv obod postolja (npr. tanak bakarni obod odozgo); Talas izmeri obod iz STL-a postolja i jednim dugmetom podesi prečnik dna abažura
- **Pregled za odluku**: cela lampa spreda, sa boka, odozgo i iz ugla sedeće osobe, upaljeno ili ugašeno, ili **samo silueta**; sa tvojim postoljem ili probnim postoljem dok STL nije učitan, i jedan PNG sa sve četiri slike i merama

**Filament i rolne**
- **Katalog za P2S i diznu 0,4**: svi zvanični profili iz Bambu Studija (Bambu Lab i Generic) i preporuke proizvođača AzureFilm, sa filterima za proizvođača i materijal (npr. „ASA" prikazuje ASA proizvode svih proizvođača)
- Uz svaku stavku piše poreklo: **Zvanični P2S profil**, **Preporuka proizvođača** (AzureFilm ne objavljuje P2S profile: temperature su sa stranice proizvoda, a protok, gustina i hlađenje iz Bambu Generic profila istog materijala) ili **Moj profil**
- **Moje rolne**: „Sačuvaj filament iz ovog .gcode.3mf" pravi rolnu iz aktivnog filamenta u tvom fajlu (profil, štampač i dizna, temperature, ploča, protok, gustina, hlađenje, boja); rolne iz kataloga dobijaju tvoj naziv i boju; AMS slot kao podsetnik za mapiranje pri slanju
- **Uvoz profila iz Bambu Studija** (.json ili .zip): nasleđivanje se razreši iz zvaničnog P2S profila ili iz osnovnog profila izabranog u istom uvozu; ako osnovni fali, Talas kaže koji
- „Koristi za ovaj model" prenosi protok, gustinu, hlađenje i temperaturu od drugog sloja. Start i zagrevanje dolaze iz šablona, pa Talas odmah pokaže ako šablon nije isečen za isti materijal, dizna ili ploču, nudi šablon za tu rolnu ili filament iz šablona, i pita još jednom pre svakog izvoza za štampač: pojedinačnog fajla, serije imena i probnih prstenova (podrazumevan izbor je „Odustani")
- Projekat (.talas) nosi svoju rolnu, pa je drugi uređaj dobija sa projektom

**Projekat i verzije**
- Projektni fajl **`.talas`**: parametri, izvorni STL i slika, izračunat reljef teksta i teksture (isti na svakom uređaju), postolje, šablon sa profilom filamenta, verzija Talasa i **zapisnik štampe** sa stvarnim vremenom, napomenom i fotografijom
- Verzije (V01, V02…), **odobrenje za kupce** i provera da li otvoren projekat i dalje daje istu putanju kao odobrena verzija
- **Poređenje sa drugom verzijom**: tabela razlika (visina, gornji otvor, najširi deo, amplituda, šara, presek, rebra, gornji rub i oblik ivice, zid, pruge, maska, kapi, oblik dna, spoj, vreme, masa) i boje u 3D samo na delovima koji su se promenili

**Odluke pre štampe**
- **Šta mi troši vreme**: dno, zid punom brzinom, hlađenje, ograničenja po Z i protoku; zatim koliko bi donela jedna promena (brzina, sloj, protok, zidovi)
- **Upozorenje sa mestom i ispravkom**: klik vodi na tačno mesto u 3D sa glavom iznad, a „Probaj" privremeno primeni ispravku i pokaže efekat; izabereš „Zadrži" ili „Vrati original"
- **Biblioteka uzoraka**: fotografije sa ugašenom i upaljenom sijalicom, filament, zidovi i sijalica; poređenje dva uzorka jedan pored drugog, izvoz i uvoz
- **Trošak lampe u RSD**: filament abažura i postolja, štampač, delovi i rad, po komadu i za seriju, i razlika između jednog i dva zida u dinarima

## Kako se koristi

1. U Bambu Studiju iseci model sa filamentom koji ćeš stvarno koristiti, pa **File → Export → Export plate sliced file**. Za sopstveno dno ili bez dna dovoljan je bilo koji predmet, jer se iz njega uzimaju samo start i kraj; za dno iz šablona uključi **Spiral vase** ili posle učitavanja izaberi do kog sloja ga zadržavaš.
2. Otvori alat, izaberi preset ili podesi oblik i šaru.
3. U radnom prostoru **Štampa** prevuci `.gcode.3mf` u panel **Šablon i export**. Alat čita limite štampača, aktivni filament i hlađenje iz fajla.
4. Odštampaj preset **Kalibracija amplitude** i u panelu **Štampač i glava** izaberi poslednju čistu traku (radni prostor Štampa). Može i ručno: izmeri šublerom koliko dizna viri ispod bloka i ventilatora.
5. **Pregled štampe**: proveri crvene pokrete i upozorenja, pa **Preuzmi .gcode.3mf**. Otvori ga i u Bambu Studiju pre slanja na štampač.

Šabloni, STL-ovi i slike se obrađuju samo u pregledaču; ništa se ne šalje na server.

## Razvoj

Ceo alat je jedan statičan `index.html`, bez servera i bez zavisnosti.

```
src/core.js         generator, šare, mreže i kapi, dno, reljef, STL (i pravi obris), provere, planer, G-code, simulacija, .gcode.3mf (ZIP, MD5, CRC32)
src/ui/help.js      pomoć uz svaku opciju (ikonica „i" i oblačić)
src/ui/base.js      stanje, preseti, kontrole, undo
src/ui/compute.js   Web Worker, maska teksta, tekstura, pokazatelji, provere
src/ui/view.js      WebGL: putanja, render sa svetlom, ceo G-code, glava
src/ui/tplw.js      drugi Web Worker: šablon, ceo export, simulacija i serija van glavne niti
src/ui/tools.js     šablon, editor krive, STL, kalibracija, pregled i export, serija, uzorak, PWA
src/ui/filament.js  filament i rolne: moje rolne, katalog, uvoz Bambu profila, slaganje sa šablonom
src/ui/shape.js     silueta: presek po visini, krive dubine, gornji rub, prelaz na postolje
src/ui/review.js    pregled za odluku: četiri ugla, svetlo, silueta, postolje u 3D
src/ui/gallery.js   galerija preseta: slika lampe, naziv i mere; isti spisak za meni i pretragu
src/ui/layout.js    raspored: radni prostori, kartice ispod pregleda, stanje provera, pretraga (Ctrl+K), osnovno/sve, telefon
src/ui/studio.js    sklop i spoj, sijalica, projekat i verzije, poređenje, vreme, biblioteka uzoraka, ispravke, trošak
src/index.src.html  stranica i stilovi
src/catalog.json    katalog filamenata (pravi ga tools/build_catalog.js)
build.py            spaja src/ u index.html
sw.js, manifest.webmanifest, icons/   instalacija i rad bez interneta
test/               šabloni za testove i testovi jezgra
```

`test/p2s_fixture.gcode.3mf` je napravljen iz pravog Bambu Studio 02.09 fajla za P2S (`test/make_p2s_fixture.py`): zaglavlje, CONFIG_BLOCK, start, kraj i uvodi slojeva su originalni, a geometrija modela je zamenjena sintetičkim dnom i zidom.

```bash
python3 build.py
python3 test/make_fixture.py test/out/fixture.gcode.3mf
node test/test_core.js test/out/fixture.gcode.3mf test/out
node test/test_v2.js   test/out/fixture.gcode.3mf test/out
node test/test_v3.js   test/p2s_fixture.gcode.3mf test/out   # treći argument: pun .gcode.3mf za test brzine
node test/test_studio.js test/out
node test/test_silhouette.js test/out
node test/test_filament.js test/p2s_fixture.gcode.3mf   # drugi argument: BambuStudio/resources/profiles/BBL/filament
node test/test_mesh.js
python3 test/make_hooked.py test/out/hooked.stl            # STL sa podsečenim zarezima za pravi obris
python3 test/make_hooked.py test/out/hooked_twist.stl 60   # isti presek, uvrnut 60° po visini
node test/test_v4.js test/p2s_fixture.gcode.3mf test/out/hooked.stl test/out/hooked_twist.stl
node test/test_v42.js test/p2s_fixture.gcode.3mf          # sekcija Non-planar
```

Katalog filamenata se pravi iz profila Bambu Studija (repozitorijum bambulab/BambuStudio, fascikla `resources/profiles/BBL/filament`) i iz `tools/azurefilm.json` (preporuke sa azurefilm.com, uz datum provere):

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/bambulab/BambuStudio
git -C BambuStudio sparse-checkout set resources/profiles/BBL/filament
node tools/build_catalog.js BambuStudio/resources/profiles/BBL/filament "<commit> (<datum>)"
```

Uzimaju se profili kompatibilni sa „Bambu Lab P2S 0.4 nozzle", sa vrednostima za „Direct Drive Standard" (obična dizna; High Flow varijante imaju veći protok).

`index.html?ws=all` prikazuje sve radne prostore, napredna podešavanja i kartice odjednom, kao jednu dugu stranicu; to koriste automatski UI testovi.

Posle izmene u `src/` pokreni `python3 build.py` i commituj i `index.html`, jer njega servira GitHub Pages. Kad menjaš `index.html`, povećaj i `CACHE` u `sw.js` da bi instalirane kopije preuzele novu verziju.

## Licenca

MIT, vidi [LICENSE](LICENSE).
