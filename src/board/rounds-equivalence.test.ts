import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n";
import { currentXornada, seasonOf } from "./current";
import * as old from "./fixtures/index-path-2026-12-06";
import SEASON from "./fixtures/indice-2026-27.json";
import { primeraIndex } from "./fixtures/primera-2026-12-02";
import { MIXED_WEEKS_INDEX } from "./fixtures/semana-mixta-2026-11";
import {
  inHomeSelection,
  inRounds,
  type RoundSummary,
  summarizeRounds,
} from "./rounds";
import type { XornadaIndexEntry } from "./row";
import { weekPage } from "./week-route";
import {
  homeArrows,
  homeWeek,
  homeWeeks,
  seasonWeeks,
  weekArrows,
} from "./weeks";

// SPEC-113 CA-3: the pure selection over the summary per round gives the
// same rows, weeks, arrows and week decisions as the old path over the full
// index (frozen in fixtures/index-path-2026-12-06.ts).

const REAL: XornadaIndexEntry[] = Object.entries(
  SEASON as Record<string, Record<string, string[]>>,
).flatMap(([competitionId, rounds]) =>
  Object.entries(rounds).flatMap(([round, kickoffs]) =>
    kickoffs.map(
      (kickoff, i) =>
        ({
          matchId: `${competitionId}-${round}-${i}`,
          competitionId,
          season: "2026-27",
          round: Number(round),
          kickoff,
          status: "scheduled",
        }) as XornadaIndexEntry,
    ),
  ),
);

// The real season with a J10 match of Primera postponed to April and a
// live match of an old round of Segunda.
const MOVED: XornadaIndexEntry[] = REAL.map((e) => {
  if (e.matchId === "primera-division-10-3")
    return { ...e, kickoff: "2027-04-14T19:00:00Z" };
  if (e.matchId === "segunda-division-5-2")
    return { ...e, status: "live" } as XornadaIndexEntry;
  return e;
});

const SCENARIOS: Record<string, readonly XornadaIndexEntry[]> = {
  "real 2026-27": REAL,
  "J10 postponed to April + an old live": MOVED,
  "SPEC-111 live today": primeraIndex("live", "scheduled"),
  "SPEC-111 finished on another day": primeraIndex("finished", "live", {
    rso: "2026-12-01T18:00:00Z",
  }),
  "SPEC-092 mixed weeks": MIXED_WEEKS_INDEX,
  "empty season": [],
};

const NOWS = [
  "2026-07-20T10:00:00Z", // before the first round
  "2026-08-15T18:00:00Z", // the first round
  "2026-11-17T10:00:00Z", // SPEC-092 mixed (T1)
  "2026-11-18T16:00:00Z", // SPEC-092 mixed, no H (T3)
  "2026-12-02T19:00:00Z", // SPEC-111
  "2026-12-02T23:30:00Z", // SPEC-111, after midnight in Madrid
  "2026-12-25T12:00:00Z", // Christmas
  "2027-03-28T00:30:00Z", // the night of the change of time
  "2027-04-14T19:30:00Z", // the postponed J10
  "2027-05-30T18:00:00Z", // the last rounds
  "2027-06-20T12:00:00Z", // after the end
  "2027-07-02T12:00:00Z", // the next season
];

// Every Saturday from July 2026 to July 2027: weeks with rounds, empty
// weeks inside the season and weeks outside it.
const SATURDAYS = Array.from({ length: 56 }, (_, i) =>
  new Date(Date.UTC(2026, 6, 4) + i * 7 * 86_400_000)
    .toISOString()
    .slice(0, 10),
);

// What reader.rounds(season) returns: the summary of that season only.
const roundsOf = (
  index: readonly XornadaIndexEntry[],
  now: string,
): RoundSummary[] =>
  summarizeRounds(index.filter((e) => e.season === seasonOf(now)));

const sorted = (ids: string[]) => [...ids].sort();
const LOCALES: Locale[] = ["gl", "es"];

describe("SPEC-113 CA-3 the summary per round selects as the full index", () => {
  for (const [name, index] of Object.entries(SCENARIOS))
    describe(name, () => {
      it.each(NOWS)("now %s: home rows, weeks and arrows", (now) => {
        const rounds = roundsOf(index, now);
        const selection = currentXornada(rounds, now);
        expect(
          sorted(
            index
              .filter((e) => inHomeSelection(e, selection))
              .map((e) => e.matchId),
          ),
        ).toEqual(sorted(old.currentXornada(index, now).map((e) => e.matchId)));
        expect(homeWeeks(rounds, now)).toEqual(old.homeWeeks(index, now));
        expect(homeWeek(rounds, now)).toBe(old.homeWeek(index, now));
        expect(seasonWeeks(rounds)).toEqual(
          old.seasonWeeks(index.filter((e) => e.season === seasonOf(now))),
        );
        for (const locale of LOCALES)
          expect(homeArrows(rounds, now, locale)).toEqual(
            old.homeArrows(index, now, locale),
          );
      });

      it.each(NOWS)("now %s: every week page and its arrows", (now) => {
        const rounds = roundsOf(index, now);
        for (const week of SATURDAYS)
          for (const locale of LOCALES) {
            expect(weekArrows(rounds, week, now, locale)).toEqual(
              old.weekArrows(index, week, now, locale),
            );
            const before = old.weekPage(week, locale, now, index);
            const after = weekPage(week, locale, now, rounds);
            if (before.kind !== "page" || after.kind !== "page") {
              expect(after).toEqual(before);
              continue;
            }
            expect(after.arrows).toEqual(before.arrows);
            expect(
              sorted(
                index
                  .filter(
                    (e) =>
                      e.season === seasonOf(now) && inRounds(e, after.rounds),
                  )
                  .map((e) => e.matchId),
              ),
            ).toEqual(sorted(before.matchIds));
          }
      });
    });

  it("the real season has 1834 matches in 186 rounds", () => {
    expect(REAL).toHaveLength(1834);
    expect(summarizeRounds(REAL)).toHaveLength(186);
  });
});
