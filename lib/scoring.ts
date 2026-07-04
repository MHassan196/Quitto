/**
 * lib/scoring.ts
 *
 * Pure, side-effect-free scoring engine for the "Quit" card game.
 * This module NEVER touches the database or React state — it takes plain
 * data in and returns plain data out, which makes it trivial to unit test
 * and to reuse in "preview mode" (Add Round screen) without writing anything.
 *
 * GAME LENGTH: there is NO fixed number of rounds anywhere in this file.
 * The game continues until only one active player remains. Do not add a
 * round cap here or anywhere that calls this function.
 */

export const ELIMINATION_THRESHOLD = 100;
export const SNAP_BACK_VALUE = 70;
export const FAILED_QUIT_PENALTY = 25;

export interface ActivePlayer {
  /** game_players.id */
  id: string;
  playerId: string;
  name: string;
  /** running_total BEFORE this round is applied */
  runningTotal: number;
}

export interface RoundEntryInput {
  gamePlayerId: string;
  handPoints: number;
  calledQuit: boolean;
}

export interface PlayerRoundResult {
  gamePlayerId: string;
  handPoints: number;
  calledQuit: boolean;
  /** points added/subtracted this round, before snap-back */
  delta: number;
  /** running total after delta is applied, BEFORE the >100 elimination check but AFTER the ==100 snap-back */
  runningTotalAfter: number;
  eliminated: boolean;
  /** true only for the round in which this player was newly eliminated */
  eliminatedThisRound: boolean;
  snappedBack: boolean;
}

export interface ApplyRoundResult {
  results: PlayerRoundResult[];
  /** ids of game_players eliminated in this round */
  eliminations: string[];
  /** true if the game ends as of this round */
  gameOver: boolean;
  /** the single remaining active game_player id, if gameOver */
  winnerId: string | null;
  /** how many players are still active after this round */
  activeCountAfter: number;
}

/**
 * Validates that at most one player has calledQuit = true.
 * Throws if the UI ever lets two quits through — this should be prevented
 * upstream by the AddRoundSheet component, but we double-check here since
 * this function is the single source of truth for the rules.
 */
function assertSingleQuit(entries: RoundEntryInput[]) {
  const quitters = entries.filter((e) => e.calledQuit);
  if (quitters.length > 1) {
    throw new Error(
      "Only one player may call Quit per round. Received: " +
        quitters.map((q) => q.gamePlayerId).join(", ")
    );
  }
}

/**
 * Applies one round of the Quit scoring rules to a set of currently-active
 * players and returns updated totals, eliminations, and win state.
 *
 * @param activePlayers  players who are active BEFORE this round (excludes
 *                       anyone already eliminated in a previous round)
 * @param entries        one entry per active player for this round
 * @param currentRoundNumber the 1-indexed round number being applied
 */
