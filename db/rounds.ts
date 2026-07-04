import { getDb } from "./schema";

export interface RoundEntryRow {
  game_player_id: string;
  player_name: string;
  hand_points: number;
  called_quit: number;
  delta: number;
  running_total_after: number;
  snapped_back: number;
}

export interface RoundRow {
  id: string;
  round_number: number;
  created_at: number;
  entries: RoundEntryRow[];
}

/** Returns every round played in a game, in order, each with its
 * per-player entries — the raw data behind the Round History ledger. */
export function getRoundHistory(gameId: string): RoundRow[] {
  const db = getDb();
  const rounds = db.getAllSync<{ id: string; round_number: number; created_at: number }>(
    "SELECT id, round_number, created_at FROM rounds WHERE game_id = ? ORDER BY round_number ASC",
    [gameId]
  );

  return rounds.map((round) => {
    const entries = db.getAllSync<any>(
      `SELECT re.game_player_id, p.name as player_name, re.hand_points, re.called_quit,
              re.delta, re.running_total_after, re.snapped_back
       FROM round_entries re
       JOIN game_players gp ON gp.id = re.game_player_id
       JOIN players p ON p.id = gp.player_id
       WHERE re.round_id = ?
       ORDER BY gp.sort_order ASC`,
      [round.id]
    );
    return { ...round, entries };
  });
}

/** Builds a one-line plain-English recap of a single round, used when a
 * ledger row is expanded on the Round History screen. */
export function describeHistoricalRound(round: RoundRow): string {
  const quitter = round.entries.find((e) => e.called_quit === 1);
  const min = Math.min(...round.entries.map((e) => e.hand_points));
  const lowestNames = round.entries
    .filter((e) => e.hand_points === min)
    .map((e) => e.player_name);

  if (!quitter) {
    return `${lowestNames.join(" & ")} lowest with ${min} — everyone else added their hand points.`;
  }
  if (quitter.hand_points === min) {
    return `${quitter.player_name} called Quit with ${quitter.hand_points} and was lowest — everyone else added their hand points.`;
  }
  return `${quitter.player_name} called Quit holding ${quitter.hand_points} — ${lowestNames.join(
    " & "
  )} was lower. Quit failed: ${quitter.player_name} +25, everyone else +0.`;
}
