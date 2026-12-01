# Multiplejer

Potok aplikacija sa igrama za dvoje: **Iks-oks**, **Četiri u nizu** i **Potapanje podmornica**. Član grupe otvori sto, drugi član sedne za njega, i partija počinje. Ostali članovi gledaju uživo.

Napravljena je po šablonu [potok-vite](https://github.com/aberged/potok-vite): Vite, TypeScript, Tailwind, daisyUI sa prefiksom `d-` i lit-html. Detalji API-ja, limiti i dev mock su u README-u šablona.

## Brzi start

```sh
npm install
npm run dev      # http://localhost:5183, uz dev mock i više igrača (vidi „Razvoj“)
npm test         # vitest: protokol, motor, pravila igara, flota, reči
npm run build    # tsc + vite build → dist/potok-build.html
```

## Objavljivanje

1. Pokreni `npm run build`.
2. U Potok-u otvori grupu, pa **Uredi grupu**, i na kartici **Opis** uključi **Opis je aplikacija (API)**.
3. Klikni **Otpremi ZIP**, izaberi `dist/potok-build.html` (ili ZIP u kome je samo on) i klikni **Sačuvaj izmene**.

Aplikacija može da bude i alternativni opis grupe: **Alternativni opisi**, pa **Novi opis**, uključi **Opis je aplikacija (API)**, otpremi build dugmetom **Otpremi ZIP** i klikni **Sačuvaj opis**. Ne traži podešavanje ni kolekcije.

## Šta igrači vide

- **Sala** ima dugme „Novi sto“ i sekcije: *Na potezu si*, *Slobodni stolovi*, *Čekaš*, *Uživo* (tuđe partije) i *Završene partije*. Svaka sekcija prikaže 20 partija, a „Prikaži još“ dodaje po 20. Na dnu je „Učitaj starije partije“ dok god starijih ima.
- **Sto** prikazuje igrače i njihove znake, ko je na potezu, tablu, a na kraju ishod. Dugmad su *Sedi za sto*, *Zatvori sto*, *Predaj*, *Revanš* i *Proglasi pobedu*.
- **Revanš** otvara novi sto samo za istog protivnika, a prvi igra onaj ko prošli put nije bio prvi.
- **Proglasi pobedu** se pojavi kad protivnik 48 sati ne odigra potez.
- Sto za koji niko ne sedne nestaje iz sale posle 24 sata.

Igraju i gledaju samo članovi grupe. Nečlanu i gostu `listValues` vraća `not_a_member`, pa gost dobija dugme „Prijavi se“ (`openLogin()`).

## Adresa

Partija na ekranu stoji u adresi strane, kao `?at=<id>`. To je id `open` vrednosti partije (`game.openId`), jedinstven i isti za sve. Iframe ne menja adresu sam: upisuje je `linkGroup`, a Potok tu proverava samo da je broj pozitivan ([src/store/address.ts](src/store/address.ts)). Zato:

- **Osvežavanje strane, promena jezika i obnova veze** otvaraju aplikaciju na istoj partiji, i za igrača i za gledaoca. Potok-ov izbor jezika vraća na istu adresu, zajedno sa `?at=`.
- **Ulazak u partiju i povratak u salu** su novi koraci istorije pregledača (`push`). Nazad vraća iz partije u salu, a Napred opet u partiju (`onLinkedGroupChange`).
- **Adresa može da se podeli:** ko je otvori, vidi tu partiju, i kad je starija od onoga što sala učita. Aplikacija je tada pročita preko `listValues({afterId})`.
- **Ekran za flotu ne menja adresu.** Kad se sedne za sto podmornica, u adresi je taj sto, pa osvežavanje vraća na njega, a ne na postavljenu flotu.
- **Ne pamte se** dijalozi, „Prikaži još“ ni otvorene „Završene partije“. Sala nema ništa u adresi.
- **Adresa koja ne vodi ni na jednu partiju** vraća u salu, uz poruku „Ova partija nije pronađena.“

Ako Potok odbije upis adrese (aplikacija otvorena u sheet-u, Safari koji ograničava izmene), adresa samo ne prati, a aplikacija radi kao i pre.

## Podaci

Sve su obične data vrednosti aplikacije, van kolekcija. Upisuju se samo dodavanjem, preko `window.potok.insertValue`. Svaka vrednost ima oblik `{v: 1, t, g, ...}`:

- `t` kaže šta se desilo.
- `g` je id partije: 12 znakova `[a-z0-9]`, nasumično ga pravi klijent kad otvara sto i ulazi u svaku vrednost te partije. Zato `listValues({match: {v: 1, g}})` jednim pozivom vraća celu partiju. Svaki upis može da se ponovi bez dupliranja, a to je važno jer poziv posle 10 s istekne čak i kad je upis prošao.

| `t` | polja | važi kad |
|---|---|---|
| `open` | `game` (`xo`, `c4`, `bs`), `first` (0 ili 1), `p`, `for?`, `after?`, `commit?` | prvi `open` za taj `g` |
| `join` | `p`, `commit?` | prvi važeći; ne piše ga onaj ko je otvorio sto; ako je zadat `for`, samo taj profil |
| `cancel` | — | piše ga onaj ko je otvorio sto, pre nego što iko sedne |
| `move` | `n`, `at` | piše ga igrač na potezu, a `n` je redni broj poteza od 0 |
| `reply` | `n`, `s`, `r` (`miss`, `hit`, `sunk`), `ship?` | podmornice: branilac, za gađanje `s` (id njegove vrednosti) |
| `resign` | — | igrač, dok partija traje |
| `claim` | — | igrač koji čeka, 48 h posle poslednjeg važećeg poteza, po serverskom `inserted_at` |
| `reveal` | `fleet`, `salt` | podmornice: posle kraja partije ili predaje |

`at` je polje 0–8 za iks-oks, kolona 0–6 za četiri u nizu i polje 0–99 (`y * 10 + x`) za podmornice. `p` je id autora, samo kao pomoć za pretragu („moje partije“). Vrednost čiji `p` nije njen `creator_id` se ignoriše.

### Kako se računa stanje

Bilo koji član može da upiše bilo šta, pa se svaka vrednost čita strogo ([src/model/protocol.ts](src/model/protocol.ts)). Ko je vrednost napisao, kaže Potok (`creator_id`), nikad sami podaci.

Stanje partije je fold svih njenih vrednosti, redom njihovih id-jeva ([src/model/table.ts](src/model/table.ts)):

- Prva vrednost koja se uklapa dobija svoje mesto. Sve ostalo se ignoriše, a razlog se čuva u `rejected`.
- Svaki klijent tako dobije istu partiju, bez obzira na to kojim redom i koliko puta su vrednosti stigle.
- Sto (otvaranje, sedanje, zatvaranje, predaja, pobeda zbog neaktivnosti) je zajednički za sve igre. Poteze proveravaju pravila svake igre u [src/games/](src/games/).

### Potapanje podmornica

- **Pravila:** tabla 10×10, flota 1×4, 2×3, 3×2 i 4×1. Brodovi se ne dodiruju, ni uglom. Pogodak ili potapanje daje još jedno gađanje.
- **Flota ostaje samo na uređaju** igrača, u localStorage-u aplikacije pod `mp:bs:<commit>`.
- **Na početku** se javno objavi samo commit, `sha256("bs1|" + g + "|" + profileId + "|" + flota + "|" + so)`. Flota je kanonski tekst: brodovi sortirani i zapisani kao `xyDL`, na primer `03h4`.
- **Tokom partije** klijent branioca sam odgovara na svako gađanje (`reply`).
  - Odgovor koji nijedna flota ne bi mogla da da se ignoriše, pa lažljiv klijent samo zaustavi svoju partiju. To su pogoci koji se dodiruju uglom, pogodak u vodi oko potopljenog broda i potopljen brod koji nije tačno niz pogodaka.
  - Tabla koja više ne može da primi ostatak flote dokazuje laž.
- **Na kraju** oba klijenta sama otkriju flotu i so (`reveal`), a svi klijenti proveravaju heš, pravila flote i svaki odgovor.
  - Ko ne prođe proveru, gubi.
  - Flota koja nije otkrivena piše se kao „još nije otkrivena“ i ne menja ishod.
- **Druga strana:** partija se igra samo sa uređaja na kom je flota postavljena. Na drugom uređaju aplikacija to kaže i nudi predaju.

## Učitavanje

- **Prvo** se prijavi `onNewValue`, pa se lista: najnovijih 100 stolova, pa sve vrednosti od najnovije do `open`-a 40. stola po redu (najviše 3000).
  - Te partije su cele, i samo cele partije se prikazuju u sali.
  - Posle toga se, jedna po jedna, čitaju starije partije gledaoca i starije partije koje su se skoro pomerile.
- **„Učitaj starije partije“** nastavlja istim putem: čita vrednosti unazad do `open`-a sledećih 40 stolova (najviše 3000 vrednosti po kliku), a kad ih nema dovoljno, prvo izlista sledeću stranu stolova. Aplikacija pamti granicu do koje je sve pročitano, pa nijedna vrednost ne stiže dva puta.
- **Uživo** stižu nove vrednosti, a vrednost nepoznate partije pokreće čitanje cele partije.
- **Automatski upisi** podmornica (`reply`, `reveal`) šalju se samo za cele partije, najviše jednom po tabu, posle kratkog nasumičnog čekanja. Na `rate_limited` se ponavljaju.

## Razvoj

U `npm run dev` [src/dev-tools.ts](src/dev-tools.ts) dodaje više igrača u više tabova istog pregledača. Mock iz šablona ostaje nepromenjen. Parametri u adresi:

- `?igrac=ana`, `marko` ili `jelena` igra kao taj član; bez parametra igra se kao `dev-user`.
- `?seed=demo` jednom upiše primere partija: završen iks-oks, slobodan sto, partiju u toku, podmornice spremne za prvo gađanje i partiju u kojoj Ana može da proglasi pobedu.
- `?lag=400` kasni sa isporukom do toliko ms i meša redosled.
- `?drop=0.2` upiše vrednost, ali izgubi odgovor, kao poziv koji je istekao.
- `?nofleet=1` glumi igrača čija je flota na drugom uređaju.
- `?lang=en` ili `sr-Cyrl` glumi jezik strane, koji Potok šalje u `<html lang>`.

Traka u donjem levom uglu otvara druge igrače u novom tabu. Linkovi za jezik (*lat*, *ћир*, *en*) ponovo učitaju isti tab na drugom jeziku i zadrže adresu, kao Potok-ov izbor jezika. Dugme **Reset** briše sve vrednosti i flote u svim tabovima.

## Struktura

| Putanja | Šta je |
|---|---|
| [src/model/](src/model/) | čiste funkcije: protokol, motor stola, sala, flota, commit (sa testovima) |
| [src/games/](src/games/) | pravila i table svake igre; `registry.ts` povezuje pravila, a `boards.ts` prikaze |
| [src/store/](src/store/) | stanje, učitavanje, radnje, automatski upisi i flote na uređaju |
| [src/views/](src/views/) | lit-html prikaz; `icons.ts` piše `npm run icons` |
| [src/i18n.ts](src/i18n.ts) | reči: srpski je referenca, ćirilica se računa, engleski je poseban rečnik |
| [src/potok.ts](src/potok.ts), [src/potok-dev.ts](src/potok-dev.ts), [vite.config.ts](vite.config.ts) | iz šablona potok-vite (`c90d77e`), bez izmena |

## Logo

[logo/multiplejer-logo.svg](logo/multiplejer-logo.svg) je znak aplikacije: tabla za iks-oks, a preko njenog ugla crveni i žuti žeton iz četiri u nizu, za dva igrača. Boje su iste kao u aplikaciji. [logo/multiplejer-avatar-512.png](logo/multiplejer-avatar-512.png) i [logo/multiplejer-avatar-1024.png](logo/multiplejer-avatar-1024.png) su za avatar grupe u Potoku. Podloga je preko celog kvadrata, pa se dobro vidi i kad Potok iseče sliku u krug.

## Licenca

MIT, vidi [LICENSE](LICENSE). Ikonice su iz Heroicons-a, vidi [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
