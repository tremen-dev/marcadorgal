import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { median } from "../calendar/current-round.ts";
import { xornadaDays } from "../xornada/view.ts";
import type {
  DayMatchesResponse,
  OfficialCalendarResponse,
} from "./explorer-client.ts";
import { toMadridDate } from "./explorer-enrichment.ts";
import {
  fetchWomenXornadaMatches,
  findActiveRound,
  findActiveRounds,
  selectXornadaMatches,
  type WomenExplorer,
} from "./explorer-xornada.ts";

// SPEC-097: a postponed match does not hold a women competition in a past
// round. Pure selection over the frozen capture of explorer (CA-1); the
// clock is the nowIso of the call.

type Fixture = OfficialCalendarResponse["matches"][number];
type Row = DayMatchesResponse["matches"][number];

const CALENDAR = JSON.parse(
  readFileSync(
    "src/lib/fixtures/calendar-liga-f-2026-27-2026-11-29T0945Z.json",
    "utf8",
  ),
) as OfficialCalendarResponse;

const TENERIFE_ALAVES =
  "2026-27-liga-f-j10-costa-adeje-tenerife-alaves-gloriosas";

const DAY_MS = 86_400_000;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const dayOf = (kickoff: string) => dayNumber(toMadridDate(kickoff));

const roundsOf = (cal: OfficialCalendarResponse) => {
  const by = new Map<number, Fixture[]>();
  for (const m of cal.matches) {
    const list = by.get(m.round) ?? [];
    list.push(m);
    by.set(m.round, list);
  }
  return by;
};

// The oracle of the definitions of the spec, written apart from the code.
function spans(cal: OfficialCalendarResponse) {
  const out = new Map<
    number,
    { a: number; b: number; core: Set<string>; loose: Fixture[] }
  >();
  for (const [round, ms] of roundsOf(cal)) {
    const med = dayOf(
      new Date(median(ms.map((m) => Date.parse(m.kickoff)))).toISOString(),
    );
    const core = ms.filter((m) => Math.abs(dayOf(m.kickoff) - med) <= 3);
    if (core.length === 0) continue;
    const days = core.map((m) => dayOf(m.kickoff));
    out.set(round, {
      a: Math.min(...days),
      b: Math.max(...days),
      core: new Set(core.map((m) => m.externalId)),
      loose: ms.filter((m) => !core.includes(m)),
    });
  }
  return out;
}

const calendarOf = (matches: Fixture[]): OfficialCalendarResponse => ({
  competition: "liga-f",
  season: "2026-27",
  exportedAt: "2026-11-29T00:00:00Z",
  teams: [],
  ignoredRounds: {},
  matches,
});

let seq = 0;
const match = (
  round: number,
  kickoff: string,
  extra: Partial<Fixture> = {},
): Fixture => ({
  externalId: `m-${round}-${seq++}`,
  round,
  kickoff,
  home: `home-${seq}`,
  away: `away-${seq}`,
  timeConfirmed: true,
  ...extra,
});

describe("SPEC-097 CA-1 the frozen capture of liga-f", () => {
  const rounds = roundsOf(CALENDAR);
  const range = (round: number) => {
    const days = (rounds.get(round) ?? []).map((m) => toMadridDate(m.kickoff));
    return [
      days.reduce((x, y) => (x < y ? x : y)),
      days.reduce((x, y) => (x > y ? x : y)),
    ];
  };

  it("is liga-f 2026-27 with 30 rounds of 8", () => {
    expect(CALENDAR.competition).toBe("liga-f");
    expect(CALENDAR.season).toBe("2026-27");
    expect(CALENDAR.exportedAt).toBe("2026-11-29T09:45:26Z");
    expect(rounds.size).toBe(30);
    for (const ms of rounds.values()) expect(ms).toHaveLength(8);
  });

  it("brings the real dates of J1, J13 and J14 with confirmed times", () => {
    expect(range(1)).toEqual(["2026-08-29", "2026-08-30"]);
    expect(range(13)).toEqual(["2026-12-08", "2026-12-09"]);
    expect(range(14)).toEqual(["2026-12-12", "2026-12-13"]);
    for (let r = 1; r <= 14; r++)
      for (const m of rounds.get(r) ?? []) expect(m.timeConfirmed).toBe(true);
  });

  it("Tenerife–Alavés of J10 is on 2026-12-16T19:00:00Z, the other 7 on 7–9/11", () => {
    const j10 = rounds.get(10) ?? [];
    const ta = j10.find((m) => m.externalId === TENERIFE_ALAVES);
    expect(ta?.kickoff).toBe("2026-12-16T19:00:00Z");
    const others = j10
      .filter((m) => m !== ta)
      .map((m) => toMadridDate(m.kickoff));
    expect(others).toHaveLength(7);
    for (const d of others)
      expect(d >= "2026-11-07" && d <= "2026-11-09").toBe(true);
  });

  it("J15+ come with timeConfirmed false at 00:00Z, the first after 16/12", () => {
    for (let r = 15; r <= 30; r++)
      for (const m of rounds.get(r) ?? []) {
        expect(m.timeConfirmed).toBe(false);
        expect(m.kickoff.endsWith("T00:00:00Z")).toBe(true);
      }
    expect(range(15)[0] > "2026-12-16").toBe(true);
  });
});

