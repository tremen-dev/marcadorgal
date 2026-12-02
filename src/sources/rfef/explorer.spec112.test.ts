import { readdirSync, readFileSync } from "node:fs";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import {
  AliasFile,
  type Instant,
  ParseResult,
  type RawCapture,
} from "../../model/index.ts";
import {
  createRfefExplorer,
  type DeclaredFixture,
  type ExplorerMatch,
} from "./explorer.ts";

// SPEC-112: two rows of the same match in one export give one observation,
// the good one. Real Sociedad–Real Madrid (Primera J23, 2026-12-02): the acta
// row (A, espn, 0-4 with minute) and the composed row (B, rfef, 0-0 without
// minute, seen later). No network, no clock: every instant is a row's.

const root = new URL("../../../", import.meta.url);
const readText = (rel: string): string =>
  readFileSync(new URL(rel, root), "utf8");
const readJson = (rel: string): unknown => JSON.parse(readText(rel));

const FROZEN = "src/sources/rfef/fixtures";
const EXPORT_DIR = `${FROZEN}/export`;
const FIXTURE = "export-2026-12-02-real-sociedad-real-madrid-duplicada.json";
const aliases = AliasFile.parse(readJson(`${FROZEN}/alias-2026-27-rfef.json`));

// The calendar of the case, declared inline (SPEC-078).
const MATCH_ID = "primera-division-2026-27-j23-real-sociedad-real-madrid";
const KICKOFF = "2026-12-02T18:00:00Z";
const inline: DeclaredFixture[] = [
  {
    id: MATCH_ID,
    competitionId: "primera-division",
    round: 23,
    kickoff: KICKOFF,
    homeTeamId: "real-sociedad",
    awayTeamId: "real-madrid",
  } as DeclaredFixture,
];

const BASE_URL = "https://explorer.test";
const NOW = "2026-12-02T19:45:10Z" as Instant;
const adapterWith = (calendar: readonly DeclaredFixture[]) =>
  createRfefExplorer({ aliases, calendar, baseUrl: BASE_URL, token: "t" });
const adapter = adapterWith(inline);

const capture = (bodies: string[]): RawCapture =>
  ({
    sourceId: "rfef",
    capturedAt: NOW,
    requests: bodies.map((body) => ({
      url: `${BASE_URL}/api/export/matches?date=2026-12-02`,
      method: "GET",
      status: 200,
      contentType: "application/json; charset=utf-8",
      body,
    })),
  }) as RawCapture;

const BODY = readText(`${EXPORT_DIR}/${FIXTURE}`);
const [A, B] = (JSON.parse(BODY) as { matches: ExplorerMatch[] }).matches;
const exportOf = (matches: unknown[]): string =>
  JSON.stringify({ exportedAt: NOW, date: "2026-12-02", matches });
const parseRows = (rows: unknown[], on = adapter) =>
  ParseResult.parse(on.parse(capture([exportOf(rows)])));

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});
const warnings = (): string[] => warn.mock.calls.map((c) => String(c[0]));

describe("SPEC-112 the fixture", () => {
  it("has two rows of codGrupo 33836085, J23, 2026-12-02, codActa null, as served", () => {
    const body = JSON.parse(BODY) as { date: string; matches: ExplorerMatch[] };
    expect(body.date).toBe("2026-12-02");
    expect(body.matches).toHaveLength(2);
    for (const r of body.matches) {
      expect(r.codGrupo).toBe("33836085");
      expect(r.jornada).toBe("23");
      expect(r.fechaIso).toBe("2026-12-02");
      expect(r.equipoLocal).toBe("Real Sociedad de Fútbol");
      expect(r.equipoVisitante).toBe("Real Madrid CF");
      expect(r.codActa).toBeNull();
    }
    expect(A).toMatchObject({
      estado: "LIVE_PROVISIONAL",
      golesLocal: 0,
      golesVisitante: 4,
      liveProvider: "espn",
      minute: 88,
    });
    expect("goals" in A).toBe(false);
    expect(B).toMatchObject({
      estado: "LIVE_PROVISIONAL",
      golesLocal: 0,
      golesVisitante: 0,
      liveProvider: "rfef",
      minute: null,
      halfTime: false,
    });
    expect(Date.parse(B.lastSeenAt)).toBeGreaterThan(Date.parse(A.lastSeenAt));
  });

  it("the README documents it as not byte to byte", () => {
    const readme = readText(`${EXPORT_DIR}/README.md`);
    expect(readme).toContain(`\`${FIXTURE}\``);
    const section = readme.slice(readme.indexOf(`\`${FIXTURE}\``));
    expect(section).toMatch(/\*\*no es byte a\s+byte\*\*/);
  });
});

