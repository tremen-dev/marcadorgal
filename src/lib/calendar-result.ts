// Pure: no network, no clock (the view and the client share it).
const isGoalCount = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0;

// SPEC-099 CA-1: the result of a calendar match of explorer, or null when
// the pair is incomplete or not made of non-negative integers.
export function calendarResult(m: {
  homeScore?: unknown;
  awayScore?: unknown;
}): { home: number; away: number } | null {
  return isGoalCount(m.homeScore) && isGoalCount(m.awayScore)
    ? { home: m.homeScore, away: m.awayScore }
    : null;
}
