# Plan polish 2 – ruimte maken voor de teamlijst

Status: stap 0–11 zijn **klaar** (branch `polish2`, nog niet gecommit).

Doel: tijdens het spel moet de volledige teamlijst (maximaal 4 teams, mét spelersnamen) in de sidebar passen, samen met dobbelsteen/rad. De punten uit `polish2.md` maken daarvoor verticale ruimte vrij.

## Ruimtebudget (1080p, 1rem = 1/45 schermhoogte)

Schatting voor de stap `preRoll` met 4 teams:

| Onderdeel                                       | Nu          | Na polish2 |
| ----------------------------------------------- | ----------- | ---------- |
| Beschikbare hoogte sidebar                      | ~37,5rem    | ~43rem     |
| Teamlijst (4 × ~5,5rem + gaps)                  | ~23,5rem    | ~23,5rem   |
| Beurttekst "Team X is aan de beurt" + gap       | ~3,4rem     | ~3,4rem    |
| Dobbelsteen (8rem + 2× 1rem marge) + gap        | ~11,3rem    | ~11,3rem   |
| Knoppenrij "Dobbel!" / "Shop" (btn large) + gap | ~5,9rem     | 0          |
| **Totaal nodig**                                | **~44rem**  | **~38rem** |
| **Over / tekort**                               | **−6,5rem** | **+5rem**  |

Conclusie: met maximaal 4 teams passen de punten uit `polish2.md` ruim (~5rem marge, genoeg voor lange spelersnamen die over twee regels lopen). Extra compacter maken is niet nodig. In de rad-stap is de teamlijst al compact (~12rem) en past het rad (21,5rem) ook.

## Stappen

### 0. Maximaal 4 teams ✅

- In [src/lib/setup.ts](src/lib/setup.ts) `MAX_TEAMS` op 4 zetten (`TEAM_PRESETS` mag 6 kleuren houden; `PawnPreview` gebruikt die nog). `maxTeamCount` / `defaultTeamCount` begrenzen daar al op.
- [src/lib/setup.test.ts](src/lib/setup.test.ts) gebruikt `MAX_TEAMS` al symbolisch; nalopen of `SetupScreen.test.tsx` ergens 5+ teams kiest.

### 1. Legenda – niets te doen ✅

Op `main` is de legenda al weg (verdwenen met de beautify-branch); de vakjes hebben al een kleur + icoontje (bal, klapbord, burger, wereldbol, fotolijst, geldzak, noten) in [src/components/Board.tsx](src/components/Board.tsx). Alleen visueel nalopen of de icoontjes duidelijk genoeg zijn.

### 2. Volledig-scherm-knop weg (F11 blijft) ✅

- `<FullscreenButton />` uit [src/App.tsx](src/App.tsx) halen en [src/components/FullscreenButton.tsx](src/components/FullscreenButton.tsx) verwijderen.
- i18n-sleutels `fullscreen.enter` / `fullscreen.exit` verwijderen uit `nl.ts` (`en.ts` / `li.ts` gaan in stap 3 helemaal weg).
- F11 werkt native in de browser; geen code nodig.

### 3. Taal-dropdown en vertalingen weg, alleen Nederlands ✅

De teksten blijven in [src/i18n/nl.ts](src/i18n/nl.ts) met sleutels en `t('...')` (geen grote zoek-en-vervang door alle componenten); alleen de meertaligheid verdwijnt.

- `<LanguageSelect />` uit [src/App.tsx](src/App.tsx) halen en [src/components/LanguageSelect.tsx](src/components/LanguageSelect.tsx) verwijderen.
- `src/i18n/en.ts` en `src/i18n/li.ts` verwijderen, plus de sleutels `language.*` en `fullscreen.*` uit `nl.ts`.
- [src/i18n/index.ts](src/i18n/index.ts): `Locale`, `LOCALES`, `DEFAULT_LOCALE`, `isLocale` en `dictionaries` weg; `translate(key, params)` zonder locale-argument, leest direct uit `nl`.
- [src/i18n/useT.ts](src/i18n/useT.ts): niet meer afhankelijk van de store; geeft gewoon `translate` terug (hook blijft bestaan zodat componenten niet hoeven te veranderen).
- `language` + `setLanguage` uit [src/store/gameStore.ts](src/store/gameStore.ts) halen. Uitgevoerd zonder versie-ophoging (dat zou een lopend spel weggooien): de `merge` van persist laat het oude `language`-veld vallen.
- Tests aanpassen:
  - [src/App.test.tsx](src/App.test.tsx): test `switches language` weg, `setLanguage('nl')` in `beforeEach` weg.
  - [src/components/SetupScreen.test.tsx](src/components/SetupScreen.test.tsx): `setLanguage`-aanroepen weg; de Engelse test (r. ~152) schrappen of naar NL omzetten.
  - [src/store/gameStore.test.ts](src/store/gameStore.test.ts): `setLanguage` weg, test `keeps the language when the game is reset` weg.
  - [src/i18n/i18n.test.ts](src/i18n/i18n.test.ts): alleen de interpolatie-test (NL) houden.
  - [src/lib/turn.test.ts](src/lib/turn.test.ts) (r. ~131): `en`/`li`-asserts weg, `translate(key, params)`.

