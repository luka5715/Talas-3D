# Talas

Web alat za **non-planar** vaze i abažure u vase modu, pravljen za **Bambu Lab P2S**. Slojevi zida idu talasasto po Z osi, pa dobijaš efekat koji običan slajser ne pravi.

**Alat:** https://luka5715.github.io/Talas-3D/ (može da se instalira kao aplikacija i radi bez interneta)

> ⚠️ **Eksperimentalno.** Export u `.gcode.3mf` je za sada proveravan samo na test-fajlovima, ne na stvarnoj štampi. Pre štampe uvek pregledaj fajl u alatu i u Bambu Studiju, i prvi put budi pored štampača. Alat koristiš na sopstvenu odgovornost (vidi [LICENSE](LICENSE)).

## Šta ume

**Oblik**
- Jednostavan profil (prečnik dole i gore, ispupčenje) ili **kriva** sa tačkama koje povlačiš mišem ili prstom
- Presek: krug, poligon, cvet (sa uvrtanjem) ili **STL**: učitaš postojeći model, alat izvuče spoljnu površinu oko vertikalne ose

**Šare po Z osi**
- Paralelni talasi, twist, riblja kost, **mreža (dijamanti)**, **organski šum**, trake
- Talas sinus, trougao ili trapez; ulaz talasa se sam produži ako je prekratak, pa dolina nikad ne zaroni u dno
- **Kalibracija amplitude**: prsten sa trakama sve veće amplitude. Posle štampe izabereš poslednju čistu traku i alat upiše stvarnu granicu za tvoju glavu.

**Reljef**
- **Tekst na zidu** (npr. ime za porudžbinu), izdignut ili utisnut, sa zamućenim ivicama da slojevi ne preskaču
- **Tekstura iz slike**: svetlo na slici ide napolje, tamno unutra

**Zid i dno**
- Dno iz šablona (Bambu Studio), **sopstveno dno** bilo kog preseka sa rupom ili **bajonetom za E27 grlo**, ili bez dna
- **Zazor rupe** i **probni prstenovi** (−0,2 / 0 / +0,2 / +0,4 mm): mali diskovi sa istom rupom, svaki u svom fajlu
- **Dupli zid** ceo ili samo u donjoj zoni, uz spoj sa grlom; prelaz na jedan zid bez tankih mesta. Dugme **Uporedi** pokaže vreme i grame za jedan zid, zonu i ceo dupli zid.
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
- Preseti, undo/redo, pamćenje podešavanja; računanje u Web Workeru da klizači ne seckaju

## Kako se koristi

1. U Bambu Studiju iseci model sa filamentom koji ćeš stvarno koristiti, pa **File → Export → Export plate sliced file**. Za sopstveno dno ili bez dna dovoljan je bilo koji predmet, jer se iz njega uzimaju samo start i kraj; za dno iz šablona uključi **Spiral vase** ili posle učitavanja izaberi do kog sloja ga zadržavaš.
2. Otvori alat, izaberi preset ili podesi oblik i šaru.
3. Prevuci `.gcode.3mf` u panel **Šablon i export**. Alat čita limite štampača, aktivni filament i hlađenje iz fajla.
4. Odštampaj preset **Kalibracija amplitude** i u panelu **Štampač i glava** izaberi poslednju čistu traku. Može i ručno: izmeri šublerom koliko dizna viri ispod bloka i ventilatora.
5. **Pregledaj i preuzmi**: proveri crvene pokrete i upozorenja, pa preuzmi `.gcode.3mf`. Otvori ga i u Bambu Studiju pre slanja na štampač.

Šabloni, STL-ovi i slike se obrađuju samo u pregledaču; ništa se ne šalje na server.

## Razvoj

Ceo alat je jedan statičan `index.html`, bez servera i bez zavisnosti.

```
src/core.js         generator, šare, dno, reljef, STL, provere, planer, G-code, simulacija, .gcode.3mf (ZIP, MD5, CRC32)
src/ui/base.js      stanje, preseti, kontrole, undo
src/ui/compute.js   Web Worker, maska teksta, tekstura, pokazatelji, provere
src/ui/view.js      WebGL: putanja, render sa svetlom, ceo G-code, glava
src/ui/tplw.js      drugi Web Worker: šablon, ceo export, simulacija i serija van glavne niti
src/ui/tools.js     šablon, editor krive, STL, kalibracija, pregled i export, serija, uzorak, PWA
src/index.src.html  stranica i stilovi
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
```

Posle izmene u `src/` pokreni `python3 build.py` i commituj i `index.html`, jer njega servira GitHub Pages. Kad menjaš `index.html`, povećaj i `CACHE` u `sw.js` da bi instalirane kopije preuzele novu verziju.

## Licenca

MIT, vidi [LICENSE](LICENSE).
