import { getDb } from "./schema";
import { randomId } from "./id";

export interface Player {
  id: string;
  name: string;
  created_at: number;
}

/** Returns every player ever added, most recently created first — used to
 * populate the "quick add" chips on the New Game screen. */
export function listPlayers(): Player[] {
  const db = getDb();
  return db.getAllSync<Player>("SELECT * FROM players ORDER BY created_at DESC");
}

/**
 * Finds an existing player by exact (case-insensitive) name, or creates a
 * new one. This is how the master list dedupes across games — typing
 * "Aayan" twice reuses the same players row rather than creating a
 * duplicate.
 */
export function findOrCreatePlayer(name: string): Player {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Player name cannot be empty");

  const db = getDb();
  const existing = db.getFirstSync<Player>(
    "SELECT * FROM players WHERE name = ? COLLATE NOCASE",
    [trimmed]
  );
  if (existing) return existing;

  const player: Player = { id: randomId(), name: trimmed, created_at: Date.now() };
  db.runSync("INSERT INTO players (id, name, created_at) VALUES (?, ?, ?)", [
    player.id,
    player.name,
    player.created_at
  ]);
  return player;
}
