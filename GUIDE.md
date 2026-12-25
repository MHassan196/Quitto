# Quitto — Implementation & Running Guide

Quitto is a fully offline Expo (React Native + TypeScript) score tracker for
the card game "Quit." It does **not** implement the card game itself — it
only records round-by-round hand points, computes running totals, applies
elimination rules, and tracks the winner. Everything is stored on-device
with `expo-sqlite`; there is no backend, no accounts, and no network calls
anywhere in the code.

---

## 1. What's included

```
quitto/
├── app/                        Screens (expo-router, file-based routing)
│   ├── _layout.tsx              Root layout: fonts, DB migration, Stack nav
│   ├── index.tsx                 1. Home
│   ├── new-game.tsx              2. New Game
│   ├── summary.tsx               7. Summary (all games: totals, leaderboard, results)
│   └── game/[id]/
│       ├── index.tsx             3. Game Board
│       ├── history.tsx           5. Round History
│       └── game-over.tsx         6. Game Over
├── components/
│   ├── AddRoundSheet.tsx         4. Add Round (bottom sheet with number pad)
│   ├── PlayerBoardRow.tsx        One player row on the Game Board
│   ├── LedgerTable.tsx           Ledger for Round History
│   ├── GameCard.tsx              Home feature card (live game on felt)
│   ├── PlayingCard.tsx           SVG playing cards (faces and backs)
│   ├── Felt.tsx                  Felt panel, race-to-100 lanes, deck, muck
│   ├── Odometer.tsx              Rolling-digit score counter
│   ├── PenaltyTakeover.tsx       Full-screen failed-quit moment
│   ├── WinnerTakeover.tsx        Full-screen winner moment
│   ├── Overlays.tsx              In-app island alert, toast, action sheet
│   ├── SplashIntro.tsx           Deck-fan intro after the splash screen
│   └── ui.tsx, keyframes.tsx, transitions.ts   Shared primitives and motion
├── db/
│   ├── schema.ts                 SQLite connection + CREATE TABLE migrations
│   ├── players.ts                Master player list (dedup by name)
│   ├── games.ts                  Games, game_players, commitRound, undoLastRound
│   ├── rounds.ts                 Round history / ledger queries
│   ├── stats.ts                  Totals and per-player stats for the Summary screen
│   └── id.ts                     Local id generator
├── lib/
│   ├── scoring.ts                Pure scoring engine (the rules live here)
│   ├── scoring.test.ts           18 unit tests covering every rule
│   ├── format.ts                 initials() (unique per table), status captions, lane progress
│   ├── theme.ts                  Light/dark tokens, felt, accents, seat colors, fonts
│   ├── motion.ts                 Shared easing curves
│   └── haptics.ts                Best-effort haptic feedback
├── app.json, babel.config.js, metro.config.js, tailwind.config.js
├── tsconfig.json, jest.config.js, package.json
└── GUIDE.md                      This file
```

### Data model

Matches the spec exactly:

- **players** — master list of people, deduped by case-insensitive name, so
  regulars can be reused across games without retyping.
- **games** — one row per game, `status` is `'active'` or `'completed'`.
- **game_players** — join row per player-in-a-game: running total, whether
  they're eliminated, their final (frozen) score, and which round they went
  out in.
- **rounds** / **round_entries** — one `rounds` row per round played, with
  one `round_entries` row per active player that round (hand points, quit
  flag, computed delta, and running total after that round).

### The scoring engine (`lib/scoring.ts`)

This is the most important file in the app — every rule from the spec is
implemented as one pure function, `applyRound()`, with no I/O:

1. Only one player may call Quit per round (the UI enforces single-select,
   and the engine also throws defensively if it ever receives two).
2. The round minimum hand value is computed among all active players.
3. **No quit:** whoever is at the minimum scores 0 this round; everyone
   else adds their own hand points.
4. **Quit called, and it's a tie or true minimum:** same as above — success.
5. **Quit called, but someone else was strictly lower (failed quit):** the
   quit caller takes a flat **+25** penalty; every *other* active player
   scores **0** for the round — their hand points are not applied at all.
6. Deltas are applied to each player's running total.
7. **Exactly 100** snaps back to **70** and the player stays active.
   **Over 100** eliminates the player and freezes their final score.
8. The moment eliminations leave exactly one active player, the game ends
   immediately, in that same round — there's no fixed round count anywhere,
   and no code path waits for a round cap.

`describeRound()` reuses this same logic to build the live plain-English
preview sentence on the Add Round sheet, without writing anything — that's
what "preview mode" means in the spec: the UI calls the pure function, shows
the user what *would* happen, and only `commitRound()` (in `db/games.ts`)
actually writes to SQLite.

