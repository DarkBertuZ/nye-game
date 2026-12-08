# Polijstplan basisspel

> Aanvulling op [plan.md](plan.md), los van Fase 3 (content, wordt parallel door een andere contributor gebouwd). Versie 0.3 — P1–P8 geïmplementeerd (branch `polish`); geluid gesynthetiseerd i.p.v. bestanden.
> Uitgangspunt: de stand na Fase 0–2 (commit `5b55033`).

## 1. Overzicht

| #   | Onderwerp                              | Kern van de aanpak                                                              | Raakt aan                                     |
| --- | -------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------- |
| P1  | Legenda + start/finish-vakje           | Tekst i.p.v. nummer, gedeelde kleur, legenda alleen speelbare vakjes            | `Board`                                       |
| P8  | Slang met kop en staart                | Taps toelopend lijf langs de bestaande curve, kop met ogen/tong, puntige staart | `Board` (`Snake`), nieuw `lib/snake.ts`       |
| P2  | Wheel-segmenten in random volgorde     | Segmentvolgorde schudden bij elke nieuwe wheel                                  | `TurnWheel`, `lib/board.ts` (`shuffle`)       |
| P3  | Geluid + fanfares + winst              | Geluid gesynthetiseerd met Web Audio, confetti bij teams en winst               | `App`, nieuw `lib/sfx.ts`, `lib/confetti.ts`  |
| P4  | 3D-dobbelsteen                         | CSS-3D-kubus (`preserve-3d`), tuimelen met `motion`, eindigt op het juiste vlak | `Die`                                         |
| P5  | Pionnen als object + hoed-anker        | SVG-pionset zonder gezicht, hoed op de bovenkant, teamkleur in de voet          | nieuw `Pawn`, `config/types.ts`, `Board`      |
| P6  | Teams trekken met animatie + pionkeuze | Uitslag vooraf berekend, daarna speler voor speler onthuld; daarna pionkeuze    | `SetupScreen`, `lib/setup.ts`, store (`pawn`) |
| P7  | Geanimeerde beweging over het bord     | `moving`-stap in de store met een pad; bord laat de pion per vakje stappen      | store, `lib/turn.ts`, `Board`, `App`          |

Volgorde: P1 → P8 → P2 → P3 → P4 → P5 → P6 → P7. P1, P8 en P2–P4 zijn klein en onafhankelijk; P5 is nodig voor P6 en P7; P7 hergebruikt de slanggeometrie uit P8. P7 raakt `finishRoll` in de store, waar Fase 3 ook in werkt (vraag kiezen) → zie §4.

## 2. Uitwerking

### P1 — Legenda + start/finish (MUST)

- Vakje 0 toont `Start`, het laatste vakje `Finish` (via i18n: `tile.start` / `tile.finish`), in plaats van het nummer. Tekst gecentreerd en iets kleiner zodat hij op het cadeautje past.
- Start en finish krijgen **dezelfde** eigen kleur (bv. goud `#e0a800` met rood lint), zodat ze samen herkenbaar zijn als "begin/eind".
- Legenda toont alleen speelbare vakjestypes: alles behalve `start`, `finish`, `snake`, `ladder`. Slangen en ladders zijn al herkenbaar aan hun tekening over het bord.
- Slang-/ladder-vakjes krijgen een neutrale kleur (bv. ijsblauw) i.p.v. een eigen kleur; de slang/ladder zelf geeft het type al aan.

**Klaar als**: legenda bevat 7 types, start/finish tonen een woord, tests groen.

### P2 — Wheel-segmenten in random volgorde (MUST)

