# Plan Fase 4 — Economie & shop

> Uitwerking van Fase 4 uit [plan.md](plan.md) (§2.6, §2.7). Uitgangspunt: `main` @ `79bdbf7` (Fase 0–2, polish, 3.1/3.2). Muziek (3.3) loopt parallel en raakt deze fase niet.
> Versie 0.3 — wheel blijft in de sidebar (optie C: radiale labels + auto-fit), alle wheel-labels via i18n. v0.2: kopen = aandoen, goudfilter, alle cosmetics op alle pionnen, animatie bij spelerwissel, geldfeedback MUST, "Bankcorrupt".

## 1. Huidige stand

| Onderdeel                                 | Status        | Waar                                                                |
| ----------------------------------------- | ------------- | ------------------------------------------------------------------- |
| Startkapitaal ƒ500                        | Klaar         | `startGame` in `gameStore.ts`, `economy.startMoney`                 |
| Geldvakje +ƒ1000                          | Klaar         | `resolveLanding` → `money`, bericht `turn.money`                    |
| Wheel: +ƒ500 / +ƒ1000 / −ƒ1000 / bankroet | Klaar         | `applyWheelEffect` in `lib/turn.ts`, clamp op 0                     |
| Geld zichtbaar                            | Klaar         | `TeamPanel` (`team.stats`)                                          |
| Steel / verlies teamgenoot                | **Ontbreekt** | Uitgefilterd via `SUPPORTED_SEGMENTS` in `lib/turn.ts` (shortcut)   |
| Datamodel cosmetics                       | Klaar         | `Team.cosmetics`, `Team.equipped`, `shop.cosmetics` in de config    |
| Hoeden tekenen                            | Klaar         | `HATS` + hoed-anker per pion in `data/pawns.tsx`                    |
| Gezicht (zonnebril, snor) / gouden pion   | **Ontbreekt** | Geen art, geen anker; `Pawn` kent alleen `hat`                      |
| Shop (logica + modal + knop)              | **Ontbreekt** | —                                                                   |
| Geldverandering opvallend tonen           | **Ontbreekt** | Alleen het getal in `TeamPanel` verandert                           |
| Wheel-labels passen in de taartpunten     | **Nee**       | `Wheel` (16rem, tangentiële tekst van 22 eenheden)                  |
| Wheel-labels vertaald                     | **Deels**     | Alleen Bankroet/Niks/Steel/Verlies; getallen hard in `segmentLabel` |

Conclusie: geld is functioneel af; het werk zit in teamgenoten verschuiven, cosmetics tekenen, de shop, geldfeedback en een leesbaar wheel.

## 2. Overzicht

| #   | Onderwerp                    | Kern van de aanpak                                                                  | Raakt aan                                                       |
| --- | ---------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 4.1 | Teamgenoot stelen/verliezen  | Pure functies in nieuw `lib/teams.ts`; wheel filtert op teamgroottes; melding       | `lib/turn.ts`, store, `TurnWheel`, `TurnControls`, i18n         |
| 4.2 | Cosmetics tekenen            | `Pawn` krijgt `equipped`; gezicht-anker per pion; gouden skin via SVG-filter        | `Pawn`, `data/pawns.tsx`, `Board`, `TeamPanel`, preview         |
| 4.3 | Shop                         | Pure functies in nieuw `lib/shop.ts`; store-acties; modal; knop in `TurnControls`   | store, nieuw `Shop`, `TurnControls`, `App`, i18n                |
| 4.4 | Geldfeedback                 | Zwevend "+ƒ1000"/"−ƒ1000" bij het team in `TeamPanel` als het saldo verandert       | `TeamPanel`, i18n                                               |
| 4.5 | Wheel leesbaar + Bankcorrupt | In de sidebar: groter (max 21,5rem), radiale labels, auto-fit; alle labels via i18n | `Wheel`, `lib/wheel.ts`, `lib/turn.ts`, `useSegmentLabel`, i18n |

Volgorde: 4.5 → 4.1 → 4.2 → 4.3 → 4.4. 4.5 eerst, omdat 4.1 er twee lange labels ("Steel speler", "Verlies speler") bij zet die anders niet te testen zijn. 4.1 en 4.2 zijn verder onafhankelijk; 4.3 heeft 4.2 nodig voor de previews in de shop; 4.4 hangt nergens van af. Alle vijf zijn MUST.

