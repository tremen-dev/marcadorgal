import { describe, expect, it } from "vitest";
import {
  type MatchStatus,
  PublicMatch,
  type Qualifier,
  type Score,
} from "@/model";
import { buildXornada, madridDate, minuteLabel, xornadaDays } from "./view";

type Overrides = {
  id?: string;
  tier?: number;
  round?: number;
  status?: MatchStatus;
  score?: Score | null;
  minute?: number | null;
  addedMinute?: number | null;
  halfTime?: boolean;
  qualifier?: Qualifier;
  kickoff?: string;
  home?: { name: string; shortName: string | null };
  away?: { name: string; shortName: string | null };
};

const COMPETITIONS: Record<number, [string, string]> = {
  1: ["primera-division", "Primeira División"],
  2: ["segunda-division", "Segunda División"],
  3: ["primera-rfef-g1", "Primeira Federación · Grupo 1"],
  4: ["segunda-rfef-g1", "Segunda Federación · Grupo 1"],
  5: ["tercera-rfef-g1", "Terceira Federación · Grupo 1"],
};

let seq = 0;
function match(o: Overrides = {}): PublicMatch {
  const status = o.status ?? "scheduled";
  const tier = o.tier ?? 1;
  const [competitionId, competitionName] = COMPETITIONS[tier];
  const hasScore = status === "live" || status === "finished";
  const scored = hasScore || status === "suspended";
  seq += 1;
  return PublicMatch.parse({
    matchId: o.id ?? `m-${seq}`,
    competitionId,
    competitionName,
    tier,
    round: o.round ?? 8,
    kickoff: o.kickoff ?? "2026-10-03T16:00:00Z",
    home: o.home ?? { name: "RC Celta", shortName: "Celta" },
    away: o.away ?? { name: "Real Madrid", shortName: null },
    status,
    score:
      o.score !== undefined ? o.score : scored ? { home: 1, away: 0 } : null,
    minute: status === "live" ? (o.minute !== undefined ? o.minute : 30) : null,
    ...(status === "live"
      ? { addedMinute: o.addedMinute ?? null, halfTime: o.halfTime ?? false }
      : {}),
    qualifier: o.qualifier ?? "confirmado",
    version: 3,
    observedAt: "2026-10-03T16:30:00Z",
    decidedAt: "2026-10-03T16:30:02Z",
    homeScoredAt: null,
    awayScoredAt: null,
  });
}

const rowOf = (m: PublicMatch) => {
  const [competition] = buildXornada([m]);
  return competition.rows[0];
};

