import { getDb } from "./schema";
import { randomId } from "./id";
import { findOrCreatePlayer } from "./players";
import {
  applyRound,
  reverseDelta,
  ActivePlayer,
  RoundEntryInput,
  ApplyRoundResult
} from "@/lib/scoring";

export type GameStatus = "active" | "completed";

export interface Game {
  id: string;
  name: string;
  status: GameStatus;
  winner_player_id: string | null;
  created_at: number;
  completed_at: number | null;
}

export interface GamePlayerRow {
  id: string;
  game_id: string;
  player_id: string;
  player_name: string;
  is_eliminated: number;
  running_total: number;
  final_score: number | null;
  eliminated_at_round: number | null;
  sort_order: number;
}

export interface GameSummary extends Game {
  player_count: number;
  round_count: number;
  player_names: string[];
  leader_name: string | null; // for active games: current lowest score
  winner_name: string | null; // for completed games
}

/** Creates a new game with the given player names, deduping/creating each
 * name against the master players table, and returns the new game id. */
export function createGame(name: string, playerNames: string[]): string {
  if (playerNames.length < 2) {
    throw new Error("A game needs at least 2 players");
  }
  const db = getDb();
  const gameId = randomId();
  const createdAt = Date.now();

  db.withTransactionSync(() => {
    db.runSync(
      "INSERT INTO games (id, name, status, winner_player_id, created_at, completed_at) VALUES (?, ?, 'active', NULL, ?, NULL)",
      [gameId, name.trim() || "Untitled Game", createdAt]
    );

    playerNames.forEach((rawName, index) => {
      const player = findOrCreatePlayer(rawName);
      db.runSync(
        `INSERT INTO game_players (id, game_id, player_id, is_eliminated, running_total, final_score, eliminated_at_round, sort_order)
         VALUES (?, ?, ?, 0, 0, NULL, NULL, ?)`,
        [randomId(), gameId, player.id, index]
      );
    });
  });

  return gameId;
}

function toGamePlayerRow(row: any): GamePlayerRow {
  return {
    id: row.id,
    game_id: row.game_id,
    player_id: row.player_id,
    player_name: row.player_name,
    is_eliminated: row.is_eliminated,
    running_total: row.running_total,
    final_score: row.final_score,
    eliminated_at_round: row.eliminated_at_round,
    sort_order: row.sort_order
  };
}

export function getGamePlayers(gameId: string): GamePlayerRow[] {
  const db = getDb();
  const rows = db.getAllSync<any>(
    `SELECT gp.*, p.name as player_name
     FROM game_players gp JOIN players p ON p.id = gp.player_id
     WHERE gp.game_id = ?
     ORDER BY gp.sort_order ASC`,
    [gameId]
  );
  return rows.map(toGamePlayerRow);
}

export function getGame(gameId: string): Game | null {
  const db = getDb();
  return db.getFirstSync<Game>("SELECT * FROM games WHERE id = ?", [gameId]);
}

export function getRoundCount(gameId: string): number {
  const db = getDb();
  const row = db.getFirstSync<{ c: number }>(
    "SELECT COUNT(*) as c FROM rounds WHERE game_id = ?",
    [gameId]
  );
  return row?.c ?? 0;
}

export function listGames(): { live: GameSummary[]; completed: GameSummary[] } {
  const db = getDb();
  const games = db.getAllSync<Game>("SELECT * FROM games ORDER BY created_at DESC");

  const live: GameSummary[] = [];
  const completed: GameSummary[] = [];

  for (const game of games) {
    const players = getGamePlayers(game.id);
    const roundCount = getRoundCount(game.id);
    const activePlayers = players.filter((p) => !p.is_eliminated);
    const leader =
      activePlayers.length > 0
        ? activePlayers.reduce((min, p) => (p.running_total < min.running_total ? p : min))
        : null;
    const winner = game.winner_player_id
      ? players.find((p) => p.player_id === game.winner_player_id) ?? null
      : null;

    const summary: GameSummary = {
      ...game,
      player_count: players.length,
      round_count: roundCount,
      player_names: players.map((p) => p.player_name),
      leader_name: leader?.player_name ?? null,
      winner_name: winner?.player_name ?? null
    };

    if (game.status === "active") live.push(summary);
    else completed.push(summary);
  }

  return { live, completed };
}

export function renameGame(gameId: string, name: string): void {
  const db = getDb();
  db.runSync("UPDATE games SET name = ? WHERE id = ?", [name.trim() || "Untitled Game", gameId]);
}

