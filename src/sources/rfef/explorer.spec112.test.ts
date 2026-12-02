import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

let warn: ReturnType<typeof vi.spyOn>;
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