describe("SPEC-019 CA-2 buildXornada rows: state × qualifier", () => {
  const kickoff = "2026-10-03T16:00:00Z";
  it.each([
    ["scheduled", "confirmado", { kind: "time", kickoff }, null],
    [
      "scheduled",
      "sen_sinal",
      { kind: "time", kickoff },
      "qualifier.sen_sinal",
    ],
    [
      "live",
      "confirmado",
      { kind: "minute", minute: 30, addedMinute: null },
      null,
    ],
    [
      "live",
      "provisional",
      { kind: "minute", minute: 30, addedMinute: null },
      "qualifier.provisional",
    ],
    [
      "live",
      "sen_sinal",
      { kind: "minute", minute: 30, addedMinute: null },
      "qualifier.sen_sinal",
    ],
    ["finished", "confirmado", { kind: "status" }, null],
    ["finished", "provisional", { kind: "status" }, "qualifier.provisional"],
    ["postponed", "confirmado", { kind: "status" }, null],
    ["postponed", "provisional", { kind: "status" }, "qualifier.provisional"],
    ["suspended", "confirmado", { kind: "status" }, null],
    ["suspended", "provisional", { kind: "status" }, "qualifier.provisional"],
  ] as const)("%s · %s", (status, qualifier, margin, qualifierKey) => {
    const row = rowOf(match({ status, qualifier, kickoff }));
    expect(row.status).toBe(status);
    expect(row.statusKey).toBe(`status.${status}`);
    expect(row.margin).toEqual(margin);
    expect(row.qualifierKey).toBe(qualifierKey);
    const scored =
      status === "live" || status === "finished" || status === "suspended";
    expect(row.score).toEqual(scored ? { home: 1, away: 0 } : null);
  });

  it("shows shortName, and name when there is no shortName", () => {
    const row = rowOf(match());
    expect(row.home).toBe("Celta");
    expect(row.away).toBe("Real Madrid");
  });

  it("live with minute null puts the status in the margin (En xogo)", () => {
    const row = rowOf(match({ status: "live", minute: null }));
    expect(row.margin).toEqual({ kind: "status" });
    expect(row.statusKey).toBe("status.live");
  });

  it("45+3 is not 46 (N-8)", () => {
    const stoppage = rowOf(
      match({ status: "live", minute: 45, addedMinute: 3 }),
    );
    const second = rowOf(match({ status: "live", minute: 46 }));
    expect(stoppage.margin).toEqual({
      kind: "minute",
      minute: 45,
      addedMinute: 3,
    });
    expect(second.margin).toEqual({
      kind: "minute",
      minute: 46,
      addedMinute: null,
    });
    if (stoppage.margin.kind !== "minute" || second.margin.kind !== "minute")
      throw new Error("expected minutes");
    expect(minuteLabel(stoppage.margin)).toBe("45+3'");
    expect(minuteLabel(second.margin)).toBe("46'");
  });

  it("finished has a winner; a draw has none; other states have none", () => {
    expect(
      rowOf(match({ status: "finished", score: { home: 2, away: 1 } })).winner,
    ).toBe("home");
    expect(
      rowOf(match({ status: "finished", score: { home: 0, away: 3 } })).winner,
    ).toBe("away");
    expect(
      rowOf(match({ status: "finished", score: { home: 1, away: 1 } })).winner,
    ).toBeNull();
    expect(
      rowOf(match({ status: "live", score: { home: 2, away: 0 } })).winner,
    ).toBeNull();
    expect(
      rowOf(match({ status: "suspended", score: { home: 2, away: 0 } })).winner,
    ).toBeNull();
  });
});

describe("SPEC-019 CA-2 buildXornada order", () => {
  it("competitions by tier ascending even when the input is shuffled (H-1)", () => {
    const xornada = buildXornada(
      [5, 2, 4, 1, 3].map((tier) => match({ tier })),
    );
    expect(xornada.map((c) => c.tier)).toEqual([1, 2, 3, 4, 5]);
    expect(xornada.map((c) => c.competitionId)).toEqual([
      "primera-division",
      "segunda-division",
      "primera-rfef-g1",
      "segunda-rfef-g1",
      "tercera-rfef-g1",
    ]);
    expect(xornada[4].name).toBe("Terceira Federación · Grupo 1");
  });

  // SPEC-033 CA-1 (amends SPEC-019 CA-2 and H-2): the state no longer orders.
  it("rows by kickoff whatever their state (SPEC-033 CA-1)", () => {
    const [competition] = buildXornada([
      match({ id: "p", status: "postponed", kickoff: "2026-10-03T14:00:00Z" }),
      match({ id: "s", status: "scheduled", kickoff: "2026-10-03T18:00:00Z" }),
      match({ id: "u", status: "suspended", kickoff: "2026-10-03T15:00:00Z" }),
      match({ id: "f", status: "finished", kickoff: "2026-10-03T12:00:00Z" }),
      match({ id: "l", status: "live", kickoff: "2026-10-03T16:00:00Z" }),
    ]);
    expect(competition.rows.map((r) => [r.matchId, r.status])).toEqual([
      ["f", "finished"],
      ["p", "postponed"],
      ["u", "suspended"],
      ["l", "live"],
      ["s", "scheduled"],
    ]);
  });

  it("ties by kickoff, then matchId", () => {
    const [competition] = buildXornada([
      match({ id: "b", kickoff: "2026-10-03T18:00:00Z" }),
      match({ id: "c", kickoff: "2026-10-03T16:00:00Z" }),
      match({ id: "a", kickoff: "2026-10-03T18:00:00Z" }),
    ]);
    expect(competition.rows.map((r) => r.matchId)).toEqual(["c", "a", "b"]);
  });

  it("counts the live matches of each competition", () => {
    const xornada = buildXornada([
      match({ tier: 1, status: "live" }),
      match({ tier: 1, status: "live", qualifier: "sen_sinal" }),
      match({ tier: 1, status: "finished" }),
      match({ tier: 2, status: "scheduled" }),
    ]);
    expect(xornada.map((c) => c.liveCount)).toEqual([2, 0]);
  });

  it("an empty board is an empty xornada", () => {
    expect(buildXornada([])).toEqual([]);
  });
});