- `shuffle` uit `lib/board.ts` verhuist naar `lib/random.ts` (gedeeld; `distributePlayers` gebruikt hem ook i.p.v. de eigen Fisher-Yates).
- `TurnWheel` schudt de segmentvolgorde **eenmalig bij mount** (`useState(() => shuffle(entries))`), labels worden daarna apart vertaald. Zo blijft de volgorde stabiel tijdens het draaien en bij een taalwissel, en is hij nieuw bij elke wheel (= elke spin, want het wheel wordt per vraag opnieuw gemount).
- Dubbele opstellingen tussen spins zijn toegestaan; geen extra regels (bv. "niet twee dezelfde kleuren naast elkaar").
- De gewichten blijven gekoppeld aan het segment, dus de kansen veranderen niet.
- Het wie-begint-wheel wordt **niet** geschud (teamnamen in volgorde is overzichtelijker).

**Klaar als**: twee opeenvolgende wheels hebben (meestal) een andere volgorde; unit-test op `shuffle` met geseede rng.

### P3 — Geluid, fanfares en winst (MUST)

- Geluiden worden **gesynthetiseerd met de Web Audio API** in `lib/sfx.ts` (`sfx.teamsFanfare()`, `winFanfare()`, `dice()`, `step()`, `land()`, `slide()`): geen bestanden, geen licenties, werkt offline. Zonder Web Audio (tests) is alles een no-op. De bestaande wheel-tick (MP3 via Howler) blijft zoals hij was.
- Waarom geen bestanden: de CC0-bronnen (Kenney, OpenGameArt, Pixabay/Freesound) laten geen geautomatiseerde download toe (403 / login). Wil je toch echte opnames: zet ze in `public/audio/soundeffects/` en vervang de betreffende `sfx`-functie door een Howler-aanroep. Kandidaten (CC0): Kenney _Music Jingles_ (fanfares), _Casino Audio_ (dobbelsteen), _Impact Sounds_ (`footstep_snow_*` voor stappen).
- **Winst**: winstscherm speelt de win-fanfare en schiet ~4 s confetti vanaf beide zijkanten (`canvas-confetti`, ISC, ~6 kB, respecteert _reduced motion_). Na het trekken van de teams: korte fanfare + één confettiburst. Fase 7-punt "Winst-animatie / confetti" komt hiermee te vervallen.
- De winst gaat pas naar het winstscherm nádat de pion op de finish is aangekomen (P7).
- Tests: `canvas-confetti` wordt in `src/test/setup.ts` gemockt.

**Klaar als**: fanfare + confetti bij winst, tick werkt nog, tests groen.

### P4 — 3D-dobbelsteen (NICE → nu oppakken)

- Pure CSS 3D: een kubus van 6 vlakken (`transform-style: preserve-3d`, `perspective` op de wrapper), elk vlak met de bestaande pip-grid.
- Pure functie `faceRotation(value): { x, y }` in `lib/die.ts` → de rotatie die vlak `value` naar voren draait. Bij het rollen animeert `motion` naar `faceRotation(roll) + n × 360°` op beide assen (plus een kleine hop/schaal), zodat de dobbelsteen tuimelt en op de echte uitslag eindigt. Het "flikkeren door random vlakken" vervalt.
- Interface blijft gelijk (`value`, `rolling`, `onRollEnd`), dus `TurnControls` en de store veranderen niet.
- Geen three.js/react-three-fiber: veel zwaarder dan nodig voor één kubus.
- Unit-test: `faceRotation` geeft voor elke waarde een uniek vlak; component-test: `onRollEnd` wordt aangeroepen.

**Klaar als**: dobbelsteen tuimelt in 3D en eindigt zichtbaar op de gegooide waarde.

### P5 — Pionnen als object (MUST)

**Ontwerp**

- Pionnen zijn speelstukken zoals bij Monopoly, in de winter/oudejaarsstijl. Voorstel (8 stuks, zodat ook bij 6 teams het laatste team nog keuze heeft):

  | Id            | Object            |
  | ------------- | ----------------- |
  | `oliebol`     | Oliebol           |
  | `champagne`   | Champagnefles     |
  | `rocket`      | Vuurpijl          |
  | `clock`       | Klok op 12 uur    |
  | `snowman`     | Sneeuwpop         |
  | `bauble`      | Kerstbal          |
  | `gingerbread` | Peperkoekmannetje |
  | `stocking`    | Kerstsok          |

