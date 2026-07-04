import * as SQLite from "expo-sqlite";

let dbInstance: SQLite.SQLiteDatabase | null = null;

/**
 * Returns a singleton handle to the on-device SQLite database. Everything
 * in this app is 100% local — there is no network layer anywhere, so this
 * works with airplane mode on, permanently.
 */
export function getDb(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync("quitto.db");
  }
  return dbInstance;
}

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','completed')),
  winner_player_id TEXT,
  created_at INTEGER NOT NULL,
  completed_at INTEGER,
  FOREIGN KEY (winner_player_id) REFERENCES players(id)
);

CREATE TABLE IF NOT EXISTS game_players (
  id TEXT PRIMARY KEY NOT NULL,
  game_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  is_eliminated INTEGER NOT NULL DEFAULT 0,
  running_total INTEGER NOT NULL DEFAULT 0,
  final_score INTEGER,
  eliminated_at_round INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(id)
);

CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY NOT NULL,
  game_id TEXT NOT NULL,
  round_number INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS round_entries (
  id TEXT PRIMARY KEY NOT NULL,
  round_id TEXT NOT NULL,
  game_player_id TEXT NOT NULL,
  hand_points INTEGER NOT NULL,
  called_quit INTEGER NOT NULL DEFAULT 0,
  delta INTEGER NOT NULL,
  running_total_after INTEGER NOT NULL,
  snapped_back INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
  FOREIGN KEY (game_player_id) REFERENCES game_players(id)
);

CREATE INDEX IF NOT EXISTS idx_game_players_game ON game_players(game_id);
CREATE INDEX IF NOT EXISTS idx_rounds_game ON rounds(game_id);
CREATE INDEX IF NOT EXISTS idx_round_entries_round ON round_entries(round_id);
`;

/**
 * Runs schema creation. Safe to call on every app start — every statement
 * is idempotent (CREATE TABLE IF NOT EXISTS).
 */
export function migrate(): void {
  const db = getDb();
  db.execSync(SCHEMA_SQL);
}
