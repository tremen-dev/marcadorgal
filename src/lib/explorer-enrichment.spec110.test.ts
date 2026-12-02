import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rfefAliasesOrNull } from "../ingest/aliases.ts";
import type {
  AliasFile,
  CompetitionId,
  Instant,
  MatchId,
  PublicMatch,
} from "../model/index.ts";
import { squareGoals } from "../xornada/scorers.ts";
import type { DayMatchesResponse } from "./explorer-client.ts";
import {
  EXPLORER_ENRICHMENT_TIMEOUT_MS,
  EXPLORER_LAST_GOOD_DATES,
  enrichMatchesWithGoals,
  LastGoodDays,
} from "./explorer-enrichment.ts";

// SPEC-110: the scorers of explorer survive a late answer. Vitest without
// network: the export is a double, the time is virtual.

const DATE = "2026-11-08";

const MATCH: PublicMatch = {
  matchId: "primera-division-2026-27-j12-valencia-real-madrid" as MatchId,
  competitionId: "primera-division" as CompetitionId,
  competitionName: "Primeira División",
  tier: 1,
  round: 12,
  kickoff: "2026-11-08T11:00:00.000Z" as Instant,
  home: { name: "Valencia CF", shortName: "Valencia" },
  away: { name: "Real Madrid CF", shortName: "Real Madrid" },
  status: "finished",
  score: { home: 0, away: 1 },
  qualifier: "confirmado",
  version: 1,
  observedAt: "2026-11-08T13:00:00.000Z" as Instant,
  decidedAt: "2026-11-08T13:00:00.000Z" as Instant,
  homeScoredAt: null,
  awayScoredAt: null,
} as PublicMatch;

const OTHER_DAY: PublicMatch = {
  ...MATCH,
  matchId: "primera-division-2026-27-j13-real-madrid-valencia" as MatchId,
  round: 13,
  kickoff: "2026-11-15T11:00:00.000Z" as Instant,
  home: MATCH.away,
  away: MATCH.home,
} as PublicMatch;

const day = (date: string): DayMatchesResponse => ({
  date,
  exportedAt: `${date}T13:00:00Z`,
  matches: [
    {
      canonicalCompetitionId: "primera-division",
      canonicalHomeTeamId: "valencia",
      canonicalAwayTeamId: "real-madrid",
      estado: "FINISHED",
      goals: [{ team: "away", player: "Mbappé", minute: 30 }],
    },
  ],
});

const never = <T>() => new Promise<T>(() => {});

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const lines = () => warn.mock.calls.map((c: unknown[]) => c.join(" "));

// One read, with the virtual clock advanced until it resolves.
async function read(
  fetcher: (date: string) => Promise<DayMatchesResponse>,
  lastGood?: LastGoodDays,
  matches: PublicMatch[] = [MATCH],
): Promise<PublicMatch[]> {
  const out = enrichMatchesWithGoals(matches, fetcher, null, { lastGood });
  await vi.advanceTimersByTimeAsync(EXPLORER_ENRICHMENT_TIMEOUT_MS);
  return out;
}

