# Plan 3.3 — Music questions

> Part of Phase 3 of [plan.md](plan.md). Builds on 3.1 (namespaced ids, `getChallenge`) and 3.2 (`RevealQuestion`: Show answer → GOED/FOUT). You supply the MP3s; we cut fragments.

## Goal

A music tile picks a random song and a random **variant** — beginning, middle, end or **reversed** — and shows a pop-up with a **Play** button. The fragment plays **only when Play is pressed** (no autoplay). The team guesses artist + title; the host clicks **Show answer**, then **GOED / FOUT**.

## Decisions

| Topic             | Decision                                                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input             | Your MP3s in `public/audio/copyright/fullsongs/` (gitignored). ~30 songs recommended.                                                                                                                                                                                  |
| Cutting           | Prep script `scripts/cut-music.ts` with ffmpeg. Fragments are **pre-cut files** (small, no decoding in the browser, works with the existing Howler-based `AudioClip`).                                                                            |
| Variants          | `begin` = first 15 s, `middle` = 15 s centred on the middle of the song (or a per-song override, e.g. the chorus), `end` = last 15 s, `reversed` = the **middle** fragment played backwards. Length is a constant (15 s) in the script.           |
| Reversing         | ffmpeg `areverse` audio filter at cut time (`-af areverse`). Doing it in the script avoids runtime audio decoding and gives identical behaviour on every browser. Browser alternative (Web Audio API reverse buffer) is more code and not needed. |
| Hiding the answer | Output files named `<songId>-<variant>.mp3` with an opaque id (`s001`, …) and **all metadata stripped** (`-map_metadata -1`), so neither the filename nor the tags give the answer away. Artist/title live only in the manifest.                  |
| Output            | `public/audio/copyright/fragments/` (already gitignored) + manifest `src/data/generated/music.json` (gitignored). Neither is committed (copyright).                                                                                                         |
| Playback          | No autoplay: the pop-up shows a Play button; pressing it plays the clip (the existing [AudioClip](src/components/AudioClip.tsx) already has play/stop and `status` handling — it is reused with `start: 0` and the clip length).                  |
| Answer            | `artist – title`, shown on reveal; host judges GOED/FOUT.                                                                                                                                                                                         |
| No repeats        | Max **one fragment per song per game** (plan.md rule): ids `music:<songId>:<variant>` in `usedQuestionIds`; a song is excluded once any of its variants was used. The 4 variants give variety across games.                                       |
| Missing content   | If the manifest does not exist (fresh clone, CI, tests) music tiles fall back to a trivia question.                                                                                                                                               |

## Prerequisite: ffmpeg is not installed here

`ffmpeg`/`ffprobe` are not on this machine's PATH. Options:

1. **`ffmpeg-static` + `ffprobe-static`** as devDependencies — self-contained, no system install, works on any machine that runs `npm install` (recommended).
2. `winget install ffmpeg` and keep plan.md's "ffmpeg on the machine" assumption.

## Current state

- `AudioClip` already plays a sprite (`file`, `start`, `duration`) with Howler and shows `audio.notFound` when the file is missing.
- The old `Question.audio` field and the sample music question are removed in 3.1; music gets its own type here.

## Slices

### 1. Cut script — `scripts/cut-music.ts`

- Scan `public/audio/copyright/fullsongs/*.mp3`. For each file: `ffprobe` → duration, artist, title (ID3). If artist/title tags are missing, fall back to the filename (`Artist - Title.mp3`) and print a warning.
- Assign `songId` (`s001`, …) by stable order of sorted filenames, and write fragments with ffmpeg: `-ss <start> -t 15 -map_metadata -1 -c:a libmp3lame -q:a 4` for `begin`/`middle`/`end`; `reversed` adds `-af areverse` on the middle segment.
- Songs shorter than ~45 s: skip the variants that would overlap or clamp them; warn.
- Optional `public/audio/copyright/fullsongs/overrides.json`: `{ "<filename>": { "middleStart": 62 } }` for a chorus.
- Fade in/out (~50 ms) to avoid clicks at the cut points — optional but cheap (`afade`).
- Writes `src/data/generated/music.json`: `[{ id, artist, title, durationSeconds, variants: { begin, middle, end, reversed } }]` (relative file names).
- Re-runnable: overwrites output; prints a summary (songs, files, total size).
- `package.json`: script `"cut-music": "node scripts/cut-music.ts"`; add `scripts` to [tsconfig.node.json](tsconfig.node.json) `include` (same change as 3.1 — do it once).

### 2. Manifest loading + picking

- Load the manifest with `import.meta.glob('./generated/music.json', { eager: true })` so the app, tests and CI still build when it is absent (empty pool).
- `pickMusic(songs, usedIds, rng)`: random song **not yet used in this game** (by song id), random variant of `['begin','middle','end','reversed']`; id = `music:<songId>:<variant>`; restart the pool when all songs are used (30 songs ≫ ~8 music tiles per game).
- `getChallenge('music:…')` (added in 3.2) resolves to `{ kind: 'music', artist, title, file }`.
- `resolveLanding` for `music` tiles → music pick, fall back to trivia on an empty pool.
- Store: no new state; the chosen variant is encoded in the id, so a page refresh shows the same fragment (as required for refresh safety in plan.md).

### 3. UI

- Reuse `RevealQuestion` from 3.2: `media` = `AudioClip` (`file`, `start: 0`, `duration` = fragment length); prompt "Which song is this? (artist + title)".
- Show a small hint for the variant? Default **no** (a visible "reversed" label is a hint; but the host may want to know). Open question 1.
- The `audio.notFound` message stays as the failure state (file missing in `public/audio/copyright/fragments/`); the host can use "Other question".
- Stop playback when the card unmounts / answer revealed (Howler `unload` already happens in `AudioClip`'s effect cleanup — verify with a test).
- i18n (NL/EN): `question.whichSong`; reuse `question.showAnswer`, `question.correct`, `question.wrong` from 3.2, and the existing `audio.play` / `audio.stop`.

### 4. "Other question" for media questions

If 3.1 implemented the button, it works here unchanged (new `music:` pick, current one marked used). Otherwise implement it with the first of 3.1/3.3 that needs it.

### 5. Tests (Vitest)

- Pure helpers extracted from the script: segment calculation for begin/middle/end/reversed (incl. override, short songs, clamping) and the ffmpeg argument builder (assert `areverse` only for the reversed variant, `-map_metadata -1` always).
- `pickMusic`: never picks a second fragment of an already used song; random variants cover all four; empty pool → trivia fallback.
- Component: Play button visible, no `play()` call on mount; answer hidden until "Show answer".
- Manual check (documented in the plan, not automated): run the script on 2–3 real MP3s and listen to all four variants.

## Done when

- `npm run cut-music` on a folder of MP3s produces 4 fragments per song + `music.json`; no tags or titles in the output files or names.
- Landing on a music tile opens the pop-up with a Play button; nothing plays until it is pressed; reveal shows artist – title; GOED/FOUT continues to the right wheel.
- Reversed fragments really play backwards.
- No song appears twice in one game; with no manifest the game still builds and plays (trivia fallback).
- `npm run typecheck && npm run lint && npm test` green.

## Open questions

1. Show the variant ("reversed", "end of the song") on the pop-up as a hint, or keep it hidden?
2. Should `reversed` always use the middle segment, or a random one of begin/middle/end?
3. Fragment length: 15 s as in plan.md for all variants — keep, or shorter for reversed (it is harder)?
4. ffmpeg: use `ffmpeg-static` (recommended) or a system install?
