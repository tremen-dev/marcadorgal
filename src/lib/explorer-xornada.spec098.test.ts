import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicMatch } from "../model/public.ts";
import { rowAge } from "../xornada/freshness.ts";
import { squareGoals } from "../xornada/scorers.ts";
import {
  type DayMatchesResponse,
  getScores,
  type OfficialCalendarResponse,
  type ScoresResponse,
} from "./explorer-client.ts";
import {
  clientExplorer,
  FEED_STALE_MS,
  fetchWomenXornadaMatches,
  SCORE_FEED_COMPETITIONS,
  type WomenExplorer,
} from "./explorer-xornada.ts";

// SPEC-098: Liga F live and finished from the score feed of explorer
// (ADR-039). Injected WomenExplorer, no network; the clock is the nowIso of
// the call. The feed fixtures are real answers of the feed (ledger: command).

type Fixture = OfficialCalendarResponse["matches"][number];
type ScoreRow = ScoresResponse["matches"][number];
type Row = DayMatchesResponse["matches"][number];

const read = <T>(file: string): T =>
  JSON.parse(readFileSync(`src/lib/fixtures/${file}`, "utf8")) as T;
const CALENDAR = read<OfficialCalendarResponse>(
  "calendar-liga-f-2026-27-2026-11-29T0945Z.json",
);
const FEED: Record<string, ScoresResponse> = {
  "2026-11-21": read("scores-liga-f-2026-11-21.json"),
  "2026-11-22": read("scores-liga-f-2026-11-22.json"),
  "2026-11-23": read("scores-liga-f-2026-11-23.json"),
};

const MIN = 60_000;
const at = (instant: string, minutes: number) =>
  new Date(Date.parse(instant) + minutes * MIN)
    .toISOString()
    .replace(".000Z", "Z");

const empty = (date: string) => ({
  date,
  exportedAt: `${date}T00:00:00Z`,
  matches: [],
});

function explorerOf(opts: {
  ligaF: Fixture[];
  g1?: Fixture[];
  scores?: (date: string) => Promise<ScoresResponse>;
  days?: (date: string) => Promise<DayMatchesResponse>;
}): WomenExplorer {
  return {
    calendar: async (competition, season) => ({
      competition,
      season,
      exportedAt: "2026-11-01T00:00:00Z",
      teams: [],
      ignoredRounds: {},
      matches:
        competition === "liga-f"
          ? opts.ligaF
          : competition === "segunda-federacion-fem-g1"
            ? (opts.g1 ?? [])
            : [],
    }),
    dayMatches: opts.days ?? (async (date) => empty(date)),
    scores: opts.scores ?? (async (date) => empty(date)),
  };
}

const byId = (matches: PublicMatch[]) =>
  new Map(matches.map((m) => [m.matchId as string, m]));

