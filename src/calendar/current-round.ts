import type { Instant, Match } from "../model/index.ts";

// Median kickoff per round (mean of the two central ones when even); the
// current round is the one whose median is closest to now, lower round on a
// tie; null for an empty calendar (SPEC-004 N-5).
export function currentRound(
  matches: Pick<Match, "round" | "kickoff">[],
  now: Instant,
): number | null {
  const byRound = new Map<number, number[]>();
  for (const m of matches) {
    const list = byRound.get(m.round) ?? [];
    list.push(Date.parse(m.kickoff));
    byRound.set(m.round, list);
  }
  return closestRound(
    [...byRound].map(([round, kickoffs]) => ({
      round,
      medianKickoffMs: median(kickoffs),
    })),
    now,
  );
}

// SPEC-113 CA-3: the same choice over medians already computed (one per
// round, the summary the public reader reads): closest to now, lower round
// on a tie, null for none.
export function closestRound(
  rounds: readonly { round: number; medianKickoffMs: number }[],
  now: Instant,
): number | null {
  const at = Date.parse(now);
  let best: { round: number; distance: number } | null = null;
  for (const { round, medianKickoffMs } of rounds) {
    const distance = Math.abs(medianKickoffMs - at);
    if (
      best === null ||
      distance < best.distance ||
      (distance === best.distance && round < best.round)
    )
      best = { round, distance };
  }
  return best?.round ?? null;
}

// SPEC-027 CA-1: the week of a round is the week of this same median.
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}
