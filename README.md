# NYE Game

A browser-based party game for New Year's Eve: teams race over a board, spin a wheel and answer
(music) trivia. It's built to be played on a TV using **mouse only**.

## Stack

Vite · React · TypeScript · Zustand (state, persisted to localStorage) · Motion (animations) ·
Howler.js (audio) · Vitest · Oxlint · Prettier

## Getting started

Requires Node 24 (see `.nvmrc`).

```bash
npm install
npm run dev
```

| Script              | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `npm run dev`       | Dev server (also reachable on your LAN)                       |
| `npm run build`     | Typecheck + production build                                  |
| `npm run preview`   | Serve the production build                                    |
| `npm test`          | Run tests once (`test:watch` to watch)                        |
| `npm run lint`      | Lint with Oxlint                                              |
| `npm run format`    | Format with Prettier                                          |
| `npm run cut-music` | Cut the MP3s in `fullsongs/` into music fragments (see below) |

## Playing on the TV

1. Connect the laptop to the TV with **HDMI** (wifi casting adds audio lag).
2. Set `testMode` to `false` in `src/config/game.config.ts`; otherwise the game asks dummy questions.
3. Run `npm run dev` and open the URL in Chrome. Don't use the production build: duels, drawing and
   30 seconds need the companion app, which only runs with the dev server.
4. Press **F11** for fullscreen.
5. Scan a QR code with every phone beforehand: in a duel each team needs its own phone on the same wifi.

Game state is saved in the browser, so a page refresh does not lose team positions or scores.

## Finish-line ribbons

The first pawn to pass a ribbon breaks it and finishes its move. Then all teams duel, and only after
that comes the question or card of the tile the pawn is on by then. Set `board.ribbonAfterTiles` in `src/config/game.config.ts`, e.g. `[15, 'halfway', 55]`:
a number hangs a ribbon between that tile and the next, `'halfway'` in the middle of the board and
`[]` means no ribbons. The positions are fixed when a game starts.

## Companion app

A hidden button panel for the host's phone (reroll a question, fake bankruptcy, give/take money,
board +10, snake trap). It only runs with `npm run dev`: the terminal prints its URL on port `5174`
(override with `COMPANION_PORT`). Open it on a phone on the same wifi. Details: `plan-companion.md`.

## Trivia questions

The trivia is shown in Dutch, with the original English behind the flag button on the question card. Both are
committed in `src/data/generated/trivia.json`, so the game needs no key or internet.

To fetch a new set, put a [DeepL API](https://www.deepl.com/pro-api) key (the free plan is enough) in
`.env.local` (gitignored) as `DEEPL_API_KEY=...` and run:

```bash
node --env-file=.env.local scripts/fetch-trivia.ts
```

This replaces the current set; questions that were already translated keep their translation.
Add `--append` to keep the current set and only add new questions, with `--difficulties=medium,hard` and
`--per-category=40` to choose what is added (`world` counts as two categories: science and geography).
Limit it to some API categories with e.g. `--categories=food_and_drink,science`.
Add `--preview` to print a sample without translating or writing anything.

## Music questions

Copyrighted music is **not committed** (`public/audio/copyright/` and `src/data/generated/music.json` are
gitignored). Without it the game still works: music tiles then ask a trivia question instead.
Sound effects in `public/audio/soundeffects` are tracked.

To enable music questions:

1. Put your MP3s in `public/audio/copyright/fullsongs/` (~30 recommended). Name them `Artist - Title.mp3`
   (a number prefix like `001 - ` is fine); that is used when a file has no ID3 artist/title tags.
2. Run `npm run cut-music` (needs no ffmpeg install). It writes 3 fragments per song
   (`begin` of 8 s, `end` of 20 s, `reversed` of 15 s) to `public/audio/copyright/fragments/`, plus the manifest
   `src/data/generated/music.json`. Fragments carry no tags or titles, so the answer stays hidden.
3. Start (or restart) `npm run dev`. Run `npm run build` only **after** step 2, otherwise the build has no music.

Run `npm run cut-music` again whenever you add or remove songs; it recreates all fragments. Song ids follow the
alphabetical filename order, so give new files a higher number prefix to keep existing ids stable.
Optional: `public/audio/copyright/fullsongs/overrides.json` sets where the `reversed` fragment starts,
e.g. at the chorus: `{ "005 - Queen - Bohemian Rhapsody.mp3": { "middleStart": 62 } }` (seconds).

## Project layout

```
src/
  components/  Board, Wheel, TeamPanel, QuestionCard, AudioClip
  data/        board layout, questions
  lib/         pure helpers (wheel math)
  store/       game state (Zustand)
```

## Contributing

- `main` is protected: work on a branch and open a PR.
- CI must pass (lint, format, tests, build).
- Spoiler alert: PRs that change `src/data/questions.ts` contain answers.