// SPEC-021 CA-7: half-time is a moment inside live. The row stays in live, no
// minute is shown even when the source has one, and the margin says the word.
describe("SPEC-021 CA-7 half-time in the view", () => {
  it.each([
    ["confirmado", 45, null, null],
    ["provisional", 45, 2, "qualifier.provisional"],
    ["sen_sinal", 45, null, "qualifier.sen_sinal"],
    ["confirmado", null, null, null],
  ] as const)(
    "live %s at half-time (minute %s+%s) has the halfTime margin",
    (qualifier, minute, addedMinute, qualifierKey) => {
      const row = rowOf(
        match({
          status: "live",
          halfTime: true,
          qualifier,
          minute,
          addedMinute,
        }),
      );
      expect(row.margin).toEqual({ kind: "halfTime" });
      expect(row.status).toBe("live");
      expect(row.statusKey).toBe("status.live");
      expect(row.qualifier).toBe(qualifier);
      expect(row.qualifierKey).toBe(qualifierKey);
      expect(row.score).toEqual({ home: 1, away: 0 });
    },
  );

  it("live out of half-time keeps its minute", () => {
    expect(
      rowOf(match({ status: "live", halfTime: false, minute: 47 })).margin,
    ).toEqual({ kind: "minute", minute: 47, addedMinute: null });
  });

  it("a half-time row stays in live, in its hour, and counts in the en xogo pill", () => {
    const [competition] = buildXornada([
      match({ status: "finished", kickoff: "2026-10-03T14:00:00Z" }),
      match({
        status: "live",
        halfTime: true,
        id: "ht",
        kickoff: "2026-10-03T16:00:00Z",
      }),
      match({ status: "scheduled", kickoff: "2026-10-03T18:00:00Z" }),
      match({
        status: "live",
        halfTime: true,
        qualifier: "sen_sinal",
        kickoff: "2026-10-03T16:15:00Z",
      }),
    ]);
    expect(competition.liveCount).toBe(2);
    expect(competition.rows.map((r) => r.status)).toEqual([
      "finished",
      "live",
      "live",
      "scheduled",
    ]);
    expect(competition.rows.slice(1, 3).map((r) => r.margin.kind)).toEqual([
      "halfTime",
      "halfTime",
    ]);
  });
});

// SPEC-023 CA-1: the days of the xornada, in Europe/Madrid, from the kickoffs.
describe("SPEC-023 CA-1 madridDate", () => {
  it.each([
    ["2026-10-24T22:30:00Z", "2026-10-25"], // CEST: +2
    ["2026-10-25T23:30:00Z", "2026-10-26"], // CET after the change: +1
    ["2026-10-25T22:59:00Z", "2026-10-25"],
    ["2026-03-29T00:30:00Z", "2026-03-29"],
    ["2026-12-31T23:00:00Z", "2027-01-01"],
  ])("%s → %s", (instant, date) => {
    expect(madridDate(instant)).toBe(date);
  });
});