### 4. "Nieuw spel"-knop weg → klik op het logo ✅

- De knop uit de topbar halen. Het logo wordt een `<button>` (zonder knop-styling, `cursor: pointer`) met `aria-label="Nieuw spel"`; klik → bestaande `window.confirm(t('app.newGameConfirm'))` → `resetGame()`.
- Alleen klikbaar buiten de setup-fase (zoals de huidige knop).
- **Topbar verdwijnt tijdens het spel** (die bevat dan alleen nog het logo). Voorstel: `.game` krijgt een grid met het logo bovenaan de bordkolom en de sidebar over de volle hoogte:

  ```
  grid-template-areas:
    "logo  sidebar"
    "board sidebar";
  ```

  Zo krijgt de sidebar de ~5,5rem van de topbar erbij. Het logo blijft **linksboven** (links uitgelijnd in die rij). Het bord is hoogte-begrensd, dus dat wordt ~10% kleiner.

- In setup- en eindscherm mag de topbar met logo blijven zoals nu.

### 5. Shop-knop verplaatsen + icoontje ✅

- Shop-knop uit de knoppenrij in [src/components/TurnControls.tsx](src/components/TurnControls.tsx) halen.
- Nieuwe plek: klein icoonknopje (winkelmandje/cadeautas, inline SVG zoals de andere iconen) in de rij van het **actieve team** in [src/components/TeamPanel.tsx](src/components/TeamPanel.tsx), rechts naast het geld. Kost geen extra hoogte en hoort logisch bij "het geld van dit team".
- Prop `onOpenShop?: () => void` verhuist van `TurnControls` naar `TeamPanel`; alleen getoond als `canShop(...)` waar is (zelfde logica als nu in [src/App.tsx](src/App.tsx)).
- `aria-label` / `title` blijft `t('shop.open')` ("Shop"), zodat de test `getByRole('button', { name: 'Shop' })` blijft werken.

### 6. Spelers blijven zichtbaar ✅

De spelersnamen worden al getoond in `TeamPanel` (ook in compact-modus tijdens het rad). Dit is een **randvoorwaarde**: niet verbergen om ruimte te winnen. Controleren dat ze bij 4 teams met veel/lange namen niet buiten beeld vallen.

### 7. "Dobbel!"- en "Draai!"-knop weg → klik op dobbelsteen / rad ✅

**Dobbelsteen** ([src/components/Die.tsx](src/components/Die.tsx)):

- Nieuwe optionele prop `onClick?: () => void`. Als gezet: een transparante `<button>` met `aria-label={t('turn.roll')}` ("Dobbel!") ligt over de steen; het buitenste element blijft een `div` (wisselen van elementtype zou de kubus-animatie opnieuw mounten en de worp breken).
- `TurnControls` geeft `onClick={onRoll}` mee alleen in stap `preRoll`; de knoppenrij voor `preRoll` verdwijnt.
- Visuele hint dat hij klikbaar is: `cursor: pointer` + zachte puls/gloed (via CSS-animatie, uit bij `prefers-reduced-motion`). Geen extra tekst (kost ruimte).

**Rad** ([src/components/Wheel.tsx](src/components/Wheel.tsx)):

- De "Draai!"-knop onder het rad weg; het rad zelf (`wheelArea`) wordt een `<button>` met `aria-label={t('wheel.spin')}`, `disabled` tijdens draaien of als `resolved`.
- Zelfde hint (pointer + puls) zolang er gedraaid kan worden.
- Levert in de rad-stap ook ruimte op (de knop van ~3rem valt weg), wat het rad groter kan maken.

**"Beëindig beurt"** blijft voorlopig een knop (niet genoemd in polish2). Wel `btn` i.p.v. `btn large` overwegen (scheelt ~1,5rem).