export function deleteGame(gameId: string): void {
  const db = getDb();
  // game_players, rounds, round_entries all cascade via ON DELETE CASCADE
  db.runSync("DELETE FROM games WHERE id = ?", [gameId]);
}

/**
 * Commits a new round: runs the pure scoring engine, writes the round +
 * round_entries rows, updates every game_players row's running_total /
 * elimination state, and — if the win condition fires — marks the game
 * completed in the very same transaction. Returns the engine's result so
 * the caller (Add Round screen) knows whether to navigate to Game Over.
 */
export function commitRound(
  gameId: string,
  entries: { gamePlayerId: string; handPoints: number; calledQuit: boolean }[]
): ApplyRoundResult {
  const db = getDb();
  const players = getGamePlayers(gameId).filter((p) => !p.is_eliminated);

  const activePlayers: ActivePlayer[] = players.map((p) => ({
    id: p.id,
    playerId: p.player_id,
    name: p.player_name,
    runningTotal: p.running_total
  }));

  const roundEntries: RoundEntryInput[] = entries.map((e) => ({
    gamePlayerId: e.gamePlayerId,
    handPoints: e.handPoints,
    calledQuit: e.calledQuit
  }));

  const roundNumber = getRoundCount(gameId) + 1;
  const result = applyRound(activePlayers, roundEntries, roundNumber);

  db.withTransactionSync(() => {
    const roundId = randomId();
    db.runSync("INSERT INTO rounds (id, game_id, round_number, created_at) VALUES (?, ?, ?, ?)", [
      roundId,
      gameId,
      roundNumber,
      Date.now()
    ]);

    for (const r of result.results) {
      db.runSync(
        `INSERT INTO round_entries (id, round_id, game_player_id, hand_points, called_quit, delta, running_total_after, snapped_back)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomId(),
          roundId,
          r.gamePlayerId,
          r.handPoints,
          r.calledQuit ? 1 : 0,
          r.delta,
          r.runningTotalAfter,
          r.snappedBack ? 1 : 0
        ]
      );

      if (r.eliminated) {
        db.runSync(
          `UPDATE game_players SET running_total = ?, is_eliminated = 1, final_score = ?, eliminated_at_round = ? WHERE id = ?`,
          [r.runningTotalAfter, r.runningTotalAfter, roundNumber, r.gamePlayerId]
        );
      } else {
        db.runSync(`UPDATE game_players SET running_total = ? WHERE id = ?`, [
          r.runningTotalAfter,
          r.gamePlayerId
        ]);
      }
    }

    if (result.gameOver) {
      const winnerGamePlayer = players.find((p) => p.id === result.winnerId);
      db.runSync(
        "UPDATE games SET status = 'completed', winner_player_id = ?, completed_at = ? WHERE id = ?",
        [winnerGamePlayer?.player_id ?? null, Date.now(), gameId]
      );
    }
  });

  return result;
}

/**
 * Reverses the most recently played round: restores every affected
 * player's running_total (including un-eliminating anyone eliminated by
 * that round), deletes the round and its entries, and reopens the game if
 * it had just been marked completed by that round.
 */
export function undoLastRound(gameId: string): boolean {
  const db = getDb();
  const lastRound = db.getFirstSync<{ id: string; round_number: number }>(
    "SELECT id, round_number FROM rounds WHERE game_id = ? ORDER BY round_number DESC LIMIT 1",
    [gameId]
  );
  if (!lastRound) return false;

  const entries = db.getAllSync<{
    game_player_id: string;
    delta: number;
    running_total_after: number;
    snapped_back: number;
  }>(
    "SELECT game_player_id, delta, running_total_after, snapped_back FROM round_entries WHERE round_id = ?",
    [lastRound.id]
  );

  db.withTransactionSync(() => {
    for (const e of entries) {
      const restoredTotal = reverseDelta(
        e.running_total_after,
        e.delta,
        e.snapped_back === 1
      );
      db.runSync(
        `UPDATE game_players
         SET running_total = ?, is_eliminated = 0, final_score = NULL, eliminated_at_round = NULL
         WHERE id = ?`,
        [restoredTotal, e.game_player_id]
      );
    }

    db.runSync("DELETE FROM rounds WHERE id = ?", [lastRound.id]);

    // Reopen the game if this round had completed it.
    db.runSync(
      `UPDATE games SET status = 'active', winner_player_id = NULL, completed_at = NULL WHERE id = ? AND status = 'completed'`,
      [gameId]
    );
  });

  return true;
}
