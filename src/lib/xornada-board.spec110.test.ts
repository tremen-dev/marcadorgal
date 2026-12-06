import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inHomeSelection, inRounds, summarizeRounds } from "../board/rounds.ts";
import type { XornadaReader } from "../board/week-read.ts";
import type {
  CompetitionId,
  Instant,
  MatchId,
  PublicMatch,
} from "../model/index.ts";
import type {
  DayMatchesResponse,
  OfficialCalendarResponse,
} from "./explorer-client.ts";
import * as client from "./explorer-client.ts";
import {
  EXPLORER_ENRICHMENT_TIMEOUT_MS,
  EXPLORER_LATE_FILL_MS,
  enrichMatchesWithGoals,
  LastGoodDays,
} from "./explorer-enrichment.ts";
import {
  type BoardExplorer,
  readXornadaBoard,
  renderExplorer,
} from "./xornada-board.ts";

// SPEC-110 CA-3/CA-4: the read of the board with a last good answer and a
// late fill out of the render. Doubles only, virtual time.

const NOW = "2026-11-08T12:00:00.000Z" as Instant;
const DATE = "2026-11-08";

const MEN: PublicMatch = {
  matchId: "primera-division-2026-27-j12-valencia-real-madrid" as MatchId,
  competitionId: "primera-division" as CompetitionId,
  competitionName: "Primeira División",
  tier: 1,
  round: 12,
  kickoff: "2026-11-08T11:00:00.000Z" as Instant,
  home: { name: "Valencia CF", shortName: "Valencia" },
  away: { name: "Real Madrid CF", shortName: "Real Madrid" },
  status: "live",
  halfTime: false,
  score: { home: 0, away: 1 },
  minute: 50,
  addedMinute: null,
  qualifier: "confirmado",
  version: 1,
  observedAt: "2026-11-08T11:50:00.000Z" as Instant,
  decidedAt: "2026-11-08T11:50:00.000Z" as Instant,
  homeScoredAt: null,
  awayScoredAt: "2026-11-08T11:30:00.000Z" as Instant,
} as PublicMatch;

const MBAPPE = [{ team: "away", player: "Mbappé", minute: 30 }];

// 2ª Fed. Fem. G1 reads the day export (not the score feed of Liga F).
const WOMEN_COMPETITION = "segunda-federacion-fem-g1";
const WOMEN_ID = `${WOMEN_COMPETITION}-2026-27-j10-depor-abanca-b-friol`;
const CALENDAR: OfficialCalendarResponse = {
  competition: WOMEN_COMPETITION,
  season: "2026-27",
  exportedAt: "2026-11-07T00:00:00Z",
  teams: [],
  ignoredRounds: {},
  matches: [
    {
      externalId: WOMEN_ID,
      round: 10,
      kickoff: "2026-11-08T11:00:00Z",
      home: "depor-abanca-b",
      away: "friol",
      timeConfirmed: true,
    },
  ],
};

const DAY: DayMatchesResponse = {
  date: DATE,
  exportedAt: "2026-11-08T11:55:00Z",
  matches: [
    {
      canonicalCompetitionId: "primera-division",
      canonicalHomeTeamId: "valencia",
      canonicalAwayTeamId: "real-madrid",
      estado: "LIVE_PROVISIONAL",
      goals: [{ team: "away", player: "Mbappé", minute: 30 }],
    },
    {
      codActa: "f-1",
      canonicalCompetitionId: WOMEN_COMPETITION,
      canonicalHomeTeamId: "depor-abanca-b",
      canonicalAwayTeamId: "friol",
      estado: "LIVE_PROVISIONAL",
      homeScore: 1,
      awayScore: 0,
      minute: 40,
      lastSeenAt: "2026-11-08T11:40:00Z",
      goals: [{ team: "home", player: "Iria", minute: 12 }],
    },
  ],
};