describe("SPEC-097 CA-2 active rounds and window over the capture", () => {
  const selectedIds = (now: string) =>
    selectXornadaMatches(CALENDAR, now).map((m) => m.externalId);

  it.each<[string, string, number[], boolean]>([
    ["T1", "2026-11-29T12:00:00Z", [13], false],
    ["T2", "2026-12-08T18:00:00Z", [13], false],
    ["T3", "2026-12-10T10:00:00Z", [13], false],
    ["T4", "2026-12-11T10:00:00Z", [14], false],
    ["T5", "2026-12-13T20:00:00Z", [14], false],
    ["T6", "2026-12-14T10:00:00Z", [14], false],
    ["T7", "2026-12-15T10:00:00Z", [15], true],
  ])("%s %s -> %o, Tenerife–Alavés in: %s", (_t, now, active, taIn) => {
    expect(findActiveRounds(CALENDAR, now)).toEqual(active);
    expect(findActiveRound(CALENDAR, now)).toBe(active[0]);
    const selected = selectXornadaMatches(CALENDAR, now);
    expect(selectedIds(now).includes(TENERIFE_ALAVES)).toBe(taIn);
    const ta = selected.find((m) => m.externalId === TENERIFE_ALAVES);
    if (taIn) expect(ta?.round).toBe(10);
    // The cores of the active rounds come out whole.
    for (const r of active)
      for (const m of CALENDAR.matches.filter((x) => x.round === r))
        expect(selected).toContain(m);
  });
});

describe("SPEC-097 CA-3 two rounds living together (inline)", () => {
  it("(i) X 5–6/12 and Y 7–8/12: 4/12 X; 7/12 X and Y; 8/12 Y", () => {
    const cal = calendarOf([
      match(1, "2026-12-05T16:00:00Z"),
      match(1, "2026-12-06T16:00:00Z"),
      match(2, "2026-12-07T19:00:00Z"),
      match(2, "2026-12-08T19:00:00Z"),
    ]);
    expect(findActiveRounds(cal, "2026-12-04T12:00:00Z")).toEqual([1]);
    expect(findActiveRounds(cal, "2026-12-07T12:00:00Z")).toEqual([1, 2]);
    expect(selectXornadaMatches(cal, "2026-12-07T12:00:00Z")).toHaveLength(4);
    expect(findActiveRounds(cal, "2026-12-08T12:00:00Z")).toEqual([2]);
  });

  it("(ii) X 5–6/12 and Y 9/12: 7/12 X; 8/12 Y; 10/12 Y; 11/12 Y (end of season)", () => {
    const cal = calendarOf([
      match(1, "2026-12-05T16:00:00Z"),
      match(1, "2026-12-06T16:00:00Z"),
      match(2, "2026-12-09T19:00:00Z"),
      match(2, "2026-12-09T20:00:00Z"),
    ]);
    expect(findActiveRounds(cal, "2026-12-07T12:00:00Z")).toEqual([1]);
    expect(findActiveRounds(cal, "2026-12-08T12:00:00Z")).toEqual([2]);
    expect(findActiveRounds(cal, "2026-12-10T12:00:00Z")).toEqual([2]);
    expect(findActiveRounds(cal, "2026-12-11T12:00:00Z")).toEqual([2]);
    expect(selectXornadaMatches(cal, "2026-12-11T12:00:00Z")).toHaveLength(2);
  });
});

