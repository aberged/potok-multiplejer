// The app's words. Potok's page says its language on the frame's <html lang>
// ("sr", "sr-Cyrl" or "en"), and nothing else tells an app. Serbian is the
// reference, as in Potok, and Cyrillic comes from it. `{n}`, `{a}`, `{b}`,
// `{name}` and the like are filled in; plurals end in One, Few and Many.
// Past tense in Serbian says whether a person is a man or a woman, and a
// player's name does not, so no sentence about a player uses it.

export type Lang = 'sr' | 'sr-Cyrl' | 'en';

const sr = {
  appName: 'Multiplejer',
  appTagline: 'Igre za dvoje',
  loading: 'Učitavam partije…',
  failed: 'Aplikacija se nije učitala. Pokušaj ponovo.',
  retry: 'Pokušaj ponovo',
  outdated: 'Otvori stranicu ponovo da bi aplikacija radila.',
  previewFrame: 'U pregledu podešavanja aplikacija ne radi. Sačuvaj grupu i otvori opis.',
  membersOnly: 'Partije igraju i gledaju samo članovi grupe.',
  guestTitle: 'Prijavi se da igraš',
  guestText: 'Partije igraju i gledaju samo prijavljeni članovi grupe.',
  login: 'Prijavi se',
  close: 'Zatvori',
  cancel: 'Otkaži',
  back: 'Nazad u salu',

  gameXo: 'Iks-oks',
  gameC4: 'Četiri u nizu',
  gameBs: 'Potapanje podmornica',
  aboutXo: 'Tabla 3×3. Pobeđuju tri znaka u nizu.',
  aboutC4: 'Tabla 7×6. Žeton pada na dno kolone, a pobeđuju četiri u nizu.',
  aboutBs: 'Tabla 10×10 i deset brodova. Pogodak donosi još jedno gađanje.',

  heroTitle: 'Igre za dvoje',
  heroText: 'Otvori sto i sačekaj protivnika ili sedi za tuđi. Ostali članovi grupe gledaju uživo.',
  newTable: 'Novi sto',
  openTable: 'Otvori sto',
  sectionMyTurn: 'Na potezu si',
  sectionWaiting: 'Čekaš',
  sectionOpen: 'Slobodni stolovi',
  sectionLive: 'Uživo',
  sectionFinished: 'Završene partije',
  emptyLobby: 'Još nema partija',
  emptyLobbyHint: 'Otvori prvi sto i sačekaj da neko sedne.',
  loadingMore: 'Učitavam starije partije…',
  showMore: 'Prikaži još {n}',
  loadOlder: 'Učitaj starije partije',
  olderLoaded: 'Učitane starije partije: {n}.',
  noOlder: 'Starijih partija nema.',

  statusYourTurn: 'Tvoj potez',
  statusTurnOf: 'Na potezu: {name}',
  statusReplyOf: 'Čeka se odgovor: {name}',
  statusWaitingPlayer: 'Čeka se protivnik',
  statusInvited: 'Revanš za tebe',
  statusInvitedOther: 'Revanš za: {name}',
  statusWin: 'Pobeda: {name}',
  statusYouWon: 'Pobeda je tvoja',
  statusDraw: 'Nerešeno',
  statusNoWinner: 'Bez pobednika',
  statusCancelled: 'Sto je zatvoren',
  reasonResign: 'predaja',
  reasonClaim: 'protivnik nije igrao 48 sati',
  reasonLied: 'netačni odgovori',
  firstMove: 'Prvi potez: {name}',
  unknownPlayer: 'igrač {n}',
  you: 'ti',
  spectating: 'Gledaš ovu partiju.',
  openWaitingHint: 'Sto je otvoren. Partija počinje čim neko sedne.',
  invitedHint: 'Revanš: za ovaj sto može da sedne samo {name}.',
  loadingGame: 'Učitavam partiju…',
  gameMissing: 'Ova partija nije pronađena.',

  sit: 'Sedi',
  sitDown: 'Sedi za sto',
  watch: 'Gledaj',
  play: 'Igraj',
  cancelTable: 'Zatvori sto',
  resign: 'Predaj',
  resignTitle: 'Predaješ partiju?',
  resignText: 'Pobeda ide protivniku. Ovo ne može da se poništi.',
  claim: 'Proglasi pobedu',
  claimHint: 'Protivnik nije odigrao potez 48 sati, pa možeš da proglasiš pobedu.',
  rematch: 'Revanš',
  rematchOpen: 'Revanš je otvoren',

  placementTitle: 'Rasporedi flotu',
  placementHint: 'Dodirni brod da ga izabereš, pa polje na koje ide. Brodovi se ne dodiruju, ni uglom.',
  placementDevice: 'Flota ostaje samo na ovom uređaju, pa partiju igraj odavde. Protivnik vidi samo njen heš, a flota se otkriva na kraju partije.',
  random: 'Nasumično',
  rotate: 'Okreni',
  selectedShip: 'Izabran brod: {n} polja',
  selectedShipOne: 'Izabran brod: 1 polje',
  noShipSelected: 'Nijedan brod nije izabran.',
  doesNotFit: 'Brod ne staje tu.',
  boardOpponent: 'Protivnik',
  boardMine: 'Moja flota',
  boardOf: 'Tabla: {name}',
  fleetElsewhere: 'Tvoja flota je na drugom uređaju. Nastavi partiju tamo ili predaj.',
  sunkOf: 'Potopljeno {a} od {b}',
  legendHit: 'pogodak',
  legendMiss: 'promašaj',
  legendSunk: 'potopljen',
  legendWater: 'sigurna voda',
  fleetOf: 'Flota: {name}',
  revealOk: 'potvrđena',
  revealHash: 'ne odgovara objavljenom hešu',
  revealFleet: 'ne poštuje pravila',
  revealLied: 'odgovori joj ne odgovaraju',
  revealMissing: 'još nije otkrivena',
  shootHere: 'Gađaj',

  cellAria: 'Polje {name}',
  columnAria: 'Kolona {n}',

  rateLimited: 'Previše poteza za kratko vreme. Sačekaj par sekundi.',
  sendFailed: 'Nije poslato. Pokušaj ponovo.',
  staleApp: 'Aplikacija je u međuvremenu promenjena. Otvori stranicu ponovo.',
  notMember: 'Igraju samo članovi grupe.',
  loadFailed: 'Partija se nije učitala. Pokušaj ponovo.',
  fleetNotSaved: 'Flota nije sačuvana na ovom uređaju, pa sto nije otvoren.',

  movesOne: '{n} potez',
  movesFew: '{n} poteza',
  movesMany: '{n} poteza',
};

