import { ELIMINATION_THRESHOLD } from "./scoring";

/** "Aayan Hussain" -> "AH" for avatar chips */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** First name only, for compact row labels */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** Builds the short status caption shown under a player's name on the
 * Game Board (e.g. "LOWEST SCORE", "12 PTS FROM ELIMINATION"). */
export function playerStatusCaption(opts: {
  isEliminated: boolean;
  finalScore: number | null;
  eliminatedAtRound: number | null;
  isLowest: boolean;
  runningTotal: number;
  roundsPlayed: number;
}): string {
  if (opts.isEliminated) {
    return `Eliminated · Final ${opts.finalScore} · Round ${opts.eliminatedAtRound}`;
  }
  if (opts.isLowest) {
    return opts.roundsPlayed > 0 ? `Lowest score · ${opts.roundsPlayed} rounds played` : "Lowest score";
  }
  const remaining = ELIMINATION_THRESHOLD - opts.runningTotal;
  if (remaining <= 15) {
    return `${remaining} pts from elimination`;
  }
  return `${opts.roundsPlayed} rounds played`;
}

/** 0-100+ running total -> 0-1 progress fraction for the ring, clamped. */
export function ringProgress(runningTotal: number): number {
  return Math.min(1, Math.max(0, runningTotal / ELIMINATION_THRESHOLD));
}

/** Interpolates the ring color: emerald (safe) -> gold (mid) -> brick
 * (danger/eliminated) as the running total approaches/exceeds 100. */
export function ringColor(runningTotal: number, isEliminated: boolean): string {
  if (isEliminated) return "#C1554B";
  const t = ringProgress(runningTotal);
  if (t < 0.5) return "#3FA796";
  if (t < 0.85) return "#D4A94C";
  return "#C1554B";
}