describe("SPEC-023 CA-1 xornadaDays", () => {
  it("an empty list has no days", () => {
    expect(xornadaDays([], "2026-10-03T12:00:00Z")).toEqual([]);
  });

  it("distinct Madrid dates, ascending, across the change of time", () => {
    const days = xornadaDays(
      [
        match({ kickoff: "2026-10-25T23:30:00Z" }),
        match({ kickoff: "2026-10-24T22:30:00Z" }),
        match({ kickoff: "2026-10-25T10:00:00Z" }),
        match({ kickoff: "2026-10-23T18:00:00Z" }),
      ],
      "2026-10-24T09:00:00Z",
    );
    expect(days).toEqual([
      {
        date: "2026-10-23",
        weekdayKey: "weekday.fri",
        dayOfMonth: 23,
        monthKey: "month.oct",
        otherMonth: false,
        today: false,
      },
      {
        date: "2026-10-25",
        weekdayKey: "weekday.sun",
        dayOfMonth: 25,
        monthKey: "month.oct",
        otherMonth: false,
        today: false,
      },
      {
        date: "2026-10-26",
        weekdayKey: "weekday.mon",
        dayOfMonth: 26,
        monthKey: "month.oct",
        otherMonth: false,
        today: false,
      },
    ]);
  });

  it("today only on the Madrid date of now", () => {
    const matches = [
      match({ kickoff: "2026-10-03T16:00:00Z" }),
      match({ kickoff: "2026-10-04T16:00:00Z" }),
    ];
    // 22:30Z on the 3rd is already the 4th in Madrid.
    expect(
      xornadaDays(matches, "2026-10-03T22:30:00Z").map((d) => [
        d.date,
        d.today,
      ]),
    ).toEqual([
      ["2026-10-03", false],
      ["2026-10-04", true],
    ]);
    expect(
      xornadaDays(matches, "2026-10-05T10:00:00Z").some((d) => d.today),
    ).toBe(false);
  });

  it("a live match of another round adds its day", () => {
    const days = xornadaDays(
      [
        match({ round: 8, kickoff: "2026-10-03T16:00:00Z" }),
        match({ round: 7, status: "live", kickoff: "2026-10-01T18:00:00Z" }),
      ],
      "2026-10-01T19:00:00Z",
    );
    expect(days.map((d) => d.date)).toEqual(["2026-10-01", "2026-10-03"]);
    expect(days[0]).toMatchObject({ weekdayKey: "weekday.thu", today: true });
  });

  it("B-2: the month, and whether it is not the month of today (Madrid)", () => {
    const days = xornadaDays(
      [
        match({ status: "live", kickoff: "2026-09-12T16:00:00Z" }),
        match({ kickoff: "2026-10-09T18:00:00Z" }),
        match({ kickoff: "2026-11-01T12:00:00Z" }),
      ],
      "2026-10-08T10:00:00Z",
    );
    expect(days.map((d) => [d.date, d.monthKey, d.otherMonth])).toEqual([
      ["2026-09-12", "month.sep", true],
      ["2026-10-09", "month.oct", false],
      ["2026-11-01", "month.nov", true],
    ]);
    // 22:30Z on 30 September is already 1 October in Madrid: same month.
    expect(
      xornadaDays(
        [match({ kickoff: "2026-10-01T10:00:00Z" })],
        "2026-09-30T22:30:00Z",
      )[0].otherMonth,
    ).toBe(false);
    // Same month of another year is another month.
    expect(
      xornadaDays(
        [match({ kickoff: "2025-10-04T10:00:00Z" })],
        "2026-10-03T10:00:00Z",
      )[0].otherMonth,
    ).toBe(true);
  });

  it("every weekday has its key", () => {
    const days = xornadaDays(
      [5, 6, 7, 8, 9, 10, 11].map((d) =>
        match({ kickoff: `2026-10-${String(d).padStart(2, "0")}T12:00:00Z` }),
      ),
      "2026-10-01T00:00:00Z",
    );
    expect(days.map((d) => d.weekdayKey)).toEqual([
      "weekday.mon",
      "weekday.tue",
      "weekday.wed",
      "weekday.thu",
      "weekday.fri",
      "weekday.sat",
      "weekday.sun",
    ]);
  });
});

describe("SPEC-023 CA-1 buildXornada day and round", () => {
  it("each row carries its Madrid day", () => {
    const [competition] = buildXornada([
      match({ id: "a", kickoff: "2026-10-24T22:30:00Z" }),
      match({ id: "b", kickoff: "2026-10-24T16:00:00Z" }),
    ]);
    expect(
      Object.fromEntries(competition.rows.map((r) => [r.matchId, r.day])),
    ).toEqual({ a: "2026-10-25", b: "2026-10-24" });
  });

  it("each competition carries the most frequent round of its rows", () => {
    const [competition] = buildXornada([
      match({ round: 9 }),
      match({ round: 8 }),
      match({ round: 9 }),
    ]);
    expect(competition.round).toBe(9);
  });

  it("a tie of rounds goes to the lower one", () => {
    const [competition] = buildXornada([
      match({ round: 9 }),
      match({ round: 8 }),
    ]);
    expect(competition.round).toBe(8);
  });
});