// (a)..(e) of CA-4 for every hour of a range, against the oracle.
function checkProperty(
  cal: OfficialCalendarResponse,
  from: string,
  to: string,
) {
  const sp = spans(cal);
  let hours = 0;
  for (let t = Date.parse(from); t <= Date.parse(to); t += 3_600_000) {
    hours++;
    const now = new Date(t).toISOString();
    const hoy = dayOf(now);
    const active = findActiveRounds(cal, now);
    const selected = selectXornadaMatches(cal, now);
    // (a)
    expect(active.length, now).toBeGreaterThan(0);
    expect(selected.length, now).toBeGreaterThan(0);
    const of = active.map((r) => {
      const s = sp.get(r);
      if (s === undefined) throw new Error(`${now}: ${r} has no core`);
      return s;
    });
    // (b)
    for (const s of of) expect(s.b + 1 >= hoy, now).toBe(true);
    // (c)
    const inCourse = [...sp].filter(([, s]) => s.a <= hoy && hoy <= s.b + 1);
    if (inCourse.length > 0) {
      for (const [r] of inCourse) expect(active, now).toContain(r);
    } else {
      expect(active, now).toHaveLength(1);
      expect((sp.get(active[0] as number)?.a ?? 0) > hoy, now).toBe(true);
    }
    // (d)
    const w0 = Math.min(hoy, ...of.map((s) => s.a));
    const w1 = Math.max(hoy, ...of.map((s) => s.b));
    for (const m of selected) {
      const d = dayOf(m.kickoff);
      expect(d >= w0 && d <= w1, `${now} ${m.externalId}`).toBe(true);
    }
    // (e)
    for (const s of sp.values())
      for (const m of s.loose) {
        const d = dayOf(m.kickoff);
        expect(selected.includes(m), `${now} ${m.externalId}`).toBe(
          d >= w0 && d <= w1,
        );
      }
  }
  return hours;
}

describe("SPEC-097 CA-4 property, every hour 25/8–31/12 over the capture", () => {
  it("(a)..(e) hold", { timeout: 60_000 }, () => {
    const hours = checkProperty(
      CALENDAR,
      "2026-08-25T00:00:00Z",
      "2026-12-31T23:00:00Z",
    );
    expect(hours).toBe(129 * 24);
  });

  it("the capture has exactly one loose match: Tenerife–Alavés", () => {
    const loose = [...spans(CALENDAR).values()].flatMap((s) => s.loose);
    expect(loose.map((m) => m.externalId)).toEqual([TENERIFE_ALAVES]);
  });
});

describe("SPEC-097 CA-5 date and round precision", () => {
  const cal = calendarOf([
    // A round with no confirmed date: nominal 20/12.
    ...[0, 1, 2].map(() =>
      match(1, "2026-12-20T00:00:00Z", {
        timeConfirmed: false,
        dateConfirmed: false,
      }),
    ),
    // A round with no confirmed time: 27/12 at 00:00Z.
    ...[0, 1, 2].map(() =>
      match(2, "2026-12-27T00:00:00Z", { timeConfirmed: false }),
    ),
    // A mixed round: exact hours and 00:00Z; one 00:00Z moved a week later.
    match(3, "2027-01-09T16:00:00Z"),
    match(3, "2027-01-10T00:00:00Z", { timeConfirmed: false }),
    match(3, "2027-01-10T11:00:00Z"),
    match(3, "2027-01-17T00:00:00Z", { timeConfirmed: false }),
  ]);

  it("the day of a nominal 00:00Z kickoff is its nominal date in Madrid", () => {
    expect(findActiveRounds(cal, "2026-12-19T12:00:00Z")).toEqual([1]);
    expect(findActiveRounds(cal, "2026-12-20T22:30:00Z")).toEqual([1]);
    expect(findActiveRounds(cal, "2026-12-21T22:30:00Z")).toEqual([1]);
    expect(findActiveRounds(cal, "2026-12-22T00:30:00Z")).toEqual([2]);
    expect(findActiveRounds(cal, "2026-12-28T22:59:00Z")).toEqual([2]);
    expect(findActiveRounds(cal, "2026-12-29T00:00:00Z")).toEqual([3]);
  });

  it("in a mixed round each match uses its own day", () => {
    const on10 = selectXornadaMatches(cal, "2027-01-10T12:00:00Z");
    expect(on10.map((m) => m.kickoff)).toEqual([
      "2027-01-09T16:00:00Z",
      "2027-01-10T00:00:00Z",
      "2027-01-10T11:00:00Z",
    ]);
    // The moved one is loose: out of the window of its round's core.
    expect(
      selectXornadaMatches(cal, "2027-01-11T12:00:00Z").map((m) => m.kickoff),
    ).not.toContain("2027-01-17T00:00:00Z");
    // At the end of the season the window reaches today: it comes out.
    const on17 = selectXornadaMatches(cal, "2027-01-17T12:00:00Z");
    expect(findActiveRounds(cal, "2027-01-17T12:00:00Z")).toEqual([3]);
    expect(on17.map((m) => m.kickoff)).toContain("2027-01-17T00:00:00Z");
  });

  it("CA-2..CA-4 hold every hour over it", () => {
    checkProperty(cal, "2026-12-15T00:00:00Z", "2027-01-11T22:00:00Z");
  });
});

