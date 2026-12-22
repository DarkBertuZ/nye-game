# Plan: 30 Seconds Tile

## Goal

Add a weighted `30seconds` tile. Its blue and yellow board tile has a large `30` mark. Landing on it starts a host-led word round through the companion app: the phone reveals five words when the host presses **30 seconds**, the TV displays a 30-second countdown, and when time expires the host records 0–5 correct answers. The phone then rolls a five-sided die, shown and animated on the TV. Subtract the die result from the correct-answer count and move the current pawn by that signed result.

## Round flow

```mermaid
flowchart TD
  A[Pawn lands on 30seconds tile] --> B[TV enters round and companion shows 30 seconds button]
  B --> C[Host presses button; companion reveals five words]
  C --> D[TV countdown runs for 30 seconds]
  D --> E[Timer ends; host selects 0 to 5 correct]
  E --> F[Companion offers roll button]
  F --> G[TV rolls animated five-sided die]
  G --> H[Die crashes into correct count]
  H --> I[Compute correct minus die; show signed result]
  I --> J[Move pawn forward or backward; resume turn]
```

## Rules and assumptions

- Add `30seconds` as a weighted tile type, using the existing tile shuffle bag. It is not a question tile and should not open a question card.
- The 30-second timer starts only after the companion command is accepted. The timer is authoritative on the TV; companion reconnection or rerendering must not restart it.
- The round has five words selected together from a dedicated data pool, with no repeats in the same round. The five words appear on the companion only after the host starts the timer. The TV does not need to expose them.
- Only the host chooses correct answers, using five explicit choices from 0 through 5 on the TV after the timer expires.
- The die result is 1–5. Compute `correctAnswers - dieValue`, so the range is -5 through +4. Zero means no movement. Clamp the destination to the board bounds, as normal movement does.
- The extra movement completes the current tile effect; it does not trigger a second landing challenge, even if it crosses or reaches another special tile. Reaching the finish should use the existing finish behavior. Confirm this rule before implementation if a second landing challenge is desired.
- The companion only sends start and roll commands. It does not choose words, score answers, or decide the die result. The TV store validates each command against the current round stage.
- Use a blue/yellow tile treatment with a prominent `30`; keep it legible at board tile size. Respect reduced-motion and existing animation/audio conventions for the timer and crash effect.

## Architecture

### Tile definition and board

Add `'30seconds'` to `TileType` and therefore `WeightedTileType` in [src/config/types.ts](src/config/types.ts). Add its probability in `gameConfig.weights.tiles` in [src/config/game.config.ts](src/config/game.config.ts). The board generator already turns weighted types into board entries, so no special placement behavior is needed.

Render the new type in [src/components/Board.tsx](src/components/Board.tsx) and [src/components/Board.module.css](src/components/Board.module.css), using blue/yellow styling and a large `30`. Check any other tile-type presentation or accessibility-label mapping, including translations in `src/i18n/`, so the new tile has a readable name in both supported languages.

### Round state and turn flow

Add a distinct 30 Seconds turn state/session to [src/store/gameStore.ts](src/store/gameStore.ts), rather than overloading `question` or `draw`. Store its stage (`ready`, `active`, `scoring`, `rolling`, `result` or equivalent), selected five words, timer start/deadline, host score, die result, and signed movement result as needed. Keep actions guarded by phase, active team and stage. Generate the word set and die result in the TV store.

Extend landing resolution in [src/lib/turn.ts](src/lib/turn.ts) to return a dedicated landing kind. Start the session from the existing tile-resolution path in `gameStore.ts`. Add explicit actions for starting the round, recording the host score, accepting the die roll, and finishing/continuing the result. Add a movement animation for the signed extra move using existing `walkPath`/`Board` movement conventions; avoid treating it as a new tile landing. Handle overshooting board edges and the finish consistently with the rules above.

Use a deadline-based countdown rather than decrementing state every second. The TV presentation derives remaining time from the deadline and handles a refresh/reconnect without extending the round. Decide and implement a deliberate reload policy for an active session: resume from the stored deadline, and safely advance to scoring if it has expired.

### Companion protocol and phone UI

Extend [src/companion/protocol.ts](src/companion/protocol.ts) with validated `start30Seconds` and `roll30Seconds` commands. Extend [src/companion/snapshot.ts](src/companion/snapshot.ts) with optional round data needed by the phone: stage and the five words once started. Update availability so the start button appears only for the ready stage and the roll button only after the host has recorded a score. Keep the existing relay path and TV-authoritative snapshot pattern.

In [src/companion/CompanionApp.tsx](src/companion/CompanionApp.tsx), show a button labeled “30 seconds” when the tile round is ready. After the start command is accepted, show the five words for the reader. Once the TV host has entered the score, show only the roll action for the die. Add Dutch and English strings and accessible status labels.

### TV presentation and animation

Add a focused scene/component for the countdown, host score buttons, die roll, and signed result. Mount it from [src/App.tsx](src/App.tsx) when the round is active. Start the timer display in response to the store stage changing to active; show an unambiguous 30-second countdown. At zero, show buttons 0–5. After a valid phone roll command, show the die animation, then a short score-vs-die impact animation where the die value visibly crashes into/subtracts from the score. Display the signed outcome before moving the pawn.

Reuse [src/components/Die.tsx](src/components/Die.tsx) visual conventions, but a normal cube cannot represent a five-sided die correctly. Add a dedicated five-sided die renderer with five equally represented faces/pips and a roll animation in the same visual style, or generalize the existing die component without changing the existing six-sided roll. Ensure the final visible face equals the store result. Respect reduced motion.

## Implementation steps

### 30S1. Add tile type, weight, and visual

- Extend tile unions and add a nonzero configurable weight.
- Add blue/yellow `30` rendering and labels/accessibility text.
- Update tile generation and rendering tests for the new weighted type.

### 30S2. Add round data and guarded state transitions

- Create a dedicated five-word pool with a test-mode pool and a helper that selects five unique words.
- Add round stage/data and store actions for start, host score, die roll, result, and signed movement.
- Update landing resolution and ensure completing the bonus move does not resolve a second tile.
- Decide reload behavior and test timer expiry/recovery, score bounds, die range, and movement clamping.

### 30S3. Wire companion commands and snapshots

- Parse the two new commands with no client-supplied score, words, or die value.
- Publish round stage and words to the companion only after start.
- Add stage-gated phone UI for the “30 seconds” start and five-sided die roll actions.
- Test invalid/late/repeated commands and companion transitions.

### 30S4. Build TV timer, scoring, and five-sided die scene

- Add the deadline countdown and host-only 0–5 controls.
- Add animated five-sided die and retain six-sided die behavior.
- Add the crash/subtraction animation and signed result display.
- Animate the pawn by the signed result, including zero and board-edge cases.

### 30S5. Integrate and verify

- Add/adjust store, landing, board, companion protocol/UI, and scene tests.
- Run the project’s lint, type-check, and test commands after implementation.
- Manually verify full round flow, companion reconnect during the timer, timeout boundary behavior, reduced motion, and the finish tile.

## Open decisions for implementation

- What is the desired weight relative to existing tile weights? A placeholder positive weight can be added initially, then tuned in config.
- What language(s) should the five-word pool support? The current app has Dutch and English UI strings; decide whether word content follows UI language or uses one fixed language.
- Should finishing by bonus movement end the game immediately, as normal movement does, or should the turn complete before finish resolution? Recommended: preserve normal finish behavior.
- Should the timer remain visible after zero while the host selects the score? Recommended: freeze at `0` until the host submits a score.