// SPEC-040 CA-1 (H-1, replaces SPEC-033 CA-1's day groups): each row carries
// the Madrid date of its kickoff (null when live) and, when live, its part.
describe("SPEC-040 CA-1 the two-line margin of a row", () => {
  const sat3 = {
    weekdayKey: "weekday.sat",
    dayOfMonth: 3,
    monthKey: "month.oct",
  };
  it.each([
    ["scheduled", {}, sat3, null],
    ["finished", {}, sat3, null],
    ["postponed", {}, sat3, null],
    ["suspended", {}, sat3, null],
    ["live 30'", { status: "live", minute: 30 }, null, "first"],
    ["live 45'", { status: "live", minute: 45 }, null, "first"],
    [
      "live 45+3'",
      { status: "live", minute: 45, addedMinute: 3 },
      null,
      "first",
    ],
    ["live 46'", { status: "live", minute: 46 }, null, "second"],
    [
      "live 90+2'",
      { status: "live", minute: 90, addedMinute: 2 },
      null,
      "second",
    ],
    [
      "live at half-time",
      { status: "live", minute: 45, halfTime: true },
      null,
      "halfTime",
    ],
    ["live without minute", { status: "live", minute: null }, null, null],
  ] as const)("%s", (label, overrides, date, part) => {
    const status = label.split(" ")[0] as MatchStatus;
    const row = rowOf(match({ status, ...overrides }));
    expect(row.date).toEqual(date);
    expect(row.part).toBe(part);
  });

  it.each([
    ["2026-10-24T22:30:00Z", "weekday.sun", 25],
    ["2026-10-25T23:30:00Z", "weekday.mon", 26],
  ] as const)("%s is %s %i out (Madrid)", (kickoff, weekdayKey, day) => {
    expect(rowOf(match({ kickoff })).date).toEqual({
      weekdayKey,
      dayOfMonth: day,
      monthKey: "month.oct",
    });
  });

  it("the competition has no day groups and keeps SPEC-033's order", () => {
    const [competition] = buildXornada([
      match({ id: "sun-1", kickoff: "2026-10-04T16:00:00Z" }),
      match({ id: "sat-2", status: "live", kickoff: "2026-10-03T18:00:00Z" }),
      match({
        id: "sat-1",
        status: "finished",
        kickoff: "2026-10-03T14:00:00Z",
      }),
      match({
        id: "sun-0",
        status: "postponed",
        kickoff: "2026-10-04T10:00:00Z",
      }),
    ]);
    expect(competition).not.toHaveProperty("dayGroups");
    expect(competition.rows.map((r) => r.matchId)).toEqual([
      "sat-1",
      "sat-2",
      "sun-0",
      "sun-1",
    ]);
  });
});

// SPEC-025 CA-3 (H-2): the row carries the version of its Decision, so the
// probe can tell which Decision a paint shows (0: no Decision yet).
describe("SPEC-025 CA-3 the row carries its version", () => {
  it("is the version of the PublicMatch", () => {
    expect(rowOf(match({ status: "live" })).version).toBe(3);
  });
});

// SPEC-033 CA-4 (H-3, H-4): the set of Equipo galego names comes as a
// parameter (src/xornada does not read data/); each row says which side is.
describe("SPEC-033 CA-4 buildXornada galician sides", () => {
  const galicians = new Set(["RC Celta", "CD Lugo", "Silva SD", "UD Somozas"]);

  it("by name, also when the row shows the shortName", () => {
    const [competition] = buildXornada([match()], galicians);
    expect(competition.rows[0]).toMatchObject({
      home: "Celta",
      homeGalician: true,
      awayGalician: false,
    });
  });

  it("both sides of an all-galician match, in any competition", () => {
    const [competition] = buildXornada(
      [
        match({
          tier: 5,
          home: { name: "Silva SD", shortName: "Silva" },
          away: { name: "UD Somozas", shortName: "Somozas" },
        }),
      ],
      galicians,
    );
    expect(competition.rows[0]).toMatchObject({
      homeGalician: true,
      awayGalician: true,
    });
  });

  it("without the set, no side is galician", () => {
    expect(rowOf(match())).toMatchObject({
      homeGalician: false,
      awayGalician: false,
    });
  });
});

