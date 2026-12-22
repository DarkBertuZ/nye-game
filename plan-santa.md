# Plan: Erik Santa en het ongewenste kerstcadeau

## Het idee

De koploper staat twee vakjes voor de finish. De spelleider tikt op de telefoon op **Santa: bord +10**. Erik gluurt boven de schermrand uit, bekijkt het gezelschap en laat een enorm cadeau op de finish vallen. Even is het stil. Dan ontploft de finish en krijgt iedereen er een rij bij.

**VROLIJK KERSTFEEST!**
**Nog 10 vakjes cadeau!**

De grap zit in de blik: Erik houdt zijn hoofd doodstil. Alleen zijn ogen schieten argwanend naar links en rechts. Zijn frons en mond blijven precies zoals op [eriksanta.png](public/img/eriksanta.png). Geef pas na de knal prijs wat er in het pakje zit.

## Spelregels

- Geef de bestaande knop `Bord +{count}` de Santa-animatie. Behoud het commando `extendBoard` en lees het aantal vakjes voor knop en banner uit `gameConfig.companion.extend.tiles` (nu 10).
- Alleen handmatig, tijdens `playing` in `preRoll` of `postTile`, zonder duel of andere actieve scene. De spelleider kiest het moment, ook ver voor de finish. Een behaalde overwinning blijft staan.
- Per geaccepteerde druk groeit het bord precies eenmaal. De bestaande bordgenerator verplaatst de finish en voegt waar mogelijk een slang en een ladder toe. Posities, geld, teams, beurt en dobbelsteenstatus veranderen niet. Activeer geen vakjeseffecten opnieuw.
- Na afloop gaat dezelfde beurt verder. Een volgende bewuste uitbreiding mag weer. Geen automatische val, extra beloningen of aparte Santa-knop in deze versie.

## Regie op de tv

| Tijd vanaf start | Beeld en geluid                                                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0-2 s            | Achtergrondmuziek dooft uit. Sneeuw valt, lichte rijp langs de randen. Sleebellen komen dichterbij.                                                              |
| 2-3 s            | Eerst de muts, dan alleen de ogen boven de onderrand.                                                                                                            |
| 3-5 s            | Alleen Eriks ogen bewegen: snel naar links, even wachten, snel naar rechts, weer wachten. Dan kijkt hij de spelers strak aan.                                    |
| 5-6 s            | Plotselinge close-up op een diepe **HO HO HO!**                                                                                                                  |
| 6-7,6 s          | Erik vliegt in een boog langs de bovenrand met een goudspoor. Een rood pakje met gouden strik landt op de huidige finish. De bellen stoppen.                     |
| 7,6-9 s          | Start de bestaande borduitbreiding. Het pakje blijft op de oude finish tijdens het uitzoomen (0,8 s) en schudt mee (0,6 s). Stilte tot de knal.                  |
| Vanaf 9 s        | De bestaande explosie scheurt het pakje open. De nieuwe vakjes vallen, de slang en ladder verschijnen. Erik kijkt vanaf de rand toe.                             |
| Bord klaar + 2 s | Toon de banner naast het bord, zonder de nieuwe finish te bedekken. Erik zakt lachend weg, gluurt nog eenmaal terug en verdwijnt. Muziek en bediening hervatten. |

Dit zijn richttijden voor ongeveer 14 seconden. Alleen de aanloop en de aftocht hebben een eigen klok. Het bord bepaalt de knal en de duur van de uitbreiding, ook als het aantal vakjes wijzigt.

## Uitvoering

### 1. Start en beurtbewaking

- Laat [useCompanion.ts](src/companion/useCompanion.ts) bij `extendBoard` de scene aanvragen in plaats van het bord direct te wijzigen. De tv controleert de voorwaarden opnieuw, ook bij een verouderde telefoonstatus. Geen nieuw relaycommando nodig.
- Houd in [gameStore.ts](src/store/gameStore.ts) een tijdelijke Santa-status bij: `intro`, `expanding`, `outro` of afwezig. Bewaar de oorspronkelijke beurt intact. Zet `intro` direct bij acceptatie zodat twee telefoons niet tegelijk kunnen starten.
- Blokkeer tijdens de scene gooien, beurtwissel, winkelacties en andere spelcommando's op de tv. Geef de blokkering door via [snapshot.ts](src/companion/snapshot.ts) en schakel de bediening in [CompanionApp.tsx](src/companion/CompanionApp.tsx) uit. Gebruik ook de bestaande `boardBusy` bij de startcontrole.
- Laat alleen de overgang `intro` naar `expanding` het bord wijzigen. Voer statuswijziging en de bestaande aanroep van [extendBoard](src/lib/board.ts) in dezelfde store-update uit. Negeer dubbele of verouderde callbacks. Houd de invoer geblokkeerd tot na `outro`.
- Herstel bij herladen alleen de opgeslagen spelstand, nooit een actieve scene of blokkering. Voor de landing blijft het oude bord staan, erna het verlengde bord. Ruim bij een nieuw spel alle timers en geluiden op.