- Objecten **zonder gezicht**. Eerste iteratie alleen het `head`-slot (hoed); de hoed staat op de bovenkant van het object, overlapt een stukje en staat iets scheef. Resultaat wordt beoordeeld; `face`-slot en gouden skin komen pas daarna aan bod.
- Elke pion staat op een **voet in de teamkleur**: het object is de identiteit van het team, de kleur blijft herkenbaar zoals nu.

**Techniek**

- `PawnId` + `PAWNS` in `src/data/pawns.tsx`: per pion een SVG-tekening in een vaste viewBox (bv. 40 × 60, voet onderaan) plus een hoed-anker:

  ```ts
  interface PawnDef {
    id: PawnId
    art: () => JSX.Element // wordt aangeroepen, niet als component gerenderd
    // Bovenkant van het object: midden-onderkant van de hoed, iets omlaag voor overlap
    head: { x: number; y: number; scale: number; rotate: number } // rotate bv. −12° … +12°
  }
  ```

- `Pawn`-component tekent: voet (teamkleur) → object → `head`-cosmetic, met de transform uit het anker. Hoeden zijn losse SVG-laagjes getekend rond (0,0) = midden-onderkant, zodat ze op elk anker passen.
- De hoeden (feesthoed, hoge hoed, kroon) worden **nu al getekend**, omdat de pasvorm anders niet te controleren is. Kopen/dragen via de shop blijft Fase 4.
- Dev-only previewpagina `http://localhost:5173/?preview=pawns`: raster van alle pionnen × alle hoeden, om de pasvorm te beoordelen.
- Store: `Team.pawn: PawnId`; `TeamSetup` krijgt ook `pawn`. Persist-versie ophogen (oude state wordt gereset).
- Bord: pionnen worden groter dan de huidige bolletjes (~35 px breed). Meerdere pionnen op één vakje staan licht verspreid en overlappend (waaier), de pion van het team aan de beurt staat vooraan en licht op.
- `TeamPanel` toont de pion naast de teamnaam.

**Klaar als**: alle pionnen getekend, preview toont elke combinatie pion × hoed, bord en teampanel tonen pionnen. Daarna evaluatie → besluit over `face`-slot en gouden skin.

### P6 — Teams trekken met animatie + pionkeuze (MUST)

**Teams trekken**

Gekozen: **speler voor speler** (~1 s per speler ≈ 7–8 s bij 7 spelers). Alle namen liggen als kaartjes op een stapel. Per speler: kaartje gaat omhoog, een spotlight springt snel over de teamkolommen en vertraagt (mini-roulette), het kaartje vliegt naar het gekozen team. Alternatief (alles tegelijk als kaarten delen) alleen als dit tegenvalt.

- De uitslag wordt vooraf berekend met de bestaande `distributePlayers` (blijft puur en getest); de animatie onthult alleen. Nieuwe pure helper `dealOrder(groups, rng)` bepaalt de volgorde waarin spelers getrokken worden (geschud, zodat het niet team-voor-team gaat).
- Animatie met `motion`: kaartjes met dezelfde `layoutId` in stapel en teamkolom, zodat ze vanzelf van plek naar plek vliegen.
- Na de laatste speler: `fanfare-teams` + kleine sneeuw/confetti-burst; daarna zijn teamnamen bewerkbaar en zijn de knoppen beschikbaar.
- Knop "Overslaan" (toont meteen de uitslag) en "Opnieuw husselen" (speelt de animatie opnieuw af).
- Tijdens de animatie zijn naamvelden en knoppen (behalve Overslaan) uitgeschakeld.

**Pionkeuze**

Nieuwe stap tussen teams en wie-begint: `players → count → teams (trekking) → pawns → starter → start`.