Tests: `getByRole('button', { name: 'Dobbel!' })` en `{ name: 'Draai!' }` blijven werken dankzij de aria-labels; nalopen in `App.test.tsx` en een Wheel/Die-test toevoegen voor "klik start de worp/draai, niet klikbaar buiten de juiste stap".

## Ronde 2

Gemeten na stap 0–7 (1920×1080, 4 teams, korte namen, stap `preRoll`): de sidebar eindigt op 987 van 1056px, dus nog maar ~3rem over. In `postTile` komen er een melding (~3rem) en de knop "Beëindig beurt" (`btn large`, ~5rem) bij, en dan past het niet meer. Lange teamnamen lopen daarnaast over twee regels en maken elke teamrij hoger.

### 8. Teamindeling: langer animeren, geluid, speler voor speler op een knop ✅

Nu ([src/components/useTeamDraw.ts](src/components/useTeamDraw.ts) + `drawTimeline` in [src/lib/setup.ts](src/lib/setup.ts)): alle spelers worden automatisch achter elkaar ingedeeld; per speler gaat de spotlight één ronde over de teams (70ms per sprong, vertragend) en dan naar het eigen team. Geen geluid per sprong.

Nieuw:

- **Per speler op een knop drukken.** In de stap `teams` wordt de kaart van de volgende speler (nu `.current` in `.stage`) zelf een grote knop met **de naam van die speler** erop (bv. "Annemarie"; `aria-label` via nieuwe sleutel `setup.drawPlayer`: "Deel {name} in"). Klik → de spotlight gaat lopen en de kaart vliegt daarna naar het team; daarna verschijnt de knop met de naam van de volgende speler. Tijdens het lopen is de knop uitgeschakeld. De eerste speler start ook pas na een klik. Zelfde gloed-hint als dobbelsteen/rad zolang hij klikbaar is.
- **Langer over de teams.** Spotlight gaat `drawRounds` volle rondes over de teams (voorstel 3) voordat hij op het eigen team uitkomt, met een langzamere basis (`drawHopMs` voorstel 110) en dezelfde vertraging naar het einde. Met 4 teams is dat ~3s per speler.
- **Geluid.**
  - Per sprong de bestaande `wheeltick.mp3` (zelfde tik als het rad; via `Howl`, zoals in `Wheel.tsx`).
  - Bij het landen van de kaart in het team `sfx.land()` (bel).
  - Na de laatste speler blijft de bestaande fanfare + confetti.
- **Overslaan** blijft: deelt alle resterende spelers in één keer in (met fanfare).
- Techniek:
  - `drawTimeline` wordt `playerTimeline(team, teamCount, timing)`: frames voor één speler (sprongen + landing). `useTeamDraw` krijgt een `next()` die de timeline van de volgende speler afspeelt, plus `spinning` (knop uit) naast `drawing`.
  - Nieuwe config in `gameConfig.animation`: `drawRounds`, `drawTeamHopMs` (los van `drawSettleMs`, die ook voor de spelerswissel in het spel gebruikt wordt).
- Tests:
  - [src/lib/setup.test.ts](src/lib/setup.test.ts): `drawTimeline`-test ombouwen naar `playerTimeline` (aantal sprongen = rondes × teams + team, eindigt op het eigen team, tijden oplopend).
  - [src/components/SetupScreen.test.tsx](src/components/SetupScreen.test.tsx): test `reveals the teams by itself…` wordt "deelt pas in na een klik op de spelersknop" (fake timers: zonder klik gebeurt er niets, na klik op `Deel <naam> in` + tijd staat die speler in een team).

### 9. Pion kiezen: knoppen onderaan vallen buiten beeld ✅

Uitgevoerd: één rij van 8, kaarten even hoog, `<html lang="nl">` voor afbreken van lange namen. Teams in de indeling staan ook op één rij (max 4).

Nu: 8 pionnen in een grid van 4 kolommen × 2 rijen, elke kaart ~13rem hoog (icoon 8rem + naam + eigenaar). Samen met topbar, kop, tekst en knoppenrij is dat ~51rem op 45rem scherm.

- Pionnen in **één rij van 8**: `.pawns` naar `repeat(8, 8.5rem)` met `gap: 0.75rem` (~73rem breed, past binnen 77rem). Scheelt een hele rij (~14rem).
- Icoon blijft 4,5 × 8rem; naam/eigenaar mogen op twee regels (bv. "Peperkoekmannetje") met `overflow-wrap: anywhere`.
- Nalopen dat de knoppenrij (Terug / Ongedaan maken / Volgende) volledig in beeld staat op 1920×1080.

