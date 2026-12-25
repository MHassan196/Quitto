import { getDb } from "./schema";

export interface PlayerStats {
  player_id: string;
  name: string;
  /** every game they sat in, live or finished */
  games: number;
  /** finished games they sat in: what wins are measured against */
  finished: number;
  wins: number;
  rounds: number;
  /** rounds they scored 0 (lowest hand or a good quit) */
  clean_rounds: number;
  quits: number;
  failed_quits: number;
  /** times they hit exactly 100 and bounced back to 70 */
  bounces: number;
}

export interface FinishedGame {
  id: string;
  name: string;
  winner_name: string | null;
  player_names: string[];
  round_count: number;
  completed_at: number;
}

export interface Summary {
  total_games: number;
  finished_games: number;
  live_games: number;
  total_rounds: number;
  players: PlayerStats[];
  results: FinishedGame[];
}

/** Everything played on this device, totalled per player, for the Summary screen. */
export function getSummary(): Summary {
  const db = getDb();

  const totals = db.getFirstSync<{ total: number; finished: number }>(
    "SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS finished FROM games"
  ) ?? { total: 0, finished: 0 };
  const rounds = db.getFirstSync<{ c: number }>("SELECT COUNT(*) AS c FROM rounds")?.c ?? 0;

  const seats = db.getAllSync<{ player_id: string; name: string; games: number; finished: number; wins: number }>(
    `SELECT p.id AS player_id, p.name,
            COUNT(*) AS games,
            SUM(CASE WHEN g.status = 'completed' THEN 1 ELSE 0 END) AS finished,
            SUM(CASE WHEN g.winner_player_id = p.id THEN 1 ELSE 0 END) AS wins
     FROM game_players gp
     JOIN players p ON p.id = gp.player_id
     JOIN games g ON g.id = gp.game_id
     GROUP BY p.id`
  );

  const play = db.getAllSync<{
    player_id: string;
    rounds: number;
    clean_rounds: number;
    quits: number;
    failed_quits: number;
    bounces: number;
  }>(
    `SELECT gp.player_id,
            COUNT(*) AS rounds,
            SUM(CASE WHEN re.delta = 0 THEN 1 ELSE 0 END) AS clean_rounds,
            SUM(re.called_quit) AS quits,
            SUM(CASE WHEN re.called_quit = 1 AND re.delta > 0 THEN 1 ELSE 0 END) AS failed_quits,
            SUM(re.snapped_back) AS bounces
     FROM round_entries re
     JOIN game_players gp ON gp.id = re.game_player_id
     GROUP BY gp.player_id`
  );
  const playBy = new Map(play.map((row) => [row.player_id, row]));

  const players: PlayerStats[] = seats
    .map((seat) => {
      const p = playBy.get(seat.player_id);
      return {
        ...seat,
        rounds: p?.rounds ?? 0,
        clean_rounds: p?.clean_rounds ?? 0,
        quits: p?.quits ?? 0,
        failed_quits: p?.failed_quits ?? 0,
        bounces: p?.bounces ?? 0
      };
    })
    .sort((a, b) => b.wins - a.wins || winRate(b) - winRate(a) || b.games - a.games || a.name.localeCompare(b.name));

  const finished = db.getAllSync<{ id: string; name: string; winner_name: string | null; completed_at: number | null; created_at: number }>(
    `SELECT g.id, g.name, w.name AS winner_name, g.completed_at, g.created_at
     FROM games g LEFT JOIN players w ON w.id = g.winner_player_id
     WHERE g.status = 'completed'
     ORDER BY COALESCE(g.completed_at, g.created_at) DESC`
  );
  const results: FinishedGame[] = finished.map((game) => ({
    id: game.id,
    name: game.name,
    winner_name: game.winner_name,
    completed_at: game.completed_at ?? game.created_at,
    round_count: db.getFirstSync<{ c: number }>("SELECT COUNT(*) AS c FROM rounds WHERE game_id = ?", [game.id])?.c ?? 0,
    player_names: db
      .getAllSync<{ name: string }>(
        `SELECT p.name FROM game_players gp JOIN players p ON p.id = gp.player_id WHERE gp.game_id = ? ORDER BY gp.sort_order`,
        [game.id]
      )
      .map((row) => row.name)
  }));

  return {
    total_games: totals.total,
    finished_games: totals.finished,
    live_games: totals.total - totals.finished,
    total_rounds: rounds,
    players,
    results
  };
}

/** Share of finished games won, 0–1. */
export function winRate(stats: Pick<PlayerStats, "wins" | "finished">): number {
  return stats.finished > 0 ? stats.wins / stats.finished : 0;
}
