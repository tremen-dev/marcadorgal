import { currentRound, median } from "../../calendar/current-round.ts";
import type { Locale } from "../../i18n/index.ts";
import type { Instant } from "../../model/index.ts";
import { seasonOf } from "../current.ts";
import type { XornadaIndexEntry } from "../row.ts";
import { type Neighbours, neighbourWeeks, weekHref, weekOf } from "../weeks.ts";

// SPEC-113 CA-3: the selection over the full index of the season, frozen as
// it was before SPEC-113 (main at e60412b: current.ts, weeks.ts and
// week-route.ts). The oracle of the equivalence test: the new path over the
// summary per round must give exactly what this gives. Never used by the app.

const MADRID_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const madridDay = (instant: Instant): string =>
  MADRID_DATE.format(new Date(instant));

export function currentXornada<T extends XornadaIndexEntry>(
  index: readonly T[],
  now: Instant,
): T[] {
  const season = seasonOf(now);
  const byCompetition = new Map<string, T[]>();
  for (const e of index) {
    if (e.season !== season) continue;
    const group = byCompetition.get(e.competitionId) ?? [];
    group.push(e);
    byCompetition.set(e.competitionId, group);
  }
  const round = new Map<string, number | null>();
  for (const [competition, group] of byCompetition)
    round.set(competition, currentRound(group, now));
  const today = madridDay(now);
  return index.filter(
    (e) =>
      e.season === season &&
      (e.round === round.get(e.competitionId) ||
        e.status === "live" ||
        madridDay(e.kickoff) === today),
  );
}

type Entry = Pick<
  XornadaIndexEntry,
  "competitionId" | "season" | "round" | "kickoff"
>;

const roundKey = (e: Entry): string =>
  `${e.season}\u0000${e.competitionId}\u0000${e.round}`;

// Kept per array, as the original: the test asks the same index many times.
const ROUND_WEEKS = new WeakMap<readonly Entry[], Map<string, string>>();

function roundWeeks(index: readonly Entry[]): Map<string, string> {
  const known = ROUND_WEEKS.get(index);
  if (known !== undefined) return known;
  const weeks = computeRoundWeeks(index);
  ROUND_WEEKS.set(index, weeks);
  return weeks;
}

function computeRoundWeeks(index: readonly Entry[]): Map<string, string> {
  const kickoffs = new Map<string, number[]>();
  for (const e of index) {
    const key = roundKey(e);
    const list = kickoffs.get(key) ?? [];
    list.push(Date.parse(e.kickoff));
    kickoffs.set(key, list);
  }
  return new Map(
    [...kickoffs].map(([key, list]) => [key, weekOf(median(list))]),
  );
}

export function weekXornada<T extends Entry>(
  index: readonly T[],
  week: string,
): T[] {
  const weeks = roundWeeks(index);
  return index.filter((e) => weeks.get(roundKey(e)) === week);
}

export function seasonWeeks(index: readonly Entry[]): string[] {
  return [...new Set(roundWeeks(index).values())].sort();
}

const inSeason = <T extends Entry>(
  index: readonly T[],
  now: Instant,
): readonly T[] => {
  const season = seasonOf(now);
  return index.every((e) => e.season === season)
    ? index
    : index.filter((e) => e.season === season);
};

function chosenRounds(season: readonly Entry[], now: Instant): Set<string> {
  const byCompetition = new Map<string, Entry[]>();
  for (const e of season) {
    const group = byCompetition.get(e.competitionId) ?? [];
    group.push(e);
    byCompetition.set(e.competitionId, group);
  }
  const chosen = new Set<string>();
  for (const group of byCompetition.values()) {
    const round = currentRound(group, now);
    const e = group.find((x) => x.round === round);
    if (e !== undefined) chosen.add(roundKey(e));
  }
  return chosen;
}

function homeOf(
  index: readonly Entry[],
  now: Instant,
): { shown: string[]; home: string | null } {
  const season = inSeason(index, now);
  const weeks = roundWeeks(season);
  const chosen = chosenRounds(season, now);
  const shown = [
    ...new Set([...chosen].map((key) => weeks.get(key) as string)),
  ].sort();
  if (shown.length <= 1) return { shown, home: shown[0] ?? null };
  const covered = shown.filter((week) =>
    [...weeks].every(([key, w]) => w !== week || chosen.has(key)),
  );
  return { shown, home: covered.length === 1 ? covered[0] : null };
}

export const homeWeeks = (index: readonly Entry[], now: Instant): string[] =>
  homeOf(index, now).shown;

export const homeWeek = (index: readonly Entry[], now: Instant) =>
  homeOf(index, now).home;

const arrowsTo = (
  previous: string | null,
  next: string | null,
  home: string | null,
  locale: Locale,
): Neighbours => ({
  previous: previous === null ? null : weekHref(previous, home, locale),
  next: next === null ? null : weekHref(next, home, locale),
});

export function weekArrows(
  index: readonly Entry[],
  week: string,
  now: Instant,
  locale: Locale,
): Neighbours {
  const { previous, next } = neighbourWeeks(
    seasonWeeks(inSeason(index, now)),
    week,
  );
  return arrowsTo(previous, next, homeWeek(index, now), locale);
}

export function homeArrows(
  index: readonly Entry[],
  now: Instant,
  locale: Locale,
): Neighbours {
  const { shown, home: week } = homeOf(index, now);
  const from = week ?? shown[0];
  if (from === undefined) return { previous: null, next: null };
  const { previous, next } = neighbourWeeks(
    seasonWeeks(inSeason(index, now)),
    from,
  );
  if (week !== null) return arrowsTo(previous, next, week, locale);
  return arrowsTo(from, next, null, locale);
}

export type OldWeekPage =
  | { kind: "notFound" }
  | { kind: "redirect"; status: 307; location: string }
  | { kind: "page"; matchIds: string[]; arrows: Neighbours };

export function weekPage(
  week: string,
  locale: Locale,
  now: Instant,
  index: readonly XornadaIndexEntry[],
): OldWeekPage {
  const season = inSeason(index, now);
  const home = homeWeek(season, now);
  if (week === home)
    return {
      kind: "redirect",
      status: 307,
      location: weekHref(week, home, locale),
    };
  if (!seasonWeeks(season).includes(week)) return { kind: "notFound" };
  return {
    kind: "page",
    matchIds: weekXornada(season, week).map((e) => e.matchId),
    arrows: weekArrows(season, week, now, locale),
  };
}
