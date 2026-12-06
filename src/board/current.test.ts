import { describe, expect, it } from "vitest";
import type { MatchStatus } from "@/model";
import { readCurrentXornada, seasonOf } from "./current";
import { homeRows as currentXornada, summary } from "./fixtures/index-helpers";
import {
  BAR_ATM_ID,
  primeraIndex,
  RSO_RMA_ID,
} from "./fixtures/primera-2026-12-02";
import type { XornadaIndexEntry } from "./row";

// SPEC-020 CA-5 (H-1, H-2): per competition, the round of currentRound
// (median kickoff closest to now, lower on a tie) plus its live matches of
// other rounds; only the season of now (July rule of calendario:xornada).

const entry = (
  competitionId: string,
  round: number,
  kickoff: string,
  status: MatchStatus = "scheduled",
  season = "2026-27",
): XornadaIndexEntry =>
  ({
    matchId: `${competitionId}-${round}-${kickoff.slice(5, 13).replace(/\D/g, "")}`,
    competitionId,
    season,
    round,
    kickoff,
    status,
  }) as XornadaIndexEntry;

// Segunda: Saturday and Sunday at 16:00Z; medians on Sunday 04:00Z, so the
// midpoint between J5 and J6 is Wednesday 2026-10-14T16:00Z.
const segunda = [
  entry("segunda-division", 3, "2026-09-26T16:00:00Z", "finished"),
  entry("segunda-division", 3, "2026-09-27T16:00:00Z", "finished"),
  entry("segunda-division", 4, "2026-10-03T16:00:00Z", "finished"),
  entry("segunda-division", 4, "2026-10-04T16:00:00Z", "finished"),
  entry("segunda-division", 5, "2026-10-10T16:00:00Z"),
  entry("segunda-division", 5, "2026-10-11T16:00:00Z"),
  entry("segunda-division", 6, "2026-10-17T16:00:00Z"),
  entry("segunda-division", 6, "2026-10-18T16:00:00Z"),
];

// Tercera, with a Monday match in each round.
const tercera = [
  entry("tercera-rfef-g1", 5, "2026-10-10T16:00:00Z", "finished"),
  entry("tercera-rfef-g1", 5, "2026-10-11T10:00:00Z", "finished"),
  entry("tercera-rfef-g1", 5, "2026-10-11T16:00:00Z", "finished"),
  entry("tercera-rfef-g1", 5, "2026-10-12T19:00:00Z", "live"),
  entry("tercera-rfef-g1", 6, "2026-10-17T16:00:00Z"),
  entry("tercera-rfef-g1", 6, "2026-10-18T10:00:00Z"),
  entry("tercera-rfef-g1", 6, "2026-10-18T16:00:00Z"),
  entry("tercera-rfef-g1", 6, "2026-10-19T19:00:00Z"),
];

// Primera on the same weekends, with its own round numbers.
const primera = [
  entry("primera-division", 8, "2026-10-10T19:00:00Z"),
  entry("primera-division", 8, "2026-10-11T19:00:00Z"),
  entry("primera-division", 9, "2026-10-17T19:00:00Z"),
  entry("primera-division", 9, "2026-10-18T19:00:00Z"),
];

const rounds = (out: XornadaIndexEntry[]) =>
  Object.fromEntries(
    [...new Set(out.map((e) => e.competitionId))].map((c) => [
      c,
      [
        ...new Set(
          out.filter((e) => e.competitionId === c).map((e) => e.round),
        ),
      ],
    ]),
  );

describe("SPEC-020 CA-5 seasonOf", () => {
  it.each([
    ["2026-10-10T17:00:00Z", "2026-27"],
    ["2027-03-01T00:00:00Z", "2026-27"],
    ["2027-06-30T23:59:59Z", "2026-27"],
    ["2027-07-01T00:00:00Z", "2027-28"],
    ["2099-08-01T00:00:00Z", "2099-00"],
  ])("%s is in season %s", (now, season) => {
    expect(seasonOf(now)).toBe(season);
  });
});

describe("SPEC-020 CA-5 currentXornada", () => {
  it("Saturday of J5 → J5, every match of it and nothing else", () => {
    const out = currentXornada(segunda, "2026-10-10T17:00:00Z");
    expect(out).toEqual(segunda.filter((e) => e.round === 5));
  });

  it.each([
    ["2026-10-14T15:59:00Z", 5],
    ["2026-10-14T16:01:00Z", 6],
  ])(
    "Wednesday %s, around the midpoint between medians → J%i",
    (now, round) => {
      expect(rounds(currentXornada(segunda, now))).toEqual({
        "segunda-division": [round],
      });
    },
  );

  it("an exact tie goes to the lower round", () => {
    expect(rounds(currentXornada(segunda, "2026-10-14T16:00:00Z"))).toEqual({
      "segunda-division": [5],
    });
  });

  it("the Monday match stays in its round", () => {
    const out = currentXornada(tercera, "2026-10-12T20:00:00Z");
    expect(rounds(out)).toEqual({ "tercera-rfef-g1": [5] });
    expect(out.map((e) => e.kickoff)).toContain("2026-10-12T19:00:00Z");
  });

  it("each competition in its own round", () => {
    const out = currentXornada(
      [...primera, ...segunda, ...tercera],
      "2026-10-10T17:00:00Z",
    );
    expect(rounds(out)).toEqual({
      "primera-division": [8],
      "segunda-division": [5],
      "tercera-rfef-g1": [5],
    });
  });

  it("a live J3 match, postponed and played now, shows in the J5 view", () => {
    const postponed = entry(
      "segunda-division",
      3,
      "2026-10-10T15:30:00Z",
      "live",
    );
    const out = currentXornada([...segunda, postponed], "2026-10-10T17:00:00Z");
    expect(out).toContain(postponed);
    expect(out.filter((e) => e.round === 3)).toEqual([postponed]);
    expect(out.filter((e) => e.round === 5)).toHaveLength(2);
  });

  it("a competition without matches in the season does not come out", () => {
    const old = [
      entry(
        "primera-rfef-g1",
        30,
        "2026-05-10T16:00:00Z",
        "finished",
        "2025-26",
      ),
      entry("primera-rfef-g1", 31, "2026-05-17T16:00:00Z", "live", "2025-26"),
    ];
    expect(
      rounds(currentXornada([...old, ...primera], "2026-10-10T17:00:00Z")),
    ).toEqual({ "primera-division": [8] });
    expect(currentXornada([], "2026-10-10T17:00:00Z")).toEqual([]);
  });
});