describe("SPEC-097 CA-6 the served xornada", () => {
  const LIGA_F = "liga-f";

  function explorerOf(rows: Record<string, Row[]> = {}) {
    const asked: string[] = [];
    const explorer: WomenExplorer = {
      calendar: async (competition, season) =>
        competition === LIGA_F
          ? CALENDAR
          : {
              competition,
              season,
              exportedAt: "2026-11-29T00:00:00Z",
              teams: [],
              ignoredRounds: {},
              matches: [],
            },
      dayMatches: async (date) => {
        asked.push(date);
        return {
          date,
          exportedAt: `${date}T00:00:00Z`,
          matches: rows[date] ?? [],
        };
      },
      // SPEC-098: Liga F reads the score feed; the same rows and the same log.
      scores: (date) => explorer.dayMatches(date),
    };
    return { explorer, asked };
  }

  it.each(["2026-11-29T12:00:00Z", "2026-12-14T10:00:00Z"])(
    "%s: no liga-f match on 16/12 and the board has no 2026-12-16",
    async (now) => {
      const { explorer, asked } = explorerOf();
      const matches = await fetchWomenXornadaMatches(now, "2026-27", explorer);
      const ligaF = matches.filter((m) => m.competitionId === LIGA_F);
      for (const m of ligaF)
        expect(toMadridDate(m.kickoff)).not.toBe("2026-12-16");
      expect(xornadaDays(matches, now).map((d) => d.date)).not.toContain(
        "2026-12-16",
      );
      // dayMatches only for the days of the selection, and today.
      const expected = new Set([
        now.slice(0, 10),
        ...selectXornadaMatches(CALENDAR, now).map((m) =>
          toMadridDate(m.kickoff),
        ),
      ]);
      expect(new Set(asked)).toEqual(expected);
    },
  );

  it("T1 serves the 8 of J13 and asks only today and the days of J13", async () => {
    const { explorer, asked } = explorerOf();
    const matches = await fetchWomenXornadaMatches(
      "2026-11-29T12:00:00Z",
      "2026-27",
      explorer,
    );
    expect(matches.map((m) => m.round)).toEqual(Array(8).fill(13));
    expect([...new Set(asked)].sort()).toEqual([
      "2026-11-29",
      "2026-12-08",
      "2026-12-09",
    ]);
  });

  it("T7: Tenerife–Alavés comes out scheduled, round 10", async () => {
    const { explorer } = explorerOf();
    const matches = await fetchWomenXornadaMatches(
      "2026-12-15T10:00:00Z",
      "2026-27",
      explorer,
    );
    const ta = matches.find((m) => m.matchId === TENERIFE_ALAVES);
    expect(ta?.status).toBe("scheduled");
    expect(ta?.round).toBe(10);
  });

  it("with a LIVE row on 16/12 at 19:30Z it comes out live", async () => {
    const now = "2026-12-16T19:30:00Z";
    const { explorer } = explorerOf({
      "2026-12-16": [
        {
          codActa: "tenerife-alaves",
          canonicalCompetitionId: LIGA_F,
          canonicalHomeTeamId: "costa-adeje-tenerife",
          canonicalAwayTeamId: "alaves-gloriosas",
          estado: "LIVE_PROVISIONAL",
          homeScore: 1,
          awayScore: 0,
          minute: 30,
          lastSeenAt: now,
        },
      ],
    });
    const matches = await fetchWomenXornadaMatches(now, "2026-27", explorer);
    const ta = matches.find((m) => m.matchId === TENERIFE_ALAVES);
    expect(ta?.status).toBe("live");
  });
});
