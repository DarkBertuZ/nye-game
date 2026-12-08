# Plan 3.1 — Trivia questions

> Part of Phase 3 (content) of [plan.md](plan.md). Scope: **only** the four trivia tile types. Logos (3.2) and music (3.3) come later, but this plan lays the content foundation they reuse.

## Goal

Trivia tiles show real questions from [The Trivia API](https://the-trivia-api.com/) (English, easy + medium), fetched once at prep time and committed as JSON so the game works offline. A team that lands on a trivia tile gets a question from the matching category and never sees the same question twice in a game.

## Decisions

| Topic            | Decision                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source           | `GET https://the-trivia-api.com/v2/questions` (no key, max 50 per request, 20 requests per 5 s — verified with a live call, rate-limit headers confirm it)                    |
| Difficulty       | `easy` + `medium` only (CLI argument, so it can change later)                                                                                                                 |
| Niche            | `isNiche=false`                                                                                                                                                               |
| Type             | Keep only `type === "text_choice"` (the API also has `image_choice`, which we cannot show)                                                                                    |
| Category mapping | `trivia-sport` → `sport_and_leisure`, `trivia-entertainment` → `film_and_tv`, `trivia-food` → `food_and_drink`, `trivia-world` → `science` + `geography` (as in plan.md §2.9) |
| Amount           | ~50 per API category → ~250 in total (world has two API categories). Covers ~22 trivia tiles per game plus reserve for "Other question".                                      |
| Storage          | `src/data/generated/trivia.json`, **committed**                                                                                                                               |
| Answer order     | Shuffled **once at fetch time** (store `choices` + `answerIndex`). The UI looks a question up by id on every render, so a runtime shuffle would reorder the buttons.          |
| Language         | English first. Translation is a separate, optional step (see "Translation investigation").                                                                                    |

## Current state (what we build on)

- [src/data/questions.ts](src/data/questions.ts) holds 3 sample questions (one with sample audio); `pickQuestion()` in [src/lib/turn.ts](src/lib/turn.ts) picks from one flat pool (marked `shortcut: Phase 3 replaces this with per-category pools`).
- The store keeps `usedQuestionIds` and `turn.questionId`; `App.tsx` finds the question with `questions.find`.
- `resolveLanding()` returns `{ kind: 'question' }` without the tile type, so the category is lost.

## Slices

### 1. Fetch script — `scripts/fetch-trivia.ts`

- Run with Node 24 directly (`node scripts/fetch-trivia.ts`; native TypeScript stripping). Add `scripts` to the `include` of [tsconfig.node.json](tsconfig.node.json) so it is typechecked (the config already has `erasableSyntaxOnly`).
- Per tile category: request `categories=<api categories>&difficulties=easy,medium&isNiche=false&limit=50`; the API is random, so repeat until the target count is reached (dedupe by API `id`) or after N attempts. Wait ≥ 250 ms between requests to stay below 20/5 s.
- Map every response to `{ id, category, difficulty, text, choices, answerIndex }`; `id = "trivia:<apiId>"`; drop non-`text_choice`; shuffle `choices` once.
- Flags: `--preview` (5 per category per difficulty, printed readably, nothing written) and `--difficulties=easy,medium`, `--per-category=50`.
- Writes `src/data/generated/trivia.json`.
- Keep the answer-relevant API fields out of the JSON (hint/explanation/sources would bloat it); keep `sources.urls[0]` only if we want to verify questions in Phase 6.

### 2. Data + typing

- New `TriviaCategory = 'sport' | 'entertainment' | 'food' | 'world'` and `TriviaQuestion` in `src/data/questions.ts` (replaces the sample list and the `audio` field; music gets its own type in 3.3).
- Import the JSON via `resolveJsonModule`; if the file is missing the build must still work (use `import.meta.glob` like the music plan, or commit a tiny seed file).
- Helper `triviaCategory(tileType)` (`trivia-sport` → `sport`, …) next to `QUESTION_TILES` in `lib/turn.ts`.

### 3. Per-category picking

- `resolveLanding()` returns `{ kind: 'question', tileType }`.
- `pickQuestion(pool, usedIds, rng)` stays, but is called with the pool filtered on the tile's category; when a category is exhausted only **that** category starts over (current behaviour restarts everything).
- Store: `finishRoll` passes `tile.type`; `turn.questionId` keeps working.
- Ids are namespaced (`trivia:…`) so logo (`logo:…`) and music (`music:…`) ids can live in the same `usedQuestionIds`.
- Bump the persist `version` in [gameStore.ts](src/store/gameStore.ts) (currently 2) so a saved game with an old `sample-1` id cannot leave the UI stuck on a question that no longer exists. Also make `App.tsx` robust: unknown `questionId` → skip to `postTile`.

### 4. UI

- [QuestionCard.tsx](src/components/QuestionCard.tsx) already does multiple choice; remove the `audio` branch (moves to 3.3).
- Show the category (icon/name via i18n) on the card so the team knows what they got. Tile type names already exist (`tile.<type>` keys).
- Long questions: check that the card wraps text nicely on the TV font scale.

### 5. "Other question" button (small, droppable)

plan.md puts it in Phase 3. Cheap here because picking is centralised: button on the card that calls a store action which marks the current question used and picks a new one from the same category, without changing the turn step. Skip it if you want 3.1 to stay strictly minimal; it is reused by logo and music later.

### 6. Tests (Vitest)

- Fetch mapping function (pure, extracted from the script): drops `image_choice`, shuffles but keeps `answerIndex` pointing at the correct answer, namespaced id.
- `pickQuestion` per category: never repeats within a category, restarts only the exhausted category.
- `resolveLanding` passes the tile type for all four trivia tiles.
- Existing `gameStore.test.ts` asserts `questionId: 'sample-1'` (lines ~99–100) — update to the new ids.
- Generated data sanity test: every question has 4 distinct choices, `answerIndex` in range, ≥ N per category.

## Translation investigation (do not implement yet)

Findings:

- The Trivia API has **no language parameter** (query options are `limit`, `categories`, `difficulties`, `tags`, `regions`, `isNiche`; `regions` filters by country relevance, not language). Translation has to be done by us.
- Best moment: **once, at prep time**, never during the game (offline requirement, no key in the browser, no latency). Store the result beside the English data, e.g. `trivia.nl.json` keyed by question id with `{ text, choices }` (keep `answerIndex` shared). The UI language dropdown already exists; the card would use the translation when present and fall back to English.

Options:

| Option                               | Cost / setup                                             | Quality                | Notes                                                                                                  |
| ------------------------------------ | -------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------ |
| DeepL API Free                       | Free key, 500k chars/month; 250 questions ≈ 30–40k chars | Best for NL            | Needs an account/key; run from a script, key in an env var (never committed)                           |
| LLM batch translation (e.g. Copilot) | No key; done in a dev session over the JSON              | Very good, can review  | Can also flag questions that stop making sense once translated; output must be validated (counts, ids) |
| LibreTranslate / Argos Translate     | Free, self-hosted or local Python                        | Okay, noticeably worse | Works fully offline; more setup                                                                        |
| Google Cloud Translation             | Free quota, but billing account needed                   | Good                   | More hassle than DeepL for this size                                                                   |

Caveats that apply to any option:

- Wordplay / "what is the word for…" / spelling questions break when translated, and some answers (names, titles of films) are better left in English. Exclude questions tagged `topic:words`, `topic:language` (and similar) from the translated set, or let them stay English.
- Translated questions still need the Phase 6 review pass.
- Recommendation: after 3.1 is done and reviewed in English, try **DeepL Free** (or an LLM pass) on the committed JSON as a separate small task; the data shape above already allows it without code changes to the picking logic.

## Done when

- `node scripts/fetch-trivia.ts --preview` prints a readable sample; the full run produces `trivia.json` with ≥ ~50 questions per tile category.
- Every trivia tile shows a question from its own category; no repeats within a game; exhausted category restarts alone.
- `npm run typecheck && npm run lint && npm test` green.

## Open questions

1. Include "Other question" in 3.1 (slice 5) or later?
2. Keep `sources.urls` in the JSON for the Phase 6 fact-check?
3. Check the API's terms for attribution (plan.md assumes "free for non-commercial"); add a small credit line if required.
