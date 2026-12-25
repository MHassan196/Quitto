import { ELIMINATION_THRESHOLD, FAILED_QUIT_PENALTY, SNAP_BACK_VALUE } from "./scoring";

/** "Aayan Hussain" -> "AH", "Hassan" -> "HA": the plain two-letter form. */
function baseInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const nameKey = (name: string) => name.trim().toLowerCase();
const letters = (name: string) => Array.from(name.trim().toUpperCase().replace(/\s+/g, ""));

/**
 * Two-letter initials for every name, unique within the set. Names keep
 * their plain initials unless they clash; clashing names take their first
 * letter plus the first letter where they differ, so "Hassan" and
 * "Hasnain" (both "HA") become "HS" and "HN". Names are sorted first, so
 * the same set always gives the same answer whatever order it comes in.
 */
export function initialsMap(names: readonly string[]): Map<string, string> {
  const unique = [...new Map(names.filter((n) => n.trim()).map((n) => [nameKey(n), n])).values()].sort((a, b) =>
    nameKey(a).localeCompare(nameKey(b))
  );
  const result = new Map<string, string>();
  const byBase = new Map<string, string[]>();
  for (const name of unique) {
    const base = baseInitials(name);
    byBase.set(base, [...(byBase.get(base) ?? []), name]);
  }

  const used = new Set<string>();
  for (const [base, group] of byBase) {
    if (group.length === 1) {
      result.set(nameKey(group[0]), base);
      used.add(base);
    }
  }

  for (const group of byBase.values()) {
    if (group.length === 1) continue;
    const spelled = group.map(letters);
    group.forEach((name, i) => {
      const mine = spelled[i];
      let pick: string | null = null;
      for (let at = 1; at < mine.length && !pick; at++) {
        const differs = spelled.every((other, j) => j === i || other[at] !== mine[at]);
        const candidate = mine[0] + mine[at];
        if (differs && !used.has(candidate)) pick = candidate;
      }
      // Fall back to a number when no single letter tells them apart ("Ann" / "Anna").
      for (let n = 1; !pick; n++) {
        const candidate = `${mine[0] ?? "?"}${n}`;
        if (!used.has(candidate)) pick = candidate;
      }
      result.set(nameKey(name), pick);
      used.add(pick);
    });
  }
  return result;
}

/** Avatar initials for `name`, kept distinct from the other names at the same table. */
export function initials(name: string, peers: readonly string[] = []): string {
  if (peers.length === 0) return baseInitials(name);
  return initialsMap([name, ...peers]).get(nameKey(name)) ?? baseInitials(name);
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
