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

| Script            | What it does                            |
| ----------------- | --------------------------------------- |
| `npm run dev`     | Dev server (also reachable on your LAN) |
| `npm run build`   | Typecheck + production build            |
| `npm run preview` | Serve the production build              |
| `npm test`        | Run tests once (`test:watch` to watch)  |
| `npm run lint`    | Lint with Oxlint                        |
| `npm run format`  | Format with Prettier                    |

## Playing on the TV

1. Connect the laptop to the TV with **HDMI** (wifi casting adds audio lag).
2. Run `npm run build && npm run preview` and open the URL in Chrome.
3. Click **Fullscreen**.

Game state is saved in the browser, so a page refresh does not lose team positions or scores.

## Music fragments

Copyrighted music files are **not committed**. Put them in `public/audio/copyright` (gitignored).
Sound effects in `public/audio/soundeffects` are tracked. Reference music fragments from `src/data/questions.ts`:

```ts
audio: { file: 'song.mp3', start: 30, duration: 10 } // seconds
```

## Project layout

```
src/
  components/  Board, Wheel, TeamPanel, QuestionCard, AudioClip, FullscreenButton
  data/        board layout, questions
  lib/         pure helpers (wheel math)
  store/       game state (Zustand)
```

## Contributing

- `main` is protected: work on a branch and open a PR.
- CI must pass (lint, format, tests, build).
- Spoiler alert: PRs that change `src/data/questions.ts` contain answers.
