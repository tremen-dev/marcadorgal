import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CompetitionId,
  Instant,
  MatchId,
  PublicMatch,
} from "../model/index.ts";
import type { DayMatchesResponse } from "./explorer-client.ts";
import {
  EXPLORER_ENRICHMENT_TIMEOUT_MS,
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
  ])("error (%s) without a last good: one line, motivo=error, respaldo=ninguno", async (_name, fetcher) => {
    await read(fetcher);
    expect(lines()).toEqual([
      `[explorer-enrichment] fecha=${DATE} motivo=error ms=0 respaldo=ninguno`,
    ]);
  });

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