## 3. Uitwerking

### 4.1 — Teamgenoot stelen/verliezen (MUST)

**Regels** (plan.md §2.6, ongewijzigd):

- **Verlies** (negatief wheel): beschikbaar als het eigen team groter is dan het kleinste team. Random speler van het eigen team → random team uit de kleinste teams.
- **Steel** (positief wheel): beschikbaar als er een team groter is dan het eigen team. Random speler van een random grootste team → eigen team.
- Niet beschikbaar → segment staat niet op het wheel.
- Hieruit volgt: een team raakt nooit leeg (verlies vereist ≥ 2 spelers, steel haalt alleen bij een team dat groter is dan het jouwe). Zijn alle teams even groot, dan verschijnen beide segmenten niet.

**Pure functies** — nieuw `src/lib/teams.ts`:

```ts
interface Transfer {
  player: string
  fromTeamId: string
  toTeamId: string
}

canSteal(teams, teamIndex): boolean
canLose(teams, teamIndex): boolean
stealPlayer(teams, teamIndex, rng): { teams; transfer } | undefined
losePlayer(teams, teamIndex, rng): { teams; transfer } | undefined
```

Werken op `Pick<Team, 'id' | 'players'>[]` zodat ze los van de store testbaar zijn. `rng` uit `lib/random.ts`-stijl (`() => number`).

**Wheel** — `lib/turn.ts`:

- `wheelEntries(kind, config, context?)` krijgt optioneel `{ teams, teamIndex }`. `steal-player` alleen als `canSteal`, `lose-player` alleen als `canLose`. Zonder context (bv. tests die alleen gewichten checken) vallen beide weg.
- `SUPPORTED_SEGMENTS` + shortcut-commentaar verwijderen.
- `TurnWheel` krijgt `teams` + `teamIndex` als props en geeft ze door. Het wheel wordt per vraag opnieuw gemount, dus de beschikbaarheid klopt altijd met de stand op dat moment.

**Store** — `applyWheelSegment(segmentId, rng = Math.random)`:

- Valideert tegen `wheelEntries(kind, gameConfig, { teams, teamIndex })` (dus een niet-beschikbaar segment doet niets).
- `steal-player` / `lose-player` → `stealPlayer` / `losePlayer`, nieuwe `teams`, `turn = { step: 'postTile', message: 'turn.playerMoved', transfer, segmentId }`.
- `Turn` krijgt optioneel `transfer?: Transfer`. Bestaande saves blijven geldig → **geen** persist-versie ophogen.

**Melding**:

- Nieuwe i18n-key `turn.playerMoved`: NL "{player} wisselt van team {from} naar team {to}", EN "{player} moves from team {from} to team {to}".
- `TurnControls` vult `player/from/to` uit `turn.transfer` (teamnamen opzoeken via id, want namen kunnen gelijk zijn aan kleuren maar ids zijn stabiel).
- Geen aparte `Toast`-component: elke wheel eindigt in `postTile`, waar de melding al staat. `Toast` blijft voor later (schild/items in Fase 6).

**Animatie** (MUST):

- `TeamPanel` toont spelers als losse naamkaartjes (`motion.span`) i.p.v. één komma-string, met ``layoutId={`player-${name}`}`` binnen een `LayoutGroup`. Verandert het team van een speler, dan vliegt zijn kaartje vanzelf van het ene teamvak naar het andere — dezelfde techniek als de team-trekking in `SetupScreen` (P6). Spelernamen zijn uniek (setup weigert dubbele namen), dus `layoutId` is veilig.
- Duur: `animation.drawSettleMs` (bestaande config). Het vliegende kaartje krijgt kort een gloed in de kleur van het nieuwe team (`turn.transfer.player`) en een geluidje via `sfx` (bestaande `slide()` hergebruiken of een korte `whoosh()` toevoegen).
- Volgorde: wheel stopt → korte pauze op de uitslag → kaartje vliegt → melding in `postTile`. Het `TeamPanel` staat boven het wheel in de sidebar, dus de vlucht is zichtbaar terwijl het wheel nog in beeld is. Met `skipAnimations` in tests gebeurt alles direct.