describe("SPEC-112 CA-1 one observation, the good one", () => {
  const good = {
    matchId: MATCH_ID,
    status: "live",
    score: { home: 0, away: 4 },
    minute: 88,
    addedMinute: null,
    halfTime: false,
    observedAt: A.lastSeenAt,
  };

  it("the fixture gives exactly one observation: live 0-4 with A's minute and observedAt", () => {
    const result = ParseResult.parse(adapter.parse(capture([BODY])));
    expect(result.observations).toEqual([good]);
    expect(result.skipped).toEqual([]);
    expect(result.unresolved).toEqual([]);
    expect(result.requestErrors).toEqual([]);
  });

  it("the same with the rows in reverse order", () => {
    expect(parseRows([B, A]).observations).toEqual([good]);
  });

  it("the same with the lastSeenAt swapped (the swing between ticks), in both orders", () => {
    const a = { ...A, lastSeenAt: B.lastSeenAt };
    const b = { ...B, lastSeenAt: A.lastSeenAt };
    const swapped = { ...good, observedAt: B.lastSeenAt };
    expect(parseRows([a, b]).observations).toEqual([swapped]);
    expect(parseRows([b, a]).observations).toEqual([swapped]);
  });

  it("no observation 0-0 in any of them", () => {
    for (const rows of [
      [A, B],
      [B, A],
    ])
      expect(
        parseRows(rows).observations.some(
          (o) => o.score?.home === 0 && o.score?.away === 0,
        ),
      ).toBe(false);
  });
});

// Rows derived from the fixture for the criteria: each case pits a winner
// against a loser that would win by every later criterion, and runs both
// orders of the export (criterion 6 is the order itself).
const T_OLD = A.lastSeenAt; // 19:43:12.208Z, inside the window
const T_NEW = B.lastSeenAt; // 19:45:09.412Z, inside the window
const ACTA = "70694753";
const finished = (home: number, away: number) => ({
  matchId: MATCH_ID,
  status: "finished",
  score: { home, away },
  minute: null,
});
const live = (home: number, away: number, minute: number, at: string) => ({
  matchId: MATCH_ID,
  status: "live",
  score: { home, away },
  minute,
  addedMinute: null,
  halfTime: false,
  observedAt: at,
});
const bothOrders = (winner: unknown, loser: unknown) => {
  const one = parseRows([winner, loser]);
  const other = parseRows([loser, winner]);
  expect(ParseResult.parse(other)).toEqual(one);
  return one;
};