describe("SPEC-020 CA-5 readCurrentXornada", () => {
  it("reads the summary of the season of now, then only the selection (SPEC-113)", async () => {
    const calls: unknown[] = [];
    const reader = {
      rounds: async (season: string) => {
        calls.push(["rounds", season]);
        return summary([...primera, ...segunda]);
      },
      homeMatches: async (selection: unknown) => {
        calls.push(["homeMatches", selection]);
        return [];
      },
    };
    await readCurrentXornada(reader, "2026-10-10T17:00:00Z");
    expect(calls).toEqual([
      ["rounds", "2026-27"],
      [
        "homeMatches",
        {
          season: "2026-27",
          rounds: [
            { competitionId: "primera-division", round: 8 },
            { competitionId: "segunda-division", round: 5 },
          ],
          // 2026-10-10 in Madrid (CEST, +2).
          dayStart: "2026-10-09T22:00:00.000Z",
          dayEnd: "2026-10-10T22:00:00.000Z",
        },
      ],
    ]);
  });
});

// SPEC-111 CA-1 (H-2): plus the matches of other rounds whose kickoff falls
// today (civil date of Europe/Madrid), whatever their state. Real case: the
// index of Primera on 2026-12-02 (fixture), J23 brought forward that day.
describe("SPEC-111 CA-1 currentXornada: another round played today", () => {
  const ids = (out: XornadaIndexEntry[]) =>
    out.map((e): string => e.matchId).sort();
  const j15 = (index: XornadaIndexEntry[]) =>
    index.filter((e) => e.round === 15).map((e) => e.matchId);

  it.each([
    ["2026-12-02T17:00:00Z", "scheduled", "scheduled"],
    ["2026-12-02T19:00:00Z", "live", "scheduled"],
    ["2026-12-02T22:30:00Z", "finished", "finished"],
  ] as const)(
    "%s (RSO–RMA %s, BAR–ATM %s) → the whole J15 + RSO–RMA + BAR–ATM",
    (now, rso, bar) => {
      const index = primeraIndex(rso, bar);
      expect(ids(currentXornada(index, now))).toEqual(
        [...j15(index), RSO_RMA_ID, BAR_ATM_ID].sort(),
      );
    },
  );

  it("00:30 of the 3rd in Madrid, both finished → only J15", () => {
    const index = primeraIndex("finished", "finished");
    expect(ids(currentXornada(index, "2026-12-02T23:30:00Z"))).toEqual(
      j15(index).sort(),
    );
  });

  it("postponed and suspended of another round with kickoff today come in", () => {
    const index = primeraIndex("postponed", "suspended");
    const out = ids(currentXornada(index, "2026-12-02T21:00:00Z"));
    expect(out).toContain(RSO_RMA_ID);
    expect(out).toContain(BAR_ATM_ID);
  });

  it("a scheduled match of another round tomorrow does not come in", () => {
    const index = primeraIndex("scheduled", "scheduled", {
      bar: "2026-12-03T20:30:00Z",
    });
    const out = ids(currentXornada(index, "2026-12-02T17:00:00Z"));
    expect(out).toContain(RSO_RMA_ID);
    expect(out).not.toContain(BAR_ATM_ID);
  });

  it.each([
    ["2026-12-01T23:30:00Z", true],
    ["2026-12-02T23:30:00Z", false],
  ] as const)(
    "edge of the civil date: kickoff %s is today on the 2nd → %s",
    (kickoff, today) => {
      const index = primeraIndex("finished", "scheduled", { rso: kickoff });
      const out = ids(currentXornada(index, "2026-12-02T12:00:00Z"));
      expect(out.includes(RSO_RMA_ID)).toBe(today);
    },
  );

  it("is pure: the same index and now, the same selection", () => {
    const index = primeraIndex("live", "scheduled");
    const copy = structuredClone(index);
    const a = currentXornada(index, "2026-12-02T19:00:00Z");
    const b = currentXornada(index, "2026-12-02T19:00:00Z");
    expect(a).toEqual(b);
    expect(index).toEqual(copy);
  });
});

// SPEC-111 CA-2 (SPEC-020 H-2): a live match of yesterday stays while live.
describe("SPEC-111 CA-2 currentXornada: a live match of yesterday", () => {
  const yesterday = { rso: "2026-12-02T22:45:00Z" };
  const now = "2026-12-03T00:10:00Z";

  it("stays while it is live", () => {
    const out = currentXornada(
      primeraIndex("live", "finished", yesterday),
      now,
    );
    expect(out.map((e) => e.matchId)).toContain(RSO_RMA_ID);
  });

  it("goes once finished (it is no longer today's)", () => {
    const out = currentXornada(
      primeraIndex("finished", "finished", yesterday),
      now,
    );
    expect(out.map((e) => e.matchId)).not.toContain(RSO_RMA_ID);
    expect(out.map((e) => e.matchId)).not.toContain(BAR_ATM_ID);
  });
});
