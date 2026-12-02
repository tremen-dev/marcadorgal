import type {
  CompetitionId,
  Instant,
  MatchId,
  MatchStatus,
  PublicGoal,
  PublicMatch,
  Qualifier,
  Score,
} from "@/model";
import {
  type ProvisionalDisplay,
  type QualifierDisplay,
  type QualifierKey,
  qualifierDisplay,
} from "./qualifier";

export type { QualifierKey } from "./qualifier";

// The pure view model of the Xornada screen (SPEC-019 CA-2): no clock, no
// locale, no i18n. It returns i18n keys; the components resolve them.

export type Margin =
  | { kind: "time"; kickoff: Instant }
  // SPEC-091 CA-6: the day is known, the hour is not.
  | { kind: "timeTbd" }
  // SPEC-091 CA-5: only the round is known (xornada.round).
  | { kind: "round"; round: number }
  | { kind: "minute"; minute: number; addedMinute: number | null }
  // SPEC-021: half-time, a moment inside live with no minute to run. The
  // source's minute is kept in the data (N-3) and silenced here.
  | { kind: "halfTime" }
  | { kind: "status" };

export type StatusKey = `status.${MatchStatus}`;

export type XornadaRow = {
  matchId: MatchId;
  status: MatchStatus;
  qualifier: Qualifier;
  home: string;
  away: string;
  // SPEC-033 CA-4: the side is an Equipo galego (its name is marked, CA-5).
  homeGalician: boolean;
  awayGalician: boolean;
  score: Score | null;
  margin: Margin;
  statusKey: StatusKey;
  qualifierKey: QualifierKey | null;
  // SPEC-034 CA-1: how the row paints its qualifier in the chosen mode.
  qualifierDisplay: QualifierDisplay;
  winner: "home" | "away" | null;
  // SPEC-023 CA-1: the Madrid date of the kickoff, YYYY-MM-DD.
  day: string;
  // SPEC-040 CA-1 (H-1): the two lines of the margin. The Madrid date of the
  // kickoff, never shown live; and, only live, the part of the match.
  date: RowDate | null;
  part: MatchPart | null;
  // SPEC-025 CA-3: the version of the Decision on screen (0 without one), so
  // the probe knows which Decision a paint shows.
  version: number;
  // SPEC-041 CA-3 (ADR-022): when each side last scored, seen live; whether
  // it is recent is the components' call, with their clock (recentGoals).
  homeScoredAt: Instant | null;
  awayScoredAt: Instant | null;
  goals?: PublicGoal[];
};

export type XornadaCompetition = {
  competitionId: CompetitionId;
  name: string;
  tier: number;
  // SPEC-023 CA-1: the most frequent round of its rows; a tie, the lower.
  round: number;
  liveCount: number;
  // Every row, by kickoff (SPEC-033 CA-1). SPEC-040 CA-1: no day groups.
  rows: XornadaRow[];
  // SPEC-111 CA-3 (H-1): the same rows, a block per distinct round, by
  // kickoff in each; first the block of `round`, then the rest by round.
  blocks: XornadaBlock[];
};

export type XornadaBlock = { round: number; rows: XornadaRow[] };

// SPEC-040 CA-1: «sáb 11 out», resolved by the components.
export type RowDate = Pick<
  XornadaDay,
  "weekdayKey" | "dayOfMonth" | "monthKey"
>;

// SPEC-040 CA-1 (N-3): from the minute of the board; the leagues of D-3 have
// no extra time.
export type MatchPart = "first" | "second" | "halfTime";

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

// SPEC-033 CA-1 (amends SPEC-019 CA-2 and H-2): chronological, then matchId.
// The state no longer orders the rows.
function compareMatches(a: PublicMatch, b: PublicMatch): number {
  return compareText(a.kickoff, b.kickoff) || compareText(a.matchId, b.matchId);
}