**Klaar als**: bij 2/2/3 zien de 2-teams "Steel speler" op het positieve wheel en het 3-team "Verlies speler" op het negatieve; na de spin vliegt de naam zichtbaar naar het andere team en staat er een melding; totaal aantal spelers blijft gelijk.

### 4.2 — Cosmetics tekenen (MUST)

**Pawn-API**: `hat?: CosmeticId` wordt `equipped?: Team['equipped']` (alle slots). `Board`, `TeamPanel` en `PawnPreview` geven `team.equipped` door.

**Gezicht (zonnebril, snor)**:

- Types: `FaceId = Extract<CosmeticId, 'sunglasses' | 'mustache'>`, naast `HatId`.
- **Alle cosmetics op alle pionnen** — ook zonnebril/snor op oliebol, champagnefles, vuurpijl, enz. Komisch is de bedoeling.
- `PawnDef` krijgt een `face: { x, y, scale, rotate }`-anker: het "voorkant-midden" van het object (pionnen hebben geen gezicht; de bril/snor maakt er een). Sneeuwpop en peperkoek: op de bestaande ogen/neus. Bij de klok de bril over de wijzerplaat, bij de champagnefles over het etiket.
- `FACES: Record<FaceId, () => JSX.Element>` in `data/pawns.tsx`, getekend rond (0, 0), zelfde `line`-stijl als de hoeden. Render-functies met kleine letter, aangeroepen i.p.v. `<Component/>` (oxlint-regel, zie hoeden).
- Tekenvolgorde: art → gezicht → hoed.

**Skin (gouden pion)**:

- SVG-filter (`feColorMatrix` naar grijswaarden + goudtint, optioneel `feSpecularLighting`-glans) over alleen de art-laag; voet in teamkleur blijft herkenbaar. Hoed en gezicht vallen buiten het filter, dus een kroon blijft een kroon.
- Filter-id per instantie via `useId()` in `Pawn`, want het bord en elk `PawnIcon` zijn aparte `<svg>`'s.

**Preview**: `PawnPreview` (`?preview=pawns`) toont per pion: geen, elke hoed, elk gezicht, gouden skin, en één "alles aan"-combinatie. Ankers hierop met het oog afstellen.

**Klaar als**: elke combinatie pion × cosmetic ziet er goed uit in de preview, op het bord (klein) en in `TeamPanel`.

### 4.3 — Shop (MUST)

**Regels** (plan.md §2.7 + §5):

- Alleen voor het team dat aan de beurt is, in `preRoll` en `postTile`.
- Kopen kan alleen met genoeg gulden; alles direct koopbaar, elk item één keer.
- Kopen = in bezit + **direct aandoen** (vervangt wat in dat slot zat). Bevestigd.
- Per slot één actief; aan/uit-zetten van een bezeten item is gratis. Geen terugverkoop.

**Pure functies** — nieuw `src/lib/shop.ts`:

```ts
canBuy(team, def): boolean           // niet in bezit en money >= price
buyCosmetic(team, def): TeamPatch | undefined   // money − price, cosmetics + id, equipped[slot] = id
toggleCosmetic(team, def): TeamPatch | undefined // in bezit: aan ↔ uit in zijn slot
```

**Store**: acties `buyCosmetic(id)` en `toggleCosmetic(id)`; guard op `phase === 'playing'` en `turn.step ∈ {preRoll, postTile}`; werken op het huidige team. `cosmeticDef(id)` opzoeken in `gameConfig.shop.cosmetics`.

**UI** — nieuw `src/components/Shop.tsx` + `Shop.module.css`:

- Modal over het bord, zelfde overlay-stijl als `QuestionCard` (`QuestionCard.module.css` hergebruiken of de overlay-klasse delen).
- Kop: teamnaam + saldo. Raster van kaarten, gegroepeerd per slot (Hoofd / Gezicht / Skin).
- Per kaart: `PawnIcon` van de eigen pion **met dat item aan** (zo ziet het team direct hoe het eruitziet), naam, prijs, knop:
  - niet in bezit → "Koop ƒ300" (disabled bij te weinig gulden),
  - in bezit, niet aan → "Aandoen",
  - aan → "Afzetten".