### 2. Beeld en overdracht aan het bord

- Monteer `SantaScene` met een eigen CSS-module boven het spel in [App.tsx](src/App.tsx). Gebruik Motion voor de kop en het pakje, CSS voor sneeuw en rijp. Laad de afbeelding vooraf. Houd de achtergrond zichtbaar en de banner leesbaar op de tv.
- Toon eerst de originele PNG. Start op 3 s [eriksanta-glance.webp](public/img/eriksanta-glance.webp) vanaf het eerste beeld bij elke nieuwe scene. De animatie speelt eenmaal in 2 s. Houd de foto op dezelfde plek en schaal, zonder kanteling. Alleen de ogen bewegen. De laatste blik sluit aan op de originele PNG voor de close-up. Gebruik bij verminderde beweging alleen de PNG.
- Bepaal vlak voor Erik het pakje laat vallen de bestemming met `lastTile(board)` en het bestaande `data-tile`-element. Meet de positie ten opzichte van de overlay. De finish kan na een eerdere uitbreiding aan de andere kant staan. Ontbreekt het doel, sla de vlucht over en ga door met de uitbreiding.
- Wissel bij de landing het vliegende pakje om voor dezelfde tekening in de bestaande `Explosion` van [Board.tsx](src/components/Board.tsx), op `arrived.finish`. Zo beweegt het mee met de SVG tijdens de zoom en verdwijnt het precies bij de knal. Geen tweede explosie, geluidstimer of kopie van de bordlogica.
- Gebruik het `onBusyChange(true)` gevolgd door `false` van deze uitbreiding voor de overgang naar `outro`. De aanvankelijke waarde `false` is geen eindsein. Laat voltooiing niet afhangen van een audiobestand of een CSS-event dat kan uitblijven.

### 3. Geluid en toegankelijkheid

- Voeg sleebellen toe via [sfx.ts](src/lib/sfx.ts). Gebruik voor de close-up en aftocht bij voorkeur een korte opname van Erik. Die is nog niet aanwezig; gebruik tot die tijd drie lage belslagen en een speels echootje. Laat het bord zelf de explosie en landingen afspelen.
- Breid de pauzering in [useBackgroundMusic.ts](src/components/useBackgroundMusic.ts) uit met een korte fade voor Santa. Hervat hetzelfde nummer alleen als er geen andere pauzereden is. Respecteer de geluidsinstellingen.
- Zet knop en banner in [nl.ts](src/i18n/nl.ts). Bij verminderde beweging: korte stilstaande blik, pakje en banner, zonder snelle zoom, geschud of sneeuw. Pas dezelfde uitbreiding eenmaal toe en geef de bediening ook zonder animaties vrij.

## Verificatie

1. **Store en telefoon:** test geldige start voor en na een beurtactie, weigering tijdens beweging, vraag, duel en na winst, twee gelijktijdige verzoeken, en blokkering van gooien en beurtwissel. Controleer dat er voor de landing niets verandert en daarna precies het ingestelde aantal vakjes bijkomt.
2. **Scene en bord:** gebruik nepklokken in de bestaande app-tests. Controleer de volgorde landing, bord bezig, bord klaar, banner en vrijgave. Test ook dubbele callbacks, ontbrekend geluid, verminderde beweging en herladen voor en na de landing.
3. **Op de tv met telefoon:** probeer twee uitbreidingen achter elkaar op 1080p en 4K. Controleer beide finishkanten, de stille pauze, een enkele knal, de leesbaarheid van de banner en hervatting van dezelfde beurt en muziek. Speel daarna door tot een normale overwinning.
4. **Projectcontroles na implementatie:** `npm test`, `npm run lint`, `npm run format:check` en `npm run build`.