// SPEC-113: the summary of the one round of the match, then its row.
const reader = (men: PublicMatch = MEN): XornadaReader => ({
  rounds: async (season) => summarizeRounds([{ ...men, season }]),
  homeMatches: async (selection) =>
    inHomeSelection({ ...men, season: selection.season }, selection)
      ? [men]
      : [],
  roundMatches: async (_, rounds) => (inRounds(men, rounds) ? [men] : []),
});

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
const down = () => Promise.reject(new Error("explorer down"));

function explorer(dayMatches: BoardExplorer["dayMatches"]): BoardExplorer {
  return {
    dayMatches,
    scores: down,
    calendar: async (competition) =>
      competition === CALENDAR.competition
        ? CALENDAR
        : { ...CALENDAR, competition, matches: [] },
  };
}

function track<T>(work: Promise<T>) {
  const state: { done: boolean; value?: T } = { done: false };
  void work.then((value) => {
    state.done = true;
    state.value = value;
  });
  return state;
}

let info: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  info = vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("SPEC-110 CA-3 the late answer is not thrown away", () => {
  it("H-2: EXPLORER_LATE_FILL_MS is 8000", () => {
    expect(EXPLORER_LATE_FILL_MS).toBe(8000);
  });

  it("an answer at 2.5 s: the read resolves by 2.2 s without goals; it becomes the last good out of the render; a second read with explorer down has the goals", async () => {
    const lastGood = new LastGoodDays();
    const tasks: Promise<unknown>[] = [];
    const after = (task: Promise<unknown>) => {
      tasks.push(task);
    };
    const first = track(
      readXornadaBoard(
        {
          reader: reader(),
          explorer: explorer(async (date) => {
            await sleep(2500);
            return { ...DAY, date };
          }),
          now: NOW,
          aliases: null,
          lastGood,
          after,
        },
        "gl",
      ),
    );
    await vi.advanceTimersByTimeAsync(EXPLORER_ENRICHMENT_TIMEOUT_MS + 200);
    expect(first.done).toBe(true);
    expect(first.value?.matches[0]?.goals).toBeUndefined();
    // The wait goes to after(), never into the render.
    expect(tasks).toHaveLength(1);
    expect(info).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(300);
    await Promise.all(tasks);
    expect(info.mock.calls.map((c: unknown[]) => c.join(" "))).toEqual([
      `[explorer-enrichment] fecha=${DATE} tardia=ok ms=2500`,
    ]);

    const second = track(
      readXornadaBoard(
        {
          reader: reader(),
          explorer: explorer(down),
          now: NOW,
          aliases: null,
          lastGood,
          after,
        },
        "gl",
      ),
    );
    await vi.advanceTimersByTimeAsync(EXPLORER_ENRICHMENT_TIMEOUT_MS);
    expect(second.done).toBe(true);
    expect(second.value?.matches[0]?.goals).toEqual(MBAPPE);
  });

  it("an answer past EXPLORER_LATE_FILL_MS is not kept", async () => {
    const lastGood = new LastGoodDays();
    const tasks: Promise<unknown>[] = [];
    const first = readXornadaBoard(
      {
        reader: reader(),
        explorer: explorer(async (date) => {
          await sleep(EXPLORER_LATE_FILL_MS + 1000);
          return { ...DAY, date };
        }),
        now: NOW,
        aliases: null,
        lastGood,
        after: (t) => {
          tasks.push(t);
        },
      },
      "gl",
    );
    await vi.advanceTimersByTimeAsync(EXPLORER_LATE_FILL_MS + 2000);
    await first;
    await Promise.all(tasks);
    expect(tasks).toHaveLength(1);
    expect(info).not.toHaveBeenCalled();
    expect(lastGood.get(DATE)).toBeUndefined();
  });

  it("an error is not waited for: nothing goes to after()", async () => {
    const tasks: Promise<unknown>[] = [];
    const read = readXornadaBoard(
      {
        reader: reader(),
        explorer: explorer(down),
        now: NOW,
        aliases: null,
        lastGood: new LastGoodDays(),
        after: (t) => {
          tasks.push(t);
        },
      },
      "gl",
    );
    await vi.advanceTimersByTimeAsync(EXPLORER_ENRICHMENT_TIMEOUT_MS);
    await read;
    expect(tasks).toEqual([]);
  });

  it("the explorer of the render does not abort the day export before EXPLORER_LATE_FILL_MS", async () => {
    const day = vi.spyOn(client, "getDayMatches").mockResolvedValue(DAY);
    await renderExplorer().dayMatches(DATE);
    expect(day).toHaveBeenCalledWith(DATE, undefined, {
      timeoutMs: EXPLORER_LATE_FILL_MS,
    });
  });
});