type Key = keyof typeof sr;

const en: Record<Key, string> = {
  appName: 'Multiplayer',
  appTagline: 'Games for two',
  loading: 'Loading games…',
  failed: 'The app did not load. Try again.',
  retry: 'Try again',
  outdated: 'Reload the page for the app to work.',
  previewFrame: 'The app does not run in the settings preview. Save the group and open the description.',
  membersOnly: 'Only members of the group play and watch games.',
  guestTitle: 'Sign in to play',
  guestText: 'Only signed-in members of the group play and watch games.',
  login: 'Sign in',
  close: 'Close',
  cancel: 'Cancel',
  back: 'Back to the lobby',

  gameXo: 'Tic-tac-toe',
  gameC4: 'Four in a row',
  gameBs: 'Battleship',
  aboutXo: 'A 3×3 board. Three marks in a row win.',
  aboutC4: 'A 7×6 board. A disc falls to the bottom of its column, and four in a row win.',
  aboutBs: 'A 10×10 board and ten ships. A hit earns another shot.',

  heroTitle: 'Games for two',
  heroText: 'Open a table and wait for an opponent, or sit down at someone else’s. The rest of the group watches live.',
  newTable: 'New table',
  openTable: 'Open the table',
  sectionMyTurn: 'Your turn',
  sectionWaiting: 'Waiting',
  sectionOpen: 'Open tables',
  sectionLive: 'Live',
  sectionFinished: 'Finished games',
  emptyLobby: 'No games yet',
  emptyLobbyHint: 'Open the first table and wait for someone to sit down.',
  loadingMore: 'Loading older games…',
  showMore: 'Show {n} more',
  loadOlder: 'Load older games',
  olderLoaded: 'Older games loaded: {n}.',
  noOlder: 'There are no older games.',

  statusYourTurn: 'Your turn',
  statusTurnOf: 'To move: {name}',
  statusReplyOf: 'Waiting for an answer: {name}',
  statusWaitingPlayer: 'Waiting for an opponent',
  statusInvited: 'A rematch for you',
  statusInvitedOther: 'A rematch for: {name}',
  statusWin: 'Winner: {name}',
  statusYouWon: 'You won',
  statusDraw: 'Draw',
  statusNoWinner: 'No winner',
  statusCancelled: 'The table is closed',
  reasonResign: 'resigned',
  reasonClaim: 'the opponent did not play for 48 hours',
  reasonLied: 'false answers',
  firstMove: 'First to move: {name}',
  unknownPlayer: 'player {n}',
  you: 'you',
  spectating: 'You are watching this game.',
  openWaitingHint: 'The table is open. The game starts as soon as someone sits down.',
  invitedHint: 'A rematch: only {name} may sit at this table.',
  loadingGame: 'Loading the game…',
  gameMissing: 'This game was not found.',

  sit: 'Sit',
  sitDown: 'Sit down',
  watch: 'Watch',
  play: 'Play',
  cancelTable: 'Close the table',
  resign: 'Resign',
  resignTitle: 'Resign the game?',
  resignText: 'Your opponent wins. This cannot be undone.',
  claim: 'Claim the win',
  claimHint: 'Your opponent has not moved for 48 hours, so you may claim the win.',
  rematch: 'Rematch',
  rematchOpen: 'The rematch is open',

  placementTitle: 'Place your fleet',
  placementHint: 'Tap a ship to pick it, then the cell it goes to. Ships never touch, not even at a corner.',
  placementDevice: 'The fleet stays on this device only, so play the game from here. Your opponent sees only its hash, and the fleet is revealed when the game ends.',
  random: 'Random',
  rotate: 'Rotate',
  selectedShip: 'Picked ship: {n} cells',
  selectedShipOne: 'Picked ship: 1 cell',
  noShipSelected: 'No ship is picked.',
  doesNotFit: 'The ship does not fit there.',
  boardOpponent: 'Opponent',
  boardMine: 'My fleet',
  boardOf: 'Board: {name}',
  fleetElsewhere: 'Your fleet is on another device. Go on with the game there, or resign.',
  sunkOf: 'Sunk {a} of {b}',
  legendHit: 'hit',
  legendMiss: 'miss',
  legendSunk: 'sunk',
  legendWater: 'sure water',
  fleetOf: 'Fleet: {name}',
  revealOk: 'confirmed',
  revealHash: 'does not match its published hash',
  revealFleet: 'breaks the rules',
  revealLied: 'does not match the answers',
  revealMissing: 'not revealed yet',
  shootHere: 'Shoot',

  cellAria: 'Cell {name}',
  columnAria: 'Column {n}',

  rateLimited: 'Too many moves in a short time. Wait a few seconds.',
  sendFailed: 'Not sent. Try again.',
  staleApp: 'The app has changed in the meantime. Reload the page.',
  notMember: 'Only members of the group play.',
  loadFailed: 'The game did not load. Try again.',
  fleetNotSaved: 'The fleet could not be kept on this device, so the table was not opened.',

  movesOne: '{n} move',
  movesFew: '{n} moves',
  movesMany: '{n} moves',
};