// SPEC-041 CA-3: the row carries the two instants of its PublicMatch.
describe("SPEC-041 CA-3 the row carries homeScoredAt and awayScoredAt", () => {
  it("as they come, null or an instant", () => {
    const m = PublicMatch.parse({
      ...match({ status: "live" }),
      homeScoredAt: "2026-10-03T16:29:02Z",
    });
    expect(rowOf(m)).toMatchObject({
      homeScoredAt: "2026-10-03T16:29:02Z",
      awayScoredAt: null,
    });
  });
});

// SPEC-111 CA-3 (H-1): a block per distinct round, rows by kickoff in each;
// first the block of `round`, then the rest by round number ascending.
// `round`, `rows`, `liveCount` and the total do not change.
describe("SPEC-111 CA-3 buildXornada blocks by round", () => {
  const J15 = [
    "2026-12-04T20:00:00Z",
    "2026-12-05T13:00:00Z",
    "2026-12-05T15:15:00Z",
    "2026-12-05T17:30:00Z",
    "2026-12-05T20:00:00Z",
    "2026-12-06T13:00:00Z",
    "2026-12-06T15:15:00Z",
    "2026-12-06T17:30:00Z",
    "2026-12-06T20:00:00Z",
    "2026-12-07T20:00:00Z",
  ].map((kickoff, i) => match({ id: `j15-${i}`, round: 15, kickoff }));
  const barAtm = match({
    id: "j23-bar-atm",
    round: 23,
    kickoff: "2026-12-02T20:30:00Z",
  });
  const rsoRma = match({
    id: "j23-rso-rma",
    round: 23,
    kickoff: "2026-12-02T18:00:00Z",
    status: "live",
  });
  const ids = (rows: { matchId: string }[]) => rows.map((r) => r.matchId);

  it("J15 + RSO–RMA live + BAR–ATM → blocks [15 (10), 23 (RSO–RMA, BAR–ATM)]", () => {
    const [c] = buildXornada([barAtm, ...J15, rsoRma]);
    expect(c.round).toBe(15);
    expect(c.rows).toHaveLength(12);
    expect(ids(c.rows)).toEqual([
      "j23-rso-rma",
      "j23-bar-atm",
      ...J15.map((m) => m.matchId),
    ]);
    expect(c.liveCount).toBe(1);
    expect(c.blocks.map((b) => b.round)).toEqual([15, 23]);
    expect(ids(c.blocks[0].rows)).toEqual(J15.map((m) => m.matchId));
    expect(ids(c.blocks[1].rows)).toEqual(["j23-rso-rma", "j23-bar-atm"]);
    expect(c.blocks.flatMap((b) => b.rows)).toHaveLength(c.rows.length);
  });

  it("with a postponed J10 match added → blocks [15, 10, 23]", () => {
    const j10 = match({
      id: "j10-postponed",
      round: 10,
      kickoff: "2026-12-03T19:00:00Z",
      status: "postponed",
    });
    const [c] = buildXornada([j10, barAtm, ...J15, rsoRma]);
    expect(c.round).toBe(15);
    expect(c.rows).toHaveLength(13);
    expect(c.blocks.map((b) => b.round)).toEqual([15, 10, 23]);
    expect(ids(c.blocks[1].rows)).toEqual(["j10-postponed"]);
  });

  it("a competition of a single round → one block equal to rows", () => {
    const [c] = buildXornada([...J15].reverse());
    expect(c.blocks).toHaveLength(1);
    expect(c.blocks[0]).toEqual({ round: 15, rows: c.rows });
  });
});
