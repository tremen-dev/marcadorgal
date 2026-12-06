import { describe, expect, it } from "vitest";
import { madridDayBounds, summarizeRounds } from "./rounds";
import type { XornadaIndexEntry } from "./row";

// SPEC-113 CA-2: the bounds of the civil day of now in Madrid, computed in
// pure JS, so that the second read compares kickoff with two instants.

const MADRID_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const madridDay = (at: number) => MADRID_DATE.format(new Date(at));

describe("SPEC-113 CA-2 madridDayBounds", () => {
  it.each([
    // CET (+1), CEST (+2), and the two days of the change of time.
    [
      "2026-12-02T19:00:00Z",
      "2026-12-01T23:00:00.000Z",
      "2026-12-02T23:00:00.000Z",
    ],
    [
      "2026-12-02T23:30:00Z",
      "2026-12-02T23:00:00.000Z",
      "2026-12-03T23:00:00.000Z",
    ],
    [
      "2026-10-10T17:00:00Z",
      "2026-10-09T22:00:00.000Z",
      "2026-10-10T22:00:00.000Z",
    ],
    [
      "2027-03-28T12:00:00Z",
      "2027-03-27T23:00:00.000Z",
      "2027-03-28T22:00:00.000Z",
    ],
    [
      "2026-10-25T12:00:00Z",
      "2026-10-24T22:00:00.000Z",
      "2026-10-25T23:00:00.000Z",
    ],
  ])("%s → [%s, %s)", (now, dayStart, dayEnd) => {
    expect(madridDayBounds(now)).toEqual({ dayStart, dayEnd });
  });

  it("a kickoff is inside exactly when its Madrid date is the date of now", () => {
    const from = Date.parse("2026-10-20T00:00:00Z");
    const to = Date.parse("2027-04-05T00:00:00Z");
    for (let now = from; now < to; now += 7 * 3_600_000 + 13 * 60_000) {
      const { dayStart, dayEnd } = madridDayBounds(new Date(now).toISOString());
      const start = Date.parse(dayStart);
      const end = Date.parse(dayEnd);
      for (const k of [start - 1, start, end - 1, end, now])
        expect(k >= start && k < end, `${now} ${k}`).toBe(
          madridDay(k) === madridDay(now),
        );
    }
  });
});

describe("SPEC-113 CA-1 summarizeRounds (the twin of the aggregate)", () => {
  const e = (competitionId: string, round: number, kickoff: string) =>
    ({ competitionId, season: "2026-27", round, kickoff }) as Pick<
      XornadaIndexEntry,
      "competitionId" | "season" | "round" | "kickoff"
    >;

  it("one row per round, the median of its kickoffs", () => {
    expect(
      summarizeRounds([
        e("a", 1, "2026-10-10T16:00:00Z"),
        e("a", 1, "2026-10-11T16:00:00Z"),
        e("a", 1, "2026-10-12T16:00:00Z"),
        e("a", 2, "2026-10-17T16:00:00Z"),
        e("a", 2, "2026-10-18T16:00:00Z"),
        e("b", 1, "2026-10-10T16:00:00Z"),
      ]),
    ).toEqual([
      {
        competitionId: "a",
        season: "2026-27",
        round: 1,
        medianKickoffMs: Date.parse("2026-10-11T16:00:00Z"),
      },
      {
        competitionId: "a",
        season: "2026-27",
        round: 2,
        medianKickoffMs: Date.parse("2026-10-18T04:00:00Z"),
      },
      {
        competitionId: "b",
        season: "2026-27",
        round: 1,
        medianKickoffMs: Date.parse("2026-10-10T16:00:00Z"),
      },
    ]);
    expect(summarizeRounds([])).toEqual([]);
  });
});