describe("SPEC-112 CA-3 the rule of choice, one case per criterion", () => {
  it("1a a row that gives an observation beats one that gives a skipped", () => {
    // The loser is FINISHED without score (missing_score): it would win by
    // 2 (the winner is a row without live), 3, 4 and 5.
    const winner = { ...B, lastSeenAt: T_OLD };
    const loser = {
      ...A,
      estado: "FINISHED",
      golesLocal: null,
      codActa: ACTA,
      lastSeenAt: T_NEW,
    };
    const result = bothOrders(winner, loser);
    expect(result.observations).toEqual([
      {
        ...live(0, 0, 0, T_OLD),
        minute: null,
      },
    ]);
    expect(result.skipped).toEqual([]);
  });

  it("1b a row that gives a skipped beats a SCHEDULED", () => {
    // The skipped row is live without score and without live (2), without
    // codActa (4) and older (5): the SCHEDULED would win by all of them.
    const winner = { ...B, golesLocal: null, lastSeenAt: T_OLD };
    const loser = {
      ...A,
      estado: "SCHEDULED",
      golesLocal: null,
      golesVisitante: null,
      minute: null,
      codActa: ACTA,
      lastSeenAt: T_NEW,
    };
    const result = bothOrders(winner, loser);
    expect(result.observations).toEqual([]);
    expect(result.skipped).toEqual([
      {
        externalMatchId: null,
        status: "LIVE_PROVISIONAL",
        reason: "missing_score",
      },
    ]);
    expect(result.readings).toEqual([{ matchId: MATCH_ID, readAt: T_OLD }]);
  });

  it("2 any row beats a row without live (live, no minute, no half-time, rfef)", () => {
    const winner = { ...A, lastSeenAt: T_OLD };
    const loser = { ...B, codActa: ACTA, lastSeenAt: T_NEW };
    expect(bothOrders(winner, loser).observations).toEqual([
      live(0, 4, 88, T_OLD),
    ]);
  });

  it("2 a live row without provider is a row without live too", () => {
    const { liveProvider: _, ...noProvider } = B;
    const winner = { ...A, lastSeenAt: T_OLD };
    const loser = { ...noProvider, codActa: ACTA, lastSeenAt: T_NEW };
    expect(bothOrders(winner, loser).observations).toEqual([
      live(0, 4, 88, T_OLD),
    ]);
  });

  it("2 a rfef row at half-time is not a row without live: the rule goes on to 4", () => {
    const halfTime = { ...B, halfTime: true, codActa: ACTA, lastSeenAt: T_OLD };
    const espn = { ...A, lastSeenAt: T_NEW };
    expect(bothOrders(halfTime, espn).observations).toEqual([
      { ...live(0, 0, 0, T_OLD), minute: null, halfTime: true },
    ]);
  });

  it.each([
    ["FINISHED", finished(0, 4)],
    ["SUSPENDED", { ...finished(0, 4), status: "suspended" }],
    [
      "POSTPONED",
      { matchId: MATCH_ID, status: "postponed", score: null, minute: null },
    ],
  ])("3 a closing state (%s) beats live", (estado, expected) => {
    // The live row has a minute (not without live), codActa and is newer.
    const winner = { ...A, estado, lastSeenAt: T_OLD };
    const loser = {
      ...A,
      golesVisitante: 3,
      minute: 80,
      codActa: ACTA,
      lastSeenAt: T_NEW,
    };
    expect(bothOrders(winner, loser).observations).toEqual([
      { ...expected, observedAt: T_OLD },
    ]);
  });

  it("4 codActa not null beats null", () => {
    const winner = { ...A, codActa: ACTA, lastSeenAt: T_OLD };
    const loser = { ...A, golesVisitante: 3, minute: 80, lastSeenAt: T_NEW };
    expect(bothOrders(winner, loser).observations).toEqual([
      live(0, 4, 88, T_OLD),
    ]);
  });

  it("5 the most recent lastSeenAt wins", () => {
    const winner = { ...A, lastSeenAt: T_NEW };
    const loser = { ...A, golesVisitante: 3, minute: 80, lastSeenAt: T_OLD };
    expect(bothOrders(winner, loser).observations).toEqual([
      live(0, 4, 88, T_NEW),
    ]);
  });

  it("6 with everything else equal, the first in the order of the export wins", () => {
    const first = { ...A };
    const second = { ...A, golesVisitante: 3, minute: 80 };
    expect(parseRows([first, second]).observations).toEqual([
      live(0, 4, 88, A.lastSeenAt),
    ]);
    expect(parseRows([second, first]).observations).toEqual([
      live(0, 3, 80, A.lastSeenAt),
    ]);
  });
});

describe("SPEC-112 CA-4 different states", () => {
  it("A FINISHED 0-4 with B live 0-0 without minute gives finished 0-4", () => {
    const a = { ...A, estado: "FINISHED" };
    for (const rows of [
      [a, B],
      [B, a],
    ])
      expect(parseRows(rows).observations).toEqual([
        { ...finished(0, 4), observedAt: A.lastSeenAt },
      ]);
  });

  it("A live 0-4 min 88 (espn) with B FINISHED 0-4 (rfef) gives finished 0-4", () => {
    const b = { ...B, estado: "FINISHED", golesVisitante: 4 };
    for (const rows of [
      [A, b],
      [b, A],
    ])
      expect(parseRows(rows).observations).toEqual([
        { ...finished(0, 4), observedAt: B.lastSeenAt },
      ]);
  });

  it("B SCHEDULED with A live gives the observation of A", () => {
    const b = {
      ...B,
      estado: "SCHEDULED",
      golesLocal: null,
      golesVisitante: null,
    };
    for (const rows of [
      [A, b],
      [b, A],
    ])
      expect(parseRows(rows).observations).toEqual([
        live(0, 4, 88, A.lastSeenAt),
      ]);
  });
});

