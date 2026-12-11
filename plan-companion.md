# Plan companion-app – de verborgen beïnvloeder

Status: C0–C5 **gebouwd** (branch `companion`, nog niet gecommit). Open vragen beantwoord (zie onderaan).

Doel: een tweede pagina, op een andere poort, die de spelleider op zijn telefoon opent. Een simpel knoppenpaneel waarmee hij het spel op de tv ongemerkt beïnvloedt (easter eggs). Knoppen:

1. **Vraag opnieuw** – kapotte vraag vervangen, zelfde categorie.
2. **Nep-bankroet** – de bankroet-animatie op een willekeurig team, zonder dat er geld verdwijnt.
3. **Geld geven / afpakken** – per team.
4. **Bord +10** – tijdens het spel 10 vakjes (met slangen en ladders) achteraan toevoegen, met een leuke animatie; de finish schuift mee naar het einde.
5. **Slangenval** – na de eerstvolgende dobbelworp schuift de dichtstbijzijnde slang (slinger) onder het team, zodat het naar beneden glijdt.

## Architectuur

```mermaid
sequenceDiagram
  participant P as Telefoon (:5174)
  participant R as Relay (Vite-plugin, Node)
  participant T as Tv (:5173)
  T->>R: GET /api/companion/events (SSE, blijft open)
  T->>R: POST /api/companion/state (snapshot na elke store-wijziging)
  P->>R: GET /api/companion/state (polling of SSE)
  P->>R: POST /api/companion/command {type, ...}
  R-->>T: event: command
  T->>T: store-actie uitvoeren (met dezelfde guards als altijd)
  T->>R: POST state (nieuwe snapshot)
  R-->>P: nieuwe snapshot
```

