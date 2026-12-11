# Plan 3.2 — Logo questions

> Part of Phase 3 of [plan.md](plan.md). Builds on 3.1 (namespaced ids, per-type picking). Introduces the shared **reveal question** (show answer → Correct/Wrong) that 3.3 (music) reuses.

> Review update: the minimum is now 150 usable logos; answer-revealing wordmarks are excluded even when this reduces the pool below the original target of 200.

## Goal

A logo tile shows a big brand logo. The host clicks **Show answer** (no text input); the brand name appears together with **GOED / FOUT** buttons (NL; "Correct / Wrong" in EN via i18n). Only logos of a curated list of ~200 well-known companies are used, and a logo never appears twice in a game.

## Decisions

| Topic              | Decision                                                                                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Source             | [Simple Icons](https://simpleicons.org/) via the npm package `simple-icons` (v16.40.0, CC0). simpleicons.org has no random/"fetch" API and a live CDN call would need internet at the party, so we **bundle** the data. A prep script extracts what we need. |
| Data in the bundle | `scripts/build-logos.ts` reads the curated list and writes `src/data/generated/logos.json` (`{ slug, title, hex, path }` per brand). The app never imports the whole package. Committed → works offline.                                                     |
| Rendering          | Each icon is one path in a 24×24 viewBox: `<svg viewBox="0 0 24 24"><path d=… fill="#hex"/></svg>`. Render on a **light card** — many brand colours are black/dark and would vanish on the dark theme.                                                       |
| No duplicates      | (a) unique slugs in the list (test); (b) per game via `usedQuestionIds` with ids `logo:<slug>`; (c) when all are used, restart (200 ≫ the ~6 logo tiles per game, so in practice never).                                                                     |
| Text inside logos  | Some Simple Icons are wordmarks or contain the brand name. Handled by a manual review step (below) → `excluded` list. Cannot be detected automatically.                                                                                                      |
| Answer             | Brand `title`, shown on reveal.                                                                                                                                                                                                                              |

## Key finding: 200 is tight

Simple Icons has **removed many of the biggest consumer brands** (brand-owner requests). I checked ~500 candidate brand names against the current dataset (3,477 icons):

- **Not available** (examples): Microsoft, Amazon, Nintendo, Xbox, Adobe, Oracle, IBM, Slack, Pepsi, Heineken, LEGO, Disney, Marvel, Nestlé, Mercedes-Benz, Gucci, Rolex, Levi's, Lacoste, Converse, Vans, Philips, Canon, Starbucks-adjacent FMCG (Oreo, Nutella, Haribo), nearly all football clubs, and most Dutch retail (Jumbo, Rabobank, ING, HEMA).
- **Available and well known**: ~250 names (tech/social/apps, cars & motorbikes, airlines, sportswear, a few food chains, consumer electronics, finance/payment). The curated starting list below has ~230 of them, so reaching 200 is feasible but the mix is **tech- and car-heavy**, with few food/fashion brands.

If the mix feels too nerdy: allow a handful of own SVGs (e.g. Disney, LEGO, Heineken) in `src/data/logos-custom/` — optional, not part of this plan.

## Current state

- `logo` tiles already exist (`weights.tiles.logo = 2`), but `resolveLanding` treats them like any question and `QuestionCard` only does multiple choice.
- No reveal component exists. The turn already has the right hand-off: `answer(correct)` → positive/negative wheel.

## Slices

### 1. Curated list + build script

- `src/data/logo-brands.ts` (or `scripts/logo-brands.ts`): array of Simple Icons **titles/slugs** (starting list below).
- `scripts/build-logos.ts`: for each entry, look up the icon in `simple-icons` (named lookup by slug), fail loudly on a missing slug (prints which), write `src/data/generated/logos.json`. Add `simple-icons` as a **devDependency** (only the script needs it).
- Dedupe by slug; also report brands whose `title` contains characters suggesting a text-heavy mark (informational).

### 2. Review page (dev-only) — pick out text-in-logo

- A dev route/page (e.g. `?preview=logos`, excluded from production build or guarded by `import.meta.env.DEV`) showing every candidate **without its name**, large, on a light background, with a checkbox "contains brand text / unusable".
- Output: a list of slugs written to `src/data/logo-excluded.ts` (copy/paste or a tiny download button). `logos.ts` filters the generated data with it at load.
- Review once, then keep committed. Goal after review: **≥ 200 usable** (start with ~230 candidates because ~10–15% usually fall out).

### 3. Shared `RevealQuestion` component

- New component (used by logo now, music in 3.3): props `{ prompt, media, answer, teamName, onAnswered }`.
- States: **question** (media + "Show answer" button) → **revealed** (answer text + GOED and FOUT buttons) → calls `onAnswered(true|false)` → existing `answer(correct)` in the store.
- No input field, mouse-only. Reuses the `QuestionCard` overlay/card styles (`QuestionCard.module.css`).
- i18n keys (NL = source, EN, `li` falls back): `question.showAnswer`, `question.correct` ("Goed"), `question.wrong` ("Fout"), `question.whichBrand` ("Welk merk is dit?").
- Logo `media`: SVG on a light rounded card, sized for the TV (large).

### 4. Picking + store

- `logoPool` from `logos.json` minus the excluded list; ids `logo:<slug>`.
- Generalise 3.1's picking: `resolveLanding` already returns the tile type; add a branch `logo` → pick from the logo pool with `usedQuestionIds` (same no-repeat/restart logic).
- `turn.questionId` stays a string; `App.tsx` resolves it by id prefix: `trivia:` → `QuestionCard`, `logo:` → `RevealQuestion`. Keep this resolution in one function (`getChallenge(id)`), not in `App.tsx`, so 3.3 only adds a `music:` case.
- If the logo pool is empty (generated file missing), fall back to trivia (same approach as music in plan.md).

### 5. Tests (Vitest)

- `logos.json` / list: unique slugs, every slug exists, none in the excluded list, ≥ 200 usable (this test is the guard that the reviewing step did not drop us below the target).
- Picking: never repeats within a game; falls back when pool is empty.
- `RevealQuestion` (Testing Library): answer hidden until "Show answer"; GOED → `onAnswered(true)`, FOUT → `onAnswered(false)`; buttons not clickable before reveal.
- Store: landing on a logo tile gives a `logo:` question; `answer()` routes to the right wheel.

## Starting list (titles that exist in `simple-icons` 16.40.0)

To be trimmed/extended in the review step; slugs are derived from these titles by the build script. Grouped only for readability.

- **Social / apps / services**: Apple, Google, Meta, Facebook, Instagram, WhatsApp, YouTube, Netflix, Spotify, X, TikTok, Snapchat, Pinterest, Reddit, Discord, Telegram, Signal, Threads, Bluesky, Mastodon, WeChat, Viber, Tumblr, Flickr, Vimeo, Dailymotion, Twitch, Duolingo, Wikipedia, Mozilla, Firefox, Google Chrome, Opera, Safari, DuckDuckGo, Baidu, Gmail, Google Drive, Google Maps, Google Play, App Store, Apple Music, Apple TV, Audible, Deezer, SoundCloud, Shazam, Tidal, Napster, Bandcamp, Last.fm, Plex, Kodi, VLC media player, Android, Linux, WordPress, GitHub, Shopify, Cloudflare, Mailchimp, Patreon, Kickstarter, Trustpilot, Tripadvisor, Booking.com, Expedia, Trivago, Airbnb, Uber, Uber Eats, Deliveroo, Just Eat, Glovo, DoorDash, Lyft, Grab, Waze, Strava, Peloton, Zoom, Dropbox, Crunchyroll, Zalando, IKEA, Etsy, AliExpress, Tinder
- **Finance / payments**: Visa, Mastercard, PayPal, American Express, Revolut, Klarna, Stripe, Western Union, Binance, Coinbase, Venmo, Cash App, Apple Pay, Google Pay, Bitcoin, Ethereum
- **Hardware / electronics / gaming**: Samsung, Sony, PlayStation, Steam, Epic Games, Fortnite, Roblox, Ubisoft, Rockstar Games, Riot Games, Sega, Atari, Konami, Square Enix, Unity, Unreal Engine, GOG.com, Nvidia, AMD, Intel, Dell, HP, Lenovo, ASUS, Acer, Cisco, Huawei, Xiaomi, Nokia, LG, Panasonic, Toshiba, Hitachi, Sharp, JBL, Bose, Sonos, Beats, Razer, Corsair, Garmin, Fitbit, Nikon, TomTom, Bosch, Siemens
- **Cars / motorbikes / industry**: Audi, BMW, Volkswagen, Porsche, Ferrari, Lamborghini, Maserati, Bugatti, Bentley, Rolls-Royce, Aston Martin, McLaren, Koenigsegg, Mini, Ford, Chevrolet, Jeep, Cadillac, Chrysler, Acura, Infiniti, Toyota, Honda, Nissan, Mazda, Subaru, Suzuki, Mitsubishi, Hyundai, Kia, Peugeot, Renault, Citroën, Fiat, Volvo, Polestar, SEAT, Škoda, Opel, Dacia, Tesla, Lucid, Ducati, Vespa, KTM, Husqvarna, Scania, DAF, Iveco, Caterpillar, John Deere, JCB, Shell
- **Airlines / transport / space**: KLM, Lufthansa, Emirates, Ryanair, easyJet, American Airlines, British Airways, Air France, Qatar Airways, Turkish Airlines, Singapore Airlines, Qantas, Wizz Air, TUI, Deutsche Bahn, SNCF, DHL, FedEx, UPS, Boeing, Airbus, SpaceX, NASA
- **Sport / fashion**: Nike, Adidas, Puma, Reebok, Under Armour, New Balance, Fila, Jordan, The North Face, H&M, Zara, Uniqlo, Dior, FIFA, NBA, NHL, MLB, UFC, WWE, Premier League
- **Food / retail / media**: Coca-Cola, Red Bull, McDonald's, Burger King, KFC, Taco Bell, Starbucks, Unilever, Albert Heijn, Lidl, Carrefour, Tesco, Media Markt, Ziggo, HBO, Paramount, CNN, Sky, Star Trek

Ambiguous names to double check in review (may confuse the host, or the icon is unrecognisable without context): Mini, Smart, MAN, Line, Kick, Honey, Unity, Jordan, Sky, Target, Pandora, Medium.

## Done when

- `node scripts/build-logos.ts` succeeds; `logos.json` is committed.
- Review page gone from production build; `logo-excluded.ts` committed; ≥ 200 usable logos.
- Landing on a logo tile shows a large logo, **Show answer** reveals the brand, GOED/FOUT continues to the right wheel; no logo repeats in a game.
- `npm run typecheck && npm run lint && npm test` green.

## Open questions

1. Accept a tech/car-heavy mix, or add a handful of own SVGs for missing big brands (Disney, LEGO, Heineken, …)?
2. Is ≥ 200 a hard requirement, or is ~150 good enough if the review removes many?
3. Should related logos (Google / Gmail / Google Maps / Google Drive) count as duplicates of each other? Default: no, only identical logos do.