- Grote preview van de eigen pion met de huidige `equipped` bovenaan.
- Sluiten via knop "Klaar" (muis-only) en Escape.
- Open/dicht is lokale state in `App` (niet persisted); bij een andere `turn.step` sluit hij automatisch.

**Knop**: `TurnControls` toont in `preRoll` en `postTile` een secundaire knop "Shop" naast "Dobbel!" / "Beëindig beurt".

**i18n** (NL bron + EN, `li` valt terug): `shop.open`, `shop.title` ("Shop van team {name}"), `shop.balance`, `shop.buy` ("Koop {price}"), `shop.equip`, `shop.unequip`, `shop.close`, `shop.slot.head|face|skin`, `cosmetic.party-hat|top-hat|crown|sunglasses|mustache|golden-pawn`.

**Klaar als**: team koopt een hoed, ziet hem direct op bord en in `TeamPanel`, saldo daalt; te duur item is niet klikbaar; wisselen tussen twee hoeden werkt; refresh behoudt alles.

### 4.4 — Geldfeedback (MUST)

- Elke saldowijziging (geldvakje, wheel, Bankcorrupt, shopaankoop) toont bij dat team een zwevend label "+ƒ1000" (groen) / "−ƒ300" (rood) dat vanaf het bedrag omhoog zweeft en vervaagt (`motion`, ~1,5 s). Groot genoeg voor de tv.
- Bedrag in `TeamPanel` krijgt een eigen element, zodat het label er precies naast kan staan: `team.stats` ("Vakje {position} · {money}") wordt `team.position` + een los `<span>` voor het geld.
- Hook `useMoneyDeltas(teams)` in `src/components/`: onthoudt het vorige saldo per team-id (`useRef`), levert per team een lijst `{ key, amount }`; een item verdwijnt na de animatie (`onAnimationComplete`). Meerdere wijzigingen kort na elkaar stapelen netjes.
- Geen label bij mount/refresh (het eerste saldo is geen wijziging) en geen label bij wijziging 0 (bv. Bankcorrupt met ƒ0).
- Het bedrag zelf telt kort op/af naar de nieuwe waarde (NICE binnen 4.4, alleen als het eenvoudig blijft).
- Geluid (kassa/Bankcorrupt) blijft Fase 7 punt 2.

**Klaar als**: na geldvakje, geld-segment, Bankcorrupt en shopaankoop zweeft het juiste bedrag in de juiste kleur bij het juiste team.

### 4.5 — Wheel leesbaar + Bankcorrupt (MUST)

**Bankcorrupt**: segment-id blijft `bankrupt` (config/code), alleen de weergave verandert. `wheel.bankrupt` wordt "Bankcorrupt" in `nl.ts` én `en.ts` (`li` valt terug op NL). Ook de melding "Het wiel zegt: Bankcorrupt" volgt vanzelf.

**Alle labels vertaald**: nu bouwt `segmentLabel` in `lib/turn.ts` de getallen ("+2", "−ƒ1000") zelf en gaan alleen de tekstsegmenten via i18n. Voortaan loopt **elk** label via een vertaling, zodat NL/EN/dialect ook "+2 vakjes" of "ƒ500 erbij" kunnen zeggen:

| Segmenttype           | Key                 | NL / EN (start)                       |
| --------------------- | ------------------- | ------------------------------------- |
| `move`, `steps > 0`   | `wheel.moveForward` | "+{steps}"                            |
| `move`, `steps < 0`   | `wheel.moveBack`    | "−{steps}" (steps als positief getal) |
| `money`, `amount > 0` | `wheel.moneyGain`   | "+{amount}" (amount = "ƒ500")         |
| `money`, `amount < 0` | `wheel.moneyLoss`   | "−{amount}"                           |
| `bankrupt`            | `wheel.bankrupt`    | "Bankcorrupt"                         |
| `nothing`             | `wheel.nothing`     | "Niks" / "Nothing"                    |
| `steal-player`        | `wheel.stealPlayer` | "Steel speler" / "Steal player"       |
| `lose-player`         | `wheel.losePlayer`  | "Verlies speler" / "Lose player"      |