- **De tv blijft de bron van waarheid.** De store (zustand + localStorage) draait in de tv-browser; de telefoon stuurt alleen _commando's_ en leest een _snapshot_. Geen gedeelde state, geen sync-conflicten.
- **Transport: SSE + `fetch` POST**, geen nieuwe dependencies (geen `ws`/socket.io). SSE herverbindt vanzelf; bij een 404 (statische hosting zonder relay) stopt `EventSource` en doet de tv gewoon niets.
- **Alleen `npm run dev`.** Relay = Vite-plugin `companion()` in [vite.config.ts](vite.config.ts) via `configureServer` (`apply: 'serve'`). Geen preview-ondersteuning en `companion.html` gaat niet mee in `npm run build`, dus de companion staat nooit in een gepubliceerde build. De relay houdt in het geheugen: de open SSE-verbinding(en) van de tv, de laatste snapshot, en de SSE-verbindingen van telefoons.
- **Tweede poort:** de plugin start naast de Vite-server een eigen `http.createServer` op poort `5174` (te overschrijven met `COMPANION_PORT`). Die server handelt de companion-routes af en valt verder terug op `server.middlewares` (Vite's transform-middleware). `/` wordt herschreven naar `/companion.html`. Bij het opstarten print de plugin `Companion: http://<lan-ip>:5174/` in de terminal.
- **Pagina:** `companion.html` + `src/companion/main.tsx`. De companion-bundel importeert alleen protocol/i18n/kleine componenten, niet het spel.
- **Geen authenticatie** – de geheime poort is genoeg. Wel basis-hygiëne op de grens:
  - Commandoroute alleen op de companion-poort; de tv-routes (events, state POST) alleen op de spelpoort, zodat de telefoon-URL niet in de tv-pagina te vinden is.
  - Body max ~1 KB, alleen `Content-Type: application/json` (anders 415; dwingt een CORS-preflight af, dus andere sites kunnen niet posten), payload gevalideerd met `parseCommand()` (zie protocol). Ongeldig → 400; geen tv verbonden → 503 (telefoon toont "Tv niet verbonden").
  - De tv valideert opnieuw: elk commando loopt via een store-actie met de bestaande fase/stap-guards.

### Protocol – `src/companion/protocol.ts`

Gedeeld door de plugin (Node, via de gebundelde vite-config) en beide pagina's.

```ts
type CompanionCommand =
  | { type: 'rerollQuestion' }
  | { type: 'fakeBankrupt' }
  | { type: 'addMoney'; teamId: string; amount: number } // geheel getal, |amount| <= 100_000
  | { type: 'extendBoard' }
  | { type: 'armSnakeTrap'; armed: boolean }

interface CompanionSnapshot {
  phase: Phase
  step: TurnStep
  currentTeamId?: string
  teams: { id: string; name: string; color: string; money: number; position: number }[]
  tileCount: number
  snakeTrapArmed: boolean
}

function parseCommand(input: unknown): CompanionCommand | undefined
```

De telefoon leidt uit de snapshot af welke knoppen actief zijn (zie per knop).

### Tv-kant – `src/companion/useCompanion.ts`

Hook in [src/App.tsx](src/App.tsx):

- Opent `EventSource('/api/companion/events')`, dispatcht commando's naar de store.
- `useGameStore.subscribe` → snapshot POSTen (gedebounced, ~100 ms).
- Het nep-bankroet is puur UI; de hook geeft een callback terug zodat App de animatie kan tonen (zie C3).

### Telefoon-kant – `src/companion/CompanionApp.tsx`

Eén kolom grote knoppen, mobiel-eerst, dezelfde huisstijl (`btn large`):

- Statusregel: tv verbonden ja/nee, fase/stap, wie aan de beurt is.
- Knoppen 1, 2, 4, 5 (5 als toggle: "Slangenval klaarzetten" / "Slangenval staat klaar – annuleren").
- Teamlijst met geld en per team `−` / `+`, met bedragkeuze (100 / 500 / 1000).
- Teksten via i18n-sleutels `companion.*` in [src/i18n/nl.ts](src/i18n/nl.ts).

## Stappen

### C0. Relay + lege companion-pagina

- `src/companion/protocol.ts` + tests voor `parseCommand` (geldig, onbekend type, verkeerde types, te groot bedrag, extra velden).
- `src/companion/relay.ts`: framework-loze request-handlers (`(req, res) => boolean`), los testbaar; [vite.config.ts](vite.config.ts) koppelt ze aan beide servers.
- `companion.html`, `src/companion/main.tsx`, `CompanionApp.tsx` met alleen de statusregel.
- `useCompanion` in App: verbinden + snapshot posten.
- Handmatige check: telefoon op wifi ziet teams/geld live meebewegen.
- Nalopen: HMR op de companion-poort (de Vite-client valt terug op de spelpoort; als dat niet werkt is geen HMR op de telefoon acceptabel).

### C1. Geld geven / afpakken

Pijplijn-test met de simpelste knop.

- Bestaande `addMoney(teamId, amount)` (klemt al op ≥ 0). Actief zodra `phase === 'playing'`.
- Bij positief bedrag `CoinFlight` naar het team laten vliegen (bron: midden van het scherm) zodat het "verklaarbaar" oogt; bij negatief alleen het bestaande `MoneyAmount`-effect.

### C2. Vraag opnieuw

- Nieuwe store-actie `rerollQuestion(rng)`: alleen bij `turn.step === 'question'`. Categorie = `board[team.position].type`; `challengePool(tileType, usedQuestionIds)` zonder het huidige id, dan `pickQuestion`. Het kapotte id blijft in `usedQuestionIds`, dus komt niet terug.
- Geen extra UI-werk: `QuestionCard` / `RevealQuestion` hebben het vraag-id als `key`, dus remounten (timer/onthulling/audio starten opnieuw).
- Randgeval: pool met maar één vraag → niets doen (telefoon krijgt geen wijziging te zien; acceptabel).
- Tests: zelfde categorie, ander id, oud id blijft gebruikt, guard buiten `question`.

### C3. Nep-bankroet

- Puur tv-UI, geen store-wijziging. `useCompanion` kiest een willekeurig team en roept in App `setFake({ teamId, money, key })` aan.
- `BankruptEater` hergebruiken; `TeamPanel.shownMoney` kan al een willekeurig team aan (`{ teamId, amount }`).
- Na het opeten springt het getoonde bedrag stil terug naar het echte bedrag (`onMoney(undefined)` gebeurt al aan het eind van `BankruptEater`).
- Actief bij `preRoll` / `postTile` en niet tijdens een echt bankroet.
- Test: geld in de store onveranderd; animatie rendert voor het gekozen team.

### C4. Bord +10

Grootste wijziging: de bordlengte is nu een constante.

- **Lengte dynamisch maken:** `TILE_COUNT`, `LAST_TILE`, `BOARD_ROWS` uit [src/data/board.ts](src/data/board.ts) vervangen door afleidingen uit `board.length` (`lastTile(board)`, `rows = ceil(length / columns)`). Gebruikers: [src/store/gameStore.ts](src/store/gameStore.ts) (4×, `walkPath`/`applyWheelEffect` nemen `lastTile` al als parameter), [src/App.tsx](src/App.tsx) (winnaar), [src/components/Board.tsx](src/components/Board.tsx) (viewBox, `tilePosition`). De config-validatie (`tileCount = columns × rows`) blijft gelden voor het startbord.
- **`extendBoard(board, config, rng)`** in [src/lib/board.ts](src/lib/board.ts), instellingen in `gameConfig.companion.extend = { tiles: 10, ladders: 1, snakes: 1 }` (10 = `columns`, precies één rij erbij):
  - De oude finish wordt een gewoon vakje; samen met de nieuwe vakjes gevuld uit een `tileCounts`-zak (zelfde gewichten); nieuwe finish op de laatste index.
  - **Ladder:** voet op een vrij vakje in de vorige rij, top in de nieuwe rij.
  - **Slang:** kop in de nieuwe rij, staart 8–13 vakjes lager (vergelijkbaar met de config-slangen).
  - Eindpunten nooit op start/finish of op een bestaand eindpunt; dezelfde regels als `validate.ts`. Lukt een plaatsing niet (klein testbord), dan die slang/ladder overslaan.
- **Store-actie `extendBoard(rng)`**: alleen bij `preRoll` / `postTile` (niet tijdens `rolling`/`moving`, daar ligt het pad al vast). Posities van teams blijven gelijk. **Geen maximum**; de spelleider bepaalt (verwacht ≤ 3×).
- **Bord-weergave:** y-coördinaten vanaf de onderkant rekenen (nieuwe rijen krijgen negatieve y, viewBox groeit naar boven). Zo verschuift niets in SVG-coördinaten en springen de pionnen niet.
- **Animatie "het bord groeit"** (~4 s), in `Board` gedetecteerd door het vorige bord in een `useRef` te bewaren (na een refresh dus geen animatie):
  1. **Uitzoomen:** de viewBox schuift soepel naar boven/groter (`animate` op het attribuut, ~0,8 s).
  2. **Oude finish ontpakt:** rood lint en "Finish"-label vervagen, het pakje ploft (squash) en krijgt zijn nieuwe kleur.
  3. **Pakjes vallen erin:** de nieuwe vakjes vallen één voor één in padvolgorde van boven het beeld (stagger ~120 ms, landen met squash zoals de pionnen), `sfx.step` met oplopende toonhoogte.
  4. **Nieuwe finish:** valt als laatste, grotere stuiter + kleine confetti-burst ([src/lib/confetti.ts](src/lib/confetti.ts)) + fanfare.
  5. **Ladder en slinger:** sporten verschijnen van onder naar boven; de slinger "kruipt" van kop naar staart (`pathLength`), lampjes poppen aan.
  - Generiek opgezet: elke tile waarvan `target` verandert t.o.v. het vorige bord krijgt stap 5. Dat hergebruikt C5 voor de verplaatste slinger.
  - Tijdens de animatie is dobbelen geblokkeerd (`onGrowEnd`-callback van `Board` → lokale state in App).
- Nalopen: met 6–8 rijen verandert de beeldverhouding; check of het bord op de 4K-tv nog goed leesbaar is (1rem-schaal, zie [src/App.module.css](src/App.module.css)).
- Persist: `board` zit al in de opgeslagen state; geen versie-ophoging nodig.
- Tests: `extendBoard` (lengte, één finish aan het eind, oude finish is gewoon vakje, oude slangen/ladders onveranderd, precies 1 nieuwe ladder omhoog en 1 nieuwe slang omlaag, geldige eindpunten, meerdere keren achter elkaar), store (guard, winnen pas op de nieuwe finish), `tilePosition` met variabel aantal rijen.

### C5. Slangenval

- Store: `snakeTrapArmed: boolean` (persisted, default `false`) + actie `armSnakeTrap(armed)`.
- **Trigger:** in `completeMove`, alleen als `move.then === 'landing'` (dus na een dobbelworp, niet na een rad-zet) en de val klaarstaat.
- **`moveSnakeUnder(board, position)`** in nieuwe `src/lib/snakeTrap.ts`, puur:
  - Dichtstbijzijnde slang = kleinste `|from − position|` (gelijk → laagste).
  - Kopvakjes ruilen: `position` wordt de slang, het oude kopvakje krijgt het type dat op `position` lag (verdeling van vakjes blijft gelijk).
  - Staart: zelfde lengte (`position − (from − to)`), minimaal 1, en niet op de kop van een andere slang/ladder (dan een vakje lager).
  - Geeft `undefined` als het niet kan: landing op start/finish, op een ladder, `position <= 1`, of geen slangen. Dan **blijft de val klaarstaan** voor de volgende worp.
  - Landt het team al op een slang → val is "gebruikt" (uitzetten).
- Daarna loopt `resolveTile` met het nieuwe bord → normale `'slide'`-move met bericht `turn.snake`. Het moet eruitzien als een gewone slang; de grap is dat de slinger zichtbaar verspringt.
- **Visueel:** de "kruipt erin"-animatie uit C4 stap 5 (target gewijzigd t.o.v. vorig bord). `Move.delayMs` zodat de pion pas glijdt als de slinger er ligt.
- Tests: `moveSnakeUnder` (dichtstbijzijnde, ruil, staartregels, alle `undefined`-gevallen), store (val gaat af na worp, niet na rad-zet, blijft staan bij ladder/finish).

## Volgorde

C0 → C1 (pijplijn bewezen) → C2 → C3 → C4 → C5. C4 vóór C5, omdat C5 de slinger-animatie uit C4 hergebruikt; beide wijzigen `board` in de store, dus niet tegelijk bouwen.

## Besluiten

1. **Opstarten:** `npm run dev`. Scheelt preview-ondersteuning en een multi-page build; de companion zit daardoor ook niet in de productie-build.
2. **Nep-bankroet:** geld springt na afloop stil terug. Altijd een willekeurig team.
3. **Beveiliging:** geen sleutel; de geheime poort is genoeg. Payload-validatie blijft (voorkomt dat een fout commando de tv laat crashen).
4. **Bord +10:** onbegrensd, elke verlenging krijgt 1 ladder + 1 slang, met de groei-animatie uit C4.
