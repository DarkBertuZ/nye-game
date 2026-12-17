# Plan: Duel

## Goal

When a team lands exactly on a tile occupied by another team, pause the turn for a duel. Show a dramatic head-to-head scene, let every team join and lock in a numerical guess through the companion app, reveal the guesses and answer, then let the closest team spin a bonus wheel. Resume the landing team's turn normally afterward.

Passing over an occupied tile does not start a duel.

## Round flow

```mermaid
flowchart TD
  A[Normal move lands] --> B{Other team on exact tile?}
  B -- No --> Z[Resolve tile as usual]
  B -- Yes --> C[DUEL announcement and headbutt scene]
  C --> D[Show companion QR code]
  D --> E[Each team joins by selecting its team]
  E --> F[Show numeric question]
  F --> G[Teams submit and lock a guess]
  G --> H[Reveal all guesses]
  H --> I[Reveal answer and announce closest team]
  I --> J[Confetti and rockstar wheel introduction]
  J --> K[Winning team spins the bonus wheel]
  K --> L[Apply wedge reward]
  L --> Z
```

## Rules and assumptions

- Check for a duel whenever a pawn completes a movement leg on an occupied destination: a normal die move, a positional move from the regular game wheel, or the destination of a snake or ladder jump. Intermediate path tiles do not trigger one. Chance-card teleports do not trigger one unless that rule is added separately.
- Check each completed movement leg before resolving the tile's effects. If resolving that tile starts a snake or ladder jump, check again at the jump's destination. This allows a single turn to trigger duels at separate arrival points, while each arrival is processed only once.
- The duel includes the landing team and every other team already on that exact tile. Teams elsewhere on the board do not join the headbutt scene, but every active team is invited to answer the question.
- Use one answer per team. Selecting a team claims it for that companion session; a team can be claimed only once in a duel. A submitted answer is final.
- The winner is the team or teams with the smallest absolute distance from the actual answer. Ties share the win and may each spin once. This keeps the outcome fair when guesses are equally close.
- The duel pauses the landing turn. After the reward is applied, resolve the tile the landing team reached, then finish the turn through the normal flow. Do not start a second turn for the winner.
- If a move reaches the finish tile, finish the game as usual; it does not open a duel. This preserves the current finish rule.
- The wheel uses configurable reward wedges. Initial placeholder wedges/rewards should be easy to replace after the intended rewards are chosen.
- Use temporary green square rockstar art and a temporary rock track. Keep both assets configurable so the final user-provided artwork and song can replace them without changing duel logic.

## Architecture

### Game state and turn flow

Extend the authoritative game state in [src/store/gameStore.ts](src/store/gameStore.ts) with a duel session: status, tile, landing team, participating teams, numeric question and answer, team claims, locked guesses, winners, and wheel-spins remaining. Keep all transitions behind guarded store actions so the TV remains the source of truth.

At the end of each completed movement leg in `completeMove`, inspect the final destination before calling `resolveTile`, whether the leg came from a die roll, a positional game-wheel result, or a snake/ladder jump. If one or more other teams occupy it and it is not the finish, start the duel and hold enough pending movement and tile-resolution data to resume that arrival exactly once. Do not resolve the tile or let the turn advance while the duel is active. Once the reward phase completes, continue resolving that arrival; if it causes another jump, perform the same check at the jump's destination. Chance-card teleports remain outside this trigger rule.

Add explicit duel stages rather than inferring them from overlay visibility. Suggested stages: `announcement`, `join`, `question`, `answers`, `reveal`, `winner`, `wheelIntro`, `wheelSpin`, and `resume`. Store only data needed to recover the correct state; animation progress and audio playback remain presentation state.

Persisting an in-progress duel should not silently discard guesses or apply a reward twice. Either persist the session and resume at its current stage, or clear incomplete duels on reload with a deliberate state reset. Choose and test one policy before implementation; do not persist active audio/animation timers.

### Duel presentation

Add a full-screen duel scene, layered over a blurred/dimmed game background. Reuse the existing event overlay, sound effect, QR code, and wheel patterns where they fit.

- Start with a large `DUEL` title and play the existing boom sound.
- Arrange the landing pawn and all pawns already sharing the tile face-to-face, larger than their board size. Animate a short headbutt, then play an explosion sound. Keep the scene readable with more than two pawns; use two facing groups or a compact arc rather than letting pawns overlap.
- After the impact, show the companion QR code and team-join status.
- Show a full-screen question and submission progress. After all active teams lock an answer, show each team and guess, then reveal the actual answer and highlight the closest team(s) with confetti.
- Introduce the reward wheel full-screen under the title `WIEL van LUTGENS`. Animate green-square placeholder rockstars entering from opposite sides while a short placeholder rock track plays. Enable spinning only after both entrances and the track finish.
- Keep reduced-motion behavior and audio mute/volume behavior consistent with other scenes.

Likely components: `DuelScene`, a numeric question/answer panel, and a duel reward wheel wrapper around or adapted from [src/components/Wheel.tsx](src/components/Wheel.tsx). Keep stage transitions and reward application in the store, not in animation callbacks beyond explicit completion actions.

### Numeric question and answer rules

