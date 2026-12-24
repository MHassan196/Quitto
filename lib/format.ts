import { ELIMINATION_THRESHOLD, FAILED_QUIT_PENALTY, SNAP_BACK_VALUE } from "./scoring";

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

/** Players within this many points of 100 get the red warning treatment. */
export const DANGER_ZONE = 15;

export type CaptionTone = "plain" | "danger" | "snap";

/** What the player's most recent round did to them, read from round_entries. */
export interface LastRound {
  delta: number;
  calledQuit: boolean;
  snappedBack: boolean;
}

/** A successful quit always scores 0, so a quit caller with points took the penalty. */
export function isFailedQuit(entry: { calledQuit: boolean; delta: number }): boolean {
  return entry.calledQuit && entry.delta > 0;
}

/** Builds the short status line under a player's name on the Game Board
 * (e.g. "Lowest score", "12 to elimination"). */
export function playerStatusCaption(opts: {
  isLowest: boolean;
  runningTotal: number;
  roundsPlayed: number;
  last: LastRound | null;
}): { text: string; tone: CaptionTone } {
  if (opts.last && isFailedQuit(opts.last)) {
    return { text: `Failed quit · +${FAILED_QUIT_PENALTY}`, tone: "danger" };
  }
  if (opts.last?.snappedBack) {
    return { text: `Exactly ${ELIMINATION_THRESHOLD} · back to ${SNAP_BACK_VALUE}`, tone: "snap" };
  }
  if (opts.isLowest) return { text: "Lowest score", tone: "plain" };
  const remaining = ELIMINATION_THRESHOLD - opts.runningTotal;
  if (remaining <= DANGER_ZONE) return { text: `${remaining} to elimination`, tone: "danger" };
  return { text: `${opts.roundsPlayed} round${opts.roundsPlayed === 1 ? "" : "s"} played`, tone: "plain" };
}

/** Short label for the "last round" column: "0", "+9", "+25" or "→70". */
export function lastRoundLabel(last: LastRound | null): string {
  if (!last) return "";
  if (last.snappedBack) return `→${SNAP_BACK_VALUE}`;
  return last.delta === 0 ? "0" : `+${last.delta}`;
}

/** 0-100+ running total -> 0-1 position on the race-to-100 lane, clamped. */
export function laneProgress(runningTotal: number): number {
  return Math.min(1, Math.max(0, runningTotal / ELIMINATION_THRESHOLD));
}
