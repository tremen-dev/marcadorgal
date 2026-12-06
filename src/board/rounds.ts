import { median } from "../calendar/current-round.ts";
import type { CompetitionId, Instant, PublicMatch } from "../model/index.ts";
import type { XornadaIndexEntry } from "./row.ts";

// SPEC-113 (H-1): what the selection of / and of the weeks needs of the
// season is one row per round, its median kickoff (the median of
// currentRound and of the week of a round), and nothing of the rest of the
// matches. Pure: no clock, no db.

export type RoundSummary = {
  competitionId: CompetitionId;
  season: string;
  round: number;
  // Exact milliseconds: the mean of the two central kickoffs when even.
  medianKickoffMs: number;
};

export type RoundRef = Pick<RoundSummary, "competitionId" | "round">;

// What / paints (SPEC-020 CA-5, SPEC-111 CA-1): in the season of now, the
// chosen round of each competition, every live match, and every match whose
// kickoff falls in the civil day of now in Europe/Madrid, [dayStart, dayEnd).
export type HomeSelection = {
  season: string;
  rounds: RoundRef[];
  dayStart: Instant;
  dayEnd: Instant;
};

// The two reads of a regeneration (CA-4): the summary, then the rows painted.
export type XornadaReader = {
  rounds(season: string): Promise<RoundSummary[]>;
  homeMatches(selection: HomeSelection): Promise<PublicMatch[]>;
  roundMatches(
    season: string,
    rounds: readonly RoundRef[],
  ): Promise<PublicMatch[]>;
};

type Row = Pick<
  XornadaIndexEntry,
  "competitionId" | "season" | "round" | "kickoff"
>;

// The JS twin of the aggregate of reader.rounds (CA-1): one summary per
// (competition, season, round), in order of first appearance.
export function summarizeRounds(index: readonly Row[]): RoundSummary[] {
  const groups = new Map<string, { ref: Row; kickoffs: number[] }>();
  for (const e of index) {
    const key = `${e.season}\u0000${e.competitionId}\u0000${e.round}`;
    const group = groups.get(key) ?? { ref: e, kickoffs: [] };
    group.kickoffs.push(Date.parse(e.kickoff));
    groups.set(key, group);
  }
  return [...groups.values()].map(({ ref, kickoffs }) => ({
    competitionId: ref.competitionId,
    season: ref.season,
    round: ref.round,
    medianKickoffMs: median(kickoffs),
  }));
}

const MADRID_PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type Civil = { year: number; month: number; day: number; ms: number };

function madridCivil(at: number): Civil {
  const parts = MADRID_PARTS.formatToParts(new Date(at));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const year = part("year");
  const month = part("month");
  const day = part("day");
  return {
    year,
    month,
    day,
    ms: Date.UTC(
      year,
      month - 1,
      day,
      part("hour"),
      part("minute"),
      part("second"),
    ),
  };
}

// Madrid minus UTC at that instant, in ms (to the second).
const offsetAt = (at: number): number =>
  madridCivil(at).ms - Math.floor(at / 1000) * 1000;

// 00:00 in Madrid of a civil date (month 1-12; day may overflow). Midnight
// never falls in the gap of the change of time (02:00/03:00), so two steps
// settle the offset.
function madridMidnight(year: number, month: number, day: number): number {
  const civil = Date.UTC(year, month - 1, day);
  return civil - offsetAt(civil - offsetAt(civil));
}

// The civil day of now in Europe/Madrid as [start, end) in UTC, so that the
// database compares kickoff with two instants (CA-2): kickoff is in the day
// exactly when its Madrid date is the date of now.
export function madridDayBounds(now: Instant): {
  dayStart: Instant;
  dayEnd: Instant;
} {
  const { year, month, day } = madridCivil(Date.parse(now));
  return {
    dayStart: new Date(madridMidnight(year, month, day)).toISOString(),
    dayEnd: new Date(madridMidnight(year, month, day + 1)).toISOString(),
  };
}

// The JS twin of the WHERE of reader.roundMatches.
export const inRounds = (
  e: Pick<XornadaIndexEntry, "competitionId" | "round">,
  rounds: readonly RoundRef[],
): boolean =>
  rounds.some(
    (r) => r.competitionId === e.competitionId && r.round === e.round,
  );

// The JS twin of the WHERE of reader.homeMatches.
export function inHomeSelection(
  e: XornadaIndexEntry,
  selection: HomeSelection,
): boolean {
  if (e.season !== selection.season) return false;
  const at = Date.parse(e.kickoff);
  return (
    inRounds(e, selection.rounds) ||
    e.status === "live" ||
    (at >= Date.parse(selection.dayStart) && at < Date.parse(selection.dayEnd))
  );
}