const LETTERS: Record<string, string> = {
  a: 'а', b: 'б', c: 'ц', č: 'ч', ć: 'ћ', d: 'д', đ: 'ђ', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и',
  j: 'ј', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', š: 'ш', t: 'т', u: 'у',
  v: 'в', z: 'з', ž: 'ж',
};

const PAIRS: Record<string, string> = { lj: 'љ', nj: 'њ', dž: 'џ' };

// Words the Latin text keeps as they are: placeholders and names.
const KEPT = /(\{[a-z]+\}|Potok)/g;

/** Serbian Latin as Cyrillic: the app's own words, never what people typed. */
export function toCyrillic(text: string): string {
  return text
    .split(KEPT)
    .map((part, index) =>
      index % 2 === 1
        ? part.startsWith('Potok')
          ? 'Поток'
          : part
        : part.replace(/lj|nj|dž|[a-zčćđšž]/giu, (latin) => {
            const lower = latin.toLowerCase();
            const cyrillic = PAIRS[lower] ?? LETTERS[lower] ?? latin;

            return latin[0] === latin[0].toUpperCase() && latin[0] !== latin[0].toLowerCase()
              ? cyrillic.toUpperCase()
              : cyrillic;
          }),
    )
    .join('');
}

export function language(tag: string): Lang {
  if (tag === 'en') return 'en';
  return tag === 'sr-Cyrl' ? 'sr-Cyrl' : 'sr';
}

export type Values = Record<string, string | number>;

const fill = (text: string, values?: Values) =>
  values ? text.replace(/\{([a-z]+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole)) : text;

/** Serbian chooses among three forms by the last digits. */
function pluralForm(n: number, lang: Lang): 'One' | 'Few' | 'Many' {
  if (lang === 'en') return Math.abs(n) === 1 ? 'One' : 'Many';

  const tens = Math.abs(n) % 100;
  const ones = Math.abs(n) % 10;
  if (ones === 1 && tens !== 11) return 'One';
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return 'Few';
  return 'Many';
}

export type PluralKey = 'moves';

export type WordKey = Key;

export function translator(tag: string) {
  const lang = language(tag);
  const word = (key: Key): string => (lang === 'en' ? en[key] : lang === 'sr-Cyrl' ? toCyrillic(sr[key]) : sr[key]);

  const t = (key: Key, values?: Values): string => fill(word(key), values);
  /** `values.n` may carry `n` already formatted. */
  t.plural = (key: PluralKey, n: number, values?: Values): string =>
    fill(word(`${key}${pluralForm(n, lang)}` as Key), { n, ...values });
  t.lang = lang;

  return t;
}

export type Translate = ReturnType<typeof translator>;

export const keys = { sr: Object.keys(sr), en: Object.keys(en) };