`reverseDelta()` is the inverse operation used by **Undo**: since every
`round_entries` row stores its own `delta` and `running_total_after` (and a
`snapped_back` flag), undo doesn't have to re-derive anything — it just
restores `running_total_after - delta` (or, for a snapped-back round,
restores the pre-snap value of exactly 100 minus delta), un-eliminates
anyone eliminated by that round, deletes the round, and reopens the game if
that round had just completed it.

**Run the test suite:**

```bash
npm install
npm test
```

All 18 tests pass, covering: a normal round, a tie for lowest, a successful
quit (including a tie with the quit caller), a failed quit (verifying that
*other* players get 0 and not their hand points), the exact-100 snap-back,
elimination on exceeding 100, the last-player-standing condition firing
immediately, a 15-round game to prove there's no hidden round cap, and
input validation (multiple quits, mismatched entry counts).

---

## 2. Running the app

### Prerequisites

- Node.js 18+ and npm
- The **Expo Go** app on your phone (easiest way to test), or an
  Android/iOS simulator, or a web browser for a quick look
- (Optional) [Expo CLI globally](https://docs.expo.dev/get-started/installation/) — not required, `npx expo` works without a global install

### Steps

```bash
# 1. Unzip the project and move into it
cd quitto

# 2. Install dependencies
npm install

# 3. Start the Metro bundler
npx expo start
```

This opens the Expo Dev Tools in your terminal/browser with a QR code:

- **On your phone:** open the Expo Go app and scan the QR code (both
  devices need to be on the same Wi-Fi network). Since Quitto has no
  network calls of its own, you can switch to airplane mode right after
  the app loads and it will keep working — that's the whole point of the
  offline SQLite storage.
- **On an emulator/simulator:** with the Metro terminal focused, press
  `a` for Android or `i` for iOS.
- **In a browser (quick preview only):** press `w`. Note that
  `expo-sqlite`'s native storage behaves differently on web (it falls back
  to an in-memory/IndexedDB-backed implementation), so use a device or
  simulator for the real experience.

### Running the unit tests

```bash
npm test        # runs once
npm run test:watch   # re-runs on file changes
```

### Common first-run issues

- **"Unable to resolve module... @/lib/scoring"** — make sure
  `babel-plugin-module-resolver` installed correctly (`npm install` again)
  and restart Metro with `npx expo start -c` (clears the bundler cache).
- **Fonts look like the system default at first launch** — this is normal
  for a second or two while `@expo-google-fonts` fonts download and cache;
  the root layout holds the splash screen until fonts + the DB migration
  are both ready.
- **SQLite errors on hot reload during development** — if you change
  `db/schema.ts` after already running the app once, delete the app from
  Expo Go (or clear simulator data) so the new schema is created fresh, or
  add a manual migration step for existing installs.

---

## 3. How each screen maps to the spec

| # | Screen | File | Notes |
|---|--------|------|-------|
| 1 | Home | `app/index.tsx` | Live/Completed sections, avatar chips, FAB → New Game, plain-language empty state |
| 2 | New Game | `app/new-game.tsx` | Optional name, add-player input, horizontally scrollable quick-add chips from the master `players` table, remove (x), Start disabled under 2 players |
| 3 | Game Board | `app/game/[id]/index.tsx` | Round number + "X of Y still in", per-player rings/captions/crown, elimination toast, Undo + Add Round buttons, header links to History/rename/delete |
| 4 | Add Round | `components/AddRoundSheet.tsx` | Bottom sheet, single-select Quit toggle, live preview via `describeRound()`, Save writes via `commitRound()` |
| 5 | Round History | `app/game/[id]/history.tsx` + `components/LedgerTable.tsx` | Rounds × players ledger, pinned totals row, emerald/brick markers, tap-to-expand recap |
| 6 | Game Over | `app/game/[id]/game-over.tsx` | Trophy, winner, standings ordered by `eliminated_at_round` descending (runner-up → last place), strikethrough + brick final scores, rematch pre-fills New Game via `?prefill=`, Back Home |

---

## 4. Extending it

- **Styling:** all visual tokens (light/dark colors, felt, accents, seat colors,
  fonts, sizes) live in `lib/theme.ts`, and the animation curves live in
  `lib/motion.ts`. Screens read the current scheme through `themedStyles()`.
- **Rules:** if the house rules ever change (a different penalty amount, a
  different snap-back value, etc.), every constant lives at the top of
  `lib/scoring.ts` (`ELIMINATION_THRESHOLD`, `SNAP_BACK_VALUE`,
  `FAILED_QUIT_PENALTY`) — update the tests alongside any rule change.
- **Data layer:** each table has its own file under `db/` with typed
  functions; there's no ORM, just parameterized `expo-sqlite` calls, so
  adding a new query is a matter of adding one more exported function.

---

Enjoy the game — or rather, enjoy never having to argue about the math
during it.