export function applyRound(
  activePlayers: ActivePlayer[],
  entries: RoundEntryInput[],
  currentRoundNumber: number
): ApplyRoundResult {
  if (activePlayers.length === 0) {
    throw new Error("applyRound called with no active players");
  }
  if (entries.length !== activePlayers.length) {
    throw new Error(
      `Expected exactly one round entry per active player (${activePlayers.length}), got ${entries.length}`
    );
  }

  assertSingleQuit(entries);

  const byId = new Map(activePlayers.map((p) => [p.id, p]));
  for (const e of entries) {
    if (!byId.has(e.gamePlayerId)) {
      throw new Error(`Round entry for unknown/inactive player ${e.gamePlayerId}`);
    }
    if (!Number.isFinite(e.handPoints) || e.handPoints < 0) {
      throw new Error(`Invalid hand points for player ${e.gamePlayerId}: ${e.handPoints}`);
    }
  }

  const min = Math.min(...entries.map((e) => e.handPoints));
  const quitter = entries.find((e) => e.calledQuit) ?? null;
  const quitSucceeded = quitter ? quitter.handPoints === min : null;
  // "quit failed" only matters if someone actually called quit and their
  // hand points were strictly greater than the round minimum.
  const quitFailed = quitter ? quitter.handPoints > min : false;

  const results: PlayerRoundResult[] = entries.map((entry) => {
    const player = byId.get(entry.gamePlayerId)!;

    let delta: number;
    if (quitFailed) {
      // Rule 4b: quit caller pays a flat penalty; everyone else scores 0
      // this round (their hand points are NOT applied).
      delta = entry.gamePlayerId === quitter!.gamePlayerId ? FAILED_QUIT_PENALTY : 0;
    } else {
      // Rules 3 / 4a: no quit, or quit succeeded (tie counts as success) —
      // whoever is at the round minimum scores 0, everyone else takes
      // their own hand points.
      delta = entry.handPoints === min ? 0 : entry.handPoints;
    }

    let runningTotalAfter = player.runningTotal + delta;
    let snappedBack = false;
    let eliminated = false;

    if (runningTotalAfter === ELIMINATION_THRESHOLD) {
      runningTotalAfter = SNAP_BACK_VALUE;
      snappedBack = true;
    } else if (runningTotalAfter > ELIMINATION_THRESHOLD) {
      eliminated = true;
    }

    return {
      gamePlayerId: entry.gamePlayerId,
      handPoints: entry.handPoints,
      calledQuit: entry.calledQuit,
      delta,
      runningTotalAfter,
      eliminated,
      eliminatedThisRound: eliminated,
      snappedBack
    };
  });

  const eliminations = results.filter((r) => r.eliminated).map((r) => r.gamePlayerId);
  const activeCountAfter = results.length - eliminations.length;

  let gameOver = false;
  let winnerId: string | null = null;
  if (activeCountAfter === 1) {
    gameOver = true;
    winnerId = results.find((r) => !r.eliminated)!.gamePlayerId;
  }
  // Edge case: if every remaining player somehow busts in the same round
  // (only possible with >=2 active players all going over 100 at once,
  // which cannot happen under these rules since only one delta type is
  // ever nonzero across the field per round outside the penalty case —
  // but we guard anyway) there is no winner; the game simply has nobody
  // left. This should not occur under normal rules but we surface it
  // rather than silently picking a winner.
  if (activeCountAfter === 0) {
    gameOver = true;
    winnerId = null;
  }

  return { results, eliminations, gameOver, winnerId, activeCountAfter };
}

/**
 * Builds the plain-English preview sentence shown live on the Add Round
 * sheet as the user types, using the same engine in "preview mode" (no
 * writes happen — the caller simply doesn't persist the result).
 */
export function describeRound(
  activePlayers: ActivePlayer[],
  entries: RoundEntryInput[]
): string {
  const complete = entries.every(
    (e) => Number.isFinite(e.handPoints) && e.handPoints >= 0
  );
  if (!complete || entries.length === 0) {
    return "Enter hand points for every player to see a preview.";
  }

  const nameFor = (id: string) =>
    activePlayers.find((p) => p.id === id)?.name ?? "Someone";

  const min = Math.min(...entries.map((e) => e.handPoints));
  const quitter = entries.find((e) => e.calledQuit) ?? null;
  const lowest = entries.filter((e) => e.handPoints === min).map((e) => nameFor(e.gamePlayerId));

  if (!quitter) {
    const lowestText = lowest.length > 1 ? lowest.join(" & ") : lowest[0];
    return `${lowestText} lowest with ${min} — everyone else adds their points.`;
  }

  if (quitter.handPoints === min) {
    return `${nameFor(quitter.gamePlayerId)} called Quit with ${quitter.handPoints} and is lowest — everyone else adds their points.`;
  }

  return `${nameFor(quitter.gamePlayerId)} called Quit with ${quitter.handPoints} — but ${lowest.join(
    " & "
  )} ${lowest.length > 1 ? "have" : "has"} fewer. Quit fails: ${nameFor(
    quitter.gamePlayerId
  )} +${FAILED_QUIT_PENALTY}, everyone else +0.`;
}

/**
 * Reverses a previously-applied round given the state each player was in
 * BEFORE that round (i.e. the round's own results carry runningTotalAfter,
 * and we restore player.runningTotal from the record of round.results
 * combined with the delta that was applied). Used by "Undo last round".
 *
 * Rather than re-deriving deltas here (which would risk drifting from
 * applyRound's logic), the DB layer stores each result's `delta` and
 * `runningTotalAfter` at write time, and undo simply restores
 * `runningTotalAfter - delta` as the new running_total, un-eliminates
 * anyone eliminated in that round, and — if the game had been completed
 * as a result of that round — reopens it.
 */
export function reverseDelta(runningTotalAfter: number, delta: number, wasSnappedBack: boolean): number {
  if (wasSnappedBack) {
    // The stored runningTotalAfter is SNAP_BACK_VALUE; the pre-round total
    // plus delta would have equaled exactly ELIMINATION_THRESHOLD (100).
    return ELIMINATION_THRESHOLD - delta;
  }
  return runningTotalAfter - delta;
}