const quiet = () => ({
  warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
  error: vi.spyOn(console, "error").mockImplementation(() => {}),
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// A J13 match of Liga F (8 dec) and a G1 match the same day.
const K = "2026-12-08T11:00:00Z";
const LIGA_F: Fixture = {
  externalId: "2026-27-liga-f-j13-athletic-femenino-alaves-gloriosas",
  round: 13,
  kickoff: K,
  home: "athletic-femenino",
  away: "alaves-gloriosas",
  timeConfirmed: true,
};
const G1: Fixture = {
  externalId: "2026-27-2fed-fem-j12-as-celtas-sardoma-cf",
  round: 12,
  kickoff: K,
  home: "as-celtas",
  away: "sardoma-cf",
  timeConfirmed: true,
};
const D = "2026-12-08";

const feedRow = (extra: Partial<ScoreRow> = {}): ScoreRow => ({
  canonicalCompetitionId: "liga-f",
  externalId: LIGA_F.externalId,
  round: 13,
  canonicalHomeTeamId: LIGA_F.home,
  canonicalAwayTeamId: LIGA_F.away,
  horaTexto: "12:00",
  estado: "LIVE_PROVISIONAL",
  homeScore: 1,
  awayScore: 0,
  lastSeenAt: at(K, 30),
  liveProvider: "marca",
  ...extra,
});

const feedOf =
  (rows: ScoreRow[]) =>
  async (date: string): Promise<ScoresResponse> => ({
    date,
    exportedAt: `${date}T12:00:00Z`,
    matches: date === D ? rows : [],
  });

const one = async (now: string, rows: ScoreRow[]) => {
  const [m, ...rest] = await fetchWomenXornadaMatches(
    now,
    "2026-27",
    explorerOf({ ligaF: [LIGA_F], scores: feedOf(rows) }),
  );
  expect(rest).toEqual([]);
  return m;
};

describe("SPEC-098 CA-1 client", () => {
  it("getScores asks /api/export/scores for the date with the Bearer", async () => {
    vi.stubEnv("RFEF_EXPLORER_URL", "https://explorer.test");
    vi.stubEnv("RFEF_EXPLORER_TOKEN", "t0k3n");
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(FEED["2026-11-22"]), { status: 200 }),
    );
    const body = await getScores(
      "2026-11-22",
      fetchMock as unknown as typeof fetch,
      { timeoutMs: 1000 },
    );
    expect(body).toEqual(FEED["2026-11-22"]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://explorer.test/api/export/scores?date=2026-11-22");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer t0k3n",
    );
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("an error of the feed rejects", async () => {
    vi.stubEnv("RFEF_EXPLORER_URL", "https://explorer.test");
    vi.stubEnv("RFEF_EXPLORER_TOKEN", "t0k3n");
    const fetchMock = vi.fn(async () => new Response("", { status: 503 }));
    await expect(
      getScores("2026-11-22", fetchMock as unknown as typeof fetch),
    ).rejects.toThrow("503");
  });

  it("clientExplorer has scores; only Liga F reads the feed", () => {
    expect(typeof clientExplorer(1000).scores).toBe("function");
    expect(SCORE_FEED_COMPETITIONS).toEqual(["liga-f"]);
  });

  it("the read of the feed is within the one deadline of SPEC-085 CA-3", async () => {
    const { error } = quiet();
    const started = Date.now();
    const matches = await fetchWomenXornadaMatches(
      at(K, 30),
      "2026-27",
      explorerOf({ ligaF: [LIGA_F], scores: () => new Promise(() => {}) }),
      { timeoutMs: 50 },
    );
    expect(matches).toEqual([]);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(error).toHaveBeenCalled();
  });
});

describe("SPEC-098 CA-2 Liga F pairs only against the feed", () => {
  const NOW = "2026-11-22T20:00:00Z";
  const J12 = (id: string) => `2026-27-liga-f-j12-${id}`;

  it("J12 at 2026-11-22T20:00Z: the 7 played finished with their score, Espanyol–Valencia scheduled", async () => {
    const days = vi.fn(
      async (date: string): Promise<DayMatchesResponse> => ({
        date,
        exportedAt: `${date}T20:00:00Z`,
        // A Liga F row of the day export: never read for Liga F.
        matches: [
          {
            canonicalCompetitionId: "liga-f",
            canonicalHomeTeamId: "espanyol-femenino",
            canonicalAwayTeamId: "valencia-femenino",
            estado: "FINISHED",
            homeScore: 9,
            awayScore: 9,
            lastSeenAt: "2026-11-22T19:00:00Z",
          } as Row,
        ],
      }),
    );
    const scores = vi.fn(async (date: string) =>
      // The 23rd as it was at NOW: nothing read yet.
      date === "2026-11-23" ? empty(date) : (FEED[date] ?? empty(date)),
    );
    const ids = byId(
      await fetchWomenXornadaMatches(
        NOW,
        "2026-27",
        explorerOf({ ligaF: CALENDAR.matches, scores, days }),
      ),
    );
    const score = (id: string) => {
      const m = ids.get(J12(id));
      return m
        ? `${m.status} ${m.score ? `${m.score.home}-${m.score.away}` : "-"}`
        : "absent";
    };
    expect({
      badalona: score("levante-badalona-depor-abanca"),
      eibar: score("eibar-femenino-atletico-madrid-femenino"),
      logrono: score("logrono-femenino-alaves-gloriosas"),
      granada: score("granada-femenino-real-madrid-femenino"),
      real: score("real-sociedad-femenino-sevilla-femenino"),
      tenerife: score("costa-adeje-tenerife-madrid-cff"),
      barca: score("barcelona-femenino-athletic-femenino"),
      espanyol: score("espanyol-femenino-valencia-femenino"),
    }).toEqual({
      badalona: "finished 2-1",
      eibar: "finished 1-3",
      logrono: "finished 3-1",
      granada: "finished 1-5",
      real: "finished 1-0",
      tenerife: "finished 0-3",
      barca: "finished 6-0",
      espanyol: "scheduled -",
    });
    expect(scores.mock.calls.map((c) => c[0]).sort()).toEqual([
      "2026-11-21",
      "2026-11-22",
      "2026-11-23",
    ]);
    // The day export is only asked for today (unchanged), never for Liga F.
    expect(days.mock.calls.map((c) => c[0])).toEqual(["2026-11-22"]);
  });

  it("segunda-federacion-fem-g1 still pairs against the day export, never the feed", async () => {
    const g1Row = {
      canonicalCompetitionId: "segunda-federacion-fem-g1",
      canonicalHomeTeamId: G1.home,
      canonicalAwayTeamId: G1.away,
      estado: "FINISHED",
      homeScore: 2,
      awayScore: 2,
      lastSeenAt: at(K, 110),
    } as const;
    const ids = byId(
      await fetchWomenXornadaMatches(
        at(K, 200),
        "2026-27",
        explorerOf({
          ligaF: [],
          g1: [G1],
          days: async (date) => ({
            date,
            exportedAt: "x",
            matches: date === D ? [g1Row] : [],
          }),
          scores: async (date) => ({
            date,
            exportedAt: "x",
            matches: [{ ...g1Row, homeScore: 7, awayScore: 7 }],
          }),
        }),
      ),
    );
    expect(ids.get(G1.externalId)).toMatchObject({
      status: "finished",
      score: { home: 2, away: 2 },
    });
  });
});

describe("SPEC-098 CA-3 live", () => {
  it("LIVE_PROVISIONAL 1-0 at K+30: live 1-0 with its minute", async () => {
    const m = await one(at(K, 30), [feedRow({ minute: 30 })]);
    expect(m).toMatchObject({
      status: "live",
      score: { home: 1, away: 0 },
      minute: 30,
      halfTime: false,
      qualifier: "confirmado",
      observedAt: at(K, 30),
      version: 1,
    });
  });

  it("with halfTime: live at half-time", async () => {
    const m = await one(at(K, 50), [
      feedRow({ halfTime: true, minute: 45, lastSeenAt: at(K, 49) }),
    ]);
    expect(m).toMatchObject({ status: "live", halfTime: true });
  });

  it("without minute: live without minute, the row still comes out", async () => {
    const m = await one(at(K, 30), [feedRow()]);
    expect(m).toMatchObject({ status: "live", minute: null, halfTime: false });
  });

  it("the window of explorerRowState holds (130 without minute, 140 with)", async () => {
    expect(
      await one(at(K, 131), [feedRow({ lastSeenAt: at(K, 130) })]),
    ).toBeUndefined();
    expect(
      (await one(at(K, 140), [feedRow({ lastSeenAt: at(K, 139), minute: 95 })]))
        ?.status,
    ).toBe("live");
  });
});

describe("SPEC-098 CA-4 a played row, also past K+10", () => {
  it.each<[string, Partial<ScoreRow>, string]>([
    ["FINISHED", { estado: "FINISHED", lastSeenAt: at(K, 115) }, "finished"],
    [
      "POSTPONED",
      { estado: "POSTPONED", homeScore: null, awayScore: null },
      "postponed",
    ],
    ["SUSPENDED", { estado: "SUSPENDED", lastSeenAt: at(K, 60) }, "suspended"],
  ])("%s at K+200: the state of the row", async (_, extra, status) => {
    expect((await one(at(K, 200), [feedRow(extra)]))?.status).toBe(status);
  });

  it("no row or a SCHEDULED one: scheduled until K+10, then not out", async () => {
    const sched = feedRow({
      estado: "SCHEDULED",
      homeScore: null,
      awayScore: null,
    });
    expect((await one(at(K, 9), []))?.status).toBe("scheduled");
    expect((await one(at(K, 9), [sched]))?.status).toBe("scheduled");
    expect(await one(at(K, 11), [])).toBeUndefined();
    expect(await one(at(K, 11), [sched])).toBeUndefined();
  });
});

describe("SPEC-098 CA-5 a failure of the feed (D-9)", () => {
  const liveG1 = {
    canonicalCompetitionId: "segunda-federacion-fem-g1",
    canonicalHomeTeamId: G1.home,
    canonicalAwayTeamId: G1.away,
    estado: "FINISHED" as const,
    homeScore: 1,
    awayScore: 0,
    lastSeenAt: at(K, 115),
  };
  const run = async (now: string, scores: WomenExplorer["scores"]) =>
    byId(
      await fetchWomenXornadaMatches(
        now,
        "2026-27",
        explorerOf({
          ligaF: [LIGA_F],
          g1: [G1],
          scores,
          days: async (date) => ({
            date,
            exportedAt: "x",
            // The day export says the Liga F match is finished: never read.
            matches:
              date === D
                ? [
                    liveG1,
                    {
                      ...liveG1,
                      canonicalCompetitionId: "liga-f",
                      canonicalHomeTeamId: LIGA_F.home,
                      canonicalAwayTeamId: LIGA_F.away,
                    },
                  ]
                : [],
          }),
        }),
      ),
    );

  it.each<[string, WomenExplorer["scores"]]>([
    [
      "rejects",
      async () => {
        throw new Error("explorer down");
      },
    ],
    [
      "answers without matches",
      async (date) => ({ date }) as unknown as ScoresResponse,
    ],
  ])("scores(D) %s", async (_, scores) => {
    const { error } = quiet();
    const before = (await run(at(K, -60), scores)).get(LIGA_F.externalId);
    expect(before).toMatchObject({
      status: "scheduled",
      qualifier: "confirmado",
      version: 0,
    });
    const after = await run(at(K, 200), scores);
    expect(after.get(LIGA_F.externalId)).toMatchObject({
      status: "scheduled",
      qualifier: "sen_sinal",
      observedAt: null,
    });
    // G1 does not change.
    expect(after.get(G1.externalId)).toMatchObject({ status: "finished" });
    // 23:59 Madrid of the 8th is still the day; 00:00 of the 9th is not.
    expect(
      (await run("2026-12-08T22:59:00Z", scores)).get(LIGA_F.externalId)
        ?.qualifier,
    ).toBe("sen_sinal");
    expect(
      (await run("2026-12-08T23:00:00Z", scores)).has(LIGA_F.externalId),
    ).toBe(false);
    const errors = error.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(errors).toContain(D);
  });
});

describe("SPEC-098 CA-6 freshness", () => {
  it("a live row seen 6 min before now: sen_sinal and rowAge says its age without minute", async () => {
    const now = at(K, 36);
    const m = await one(now, [feedRow()]);
    expect(m).toMatchObject({
      status: "live",
      qualifier: "sen_sinal",
      minute: null,
    });
    expect(rowAge(m as PublicMatch, Date.parse(now))).toBe(6);
  });

  it("under 6 min: confirmado", async () => {
    const now = new Date(
      Date.parse(at(K, 30)) + FEED_STALE_MS - 1000,
    ).toISOString();
    expect((await one(now, [feedRow()]))?.qualifier).toBe("confirmado");
    expect(FEED_STALE_MS).toBe(6 * MIN);
  });

  it("finished is never marked", async () => {
    const m = await one(at(K, 600), [
      feedRow({ estado: "FINISHED", lastSeenAt: at(K, 115) }),
    ]);
    expect(m).toMatchObject({ status: "finished", qualifier: "confirmado" });
  });
});

describe("SPEC-098 CA-7 goals of the feed", () => {
  it("Barcelona 6-0 Athletic: sanitized and squared, the own goal of Gurtubay at home", async () => {
    const ids = byId(
      await fetchWomenXornadaMatches(
        "2026-11-22T20:00:00Z",
        "2026-27",
        explorerOf({
          ligaF: CALENDAR.matches,
          scores: async (date) => FEED[date] ?? empty(date),
        }),
      ),
    );
    const barca = ids.get(
      "2026-27-liga-f-j12-barcelona-femenino-athletic-femenino",
    );
    expect(barca?.status).toBe("finished");
    expect(barca?.goals).toHaveLength(6);
    expect(barca?.goals).toContainEqual({
      team: "home",
      player: "Elene Gurtubay",
      minute: 46,
      ownGoal: true,
    });
    const squared = squareGoals(barca?.goals, barca?.score ?? null);
    expect(squared.home).toHaveLength(6);
    expect(squared.home.every((l) => l.kind === "scorer")).toBe(true);
    expect(squared.away).toEqual([]);
  });

  it("goals go through sanitizeGoals; without goals, the bars of SPEC-095", async () => {
    const withBad = await one(at(K, 30), [
      feedRow({
        goals: [
          { team: "home", player: "Goleador Local", minute: 10 },
          { team: "home", player: "Nerea", minute: 12 },
        ],
      }),
    ]);
    expect(withBad?.goals).toEqual([
      { team: "home", player: "Nerea", minute: 12 },
    ]);
    const none = await one(at(K, 30), [feedRow()]);
    expect(none).not.toHaveProperty("goals");
    expect(squareGoals(none?.goals, none?.score ?? null).home).toEqual([
      { kind: "unknown" },
    ]);
  });
});