// 45+n is still the first part; 46 opens the second.
const FIRST_PART_LAST_MINUTE = 45;

function partOf(m: PublicMatch): MatchPart | null {
  if (m.status !== "live") return null;
  if (m.halfTime) return "halfTime";
  if (m.minute === null) return null;
  return m.minute <= FIRST_PART_LAST_MINUTE ? "first" : "second";
}

function dateOf(m: PublicMatch, day: string): RowDate | null {
  if (m.status === "live") return null;
  // SPEC-091 CA-5: a nominal date is not a date.
  if (m.kickoffPrecision === "round") return null;
  const { weekdayKey, dayOfMonth, monthKey } = calendarDay(day);
  return { weekdayKey, dayOfMonth, monthKey };
}

function marginOf(m: PublicMatch): Margin {
  if (m.status === "scheduled") {
    // SPEC-091 CA-5/CA-6: never the hour of a nominal 00:00Z.
    if (m.kickoffPrecision === "round")
      return { kind: "round", round: m.round };
    if (m.kickoffPrecision === "date") return { kind: "timeTbd" };
    return { kind: "time", kickoff: m.kickoff };
  }
  if (m.status === "live" && m.halfTime) return { kind: "halfTime" };
  if (m.status === "live" && m.minute !== null)
    return { kind: "minute", minute: m.minute, addedMinute: m.addedMinute };
  return { kind: "status" };
}

function winnerOf(m: PublicMatch): XornadaRow["winner"] {
  if (m.status !== "finished") return null;
  if (m.score.home > m.score.away) return "home";
  if (m.score.away > m.score.home) return "away";
  return null;
}

function toRow(
  m: PublicMatch,
  galicians: ReadonlySet<string>,
  provisional: ProvisionalDisplay,
): XornadaRow {
  const day = madridDate(m.kickoff);
  return {
    matchId: m.matchId,
    status: m.status,
    qualifier: m.qualifier,
    home: m.home.shortName ?? m.home.name,
    away: m.away.shortName ?? m.away.name,
    homeGalician:
      galicians.has(m.home.name) ||
      (m.home.shortName ? galicians.has(m.home.shortName) : false),
    awayGalician:
      galicians.has(m.away.name) ||
      (m.away.shortName ? galicians.has(m.away.shortName) : false),
    score: m.score,
    margin: marginOf(m),
    statusKey: `status.${m.status}`,
    qualifierKey:
      m.qualifier === "confirmado" ? null : `qualifier.${m.qualifier}`,
    qualifierDisplay: qualifierDisplay(m.qualifier, provisional),
    winner: winnerOf(m),
    day,
    date: dateOf(m, day),
    part: partOf(m),
    version: m.version,
    homeScoredAt: m.homeScoredAt,
    awayScoredAt: m.awayScoredAt,
    goals: m.goals,
  };
}

// «45+3'» and «46'»: the added time is never folded into the minute (N-8).
export function minuteLabel(
  minute: Pick<Extract<Margin, { kind: "minute" }>, "minute" | "addedMinute">,
): string {
  return minute.addedMinute === null
    ? `${minute.minute}'`
    : `${minute.minute}+${minute.addedMinute}'`;
}

const NO_GALICIANS: ReadonlySet<string> = new Set();

