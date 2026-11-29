# Talas

Web alat za **non-planar** vaze i abažure u vase modu, pravljen za **Bambu Lab P2S**. Slojevi zida idu talasasto po Z osi, pa dobijaš efekat koji običan slajser ne pravi.

**Alat:** https://luka5715.github.io/Talas-3D/

> ⚠️ **Eksperimentalno.** Export u `.gcode.3mf` je za sada proveravan samo na test-fajlovima, ne na stvarnoj štampi. Pre štampe uvek pregledaj fajl u Bambu Studiju i prvi put budi pored štampača. Alat koristiš na sopstvenu odgovornost (vidi [LICENSE](LICENSE)).

## Šta ume

- **3D pregled putanje** dizne: rotacija, zum, prikaz do visine i boje po visini, nagibu, brzini ili debljini sloja
- **Oblik:** visina, prečnik dole i gore, ispupčenje, presek (krug, poligon, cvet) i uvrtanje preseka
- **Šare:** paralelni talasi, twist, riblja kost i trake; talas sinus, trougao ili trapez
- **Provere:** sudar glave sa printom, nagib, Z brzina, protok, debljina sloja, nagib zida, ploča. Gde treba, alat sam usporava.
- **Šablon iz Bambu Studija:** zadržava start G-code, dno (npr. sa bajonetom) i kraj, a menja samo zid. Visine u završnom G-kodu pomera naviše, da glava na kraju ne krene nadole u print.
- **Export:** `.gcode.3mf` sa novim MD5, procenom vremena i sličicom za ekran štampača
- Preseti, undo/redo, pamćenje podešavanja u pregledaču

## Kako se koristi

1. U Bambu Studiju iseci abažur ili vazu sa uključenim **Spiral vase** i filamentom koji ćeš stvarno koristiti, pa **File → Export → Export plate sliced file**.
2. Otvori alat, izaberi preset ili podesi oblik i šaru.
3. Prevuci isečen `.gcode.3mf` u panel **Šablon i export**. Alat čita limite štampača iz fajla i poravnava zid sa ivicom dna.
4. U panelu **Štampač i glava** upiši koliko vrh dizne viri ispod najniže tačke glave (izmeri šublerom na hladnoj glavi). Dok to ne upišeš, provera sudara je samo okvirna.
5. **Preuzmi .gcode.3mf**, otvori ga u Bambu Studiju i proveri pregled: dno, prelaz na zid i podizanje glave na kraju.
6. Za prvu štampu koristi preset **Test prsten 30 mm**.

Šablon se obrađuje samo u pregledaču; ništa se ne šalje na server.

## Razvoj

Ceo alat je jedan statičan `index.html`, bez servera i bez zavisnosti.

```
src/core.js         generator putanje, provere, G-code, čitanje i pakovanje .gcode.3mf (ZIP, MD5, CRC32)
src/ui.js           interfejs, WebGL pregled, export
src/index.src.html  stranica i stilovi
build.py            spaja src/ u index.html
test/               sintetički Bambu šablon i testovi jezgra
```

```bash
python3 build.py                                     # napravi index.html
python3 test/make_fixture.py test/out/fixture.gcode.3mf
node test/test_core.js test/out/fixture.gcode.3mf test/out
```

Posle izmene u `src/` pokreni `python3 build.py` i commituj i `index.html`, jer njega servira GitHub Pages.

## Licenca

MIT, vidi [LICENSE](LICENSE).