- De teams kiezen om de beurt een pion, in teamvolgorde (Team 1 eerst); de kiezende team is gemarkeerd met zijn kleur ("Rood, kies je pion").
- Gekozen pionnen zijn grijs en niet meer klikbaar. Klik = kiezen (muis-only); een kleine "ongedaan maken"-knop voor de laatste keuze.
- Daarna kort overzicht van alle teams met hun pion, dan door naar het wie-begint-wheel.
- Store/`GameSetup`: `pawn` per team wordt meegegeven aan `startGame`.

**Tests**: `dealOrder` (alle spelers precies één keer), setup-flow-test met `MotionGlobalConfig.skipAnimations = true` in `src/test/setup.ts` + Overslaan, pionkeuze (gekozen pion niet nog eens kiesbaar).

**Klaar als**: trekking is geanimeerd met fanfare, elk team heeft een eigen pion bij de start.

### P7 — Geanimeerde beweging (MUST)

**Store**

De bestaande (ongebruikte) stap `moving` wordt de kern. `Turn` krijgt een `move`:

```ts
interface Move {
  path: number[] // vakjes inclusief start, bv. [12, 13, 14, 15]
  style: 'walk' | 'slide' | 'climb' // stappen / slang / ladder
  then: 'landing' | 'postTile' // wat er na aankomst gebeurt
}
```

Nieuwe flow:

```mermaid
stateDiagram-v2
    rolling --> moving: finishRoll (walk, then=landing)
    moving --> question: completeMove → vraagvakje
    moving --> postTile: completeMove → geld / leeg
    moving --> moving: completeMove → slang/ladder (slide/climb, then=postTile)
    moving --> finished: completeMove → finish
    positiveWheel --> moving: beweeg-segment (walk, then=postTile)
    negativeWheel --> moving: beweeg-segment (walk, then=postTile)
    positiveWheel --> postTile: overige segmenten
    negativeWheel --> postTile: overige segmenten
```

- `finishRoll` berekent alleen het pad (`walkPath(from, steps, lastTile)`, puur, begrensd op `[0, laatste]`) en zet `step: 'moving'`. De positie van het team verandert pas in `completeMove`.
- `completeMove()` zet de positie op het laatste vakje van het pad en voert daarna uit wat er nu in `finishRoll` staat (`resolveLanding`: finish / jump / geld / vraag). Die logica verhuist naar een eigen functie `resolveTile`, zodat Fase 3 alleen het vraag-kiezen daarin hoeft aan te passen.
- Wheel-verplaatsingen volgen dezelfde route met `then: 'postTile'` (geen kettingreactie, wel winst op de finish).
- Refresh tijdens `moving`: de positie is nog niet bijgewerkt, dus de animatie speelt na het laden gewoon opnieuw af vanaf `path[0]`. De bestaande merge-regel voor `rolling` blijft.

**Animatie (Board)**

- `walk`: de pion springt per vakje in een boogje (omhoog-omlaag, ~250 ms per stap) met `step`-geluid; achteruit werkt hetzelfde.
- Aankomst: squash-and-stretch van de pion + een ring/sneeuwburst op het vakje + `land`-geluid.
- `slide`: de pion glijdt over de middellijn van de slang (`lib/snake.ts` uit P8), zodat pion en tekening exact dezelfde lijn volgen. `climb`: de pion klimt in sprongetjes per sport langs de ladder.
- Na aankomst een **pauze** (`landingDelayMs`, bv. 800 ms) en dán pas `completeMove` → vraag/wheel/melding verschijnt pas daarna.
- Tijdens `moving` zijn alle knoppen uitgeschakeld; de dobbelsteen blijft de worp tonen.
- Timings in `gameConfig.animation` (`stepMs`, `landingDelayMs`, `slideMs`, `dealMs`), zodat ze in Fase 6 te tunen zijn; tests zetten ze op 0 / skippen animaties.

**Tests**: `walkPath` (vooruit, achteruit, begrenzing op 0 en finish), store-flow (`finishRoll` → `moving` → `completeMove` → vraag / slang → `moving` → `postTile` / finish → `finished`), wheel-beweging via `moving`. Bestaande store-tests aanpassen aan de extra stap.

