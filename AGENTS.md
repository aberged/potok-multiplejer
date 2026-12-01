# AGENTS.md

Uputstvo za AI agente koji rade u ovom repou. Šta Multiplejer radi, protokol podataka i dev parametri su u [README.md](README.md), a detalji API-ja, limiti i dev mock u README-u šablona [potok-vite](https://github.com/aberged/potok-vite).

## Šta je ovo

Multiplejer je potok aplikacija sa igrama za dvoje: iks-oks, četiri u nizu i potapanje podmornica. Napravljena je po šablonu potok-vite: Vite, TypeScript, Tailwind, daisyUI sa prefiksom `d-` i lit-html.

`npm run build` pravi jedan fajl, `dist/potok-build.html`, koji se otprema u opis grupe (Uredi grupu, Opis, **Otpremi ZIP**). Potok ga pokreće u sandboxed iframe-u, bez `allow-same-origin`.

## Komande

```sh
npm install
npm run dev      # lokalno, na portu 5183, uz dev mock i više igrača (src/dev-tools.ts)
npm test         # vitest: model, pravila igara, reči
npm run build    # tsc + vite build → dist/potok-build.html
npm run icons    # src/views/icons.ts iz Heroicons-a
```

Linter ne postoji. `npm test` proverava model i pravila, a `npm run build` tipove (`tsc` hvata i nekorišćene promenljive).

## Šta se menja

- `src/model/`: čiste funkcije sa testovima.
  - `protocol.ts`: oblik vrednosti.
  - `table.ts`: motor stola, `foldGame`.
  - `lobby.ts`, `fleet.ts`, `commit.ts`.
- `src/games/<igra>/rules.ts`: pravila, kao `Rules<S>` iz `model/table.ts`. `board.ts` je prikaz table.
  - Nova igra ide u `GAME_KINDS`, `games/registry.ts`, `games/boards.ts` i reči.
- `src/store/`: stanje, učitavanje (`data.ts`), radnje (`actions.ts`), automatski upisi podmornica (`auto.ts`) i flote na uređaju (`fleets.ts`).
- `src/views/`: lit-html prikaz. `icons.ts` piše `npm run icons`, ne ručno.
- `src/i18n.ts`: reči. Srpski je referenca, ćirilica se računa, engleski je poseban rečnik sa istim ključevima.
- `src/style.css`: Tailwind, daisyUI i sopstvena `mp-` pravila u izgledu Potoka.
- `src/dev-tools.ts`: samo za dev, ne ulazi u build.

`src/potok.ts`, `src/potok-dev.ts` i `vite.config.ts` prate API potok-ide-a i wrapper, a uzeti su iz potok-vite na `c90d77e`. Ne menjaj ih, osim ako zadatak to izričito traži; novija verzija se uzima cela iz šablona. Ono što dev mock ne ume (više igrača, isporuka među tabovima) dodaje `dev-tools.ts`.

## Pravila

Kršenje ovih pravila obično prolazi `npm run dev`, pa i `npm run build`, a aplikacija pukne tek u Potok-u.

- **Bez top-level `await`.** Wrapper ubacuje bundle u običnu funkciju. Jedini izuzetak je `if (import.meta.env.DEV)` blok na vrhu `src/main.ts`, jer ga build izbacuje.
- **Ceo JS u jednom fajlu.** Bez dinamičkog `import()` (osim u DEV bloku) i bez chunk-ova.
- **Slike i fontovi inline**, kao SVG u kodu.
- **`potok` se ne uvozi.** Aplikacija koristi samo `window.potok` (noviji SDK). Iz `src/potok.ts` se uvoze samo tipovi (`import type`).
- **`data` je uvek JSON objekat** oblika `{v: 1, t, g, ...}`. Novo polje ili nova poruka mora da prođe `parseData` i da ima test.
- **Vrednosti se samo dodaju.** Stanje se uvek računa iz svih vrednosti partije (`foldGame`), nikad iz pojedinačnih promena. Vrednosti stižu izvan redosleda i duplo.
- **Identitet je `creator_id`.** Nijedno polje u `data` ne određuje ko je potez odigrao.
- **Fold ne čita ništa sa uređaja.** Sve što odlučuje o partiji mora biti u vrednostima, da bi svaki klijent video isto. Flota sa uređaja služi samo za automatske upise i prikaz sopstvene table.
- **Flota se čuva pre upisa** koji na nju obavezuje (`saveFleet` pre `open`/`join`).
- **Limit upisa je 30 zaredom**, a obnavlja se tokom 10 s. Automatski upisi zato idu najviše jednom po tabu i čekaju na `rate_limited`.
- **Ekrani idu kroz `showTable` i `showLobby`** (`store/actions.ts`), koji upisuju partiju u adresu strane (`store/address.ts`). Ne postavljaj `state.screen` na sto ili salu mimo njih. Izuzeci su `listenAddress` i otvaranje iz adrese pri pokretanju, jer je adresa tada već tu.
- **`updateDescription` menja i ponovo pokreće samu aplikaciju.** Ne koristi ga za čuvanje stanja.
- **daisyUI klase** (`btn`, `table`...) rade u Potok-u, ali u dev-u nisu stilizovane. Aplikacija se crta sopstvenim `mp-` klasama.

## Konvencije

- Komentari u kodu su na engleskom, a tekst u UI-ju na srpskom (iz `src/i18n.ts`, nikad upisan u prikaz).
- Rečenice o igraču ne koriste prošlo vreme ni pridev u rodu („Pobeda: ana“, ne „Ana je pobedila“), jer ime ne kaže rod.
- Imena igrača su tuđ tekst: koristi samo lit-html interpolaciju, nikad `unsafeHTML` ni `innerHTML`.
- Pozivi koji vraćaju `ok` mogu da ne uspeju: proveri `if (!reply.ok)` pre korišćenja odgovora.

## Provera

1. `npm test` i `npm run build` prolaze.
2. `dist/potok-build.html` nema `import(`, `<link` ni `<script src`.
3. Ako se menja ponašanje, proveri ga u `npm run dev`, u dva taba (`?igrac=ana`, `?igrac=marko`) i trećem kao gledalac (`?igrac=jelena`). Proveri i sa `?lag=300` i `?drop=0.2`.

## Aplikacija

Igre za dvoje u grupi. Član otvori sto (`open`), drugi sedne (`join`) i igraju potez po potez (`move`), a ostali gledaju uživo.

- **Oblik `data`:** tabela u [README.md](README.md#podaci). Vrednosti su van kolekcija, pa ih vidi i aplikacija Pregled.
- **Stanje:** `foldGame(vrednosti partije)`. Prva vrednost koja se uklapa dobija mesto, ostalo se ignoriše.
- **Podmornice:** flota ostaje na uređaju, a javno se objavljuje samo heš. Odgovori na gađanja idu automatski, a na kraju se flota otkriva i proverava.
- **Adresa:** partija na ekranu je `?at=<openId>` (`linkGroup` sa `push`), pa osvežavanje i promena jezika ostaju na njoj, a Nazad vraća u salu.
- **Sala:** samo cele partije, po 20 u sekciji uz „Prikaži još“. „Učitaj starije partije“ čita unazad još 40 stolova (`loadOlder` u `store/data.ts`, granica iz `olderCutoff`).
- **Ko vidi:** samo članovi grupe. Gost dobija „Prijavi se“.