describe("SPEC-112 CA-2 a one-line warning", () => {
  const LINE =
    "[rfef-explorer] filas-duplicadas" +
    ` matchId=${MATCH_ID} filas=2 elegida=0` +
    " | 0:codActa=null estado=LIVE_PROVISIONAL marcador=0-4 min=88 descanso=no proveedor=espn lastSeenAt=2026-12-02T19:43:12.208Z" +
    " | 1:codActa=null estado=LIVE_PROVISIONAL marcador=0-0 min=- descanso=no proveedor=rfef lastSeenAt=2026-12-02T19:45:09.412Z";

  it("the fixture writes exactly one console.warn, the exact line", () => {
    adapter.parse(capture([BODY]));
    expect(warnings()).toEqual([LINE]);
  });

  it("each row keeps its position in the export; elegida is the chosen one's", () => {
    const { liveProvider: _, ...noProvider } = B;
    parseRows([
      { ...noProvider, codActa: ACTA, halfTime: true },
      { ...A, estado: "SCHEDULED", golesLocal: null, golesVisitante: null },
    ]);
    expect(warnings()).toEqual([
      "[rfef-explorer] filas-duplicadas" +
        ` matchId=${MATCH_ID} filas=2 elegida=0` +
        ` | 0:codActa=${ACTA} estado=LIVE_PROVISIONAL marcador=0-0 min=- descanso=si proveedor=- lastSeenAt=${B.lastSeenAt}` +
        ` | 1:codActa=null estado=SCHEDULED marcador=null min=88 descanso=no proveedor=espn lastSeenAt=${A.lastSeenAt}`,
    ]);
  });

  it("one line per duplicated match and request: two requests, two lines; three rows, filas=3", () => {
    adapter.parse(capture([BODY, BODY]));
    expect(warnings()).toEqual([LINE, LINE]);
    warn.mockClear();
    parseRows([B, A, { ...B, lastSeenAt: A.lastSeenAt }]);
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toMatch(/ filas=3 elegida=1 \| 0:.* \| 1:.* \| 2:/);
  });

  it("a match that comes once writes nothing", () => {
    parseRows([A]);
    parseRows([B]);
    expect(warnings()).toEqual([]);
  });
});

describe("SPEC-112 CA-5 readings: one pair per matchId and request (SPEC-093 CA-3)", () => {
  it("the fixture gives one reading, at A's lastSeenAt", () => {
    expect(ParseResult.parse(adapter.parse(capture([BODY]))).readings).toEqual([
      { matchId: MATCH_ID, readAt: A.lastSeenAt },
    ]);
    expect(parseRows([B, A]).readings).toEqual([
      { matchId: MATCH_ID, readAt: A.lastSeenAt },
    ]);
  });

  it("when the chosen row is SCHEDULED: one reading, at its lastSeenAt", () => {
    const scheduled = {
      ...B,
      estado: "SCHEDULED",
      golesLocal: null,
      golesVisitante: null,
    };
    const result = parseRows([
      { ...scheduled, lastSeenAt: T_OLD },
      { ...scheduled, lastSeenAt: T_NEW },
    ]);
    expect(result.readings).toEqual([{ matchId: MATCH_ID, readAt: T_NEW }]);
    expect(result.observations).toEqual([]);
  });

  it("when the chosen row is skipped: one reading, at its lastSeenAt, not the newer SCHEDULED's", () => {
    const skipped = { ...A, golesLocal: null, lastSeenAt: T_OLD };
    const scheduled = {
      ...B,
      estado: "SCHEDULED",
      golesLocal: null,
      golesVisitante: null,
      lastSeenAt: T_NEW,
    };
    const result = parseRows([scheduled, skipped]);
    expect(result.readings).toEqual([{ matchId: MATCH_ID, readAt: T_OLD }]);
    expect(result.skipped).toHaveLength(1);
  });

  it("one pair per request: two requests of the same export give two", () => {
    expect(
      ParseResult.parse(adapter.parse(capture([BODY, BODY]))).readings,
    ).toEqual([
      { matchId: MATCH_ID, readAt: A.lastSeenAt },
      { matchId: MATCH_ID, readAt: A.lastSeenAt },
    ]);
  });
});

// SPEC-112 CA-6: main reads every row on its own, with no state between rows
// (parseRequest of main is a loop over the rows), so what main gives for an
// export is the concatenation of what it gives for each row alone; and a
// lone row goes through this code exactly as through main's. The calendar
// is the frozen one of explorer.test.ts (SPEC-078).
const FIVE = [
  "primera-division",
  "segunda-division",
  "primera-rfef-g1",
  "segunda-rfef-g1",
  "tercera-rfef-g1",
];
const frozenCalendar: DeclaredFixture[] = FIVE.flatMap((competition) => {
  const file = readJson(`${FROZEN}/calendario-2026-27/${competition}.json`) as {
    matches: { round: number; kickoff: string; home: string; away: string }[];
  };
  return file.matches.map(
    (m) =>
      ({
        id: `${competition}-2026-27-j${m.round}-${m.home}-${m.away}`,
        competitionId: competition,
        round: m.round,
        kickoff: m.kickoff,
        homeTeamId: m.home,
        awayTeamId: m.away,
      }) as DeclaredFixture,
  );
});
const frozen = adapterWith(frozenCalendar);
const EXISTING = readdirSync(new URL(`${EXPORT_DIR}/`, root))
  .filter(
    (f) => f.startsWith("export-") && f.endsWith(".json") && f !== FIXTURE,
  )
  .sort();

