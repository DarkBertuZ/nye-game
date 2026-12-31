# Implementatieplan NYE-spel

> Uitwerking van [spec.md](spec.md). Versie 0.3 — feedback verwerkt (gulden, cosmetics als shop-MVP, centrale gewichten, logo-onderzoek, muziekuitsluiting, finetune-fase).
> Legenda prioriteit: **MUST** = vereist voor oudejaarsavond, **NICE** = nice-to-have.

## 1. Genomen beslissingen

| Onderwerp                | Beslissing                                                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Speelduur                | ~1 uur                                                                                                                                                                                               |
| Spelers                  | 7 spelers: 2 teams van 2 + 1 team van 3 (generiek: N spelers, N teams)                                                                                                                               |
| Individuele spelers      | Alleen teams tellen; namen zijn puur weergave                                                                                                                                                        |
| Beweging                 | Dobbelsteen 1–6 voor lopen; wheels alleen voor beloning/straf na een vraag                                                                                                                           |
| Bordlengte               | 50 vakjes, instelbaar in config                                                                                                                                                                      |
| Winnen                   | Eerste team dat het laatste vakje bereikt of passeert (ook via wheel)                                                                                                                                |
| Kettingreacties          | Verplaatsingen door wheel/slang/ladder triggeren **geen** nieuw vakje                                                                                                                                |
| Vooruit/achteruit-vakjes | Vaste slangen & ladders op het bord (vast doel per vakje)                                                                                                                                            |
| Vakjesverdeling          | Instelbare gewichten in configbestand                                                                                                                                                                |
| Teamgenoot verliezen     | Negatief wheel: verlies speler → gaat naar een willekeurig kleiner team. Positief wheel: steel speler van het grootste team                                                                          |
| Geld                     | MUST. Valuta: **gulden** (ƒ). Startkapitaal + geldvakje + wheel. Nooit onder 0                                                                                                                       |
| Shop                     | MUST, tijdens eigen beurt wanneer geen vraag/wheel/animatie open is. **MVP = cosmetics voor de pion**; consumables/permanente items zijn NICE, keuze in Fase 6                                       |
| Items gebruiken          | Vóór het dobbelen (uitzonderingen: re-roll, joker, passieve items) — alleen relevant als consumables erin komen                                                                                      |
| Wheel-segmenten          | Instelbaar gewicht per segment (dunne/dikke taartpunten)                                                                                                                                             |
| Gewichten                | Alle gewichten (vakjes + beide wheels) op één plek: `weights` in `game.config.ts`                                                                                                                    |
| Timer                    | Geen                                                                                                                                                                                                 |
| Startspeler              | Random via wheel met teamnamen                                                                                                                                                                       |
| Invoer                   | Toetsenbord beschikbaar bij setup, verder zoveel mogelijk muis-only                                                                                                                                  |
| Taal UI                  | Dropdown: NL, EN, Dialect. Dialectbestand schrijft de gebruiker later (fallback NL)                                                                                                                  |
| Taal vragen              | Engels (gratis API's zijn Engelstalig)                                                                                                                                                               |
| Teamnamen                | Zelf in te voeren, vooraf ingevuld met kleurnaam                                                                                                                                                     |
| Trivia-moeilijkheid      | Start met easy + medium; definitief na bekijken van een preview-sample                                                                                                                               |
| Re-roll                  | Meerdere per beurt toegestaan zolang je ze bezit                                                                                                                                                     |
| PreRoll-items (Wissel)   | Strikt alleen vóór het dobbelen                                                                                                                                                                      |
| Trivia-bron              | [The Trivia API](https://the-trivia-api.com/) (gratis non-commercieel, geen key)                                                                                                                     |
| Logo-bron                | [Simple Icons](https://simpleicons.org/) als basis (CC0, offline, symbool i.p.v. woordmerk waar mogelijk). Geen open database met weggehaalde merknaam gevonden → woordmerken uitfilteren (zie §2.9) |
| Muziekbron               | Eigen MP3's + script dat automatisch begin/midden/eind 15s knipt (ffmpeg)                                                                                                                            |
| Muziekvarianten          | Eerste 15s, middelste 15s, laatste 15s → raad artiest + titel. Eén grote pool, geen genres. Per nummer max. één fragment per spel                                                                    |
| Host-overridepaneel      | NICE                                                                                                                                                                                                 |
| Bordindeling             | Eenvoudigste oplossing eerst (zie §2.2)                                                                                                                                                              |

## 2. Functioneel ontwerp

### 2.1 Spelopzet (MUST)

Schermvolgorde:

1. **Spelers invoeren** — tekstveld + Enter (toetsenbord), lijst met namen, verwijderknop (muis).
2. **Aantal teams** — keuze 2–6, standaard voorgesteld op basis van aantal spelers (7 → 3).
3. **Teams verdelen** — spelers random verdeeld, zo gelijk mogelijk, en speler voor speler onthuld met een animatie + fanfare (overslaan kan). Knop "Opnieuw husselen". Teams krijgen automatisch een kleur (bestaande presets); de teamnaam is een tekstveld, vooraf ingevuld met de kleurnaam (Rood, Blauw, …).
4. **Pion kiezen** — teams kiezen om de beurt (teamvolgorde) een pion; gekozen pionnen zijn niet meer beschikbaar (zie [plan-polish.md](plan-polish.md) P5/P6).
5. **Wie begint** — wheel met de teamnamen; winnaar begint, volgorde daarna met de klok mee.
6. **Start** → bord.

Taal-dropdown staat op elk scherm in de header.

### 2.2 Bord (MUST)

- SVG-grid, slangvormig pad, 50 vakjes (10 kolommen × 5 rijen), instelbaar.
- Vakje 0 = start, laatste = finish.
- **Slangen & ladders**: expliciete lijst `{ from, to }` in de config (vaste posities, getekend als lijnen/curves over het bord).
- **Overige vakjes**: bij spelstart verdeeld volgens gewichten met een "shuffle bag" (aantallen exact proportioneel aan de gewichten, daarna geschud) zodat elke categorie gegarandeerd voorkomt. De indeling wordt opgeslagen in de state, zodat een refresh hetzelfde bord geeft.
- Elk speelbaar vakjestype heeft een eigen kleur + icoon; legenda naast het bord. Start/finish tonen een woord en delen een kleur; slangen/ladders staan niet in de legenda.
- Later eventueel (NICE): regels als "niet twee dezelfde naast elkaar", of een vaste seed.
- Het geheel moet in kerst/winter sfeer gemaakt worden. Denk aan de te gebruiken kleuren, achtergrond, kleine effecten etc...

Vakjestypes:

| Type                   | Gedrag                               | Standaardgewicht  |
| ---------------------- | ------------------------------------ | ----------------- |
| `trivia-sport`         | Meerkeuzevraag (Sport & leisure)     | 2                 |
| `trivia-entertainment` | Meerkeuzevraag (Film & TV)           | 2                 |
| `trivia-food`          | Meerkeuzevraag (Food & drink)        | 2                 |
| `trivia-world`         | Meerkeuzevraag (Science + Geography) | 2                 |
| `music`                | Muziekfragment, reveal → goed/fout   | 3                 |
| `logo`                 | Logo raden, reveal → goed/fout       | 2                 |
| `money`                | +ƒ1000, geen vraag                   | 1,5               |
| `snake` / `ladder`     | Vaste verplaatsing, geen vraag       | expliciet (4 + 4) |

Bij 50 vakjes: 2 (start/finish) + 8 slangen/ladders + 40 verdeeld ≈ 22 trivia, 8 muziek, 6 logo, 4 geld.

Gewichten staan in `weights.tiles` (§2.10).

### 2.3 Beurtverloop (MUST)

```mermaid
stateDiagram-v2
    [*] --> PreRoll
    PreRoll --> PreRoll: Shop / item gebruiken (bv. wissel)
    PreRoll --> Rolling: Dobbel
    Rolling --> Rolled
    Rolled --> Rolling: Re-roll (item, herhaalbaar)
    Rolled --> Moving: Verplaats (automatisch als geen re-roll in bezit)
    Moving --> Finished: finish bereikt
    Moving --> Question: vraagvakje
    Moving --> TileEffect: geld / slang / ladder / leeg
    Question --> Question: "Andere vraag" (zelfde categorie)
    Question --> PositiveWheel: goed / joker
    Question --> NegativeWheel: fout
    Question --> PostTile: fout + schild (wheel overgeslagen)
    PositiveWheel --> PostTile
    NegativeWheel --> PostTile
    PositiveWheel --> Finished: finish bereikt
    TileEffect --> PostTile
    PostTile --> PostTile: Shop
    PostTile --> [*]: Beëindig beurt → volgend team
    Finished --> [*]
```

Regels:

- Positie wordt begrensd op `[0, laatste vakje]`.
- Wheel-verplaatsing triggert geen vakje, behalve finish (= winst).
- Na het vakje blijft het scherm in `PostTile` tot op "Beëindig beurt" wordt geklikt (nodig i.v.m. de shop).
- `PreRoll` slaat niets over: de "Dobbel"-knop is altijd zichtbaar, shop-/itemknoppen ernaast.
- Item-overgangen in het diagram (wissel, re-roll, joker, schild) gelden alleen als die items in de shop komen (NICE, §2.7).

### 2.4 Vraagtypes (MUST)

| Type   | UI                                                                        | Beoordeling                                |
| ------ | ------------------------------------------------------------------------- | ------------------------------------------ |
| Trivia | Vraag + 4 knoppen, team kiest                                             | Automatisch; juiste antwoord wordt getoond |
| Logo   | Groot logo (SVG in merkkleur), knop "Toon antwoord"                       | Host klikt Goed/Fout                       |
| Muziek | Autoplay fragment, knop "Herhaal", knop "Toon antwoord" (artiest – titel) | Host klikt Goed/Fout                       |

Op elke vraag:

- Knop **"Andere vraag"** — pakt een nieuwe vraag uit dezelfde categorie (bij fout/kapotte vraag).
- Knop **"Joker"** — alleen zichtbaar als het team er een heeft.
- Vragen worden binnen een spel niet herhaald (gebruikte IDs in state).

### 2.5 Wheels (MUST)

Segmenten hebben een gewicht (= grootte van de taartpunt = kans). Segmenten die niet van toepassing zijn worden niet getoond (zie §2.6). Gewichten staan in `weights.positiveWheel` / `weights.negativeWheel` (§2.10); gewicht 0 = segment uit. Onderstaande waarden zijn startwaarden, definitief in Fase 6.

**Positief wheel**

| Segment          | Effect                                             | Gewicht |
| ---------------- | -------------------------------------------------- | ------- |
| +1               | 1 vooruit                                          | 2       |
| +2               | 2 vooruit                                          | 2       |
| +3               | 3 vooruit                                          | 2       |
| +10              | 10 vooruit                                         | 0,5     |
| −1               | 1 achteruit                                        | 1       |
| +ƒ1000           | geld                                               | 1,5     |
| Niks             | —                                                  | 1       |
| Steel teamgenoot | random speler van het grootste team naar jouw team | 1       |

**Negatief wheel**

| Segment            | Effect                                                   | Gewicht |
| ------------------ | -------------------------------------------------------- | ------- |
| −1                 | 1 achteruit                                              | 2       |
| −2                 | 2 achteruit                                              | 2       |
| −3                 | 3 achteruit                                              | 1,5     |
| +1                 | 1 vooruit                                                | 1       |
| +ƒ500              | geld                                                     | 1       |
| −ƒ1000             | geld (min. ƒ0)                                           | 1       |
| Bankroet           | geld → ƒ0                                                | 0,5     |
| Niks               | —                                                        | 1       |
| Verlies teamgenoot | random speler van jouw team naar een random kleiner team | 1       |

Verwachte netto-verplaatsing per beurt ≈ 3,5 (dobbel) + ~0,4 (wheels bij 60% goed) ≈ 3,9 → ~13 beurten per team om 50 vakjes te halen → met 3 teams ~40 beurten ≈ 1 uur bij ~1,5 min/beurt.

### 2.6 Teamgenoten verschuiven (MUST)

Generieke regel (werkt ook bij andere teamgroottes dan 2/2/3):

- **Verlies teamgenoot** (negatief): als jouw team groter is dan het kleinste team gaat een random speler van jouw team naar een random team uit de kleinste teams.
- **Steel teamgenoot** (positief): als er een team groter is dan het jouwe krijg je een random speler van een random grootste team.
- Kan dat niet door de teamgroottes (bv. allemaal even groot) → een random speler van jouw team ruilt met een random speler van een ander team. Het segment heet dan "Wissel speler". Het schild dat blokkeert: bij stelen dat van het andere team, bij verliezen dat van jouw team.
- Beide segmenten staan altijd op het wheel; de kanskaart "Dief" volgt dezelfde regels (zonder schild).
- Animatie/melding: "Anna wisselt van Blauw naar Rood".

Bij 2/2/3: de 2-teams zien "Steel", het 3-team ziet "Verlies".

### 2.7 Geld & shop (MUST)

**Valuta**: gulden, weergegeven als `ƒ` (bv. ƒ1000). Het woord "gulden" loopt via i18n.

**Inkomsten**: startkapitaal ƒ500, geldvakje +ƒ1000, wheel (+ƒ1000 / +ƒ500 / −ƒ1000 / bankroet). Nooit onder 0.
Geschat inkomen per team per spel ≈ ƒ2000–2500 → prijzen hierop afgestemd (alles in config, bijstellen in Fase 6).

**Shop**: modal met alle items, prijs, bezit; kopen uitgeschakeld bij te weinig gulden. Bereikbaar in `PreRoll` en `PostTile`.

**MVP: cosmetics voor de pion (MUST)** — voorlopige lijst, definitief in Fase 6.

| Item        | Slot    | Prijs |
| ----------- | ------- | ----- |
| Feesthoed   | Hoofd   | ƒ300  |
| Hoge hoed   | Hoofd   | ƒ500  |
| Kroon       | Hoofd   | ƒ1000 |
| Zonnebril   | Gezicht | ƒ300  |
| Snor        | Gezicht | ƒ300  |
| Gouden pion | Skin    | ƒ2000 |

- Puur cosmetisch, geen invloed op het spel.
- Gekocht = in bezit van het team; per slot één actief, wisselbaar in de shop.
- Getekend als SVG-laagjes op de pion (geen externe assets nodig).

**Kandidaat-items (NICE)** — nog niet zeker welke erin komen; keuze, prijzen en implementatie in Fase 6.

| Item               | Soort             | Wanneer     | Effect                                                   | Prijs |
| ------------------ | ----------------- | ----------- | -------------------------------------------------------- | ----- |
| Re-roll            | Consumable        | Rolled      | Gooi opnieuw na het zien van de worp                     | ƒ400  |
| Wissel             | Consumable        | PreRoll     | Wissel positie met een random ander team                 | ƒ1000 |
| Schild             | Consumable        | Passief     | Bij fout antwoord wordt het negatieve wheel overgeslagen | ƒ600  |
| Joker              | Consumable        | Question    | Vraag overslaan, telt als goed → positief wheel          | ƒ700  |
| Slangenverzekering | Consumable        | Passief     | Volgende slang heeft geen effect                         | ƒ500  |
| Dobbel +1          | Permanent, max 1× | Passief     | Dobbelsteen wordt 2–7                                    | ƒ2500 |
| 50/50-light        | Permanent, max 1× | Passief     | Bij trivia is 1 fout antwoord vooraf weggestreept        | ƒ1500 |
| Bordthema          | Cosmetic          | Eigen beurt | Bord in ander kleurenthema tijdens jouw beurt            | ƒ500  |

Passieve consumables worden automatisch verbruikt, met een duidelijke melding ("Schild gebruikt!").
Komen er functionele items bij, dan speelt de vraag uit de spec (kopen spelers dan nog cosmetics?) opnieuw → meenemen in Fase 6.

### 2.8 Taal (MUST)

- Eigen lichtgewicht i18n (geen library): `src/i18n/nl.ts`, `en.ts`, `li.ts` (dialect).
- `nl.ts` is de bron; de andere bestanden zijn getypeerd als `Partial` van NL, ontbrekende keys vallen terug op NL.
- Hook `useT()` + taalkeuze in de store (bewaard in localStorage).
- Dialect wordt default zodra `li.ts` gevuld is; tot die tijd NL.
- Vraaginhoud blijft Engels.

### 2.9 Content (MUST)

**Trivia** — `scripts/fetch-trivia.ts`

- Haalt eenmalig (tijdens voorbereiding, niet tijdens het spel) vragen op bij The Trivia API: per subcategorie ~50 vragen, moeilijkheid easy + medium, `isNiche=false`.
- Flag `--preview`: haalt een klein sample (bv. 5 per subcategorie per moeilijkheid) en print ze leesbaar, om de moeilijkheid te kiezen vóór de volledige run. Moeilijkheden zijn een CLI-argument.
- Mapping: sport → `sport_and_leisure`, entertainment → `film_and_tv`, food → `food_and_drink`, world → `science` + `geography`.
- Schrijft `src/data/generated/trivia.json` (wel gecommit → spel werkt offline).
- Max 50 per request, 20 requests / 5s → ruim voldoende.

**Logo's** — `src/data/logos.ts`

Onderzoek: bestaat er een logo-database waaruit de merknaam al is verwijderd?

| Bron                             | Naam verwijderd?                                                                                             | Gebruik                                                                                                       | Oordeel                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Logo-quizgames (Logos Quiz e.d.) | Ja, handmatig bewerkt                                                                                        | Proprietary; geen open dataset. GitHub-repo's met "logo quiz" zijn kleine hobbyprojecten zonder bruikbare set | Niet bruikbaar                 |
| Simple Icons                     | Grotendeels: richtlijn is "isoleer het icoon van tekst"; merken zonder los symbool staan er als woordmerk in | CC0-data, npm, volledig offline, monochroom pad + merkkleur                                                   | **Basis**                      |
| Brandfetch Brand API             | Ja: aparte `symbol`-variant + tags `wordmark` / `symbol` / `combination`                                     | API-key nodig; logo-afbeeldingen moeten gehotlinkt worden (niet opslaan) → internet nodig tijdens het spel    | Hooguit hulpmiddel bij cureren |
| SVGL                             | Aparte `route` (icoon) en `wordmark`                                                                         | Gratis API, maar vooral tech/software-merken                                                                  | Te weinig consumentenmerken    |

Conclusie: er is geen kant-en-klare open set; de logo-quizgames bewerken hun logo's zelf. Aanpak:

- Gecureerde lijst van ~60–80 bekende merken uit `simple-icons` (named imports → tree-shaking).
- Dev-only preview-pagina die alle kandidaten **zonder naam** toont, zodat we snel woordmerken en logo's met (een deel van) de naam eruit pikken.
- Woordmerken (bv. Coca-Cola): uitsluiten. Optioneel (NICE) een handvol iconische woordmerken zelf maskeren in Inkscape → eigen SVG's in `src/data/logos-custom/`.
- Weergave: SVG-pad in merkkleur, groot in beeld.

**Muziek** — `scripts/cut-music.ts`

- Gebruiker zet eigen MP3's in `public/audio/copyright/fullsongs/` (gitignored).
- Script leest artiest/titel uit ID3 via `ffprobe`, knipt met `ffmpeg` drie fragmenten van 15s (begin, midden, laatste 15s vóór het einde) naar `public/audio/copyright/fragments/` (gitignored) en schrijft een manifest `src/data/generated/music.json` (gitignored).
- Optioneel per nummer een eigen startpunt voor het "midden"-fragment (refrein) via een klein override-bestand.
- Uitsluiting: per nummer wordt max. één fragment per spel gebruikt; daarna valt het hele nummer af. Gebruikte fragmenten staan in `usedQuestionIds` als `<songId>:<variant>`.
- App laadt het manifest via `import.meta.glob` zodat build/tests ook werken als het ontbreekt (muziekvakjes vallen dan terug op trivia).
- Vereist: `ffmpeg` geïnstalleerd op de machine waar het script draait.
- Behoefte: ~30 nummers (elk max. 1× per spel; de 3 varianten zorgen voor afwisseling tussen spellen).

**Benodigde hoeveelheid** (incl. reserve voor "Andere vraag"): ~200 trivia, ~60 logo's, ~30 nummers.

### 2.10 Configbestand (MUST)

`src/config/game.config.ts` — TypeScript i.p.v. `.properties`, zodat typfouten bij de build opvallen. Bevat alles wat getuned moet worden:

```ts
export const gameConfig = {
  board: {
    tileCount: 50,
    columns: 10,
    snakesAndLadders: [
      { from: 4, to: 14 },
      { from: 9, to: 21 },
      { from: 20, to: 33 },
      { from: 28, to: 38 },
      { from: 17, to: 7 },
      { from: 26, to: 15 },
      { from: 36, to: 24 },
      { from: 47, to: 35 },
    ],
  },
  die: { min: 1, max: 6 },
  economy: { currencySymbol: 'ƒ', startMoney: 500, moneyTileReward: 1000 },

  // Alle gewichten op één plek; 0 = uit
  weights: {
    tiles: {
      'trivia-sport': 2,
      'trivia-entertainment': 2,
      'trivia-food': 2,
      'trivia-world': 2,
      music: 3,
      logo: 2,
      money: 1.5,
    },
    positiveWheel: {
      'move+1': 2,
      'move+2': 2,
      'move+3': 2,
      'move+10': 0.5,
      'move-1': 1,
      'money+1000': 1.5,
      nothing: 1,
      'steal-player': 1,
    },
    negativeWheel: {
      'move-1': 2,
      'move-2': 2,
      'move-3': 1.5,
      'move+1': 1,
      'money+500': 1,
      'money-1000': 1,
      bankrupt: 0.5,
      nothing: 1,
      'lose-player': 1,
    },
  },

  // Wat elk wheel-segment doet; gewicht staat hierboven
  wheelSegments: {
    'move+1': { type: 'move', steps: 1 },
    'money+1000': { type: 'money', amount: 1000 },
    bankrupt: { type: 'bankrupt' },
    'steal-player': { type: 'steal-player' },
    // ...
  },

  shop: {
    cosmetics: [
      { id: 'party-hat', slot: 'head', price: 300 },
      // ...
    ],
    items: [], // kandidaat-items (NICE), invullen in Fase 6
  },
} satisfies GameConfig
```

- `weights` is de enige plek waar kansen staan: vakjesverdeling, positief wheel en negatief wheel.
- Het type `GameConfig` dwingt af dat elke wheel-gewicht-key een bestaand segment in `wheelSegments` is; een segment toevoegen = effect definiëren + gewicht geven.
- Het wie-begint-wheel heeft gelijke kansen en staat daarom niet in `weights`.

### 2.11 Host-paneel (NICE)

Verborgen paneel (bv. sneltoets of klein tandwieltje): pion naar vakje zetten, geld aanpassen, speler verplaatsen, beurt overslaan, huidige vraag annuleren. Tot die tijd: "Andere vraag"-knop + reset als vangnet.

## 3. Technisch ontwerp

### 3.1 Store (`src/store/gameStore.ts`)

Huidige store (teams, score, `moveCurrentTeam`, `nextTurn`) wordt uitgebreid. Schets:

```ts
type Phase = 'setup' | 'playing' | 'finished'
type TurnStep =
  | 'preRoll'
  | 'rolling'
  | 'rolled'
  | 'moving'
  | 'question'
  | 'positiveWheel'
  | 'negativeWheel'
  | 'postTile'

interface Team {
  id: string
  name: string
  color: string
  players: string[]
  position: number
  money: number // gulden
  inventory: Partial<Record<ItemId, number>>
  cosmetics: CosmeticId[] // in bezit
  equipped: Partial<Record<CosmeticSlot, CosmeticId>>
}

interface GameState {
  phase: Phase
  language: Locale
  board: Tile[] // gegenereerd bij start, persisted
  teams: Team[]
  turnOrder: string[]
  currentTeamIndex: number
  turn: { step: TurnStep; roll?: number; questionId?: string; message?: string }
  usedQuestionIds: string[] // muziek als `<songId>:<variant>`
  // acties: setupTeams, startGame, roll, confirmMove, answer, applyWheel,
  //         buyItem, useItem, endTurn, resetGame
}
```

- Spelregels als **pure functies** in `src/lib/` (beweging, wheel-effecten, teamgenoot-verschuiving, bordgeneratie, shop) → goed testbaar; de store roept ze aan.
- Persist-`version` ophogen; bij versieverschil state resetten (geen migratie nodig).
- Refresh tijdens een animatiestap (`rolling`, `moving`, wheel draait) → hervatten vanaf de laatste stabiele stap.

### 3.2 Componenten

| Component        | Status   | Wijziging                                                                                                                        |
| ---------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `Board`          | Bestaand | 50 vakjes, kleuren per type, slangen/ladders, legenda, cosmetics op pionnen                                                      |
| `Wheel`          | Bestaand | Generiek: `segments: { label, color, weight }[]`, gewogen hoeken, returnt segment. Hergebruikt voor positief/negatief/wie-begint |
| `lib/wheel.ts`   | Bestaand | `segmentPath`/`spinTarget` met gewogen segmenten                                                                                 |
| `QuestionCard`   | Bestaand | Opsplitsen: `MultipleChoiceQuestion`, `RevealQuestion` (logo/muziek), gedeelde "Andere vraag"/"Joker"-knoppen                    |
| `AudioClip`      | Bestaand | Autoplay + herhaal                                                                                                               |
| `TeamPanel`      | Bestaand | Spelers, gulden, cosmetics/inventory per team                                                                                    |
| `Die`            | Nieuw    | Geanimeerde dobbelsteen (2D, MUST; 3D NICE)                                                                                      |
| `SetupScreen`    | Nieuw    | Spelers, teams, husselen, wie-begint-wheel                                                                                       |
| `TurnControls`   | Nieuw    | Dobbel / Verplaats / Re-roll / Shop / Beëindig beurt                                                                             |
| `Shop`           | Nieuw    | Modal met cosmetics (kopen + aan/uit per slot); later kandidaat-items                                                            |
| `LanguageSelect` | Nieuw    | Dropdown NL/EN/Dialect                                                                                                           |
| `Toast`          | Nieuw    | Meldingen (teamgenoot wissel, schild gebruikt, …)                                                                                |

### 3.3 Tests

- Unit (Vitest): bordgeneratie (aantallen per type, start/finish, slangen/ladders binnen bereik), gewogen wheel, wheel-effecten, teamgenoot-regels, shop (kopen, saldo, cosmetic per slot), muziekfragment-uitsluiting (max. 1 fragment per nummer), config-validatie (gewicht-keys bestaan), beurt-state-machine.
- Component: setup-flow, vraag beantwoorden, shop kopen.
- Elke fase eindigt groen op `npm run typecheck && npm run lint && npm test`.

## 4. Fasering

Elke fase levert een speelbaar geheel op.

### Fase 0 — Fundament (MUST)

- `game.config.ts` + types, incl. centrale `weights`-sectie.
- i18n-infrastructuur (`nl.ts`, `en.ts`, lege `li.ts`), `useT()`, `LanguageSelect`.
- Store-model uitbreiden (teams met spelers/money/inventory/cosmetics, `turn`-object), persist-versie ophogen.
- Wheel generaliseren naar gewogen segmenten met labels.

**Klaar als**: bestaande flow werkt nog, taal wisselbaar, tests groen.

### Fase 1 — Kern-spelloop (MUST)

- Dobbelsteen-component (2D geanimeerd), dobbelen vervangt het huidige bewegingswheel.
- Bord 50 vakjes + bordgeneratie (shuffle bag) + kleuren + legenda.
- Slangen & ladders (tekenen + effect).
- Beurt-state-machine incl. `PostTile` + "Beëindig beurt".
- Trivia-meerkeuze met de bestaande voorbeeldvragen.
- Positief/negatief wheel met beweeg-effecten; finish/winst.

**Klaar als**: volledig spel van start tot finish speelbaar met dummyvragen.

### Fase 2 — Spelopzet (MUST)

- Setup-scherm: spelers invoeren, aantal teams, random verdelen, husselen, teamnamen aanpassen.
- Wie-begint-wheel.
- TeamPanel met spelersnamen.

### Fase 3 — Content (MUST)

- `scripts/fetch-trivia.ts` + gegenereerde `trivia.json`.
- Logo-quiz (`simple-icons`, gecureerd via preview-pagina zonder namen, woordmerken eruit, `RevealQuestion`).
- `scripts/cut-music.ts` + manifest + muziek-`RevealQuestion` met autoplay/herhaal + max. één fragment per nummer per spel.
- "Andere vraag"-knop, geen herhaling van vragen.

**Klaar als**: alle vakjestypes hebben echte inhoud.

### Fase 4 — Economie & shop (MUST)

- Geld (gulden): startkapitaal, geldvakje, wheel-segmenten, bankroet, clamp op 0.
- Teamgenoot verliezen/stelen + meldingen.
- Shop-modal met cosmetics voor de pion (kopen, per slot aan/uit, tekenen op de pion).

**Klaar als**: volledige MVP-feature-set speelbaar.

### Fase 5 — Testspel (MUST)

- Proefpotje met de echte groep (of simulatie via script: duizenden gesimuleerde potjes → gemiddelde duur in beurten, verdeling posities/geld).
- Bevindingen noteren als input voor Fase 6.
- Dialectbestand invullen (gebruiker).

### Fase 6 — Finetunen & validatie (MUST)

- **Wheel-config**: segmenten en gewichten bijstellen in `weights.positiveWheel` / `weights.negativeWheel`; eventueel segmenten toevoegen/schrappen.
- **Bord-config**: bordlengte, `weights.tiles`, posities van slangen & ladders.
- **Shop uitbreiden**: bepalen welke kandidaat-items (§2.7) erin komen, prijzen vaststellen, implementeren incl. de item-overgangen in de beurtflow (§2.3). Cosmetics-lijst en -prijzen definitief maken.
- **Trivia valideren**: alle vragen in `trivia.json` doorlopen; foute, verouderde, dubbelzinnige of te moeilijke vragen afkeuren. `npm run review-trivia` schrijft een leesbaar overzicht; afgekeurde ID's gaan in `src/data/trivia-blocklist.ts` en worden bij het laden gefilterd. Aanvullen tot er weer genoeg vragen per categorie zijn.

**Klaar als**: config definitief, shop compleet, alle trivia gecheckt, simulatie/testspel binnen ~1 uur.

### Fase 7 — Nice-to-have (op volgorde van waarde/moeite)

1. Host-overridepaneel.
2. Extra geluidseffecten (goed/fout, geld, bankroet). Dobbel, stappen, fanfares en winst zijn al gedaan in [plan-polish.md](plan-polish.md).
3. Bordthema's (shop-item).
4. Zelf gemaskeerde woordmerk-logo's.
5. ~~3D-dobbelsteen.~~ Gedaan (plan-polish P4).
6. ~~Winst-animatie / confetti.~~ Gedaan (plan-polish P3).
7. Bordindeling-regels of vaste seed.
8. Niet-grid bordvorm.

## 5. Bevestigde aannames & open punten

Bevestigd:

1. **Cosmetics**: geen volgorde-/unlockregel; alles direct koopbaar.
2. **Consumables** (als ze erin komen): geen maximum aantal in bezit.
3. **Wissel-item** kiest een random ander team (niet zelf kiezen), ook als dat team achter staat.
4. **Schild** slaat het hele negatieve wheel over (ook de positieve segmenten daarop zoals +500).
5. **Dobbel +1** geldt ook voor de re-roll.
6. **Middelste fragment** = exact midden van het nummer, tenzij override.
7. Trivia-vragen worden vooraf opgehaald en gecommit (niet live tijdens het spel).

Open (beslissen tijdens het bouwen):

1. Definitieve trivia-moeilijkheid — na `fetch-trivia --preview` (fase 3).
2. Prijzen, wheel-gewichten en bordlengte — na testspel/simulatie (fase 6).
3. Welke kandidaat-items in de shop komen (fase 6).
4. Bordindeling-regels — eerst shuffle bag, eventueel later verfijnen (fase 7).

## 6. Risico's

| Risico                                     | Mitigatie                                                                          |
| ------------------------------------------ | ---------------------------------------------------------------------------------- |
| Spel duurt veel langer dan 1 uur           | Bordlengte/gewichten in config; simulatiescript in fase 5, bijstellen in fase 6    |
| Wifi valt weg op het feest                 | Alle content lokaal gebundeld (trivia-JSON, logo's in bundle, muziek in `public/`) |
| Simple Icons-logo verraadt de naam         | Curatie via preview-pagina zonder namen, alleen beeldmerken                        |
| Foute/verouderde trivia-vragen             | Handmatige validatie + blocklist in fase 6; "Andere vraag"-knop als vangnet        |
| Engelse vragen lastig voor sommige spelers | Easy/medium filter; "Andere vraag"-knop                                            |
| `ffmpeg` niet aanwezig                     | Script geeft duidelijke foutmelding; installatie-instructie in README              |
| Refresh midden in een beurt                | Persist + hervatten vanaf laatste stabiele stap                                    |
| Item-balans (bv. Dobbel +1 te sterk)       | Prijzen in config, keuze en balans in fase 6                                       |

## 7. Kandidaat-vakjestypes (later te kiezen)

Mogelijke uitbreidingen, nog niet ingepland. Uitgangspunten: past in ~1,5 min per beurt, gedeeld scherm, muis-only, offline, host beoordeelt. Uitkomst volgt het bestaande model (goed → positief wheel, fout → negatief wheel) tenzij anders vermeld. Gewichten komen in `weights.tiles`.

Moeite: S = klein, M = middel, L = groot.

### 7.1 Kennis

| Vakje              | Inspiratie            | Werking                                                            | Beoordeling                                   | Moeite                                                     |
| ------------------ | --------------------- | ------------------------------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------- |
| Jaaroverzicht 2026 | Oudejaarsquizzen      | Vragen over het afgelopen jaar (nieuws, sport, muziek, memes)      | Automatisch (meerkeuze)                       | S code, M content (eigen vragen; API heeft weinig recents) |
| Hitster            | Hitster               | Muziekfragment, raad het jaar van uitkomst (±2 jaar goed)          | Host vult jaar in via +/−, automatische check | S (hergebruikt muziekmanifest, jaar uit ID3)               |
| Achterstevoren     | Radioquizzen          | Muziekfragment achterstevoren afgespeeld                           | Reveal → goed/fout                            | S (extra ffmpeg-filter in cut-script)                      |
| Vlaggen            | Vlaggenquiz           | Vlag tonen, raad het land                                          | Reveal → goed/fout                            | S (`flag-icons`, MIT, offline)                             |
| Emoji-raadsel      | Emoji-quizzen         | Raad film/nummer uit emoji's (🧊🚢💔)                              | Reveal → goed/fout                            | S code, S content                                          |
| Hoger/lager        | The Higher Lower Game | Twee dingen: welke is groter (inwoners, jaartal, hoogte)? 3 op rij | Automatisch                                   | M (eigen dataset)                                          |
| Tijdlijn           | Timeline              | Zet 4 gebeurtenissen in de juiste volgorde (aanklikken)            | Automatisch                                   | M                                                          |

### 7.2 Minigames (scherm, muis-only, < 30s)

| Vakje               | Inspiratie            | Werking                                                                                                | Beoordeling                          | Moeite                                 |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------ | -------------------------------------- |
| Stop de klok        | Stopwatch-challenge   | Verborgen timer, klik zo dicht mogelijk bij 10,00s; ±0,5s = goed                                       | Automatisch                          | S                                      |
| Simon               | Simon Says            | Herhaal een kleurenreeks van lengte 5–7                                                                | Automatisch                          | S                                      |
| Memory              | Memory                | Vind alle paren in max. N beurten                                                                      | Automatisch                          | M                                      |
| Kaartje hoger/lager | Hoger/lager-kaartspel | Kaarten trekken, gok hoger/lager; elke goede gok = +ƒ in de pot, stop wanneer je wil of verlies de pot | Automatisch; geldeffect i.p.v. wheel | S                                      |
| Lingo               | Lingo (tv)            | Raad een woord van 5 letters in 5 pogingen                                                             | Automatisch                          | M (schermtoetsenbord i.v.m. muis-only) |

### 7.3 Opdrachten (fysiek/verbaal, host beoordeelt)

| Vakje                | Inspiratie                  | Werking                                            | Beoordeling                                             | Moeite    |
| -------------------- | --------------------------- | -------------------------------------------------- | ------------------------------------------------------- | --------- |
| 30 Seconds           | 30 Seconds                  | Eén speler omschrijft 5 woorden in 30s, team raadt | Host klikt aantal goed; ≥3 = goed (of stappen = aantal) | S         |
| Uitbeelden / Tekenen | Charades / Pictionary       | Eén speler beeldt uit of tekent een woord, 60s     | Host goed/fout                                          | S         |
| Noem er 5            | Scattergories / "Noem er 3" | "Noem 5 biermerken in 15 seconden"                 | Host goed/fout                                          | S content |
| Neuriën              | Partyspellen                | Neurie een nummer, team raadt                      | Host goed/fout                                          | S         |

Geheime woorden op een gedeeld scherm: knop "Rest kijkt weg" die het woord toont en daarna verbergt (simpel), of tonen op telefoon via QR (zwaarder).

### 7.4 Interactie tussen teams

| Vakje           | Inspiratie               | Werking                                                                                                 | Moeite |
| --------------- | ------------------------ | ------------------------------------------------------------------------------------------------------- | ------ |
| Duel            | Mario Party              | Team kiest een tegenstander; kort duel (Stop de klok of buzzervraag). Winnaar steelt ƒ500 van verliezer | M      |
| Iedereen speelt | Mario Party all-play     | Alle teams beantwoorden dezelfde vraag; elk goed team +ƒ300 of +1 stap                                  | M      |
| Schatting       | Wits & Wagers            | "Hoeveel km naar de maan?" Elk team gokt, host klikt het dichtstbijzijnde team → bonus                  | S      |
| Weddenschap     | Wits & Wagers / Jeopardy | Zet gulden in vóór je de vraag ziet; goed = inzet ×2, fout = inzet kwijt                                | S      |

### 7.5 Geen vraag (kans & bord)

| Vakje             | Inspiratie              | Werking                                                                                                                | Moeite                                                                 |
| ----------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Kans              | Monopoly-kanskaarten    | Random gebeurteniskaart: "alle teams −ƒ200", "wissel met de laatste", "iedereen 2 terug", "steel ƒ300 van de koploper" | S (hergebruikt wheel-effecten; kaarten krijgen gewichten in `weights`) |
| Ganzenbord-vakjes | Ganzenbord              | Herberg = 1 beurt overslaan, Put = vast tot een ander team er komt, Dood = terug naar start                            | S (vaste posities, net als slangen & ladders)                          |
| Teleport          | Portalen in bordspellen | Naar een random vakje (voor- of achteruit)                                                                             | S                                                                      |
| Veiling           | Veilingspellen          | Cosmetic/item naar de hoogste bieder; host verhoogt biedingen met +ƒ100                                                | M                                                                      |

### 7.6 Aandachtspunten

- 50 vakjes laat ruimte voor 4–6 extra types; trivia-aandeel dan terug van ~22 naar ~14.
- Fysieke opdrachten verlengen de beurt; meenemen in de duurschatting (§2.5).