### 10. Lange teamnaam: shop-icoon valt buiten beeld ✅

Oorzaak: in [src/components/TeamPanel.module.css](src/components/TeamPanel.module.css) mag `.name` niet krimpen en `.stats` is `nowrap`, dus een lange naam duwt geld + shop-knop uit de kaart.

- `.name` mag krimpen (`min-width: 0`); de naamtekst krijgt een eigen `<span>` met `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`. Volledige naam in `title`. `.stats` krijgt `flex-shrink: 0`.
- Daarmee blijft elke teamrij één regel hoog, wat ook stap 11 helpt.
- Bij de bron begrenzen: teamnaam-invoer in de setup `maxLength={16}`, zodat afkappen een uitzondering is.
- Test: lange teamnaam → shop-knop blijft aanwezig (in jsdom alleen aanwezigheid te testen; zichtbaarheid in de browser nalopen).

### 11. Bij 4 teams valt "Beëindig beurt" buiten beeld ✅

Gemeten (1920×1080, 4 teams, lange namen, `postTile`): knop eindigt op 913 van 1056px. Compacte dobbelsteen via CSS `zoom: 0.6`.

Budget in `postTile` (4 teams, schatting):

| Onderdeel                             | Nu         | Na stap 11 |
| ------------------------------------- | ---------- | ---------- |
| Teamlijst (4 teams, namen op 1 regel) | ~23,5rem   | ~23,5rem   |
| Beurttekst + gap                      | ~3,4rem    | 0          |
| Dobbelsteen + marges + gap            | ~11,3rem   | ~7,5rem    |
| Melding (1–2 regels) + gap            | ~3,5rem    | ~3,5rem    |
| "Beëindig beurt" + gap                | ~5,9rem    | ~4,3rem    |
| **Totaal** (beschikbaar ~43rem)       | **~48rem** | **~39rem** |

Maatregelen:

1. Stap 10 (namen op één regel) – voorkomt dat lange namen er nog rijen bij maken.
2. Dobbelsteen kleiner buiten de worp: in `postTile` (en `question`) een compacte variant van ~5rem met minder marge; tijdens `preRoll`/`rolling` blijft hij 8rem. Het buitenste vak krimpt echt (width/height), de kubus erin schaalt mee via `transform: scale` (alleen `transform` schalen verkleint de layout niet), en het element blijft hetzelfde zodat de kubus-animatie niet opnieuw mount.
3. "Beëindig beurt" als `btn` in plaats van `btn large`.
4. **Beurttekst "Team X is aan de beurt" weg** (besloten), ~3,4rem winst. In ruil daarvoor het actieve team in [src/components/TeamPanel.tsx](src/components/TeamPanel.tsx) duidelijker markeren:
   - Achtergrond van de kaart getint in de teamkleur (`color-mix` met `--panel`), outline in de teamkleur i.p.v. geel, plus gloed (`box-shadow` in teamkleur) die zacht pulseert (uit bij `prefers-reduced-motion`).
   - Andere teams iets gedimd (`opacity: 0.7`), zodat het contrast ook op afstand (tv) opvalt.
   - Bestaande `scale(1.03)` blijft.
   - Toegankelijk: `aria-current="true"` op het actieve `<li>`.
   - De sleutel `app.turn` vervalt; [src/i18n/i18n.test.ts](src/i18n/i18n.test.ts) gebruikt een andere sleutel (bv. `app.wins`) voor de interpolatie-test.
   - Tests in [src/App.test.tsx](src/App.test.tsx) die `getByText('Team Rood is aan de beurt')` gebruiken, worden `getByRole('listitem', { current: true })` + teamnaam.

Meten in de browser: 4 teams, lange namen, 3 spelers per team, stap `postTile` met de langste melding (spelerswissel).

## Volgorde

1. ✅ Stap 0 + 2 + 3 (begrenzen en puur weghalen, laag risico).
2. ✅ Stap 4 (topbar weg, logo als knop) → grootste ruimtewinst.
3. ✅ Stap 7 (klikbare dobbelsteen/rad) en stap 5 (shop-icoon in teamrij) samen, want beide halen de knoppenrij leeg.
4. ✅ Meten met 4 teams op 16:9 in de browser (`preRoll` en rad passen).
5. ✅ Stap 10 + 11 (teamnamen op één regel, compacte dobbelsteen in `postTile`) en opnieuw meten in `postTile`.
6. ✅ Stap 9 (pionnen op één rij).
7. ✅ Stap 8 (teamindeling per klik, langer, met geluid).
8. ✅ CI-checks: lint, format:check, test, build.