const perRow = (body: string) => {
  const { exportedAt, date, matches } = JSON.parse(body) as {
    exportedAt: string;
    date: string;
    matches: unknown[];
  };
  const parts = matches.map((m) =>
    ParseResult.parse(
      frozen.parse(
        capture([JSON.stringify({ exportedAt, date, matches: [m] })]),
      ),
    ),
  );
  return {
    observations: parts.flatMap((p) => p.observations),
    unresolved: parts.flatMap((p) => p.unresolved),
    skipped: parts.flatMap((p) => p.skipped),
    // The resolved MatchId of each row (undefined when it does not resolve).
    ids: parts.map((p) => p.readings?.[0]?.matchId),
    observed: parts.map((p) => p.observations.length > 0),
  };
};

describe("SPEC-112 CA-6 no regression over the existing fixtures", () => {
  it("there are existing export fixtures to compare", () => {
    expect(EXISTING.length).toBeGreaterThanOrEqual(15);
    expect(EXISTING).toContain("export-local-2026-11-01.json");
  });

  it.each(EXISTING)(
    "%s: observations, unresolved and skipped as main; readings cover the same matchIds, one each; one warning per duplicated pair",
    (file) => {
      const body = readText(`${EXPORT_DIR}/${file}`);
      const main = perRow(body);
      // Stop condition of CA-6: two rows of a match that both observe.
      const groups = new Map<string, number[]>();
      for (const [i, id] of main.ids.entries())
        if (id !== undefined) groups.set(id, [...(groups.get(id) ?? []), i]);
      const duplicated = [...groups].filter(([, rows]) => rows.length > 1);
      for (const [, rows] of duplicated)
        expect(rows.filter((i) => main.observed[i]).length).toBeLessThan(2);

      warn.mockClear();
      const result = ParseResult.parse(frozen.parse(capture([body])));
      expect(result.requestErrors).toEqual([]);
      expect(result.observations).toEqual(main.observations);
      expect(result.unresolved).toEqual(main.unresolved);
      expect(result.skipped).toEqual(main.skipped);
      const readIds = (result.readings ?? []).map((r) => r.matchId);
      expect(new Set(readIds).size).toBe(readIds.length);
      expect([...readIds].sort()).toEqual([...groups.keys()].sort());
      expect(warnings()).toHaveLength(duplicated.length);
      for (const [id, rows] of duplicated)
        expect(warnings()).toContainEqual(
          expect.stringContaining(`matchId=${id} filas=${rows.length} `),
        );
    },
  );

  it("the local 11-01 capture has resolved pairs (SCHEDULED + a row with a state), one warning each; the deployed captures have none", () => {
    for (const file of EXISTING) {
      warn.mockClear();
      frozen.parse(capture([readText(`${EXPORT_DIR}/${file}`)]));
      if (file === "export-local-2026-11-01.json")
        expect(warnings().length).toBeGreaterThan(0);
      else if (!file.startsWith("export-local-"))
        expect(warnings(), file).toEqual([]);
    }
  });
});

describe("SPEC-112 CA-7 fetch and the raw do not change", () => {
  it("the capture keeps the whole body, with every row, duplicates included", async () => {
    const fetch = (async () =>
      new Response(BODY, {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8" },
      })) as typeof globalThis.fetch;
    const raw = await adapter.fetch?.({
      now: NOW,
      competitions: [inline[0].competitionId],
      matches: [{ ...inline[0], season: "2026-27" }],
      fetch,
      userAgent: "marcador.gal (test)",
    } as Parameters<NonNullable<typeof adapter.fetch>>[0]);
    expect(raw?.requests).toHaveLength(1);
    expect(raw?.requests[0].body).toBe(BODY);
    expect(
      (JSON.parse(raw?.requests[0].body ?? "{}") as { matches: unknown[] })
        .matches,
    ).toHaveLength(2);
  });

  it("explorer.ts imports only the model and its own folder", () => {
    const source = readText("src/sources/rfef/explorer.ts");
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    for (const from of imports)
      expect(from).toMatch(/^(zod|\.\.\/\.\.\/model\/index\.ts|\.\/[^/]+)$/);
  });
});