**Klaar als**: elke verplaatsing (dobbel, slang, ladder, wheel) is zichtbaar stap voor stap, met aankomst-effect en pauze vóór de vakjesactie.

### P8 — Slang met kop en staart (MUST)

Nu is de slang een dikke lijn met een bolletje. Eerste stap: kop en staart, zodat hij als slang leest.

- Geometrie naar `lib/snake.ts` (puur): de bestaande bezier-curve van kop (`from`) naar staart (`to`) wordt gesampled tot punten met richting/normaal. Gedeeld met de `slide`-animatie (P7).
- **Lijf**: gesloten pad langs beide zijkanten van de curve, taps toelopend van ~14 px bij de kop naar een punt bij de staart.
- **Kop**: ovaal, iets breder dan het lijf, gedraaid in de richting van de curve; twee oogjes en een gespleten rode tong die naar voren steekt.
- **Staart**: het taps toelopende einde eindigt in een scherpe punt (geen bolletje meer).
- Kleur blijft rood/roze (`#ef476f`) met donkerdere rand; op de zichtbaarheid van pionnen eroverheen letten (slang blijft in de overlay-laag onder de pionnen).
- Later eventueel (NICE): extra kronkel(s) in de curve, ruitpatroon/strepen op het lijf, kerstsjaaltje of muts.
- Unit-test: lijfbreedte neemt af van kop naar staart, eerste/laatste punt liggen op het midden van de vakjes.

**Klaar als**: alle slangen hebben een herkenbare kop bij `from` en een puntige staart bij `to`.

## 3. Raakvlak met plan.md

- §2.1 Spelopzet: stap "pionkeuze" toegevoegd, teams verdelen is geanimeerd.
- §2.2 Bord: legenda alleen speelbare types; start/finish als woord; slang-/ladder-vakjes neutrale kleur; slang met kop en staart.
- §2.3 Beurtverloop: `Moving` wordt echt gebruikt; wheel-beweging loopt ook via `Moving`.
- §2.7 Shop: hoed-tekeningen worden hier al gemaakt; Fase 4 doet kopen/dragen. `face`-slot en gouden skin afhankelijk van de evaluatie in P5.
- §3.2 Componenten: nieuw `Pawn`; `Die` wordt 3D.
- Fase 7: "3D-dobbelsteen" en "Winst-animatie / confetti" vervallen (hier opgepakt); "Extra geluidseffecten" deels.

Na afronding plan.md bijwerken.

## 4. Afstemming met Fase 3

- Conflictgevoelig: `gameStore.ts` (`finishRoll` / vraag kiezen), `App.tsx`, i18n-bestanden.
- Aanpak: P7 haalt de landingslogica eerst als losse refactor (`resolveTile`, zonder gedragswijziging) naar buiten en merget die vroeg, zodat Fase 3 daarop verder kan. Daarna pas de animatie.
- `QuestionCard` en `src/data/` worden in dit plan niet aangeraakt.

## 5. Beslissingen

1. Teams trekken: speler voor speler; alles-tegelijk alleen als dit tegenvalt.
2. Pionnen: de 8 objecten zonder gezicht; eerst alleen de hoed (bovenop, beetje overlap, iets scheef). Daarna evalueren.
3. Pionkeuze in teamvolgorde, vóór het wie-begint-wheel.
4. Wie-begint-wheel wordt niet geschud.
5. Geluiden: vrij te gebruiken; omdat downloaden geblokkeerd werd, zelf gesynthetiseerd (zie P3).
6. Slang-/ladder-vakjes krijgen een neutrale kleur.

## 6. Open punten

1. Na P5: `face`-slot (zonnebril, snor) en gouden skin behouden, aanpassen of schrappen?
2. Na P8: verdere slang-verfraaiing (kronkels, patroon, kerstaccessoire)?