describe("SPEC-110 CA-3 /, /es and /api/board keep the last good and wait in after()", () => {
  const root = new URL("../../", import.meta.url);
  it.each(["src/app/xornada-home.tsx", "src/app/api/board/route.ts"])(
    "%s passes renderLastGood and after of next/server",
    (file) => {
      const src = readFileSync(new URL(file, root), "utf8");
      expect(src).toMatch(/import \{ after \} from "next\/server";/);
      expect(src).toMatch(/lastGood: renderLastGood,/);
      expect(src).toMatch(/^ +after,\s*$/m);
    },
  );
});

describe("SPEC-110 CA-4 only the scorers of the men", () => {
  it("explorer down after a good read: the men keep their scorers, the women do not come out (D-9, ADR-039)", async () => {
    const lastGood = new LastGoodDays();
    const good = await readXornadaBoard(
      {
        reader: reader(),
        explorer: explorer(async (date) => ({ ...DAY, date })),
        now: NOW,
        aliases: null,
        lastGood,
      },
      "gl",
    );
    expect(good?.matches.map((m) => m.matchId)).toEqual([
      MEN.matchId,
      WOMEN_ID,
    ]);

    const read = readXornadaBoard(
      {
        reader: reader(),
        explorer: explorer(down),
        now: NOW,
        aliases: null,
        lastGood,
      },
      "gl",
    );
    await vi.advanceTimersByTimeAsync(EXPLORER_ENRICHMENT_TIMEOUT_MS);
    const out = await read;
    expect(out?.matches.map((m) => m.matchId)).toEqual([MEN.matchId]);
    expect(out?.matches[0]?.goals).toEqual(MBAPPE);
  });

  it.each([
    ["answers", async (date: string) => ({ ...DAY, date })],
    ["fails", down],
    [
      "answers late",
      async (date: string) => {
        await sleep(2500);
        return { ...DAY, date };
      },
    ],
  ])(
    "explorer %s: one request per date and read (SPEC-085 CA-5)",
    async (_name, answer) => {
      const lastGood = new LastGoodDays();
      lastGood.set(DATE, DAY.matches);
      const calls = vi.fn(answer);
      const read = readXornadaBoard(
        {
          reader: reader(),
          explorer: explorer(calls),
          now: NOW,
          aliases: null,
          lastGood,
          after: () => {},
        },
        "gl",
      );
      await vi.advanceTimersByTimeAsync(EXPLORER_LATE_FILL_MS);
      await read;
      expect(calls.mock.calls).toEqual([[DATE]]);
    },
  );

  it("a row that already has goals of match_goals does not ask explorer, even with a last good (SPEC-094 CA-5)", async () => {
    const lastGood = new LastGoodDays();
    lastGood.set(DATE, DAY.matches);
    const own = [{ team: "away" as const, player: "Vinícius", minute: 30 }];
    const calls = vi.fn(async (date: string) => ({ ...DAY, date }));
    const out = await enrichMatchesWithGoals(
      [{ ...MEN, goals: own } as PublicMatch],
      calls,
      null,
      { lastGood },
    );
    expect(calls).not.toHaveBeenCalled();
    expect(out[0]?.goals).toEqual(own);
  });
});