- `segmentLabel` wordt een pure functie `segmentLabelKey(def, currencySymbol): { key: MessageKey; params }`; `useSegmentLabel` roept daarmee `t()` aan. Geen tekst meer hard in `lib/turn.ts`.
- `key` is getypeerd als `MessageKey` en de mapping is een `switch` over alle `WheelSegmentDef['type']`-waarden met exhaustiveness-check → een nieuw segmenttype zonder vertaling breekt de build.
- Het wie-begint-wheel toont teamnamen (invoer van de gebruiker) en wordt niet vertaald.
- Dezelfde vertaalde labels verschijnen in de melding "Het wiel zegt: {result}" (gaat al via `useSegmentLabel`).

**Probleem nu**: het wheel is 16rem in de sidebar (22rem breed); labels staan **tangentieel** (dwars op de straal) met font 22 op een viewBox van 200 (= 1,75rem op het scherm). Bij ~9 segmenten met totaalgewicht 11 is een taartpunt van gewicht 0,5 (`+10`, Bankcorrupt) maar ~16°, gewicht 1 ~33°. "Steel speler" past daardoor niet; in de mockup vallen op het negatieve wheel 5 van de 9 labels buiten hun punt.

**Aanpak (optie C, wheel blijft in de sidebar)**:

1. **Radiale labels**: tekst langs de straal, rechts uitgelijnd tegen de rand (`rotate(mid − 90) translate(90 0)`, `text-anchor: end`). Labels in de linkerhelft worden 180° gedraaid (`rotate(mid + 90) translate(−90 0)`, `text-anchor: start`) zodat ze in rust van links naar rechts lezen. De beschikbare lengte wordt de straal (~75 eenheden van naaf tot rand) i.p.v. de boogbreedte.
2. **Wheel zo groot als de sidebar toelaat**: 16rem → max **21,5rem** (sidebar is 22rem). Labels houden hun huidige schermgrootte van **1,75rem** (≈ 16 eenheden in de viewBox bij 21,5rem).
3. **Auto-fit**: pure functie `labelFontSize(arc, labelLength, base)` in `lib/wheel.ts` verkleint per label tot het in lengte (straal) én dikte (boogbreedte aan de binnenkant van de tekst) past. Tekstbreedte meten in de component (`getComputedTextLength`) en doorgeven; in tests een schatting (~0,6 em per teken). Minimum **1rem** (= gewone tekst), dus nooit kleiner dan de rest van de UI.
4. **Hoogte bewaken**: de sidebar bevat ook `TeamPanel`, beurt-tekst, prompt en de draaiknop. Het wheel krijgt `width: min(21.5rem, <resterende hoogte>)` (flex-kolom met `min-height: 0` + `aspect-ratio: 1`), zodat het bij 3 teams met lange spelerslijsten krimpt i.p.v. de knop uit beeld te duwen. Omdat labels in viewBox-eenheden staan, krimpen ze mee; auto-fit houdt de minimumgrootte in de gaten. Eerst meten in de browser op 16:9; is het te krap, dan `TeamPanel` tijdens het wheel compacter (spelers op één regel).

Verwachte uitkomst (mockup, echte gewichten, NL):

| Wheel    | Kleinste label        | Op 4K (1rem = 48px) | Van de schermhoogte |
| -------- | --------------------- | ------------------- | ------------------- |
| Positief | Steel speler, 1,31rem | 63px                | 2,9%                |
| Negatief | Bankcorrupt, 1,06rem  | 51px                | 2,4%                |

Korte labels ("−1", "+ƒ500") blijven 1,75rem (84px op 4K). De tv is 4K, maar de UI schaalt mee met het scherm (`index.css`: 1rem = 1/45 van de schermhoogte), dus de verhoudingen gelden op elke resolutie.

- Geldt ook voor het wie-begint-wheel in `SetupScreen` (zelfde `Wheel`-component, teamnamen kunnen lang zijn): radiale labels + auto-fit, grootte ongewijzigd.
- Na de spin: korte pauze op de uitslag (~1 s, zodat iedereen het segment ziet), daarna het effect (beweging, geld, spelerwissel).

