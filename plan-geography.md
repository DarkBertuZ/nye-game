# Plan: Aardrijkskunde in beeld

## Spelopzet

Voeg een eigen vakje `trivia-geography` toe met het label **Aardrijkskunde in beeld** en een kaarticoon. Behoud `trivia-world` voor de bestaande tekstvragen over wetenschap en aardrijkskunde. Zo weet een team bij het landen dat het een beeldvraag krijgt. Begin met gewicht `2`, gelijk aan de andere trivia-vakjes. Daardoor komen de overige vakjes relatief iets minder vaak voor.

Een team ziet een afbeelding, een korte Nederlandse vraag en vier tekstknoppen. De bestaande regels voor antwoorden, beloning en doorgaan blijven gelden.

| Vorm  | Voorbeeld                                 | Vraag                           | Antwoorden                             |
| ----- | ----------------------------------------- | ------------------------------- | -------------------------------------- |
| Foto  | Colosseum                                 | In welke stad staat dit gebouw? | Rome, Athene, Verona, Napels           |
| Vlag  | Japanse vlag                              | Van welk land is deze vlag?     | Japan, Bangladesh, Palau, Zuid-Korea   |
| Kaart | Portugal met de grens van Spanje in beeld | Welk land is gemarkeerd?        | Portugal, Kroatië, Griekenland, Italië |

Op de kaart staan alleen kustlijnen en landsgrenzen. Markeer het gevraagde land met een contrasterende vulling en dikkere rand. Laat buurlanden als context zien, zonder namen, steden, wegen of legenda. Houd het noorden boven en zorg dat het hele doelland herkenbaar in beeld is. Sla twijfelgevallen met betwiste grenzen of slecht zichtbare eilanden in de eerste reeks over.

## 1. Speelbare proef

- Registreer `geography` in [src/data/triviaTypes.ts](src/data/triviaTypes.ts) en het vakje in [src/config/types.ts](src/config/types.ts), [src/config/game.config.ts](src/config/game.config.ts), [src/lib/turn.ts](src/lib/turn.ts), [src/components/Board.tsx](src/components/Board.tsx) en [src/i18n/nl.ts](src/i18n/nl.ts).
- Maak voor `geography` een afbeelding verplicht met `kind` (`landmark`, `flag` of `map`), lokaal bestand en neutrale alt-tekst. Laat tekstvragen ongewijzigd. Gebruik stabiele id's zoals `trivia:geo:flag:jp`.
- Voeg de beeldvragen vanuit een aparte verzameling samen met de tekstvragen in [src/data/questions.ts](src/data/questions.ts). Zo kan een nieuwe API-import de beeldvragen niet overschrijven. Gebruik de bestaande trekking per categorie zonder herhaling tot de verzameling op is.
- Maak eerst drie echte voorbeelden en drie aparte oefenbeelden in [src/data/testData.ts](src/data/testData.ts), een per vorm. Zo werkt ook `testMode` zonder de echte vragen te verklappen.
- Breid [src/components/QuestionCard.tsx](src/components/QuestionCard.tsx) en [src/components/QuestionCard.module.css](src/components/QuestionCard.module.css) uit met een beeldvariant. Reserveer een vaste beeldruimte, toon de hele afbeelding zonder vervorming en houd de vier antwoorden en de vervolgknop zichtbaar. Laat bij een laadfout kosteloos een andere vraag uit dezelfde categorie kiezen.

## 2. Beeldbank

Controleer de drie voorbeelden op de tv voor het verzamelen van de volledige reeks. Streef daarna naar **60 vragen: 20 per vorm**. Kies herkenbare onderwerpen uit verschillende werelddelen, met een mix van makkelijk en gemiddeld.

- **Foto's:** gebruik eigen foto's of vrij herbruikbare foto's van bijvoorbeeld Wikimedia Commons. Wissel monumenten, gebouwen en natuurgebieden af. Vraag naar stad, land of locatie en kies vier opties van hetzelfde type. Vermijd leesbare plaatsnamen en watermerken. Exporteer als WebP.
- **Vlaggen:** gebruik lokale SVG's uit een verzameling met geschikte licentie, bijvoorbeeld Flagpedia na controle van de gebruiksvoorwaarden. Behoud de originele verhoudingen. Vermijd opties die op tv nauwelijks van elkaar te onderscheiden zijn.
- **Kaarten:** genereer vooraf lokale SVG's uit de landsgrenzen van Natural Earth. Gebruik een vaste stijl en pas de uitsnede per land aan. Er is tijdens het spelen geen kaartendienst nodig.
- Leg per bron de URL, maker, licentie en vereiste naamsvermelding vast. Neem de afbeeldingen en benodigde credits op in de repository. Controleer de rechten voor publicatie.
- Leg de antwoordvolgorde vooraf vast en verdeel de juiste antwoorden over de vier posities. Controleer handmatig of precies een antwoord klopt en of de afbeelding of alt-tekst het antwoord niet weggeeft.

## 3. Acceptatie

- Uitbreiden van [src/data/questions.test.ts](src/data/questions.test.ts): minimaal 50 vragen voor de nieuwe categorie, streefverdeling 20/20/20, unieke id's, vier verschillende opties, geldige antwoordindex en bestaande lokale afbeeldingen.
- Test dat het vakje alleen beeldvragen oplevert, dat een vraag niet terugkomt voor de verzameling op is en dat `trivia-world` tekstvragen blijft geven. Controleer beide standen van `testMode`.
- Test alle drie de vormen in de vraagkaart, inclusief goed en fout antwoorden, doorgaan en een ontbrekend bestand. Controleer op 1080p en 4K met lange antwoorden en zonder externe netwerkverbinding.
- Draai de bestaande controles voor lint, opmaak, tests en build. Speel daarna een proefronde om leesbaarheid, moeilijkheid en vakjesverdeling te beoordelen.