// Competitions by tier ascending (H-1), then by id for a stable order.
// SPEC-033 CA-4: `galicians` are the names of the Equipo galego of the
// season, resolved on the server; this module never reads data/.
// SPEC-034 CA-1: `provisional` is the mode of the web's configuration (CA-5);
// without one, the label of SPEC-019 CA-3.
export function buildXornada(
  matches: readonly PublicMatch[],
  galicians: ReadonlySet<string> = NO_GALICIANS,
  provisional: ProvisionalDisplay = "label",
): XornadaCompetition[] {
  const rowOf = (m: PublicMatch) => toRow(m, galicians, provisional);
  const byCompetition = new Map<CompetitionId, PublicMatch[]>();
  for (const m of matches) {
    const group = byCompetition.get(m.competitionId) ?? [];
    group.push(m);
    byCompetition.set(m.competitionId, group);
  }
  return [...byCompetition.values()]
    .map((group) => {
      const [first] = group;
      const sorted = [...group].sort(compareMatches);
      const rows = sorted.map(rowOf);
      const round = roundOf(group);
      return {
        competitionId: first.competitionId,
        name: first.competitionName,
        tier: first.tier,
        round,
        liveCount: group.filter((m) => m.status === "live").length,
        rows,
        blocks: blocksOf(sorted, rows, round),
      };
    })
    .sort(
      (a, b) =>
        a.tier - b.tier || compareText(a.competitionId, b.competitionId),
    );
}

// The rows of `sorted` (same order) grouped by round, `round` first.
function blocksOf(
  sorted: readonly PublicMatch[],
  rows: readonly XornadaRow[],
  round: number,
): XornadaBlock[] {
  const byRound = new Map<number, XornadaRow[]>();
  sorted.forEach((m, i) => {
    const list = byRound.get(m.round) ?? [];
    list.push(rows[i]);
    byRound.set(m.round, list);
  });
  return [...byRound]
    .sort(([a], [b]) => (a === round ? -1 : b === round ? 1 : a - b))
    .map(([n, list]) => ({ round: n, rows: list }));
}

function roundOf(group: PublicMatch[]): number {
  const counts = new Map<number, number>();
  for (const m of group) counts.set(m.round, (counts.get(m.round) ?? 0) + 1);
  let best = { round: Number.POSITIVE_INFINITY, n: 0 };
  for (const [round, n] of counts) {
    if (n > best.n || (n === best.n && round < best.round)) best = { round, n };
  }
  return best.round;
}

// SPEC-023 CA-1: the days of the xornada. Dates are civil dates of
// Europe/Madrid; formatting them into words is the components' job (i18n).
const TIME_ZONE = "Europe/Madrid";
const MADRID_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// The civil date of an instant in Europe/Madrid, YYYY-MM-DD.
export function madridDate(instant: Instant): string {
  const parts = MADRID_DATE.formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export type WeekdayKey = `weekday.${Weekday}`;

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;
export type Month = (typeof MONTHS)[number];
export type MonthKey = `month.${Month}`;

export type XornadaDay = {
  date: string;
  weekdayKey: WeekdayKey;
  dayOfMonth: number;
  monthKey: MonthKey;
  // SPEC-023 B-2: the month is not the month of today (YYYY-MM, Madrid), so
  // the strip says it («sáb 12 set» next to «ven 9»).
  otherMonth: boolean;
  today: boolean;
};

function calendarDay(
  date: string,
): Pick<XornadaDay, "date" | "weekdayKey" | "dayOfMonth" | "monthKey"> {
  const [year, month, day] = date.split("-").map(Number);
  const weekday =
    WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return {
    date,
    weekdayKey: `weekday.${weekday}`,
    dayOfMonth: day,
    monthKey: `month.${MONTHS[month - 1]}`,
  };
}

function dayOf(date: string, today: string): XornadaDay {
  return {
    ...calendarDay(date),
    otherMonth: date.slice(0, 7) !== today.slice(0, 7),
    today: date === today,
  };
}

// The distinct Madrid dates of the kickoffs, ascending. `now` only marks today.
// SPEC-091 CA-5: the nominal date of a round match is not a day.
export function xornadaDays(
  matches: readonly Pick<PublicMatch, "kickoff" | "kickoffPrecision">[],
  now: Instant,
): XornadaDay[] {
  const today = madridDate(now);
  const dated = matches.filter((m) => m.kickoffPrecision !== "round");
  return [...new Set(dated.map((m) => madridDate(m.kickoff)))]
    .sort(compareText)
    .map((date) => dayOf(date, today));
}