Create a dedicated source of estimation questions with a numeric answer and units where useful. Do not reuse ordinary trivia unless it contains a validated numeric answer. Include enough entries to avoid quick repeats and a test-mode set that cannot spoil the real questions.

Define the accepted input range and precision per question (integer by default). Validate and normalize submissions on both the companion UI and the TV store. Reject blank, non-finite, out-of-range, duplicate, or late guesses. The answer remains hidden from the companion until the reveal stage.

### Companion app and relay

Extend the shared command/status contract in [src/companion/protocol.ts](src/companion/protocol.ts), [src/companion/snapshot.ts](src/companion/snapshot.ts), [src/companion/useCompanion.ts](src/companion/useCompanion.ts), and [src/companion/CompanionApp.tsx](src/companion/CompanionApp.tsx).

- During the join stage, show team buttons using each team's color and name. Selecting one sends a join command; show the selected team and disable teams already claimed by another companion session.
- During the question stage, show the prompt and numeric input. A lock button submits the guess. Once accepted, show a locked confirmation and do not offer editing.
- Broadcast accepted joins and submissions through the existing TV-authoritative snapshot flow, so every companion can see progress without becoming authoritative.
- Validate every command on the TV: the duel must be at the correct stage, the team must exist and not already be claimed, and a team may submit only once.
- Include stage, prompt, participant/claim status, submitted-team status, and revealed results in snapshots as appropriate. Omit the true answer before reveal.
- Keep non-duel companion controls available only when their existing game-step guards allow them; do not let them advance or alter an active duel.

### Reward wheel

Add a duel-specific wheel definition in config rather than relying on the ordinary positive/negative wheel. Configure wedge identifiers, labels, colors, weights, and reward effects. Reuse `Wheel` animation where practical, but keep the winner as the only team allowed to trigger a spin.

Resolve the spin once in the store and apply its reward once. If several teams tie, track each permitted spin and return to the saved landing only after all tied winners have spun. The wheel's chosen wedge and resolved reward should be visible in the duel status until the turn resumes.

## Implementation steps

### D1. Define rules and data

- Confirm the initial reward wedge set and effects, numeric input precision/range, and persistence policy for a page reload during a duel.
- Add typed duel state/actions and a separate numeric estimation question dataset, including test-mode entries.
- Add config types and defaults for duel questions, reward wheel wedges, and replaceable placeholder media paths.
- Add unit tests for closest-answer scoring, ties, guess validation, and winner spin counts.

### D2. Trigger and pause a duel

- Add a pure helper that detects other teams on the exact destination tile of a completed movement leg.
- Trigger before resolving tile effects after a die landing, a positional move from the regular game wheel, or a snake/ladder jump. Exclude finish, intermediate path tiles, and chance-card teleports.
- Save the pending movement and tile-resolution state; after a duel, resume that arrival once. If it initiates a snake or ladder jump, check the jump destination as a separate arrival.
- Guard roll, tile resolution, shopping, and `endTurn` while the duel is active.
- Add store tests for die and game-wheel landings, snake/ladder destinations, passing over, multiple occupants, finish precedence, chance-card teleports, chained arrivals, and resuming each saved arrival exactly once.

### D3. Build the TV duel scene

- Add the title overlay, blurred background, pawn lineup, headbutt and explosion beats, QR code, and join progress.
- Add question, locked-answer progress, guesses reveal, answer reveal, winner announcement, and confetti stages.
- Add component tests for stage rendering and controls; use mocked timers/audio where needed.

### D4. Add companion participation

- Extend and validate protocol commands and duel snapshots.
- Add team selection, claim state, numeric entry, lock confirmation, and other teams' progress to the companion app.
- Test malformed, stale, duplicate, late, and out-of-range commands, plus duplicate team claims and accepted locked answers.
- Verify that the answer is absent from every pre-reveal companion status.

### D5. Add the rockstar intro and reward wheel

- Add configurable placeholder assets: two green squares and a short rock track.
- Add the full-screen `WIEL van LUTGENS` intro, entrance animation, audio completion handoff, and winner-only spin control.
- Add reward resolution, tie handling, one-spin-per-winning-team enforcement, and one-time reward application.
- Test each reward effect and that the landing turn resumes after the last winner's spin.

### D6. Integrate and verify

- Check keyboard and touch usability, long team names, small screens, many pawns on one tile, companion reconnects, and reduced motion.
- Verify sound timing: boom at the announcement, explosion at headbutt impact, and rock track only during the intro.
- Run unit/component tests, typecheck, lint, formatting check, and production build. Do not use Playwright unless requested.
- Replace the temporary rockstar images and track when the final assets are provided.

## Acceptance criteria

- A duel starts when a pawn arrives on the exact tile of one or more other pawns via a die move, regular game-wheel move, or snake/ladder jump; moving over them never starts one.
- The duel announcement, blurred scene, pawn impact, and audio occur in the requested order.
- Every team can join once and submit one immutable numeric guess from the companion app.
- The screen waits for every active team, shows all guesses before revealing the true answer, and correctly identifies the closest team(s).
- The `WIEL van LUTGENS` intro completes before the winner can spin; the reward is applied once per allowed spin.
- After the duel and reward wheel, the original landing resolves and the next turn proceeds normally.
- Invalid or late companion commands cannot change the duel or its result.