**Klaar als**: alle labels van beide wheels (NL en EN, incl. "Steel speler", "Verlies speler", "Bankcorrupt", "+10") staan volledig binnen hun taartpunt en zijn ≥ 1rem; alle labels komen uit de vertaalbestanden; de draaiknop blijft bij 3 teams in beeld.

## 4. Tests

| Onderwerp   | Test                                                                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/teams` | `canSteal`/`canLose` bij 2/2/3, 2/2/2, 1/3/3; steel/verlies verplaatst precies één speler; totaal gelijk; nooit een leeg team; gelijke kandidaten → keuze via `rng`  |
| `lib/turn`  | `wheelEntries` met context: steel/verlies alleen wanneer van toepassing; zonder context nooit                                                                        |
| `lib/wheel` | `labelFontSize`: kort label → base; te lang/te dunne punt → kleiner, nooit onder 1rem; alle labels van beide wheels (NL + EN) met de huidige config passen op ≥ 1rem |
| `lib/turn`  | `segmentLabelKey`: juiste key + params per segmenttype (vooruit/achteruit, geld erbij/eraf, bankcorrupt, niks, steel, verlies)                                       |
| `TeamPanel` | saldowijziging → label met juist teken/bedrag; geen label bij mount of bij wijziging 0; spelerkaartje staat na wissel in het nieuwe team                             |
| `lib/shop`  | kopen trekt prijs af en doet aan; te weinig geld / al in bezit → `undefined`; aandoen vervangt slot; afzetten leegt slot; niet-bezeten item aandoen → `undefined`    |
| Store       | `applyWheelSegment('steal-player', rng)` → `transfer` + nieuwe teams; niet-beschikbaar segment → geen wijziging; shop-acties alleen in `preRoll`/`postTile`          |
| `Shop`      | kopen-knop disabled bij te weinig geld; klik op kopen → saldo daalt en knop wordt "Afzetten"; sluiten werkt                                                          |
| `Pawn`      | rendert face- en skin-laag als ze `equipped` zijn (snapshot-vrij: zoeken op `data-cosmetic`-attribuut)                                                               |
| i18n        | bestaande test dekt nieuwe keys in NL + EN                                                                                                                           |

Elke stap eindigt groen op `npm run typecheck && npm run lint && npm run format:check && npm test`.

## 5. Klaar als (Fase 4)

- Alle wheel-segmenten uit de config doen wat ze moeten doen, inclusief steel/verlies met animatie en melding.
- Wheel in de sidebar leesbaar, alle labels passen en komen uit de vertalingen; "Bankcorrupt" op het negatieve wheel.
- Elke saldowijziging zweeft als +/− bij het team.
- Shop met alle zes cosmetics op alle pionnen: kopen, per slot aan/uit, zichtbaar op bord, in `TeamPanel` en op het winstscherm.
- Volledige MVP-feature-set speelbaar → klaar voor het testspel (Fase 5).

## 6. Besluiten

| Onderwerp               | Besluit                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| Kopen                   | Kopen = direct aandoen                                                                    |
| Gouden pion             | SVG-goudfilter over de art, één implementatie voor alle pionnen                           |
| Cosmetics per pion      | Alle cosmetics op alle pionnen; komisch is goed                                           |
| Spelerwissel            | Tekstmelding + vliegend naamkaartje                                                       |
| Shop buiten eigen beurt | Nee, alleen eigen beurt; heroverwegen na het testspel (Fase 5)                            |
| Geldfeedback            | MUST: zwevend +/− bedrag bij het team                                                     |
| Label bankroet-segment  | "Bankcorrupt" in alle talen (id blijft `bankrupt`)                                        |
| Wheel-labels            | Optie C: wheel blijft in de sidebar (max 21,5rem), radiale labels, auto-fit, minimum 1rem |
| Vertaling wheel-labels  | Alle labels via i18n, ook getallen en bedragen                                            |

De varianten (huidig, sidebar zonder/met auto-fit, overlay) zijn vergeleken in een losse HTML-mockup met de echte gewichten; die staat niet in de repo.
