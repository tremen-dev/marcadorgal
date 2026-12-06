import type { Locale } from "../../i18n/index.ts";
import type { PublicMatch } from "../../model/index.ts";
import { currentXornada, seasonOf } from "../current.ts";
import {
  inHomeSelection,
  inRounds,
  type RoundSummary,
  summarizeRounds,
  type XornadaReader,
} from "../rounds.ts";
import type { XornadaIndexEntry } from "../row.ts";
import * as weeks from "../weeks.ts";

// SPEC-113: the tests keep describing a season as its index of matches;
// these turn it into what the board reads now (the summary per round) and
// pick the rows the two reads would bring, in the order of the index.

export const summary = (
  index: readonly Pick<
    XornadaIndexEntry,
    "competitionId" | "season" | "round" | "kickoff"
  >[],
): RoundSummary[] => summarizeRounds(index);

// The rows of / for now: reader.rounds(season) and then homeMatches.
export function homeRows<T extends XornadaIndexEntry>(
  index: readonly T[],
  now: string,
): T[] {
  const season = index.filter((e) => e.season === seasonOf(now));
  const selection = currentXornada(summarizeRounds(season), now);
  return index.filter((e) => inHomeSelection(e, selection));
}

// The rows of the rounds of a week (the index of one season).
export function weekRows<T extends XornadaIndexEntry>(
  index: readonly T[],
  week: string,
): T[] {
  const rounds = weeks.weekXornada(summarizeRounds(index), week);
  return index.filter((e) => inRounds(e, rounds));
}

// A reader over an index: `rows` gives the PublicMatch of each selected
// entry (null leaves it out), as web.xornada would.
export function indexReader(
  index: (season: string) => readonly XornadaIndexEntry[],
  rows: (entries: XornadaIndexEntry[]) => PublicMatch[],
): XornadaReader {
  return {
    async rounds(season) {
      return summarizeRounds(index(season).filter((e) => e.season === season));
    },
    async homeMatches(selection) {
      return rows(
        index(selection.season).filter((e) => inHomeSelection(e, selection)),
      );
    },
    async roundMatches(season, rounds) {
      return rows(
        index(season).filter((e) => e.season === season && inRounds(e, rounds)),
      );
    },
  };
}

// The functions of weeks.ts over an index of matches, as the tests of
// SPEC-027, SPEC-092 and SPEC-111 describe them: the summary in between.
type Indexed = readonly XornadaIndexEntry[];

export const indexWeeks = {
  seasonWeeks: (index: Indexed) => weeks.seasonWeeks(summary(index)),
  homeWeeks: (index: Indexed, now: string) =>
    weeks.homeWeeks(summary(index), now),
  homeWeek: (index: Indexed, now: string) =>
    weeks.homeWeek(summary(index), now),
  homeArrows: (index: Indexed, now: string, locale: Locale) =>
    weeks.homeArrows(summary(index), now, locale),
  weekArrows: (index: Indexed, week: string, now: string, locale: Locale) =>
    weeks.weekArrows(summary(index), week, now, locale),
  weekXornada: weekRows,
};