describe("SPEC-110 CA-1 the failure leaves a trace", () => {
  it("timeout without a last good: one line, motivo=timeout, respaldo=ninguno", async () => {
    await read(never);
    expect(lines()).toEqual([
      `[explorer-enrichment] fecha=${DATE} motivo=timeout ms=2000 respaldo=ninguno`,
    ]);
  });

  it.each([
    ["network", () => Promise.reject(new TypeError("fetch failed"))],
    [
      "HTTP",
      () => Promise.reject(new Error("[explorer] Error 503 en /api/export")),
    ],
    [
      "invalid body",
      () => Promise.resolve({ date: DATE } as unknown as DayMatchesResponse),
    ],
  ])(
    "error (%s) without a last good: one line, motivo=error, respaldo=ninguno",
    async (_name, fetcher) => {
      await read(fetcher);
      expect(lines()).toEqual([
        `[explorer-enrichment] fecha=${DATE} motivo=error ms=0 respaldo=ninguno`,
      ]);
    },
  );

  it("timeout with a last good: respaldo=ultima-buena", async () => {
    const lastGood = new LastGoodDays();
    await read(async (date) => day(date), lastGood);
    expect(lines()).toEqual([]);
    await read(never, lastGood);
    expect(lines()).toEqual([
      `[explorer-enrichment] fecha=${DATE} motivo=timeout ms=2000 respaldo=ultima-buena`,
    ]);
  });

  it("error with a last good: respaldo=ultima-buena", async () => {
    const lastGood = new LastGoodDays();
    await read(async (date) => day(date), lastGood);
    await read(() => Promise.reject(new Error("down")), lastGood);
    expect(lines()).toEqual([
      `[explorer-enrichment] fecha=${DATE} motivo=error ms=0 respaldo=ultima-buena`,
    ]);
  });

  it("the query ends well: nothing is written", async () => {
    const out = await read(async (date) => day(date), new LastGoodDays());
    expect(out[0]?.goals).toEqual([
      { team: "away", player: "Mbappé", minute: 30 },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("exactly one line per failed date, none for the one that answers", async () => {
    await read(
      (date) => (date === DATE ? never() : Promise.resolve(day(date))),
      undefined,
      [MATCH, OTHER_DAY],
    );
    expect(lines()).toEqual([
      `[explorer-enrichment] fecha=${DATE} motivo=timeout ms=2000 respaldo=ninguno`,
    ]);
  });
});

// The real export of 2026-11-30 (fixtures/README.md): the last raw of the
// bucket for that date, whose four goals are the rows of explorer.match_goals
// for acta:70695079.
const root = new URL("../../", import.meta.url);
const NOV30: DayMatchesResponse = JSON.parse(
  readFileSync(
    new URL("src/lib/fixtures/export-2026-11-30-2026-11-30T2156Z.json", root),
    "utf8",
  ),
);
const ALIASES = rfefAliasesOrNull("2026-27") as AliasFile;

const OVIEDO: PublicMatch = {
  ...MATCH,
  matchId: "segunda-division-2026-27-j16-oviedo-celta-fortuna" as MatchId,
  competitionId: "segunda-division" as CompetitionId,
  competitionName: "Segunda División",
  tier: 2,
  round: 16,
  kickoff: "2026-11-30T19:30:00.000Z" as Instant,
  home: { name: "Real Oviedo", shortName: "Oviedo" },
  away: { name: "Celta Fortuna", shortName: "Celta Fortuna" },
  status: "finished",
  score: { home: 2, away: 2 },
} as PublicMatch;

async function readOviedo(
  fetcher: (date: string) => Promise<DayMatchesResponse>,
  lastGood: LastGoodDays,
): Promise<PublicMatch | undefined> {
  const out = enrichMatchesWithGoals([OVIEDO], fetcher, ALIASES, {
    lastGood,
  });
  await vi.advanceTimersByTimeAsync(EXPLORER_ENRICHMENT_TIMEOUT_MS);
  return (await out)[0];
}

const OVIEDO_GOALS = [
  { team: "home", player: "Alexandru Mihai Isfan", minute: 22 },
  { team: "home", player: "Alexandru Mihai Isfan", minute: 67 },
  { team: "away", player: "Alvaro Marin Sesma", minute: 75, penalty: true },
  { team: "away", player: "Alexis Olmedo", minute: 89 },
];

describe("SPEC-110 CA-2 a timeout does not erase scorers that exist", () => {
  it("the fixture is the real export of 2026-11-30 with the four goals of acta:70695079", () => {
    expect(NOV30.date).toBe("2026-11-30");
    const row = NOV30.matches.find((m) => m.equipoLocal === "Real Oviedo");
    expect(row?.estado).toBe("FINISHED");
    expect(row?.goals).toEqual(OVIEDO_GOALS);
  });

  it("a good read, then a date that does not answer: Oviedo 2–2 Celta Fortuna keeps its four scorers", async () => {
    const lastGood = new LastGoodDays();
    await readOviedo(async () => NOV30, lastGood);
    const m = await readOviedo(never, lastGood);
    expect(m?.goals).toEqual(OVIEDO_GOALS);
    const squared = squareGoals(m?.goals, m?.score ?? null);
    expect([...squared.home, ...squared.away]).toHaveLength(4);
    expect(
      [...squared.home, ...squared.away].some((l) => l.kind === "unknown"),
    ).toBe(false);
  });

  it("without a good read before: no goals, the bars of SPEC-095", async () => {
    const m = await readOviedo(never, new LastGoodDays());
    expect(m?.goals).toBeUndefined();
    const squared = squareGoals(m?.goals, m?.score ?? null);
    expect([...squared.home, ...squared.away].map((l) => l.kind)).toEqual([
      "unknown",
      "unknown",
      "unknown",
      "unknown",
    ]);
  });

  it("each good answer replaces the one before; a failure is never kept", async () => {
    const lastGood = new LastGoodDays();
    await readOviedo(async () => NOV30, lastGood);
    const fewer: DayMatchesResponse = {
      ...NOV30,
      matches: NOV30.matches.map((r) =>
        r.equipoLocal === "Real Oviedo"
          ? { ...r, goals: r.goals?.slice(0, 1) }
          : r,
      ),
    };
    await readOviedo(async () => fewer, lastGood);
    await readOviedo(
      async () => ({ date: "2026-11-30" }) as unknown as DayMatchesResponse,
      lastGood,
    );
    await readOviedo(() => Promise.reject(new Error("down")), lastGood);
    const m = await readOviedo(never, lastGood);
    expect(m?.goals).toEqual(OVIEDO_GOALS.slice(0, 1));
  });

  it("H-2: at most EXPLORER_LAST_GOOD_DATES (8) dates; full, the one unused longest leaves", () => {
    expect(EXPLORER_LAST_GOOD_DATES).toBe(8);
    const lastGood = new LastGoodDays();
    const dates = Array.from(
      { length: 8 },
      (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`,
    );
    for (const d of dates) lastGood.set(d, []);
    // 2026-11-01 is used again: 2026-11-02 is now the one unused longest.
    expect(lastGood.get("2026-11-01")).toEqual([]);
    lastGood.set("2026-11-09", []);
    expect(lastGood.dates()).toHaveLength(8);
    expect(lastGood.get("2026-11-02")).toBeUndefined();
    expect(lastGood.get("2026-11-01")).toEqual([]);
    expect(lastGood.get("2026-11-09")).toEqual([]);
  });
});
