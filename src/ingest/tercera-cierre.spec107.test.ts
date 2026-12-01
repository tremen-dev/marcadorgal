import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { replay } from "../decide/replay.ts";
import type { EngineMatch } from "../decide/types.ts";
import {
  AliasFile,
  type CompetitionId,
  type Instant,
  type MatchId,
  MINUTE_MS,
  type Observation,
  type ObservationId,
  ParseResult,
  type RawCapture,
  type SourceId,
  shiftInstant,
} from "../model/index.ts";
import { sourceConfig } from "../sources/registry.ts";
import {
  createRfefExplorer,
  type DeclaredFixture,
} from "../sources/rfef/explorer.ts";

// SPEC-107 CA-1 (ADR-043 §4): marcador.gal does not change. A FINISHED row of
// Tercera that explorer brings with a fresh lastSeenAt is all the engine
// needs: before +120 it confirms (RN-01); after the forced finish of RN-02 it
// reconciles (RN-12). Over real bodies of the raw bucket (README of
// fixtures/export/), through the real adapter of the export and replay(). No
// clock and no network: every instant is a row's lastSeenAt or the replay's.

const root = new URL("../../", import.meta.url);
const readText = (rel: string): string =>
  readFileSync(new URL(rel, root), "utf8");
const EXPORT_DIR = "src/sources/rfef/fixtures/export";
// barco-estradense LIVE_PROVISIONAL 1-0 (lastSeenAt 18:22:37.644Z, its last
// live reading) and portonovo-villalbes FINISHED 2-1, as the tick read them.
const LIVE_BODY = readText(
  `${EXPORT_DIR}/export-2026-11-29-2026-11-29T1822Z.json`,
);
// The same day after the FINISHED of barco-estradense 1-2 (lastSeenAt
// 03:00:50.902Z), the score of the closed acta on futgal.es.
const FINISHED_BODY = readText(
  `${EXPORT_DIR}/export-2026-11-29-2026-11-30T0305Z.json`,
);

const TERCERA = "tercera-rfef-g1" as CompetitionId;
// The declared calendar of production on 2026-11-29 for these two matches
// (data/calendario/2026-27/tercera-rfef-g1.json: both at 17:00Z, the filler
// hour), frozen here so the calendar bot cannot move the expectations.
const KICKOFF = "2026-11-29T17:00:00Z" as Instant;
const BARCO = "tercera-rfef-g1-2026-27-j13-barco-estradense" as MatchId;
const PORTONOVO = "tercera-rfef-g1-2026-27-j13-portonovo-villalbes" as MatchId;
const calendar: DeclaredFixture[] = [
  {
    id: BARCO,
    competitionId: TERCERA,
    round: 13,
    kickoff: KICKOFF,
    homeTeamId: "barco",
    awayTeamId: "estradense",
  } as DeclaredFixture,
  {
    id: PORTONOVO,
    competitionId: TERCERA,
    round: 13,
    kickoff: KICKOFF,
    homeTeamId: "portonovo",
    awayTeamId: "villalbes",
  } as DeclaredFixture,
];
const aliases = AliasFile.parse(
  JSON.parse(readText("src/sources/rfef/fixtures/alias-2026-27-rfef.json")),
);
const adapter = createRfefExplorer({
  aliases,
  calendar,
  baseUrl: "https://explorer.test",
  token: "tok-never-in-the-raw",
});

const capture = (body: string, capturedAt: Instant): RawCapture =>
  ({
    sourceId: "rfef",
    capturedAt,
    requests: [
      {
        url: "https://explorer.test/api/export/matches?date=2026-11-29",
        method: "GET",
        status: 200,
        contentType: "application/json; charset=utf-8",
        body,
      },
    ],
  }) as RawCapture;

let seq = 0;
// The observations of one real body for one match, as the tick inserts them
// (observedAt = lastSeenAt, ADR-023 §5).
const observationsOf = (
  body: string,
  capturedAt: Instant,
  matchId: MatchId,
): Observation[] =>
  ParseResult.parse(adapter.parse(capture(body, capturedAt)))
    .observations.filter((o) => o.matchId === matchId)
    .map(
      (o) =>
        ({
          ...o,
          id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}` as ObservationId,
          sourceId: "rfef" as SourceId,
          receivedAt: capturedAt,
          rawRef: `raw/rfef/2026-11-29/${capturedAt}.json.gz`,
        }) as Observation,
    );

const priority = (sourceId: string) =>
  sourceConfig(sourceId)?.priority[TERCERA];
const match = (id: MatchId): EngineMatch => ({
  id,
  competitionId: TERCERA,
  kickoff: KICKOFF,
});
const at = (minutes: number): Instant =>
  shiftInstant(KICKOFF, minutes * MINUTE_MS);

// Each published Decision, in order: what the public saw.
const published = (steps: ReturnType<typeof replay>) =>
  steps
    .filter((s) => s.output.decision !== null)
    .map((s) => {
      const d = s.output.decision;
      if (d === null) throw new Error("unreachable");
      return {
        at: s.now,
        status: d.status,
        score: d.score,
        qualifier: d.qualifier,
        rule: d.rule,
      };
    });

describe("SPEC-107 CA-1 a FINISHED of Tercera after the forced finish is reconciled (real raw bodies)", () => {
  const live = observationsOf(
    LIVE_BODY,
    "2026-11-29T18:22:37.908Z" as Instant,
    BARCO,
  );
  const finished = observationsOf(
    FINISHED_BODY,
    "2026-11-30T03:05:49.429Z" as Instant,
    BARCO,
  );

  it("the bodies say what the ledger says: barco-estradense live 1-0 at 18:22:37.644Z, finished 1-2 at 03:00:50.902Z", () => {
    expect(priority("rfef")).toBe(50);
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({
      status: "live",
      score: { home: 1, away: 0 },
      observedAt: "2026-11-29T18:22:37.644Z",
    });
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({
      status: "finished",
      score: { home: 1, away: 2 },
      observedAt: "2026-11-30T03:00:50.902Z",
    });
  });

  it("with replay(), at kickoff + 120 it is finished · provisional · RN-02 with the live score", () => {
    const steps = published(
      replay({
        match: match(BARCO),
        priority,
        observations: live,
        instants: [at(120), at(121)],
      }),
    );
    expect(steps).toEqual([
      {
        at: "2026-11-29T18:22:37.644Z",
        status: "live",
        score: { home: 1, away: 0 },
        qualifier: "confirmado",
        rule: "RN-01",
      },
      {
        at: at(120),
        status: "finished",
        score: { home: 1, away: 0 },
        qualifier: "provisional",
        rule: "RN-02",
      },
    ]);
  });

  it("when the FINISHED row arrives it is finished · confirmado · RN-12 with the score of the acta", () => {
    const steps = published(
      replay({
        match: match(BARCO),
        priority,
        observations: [...live, ...finished],
        instants: [at(120), at(600)],
      }),
    );
    expect(steps.at(-2)).toMatchObject({
      status: "finished",
      qualifier: "provisional",
      rule: "RN-02",
    });
    expect(steps.at(-1)).toEqual({
      at: "2026-11-30T03:00:50.902Z",
      status: "finished",
      score: { home: 1, away: 2 },
      qualifier: "confirmado",
      rule: "RN-12",
    });
  });

  it("a FINISHED that arrives before + 120 is finished · confirmado (portonovo-villalbes 2-1, seen at +82)", () => {
    const early = observationsOf(
      LIVE_BODY,
      "2026-11-29T18:22:37.908Z" as Instant,
      PORTONOVO,
    );
    expect(early).toHaveLength(1);
    expect(early[0]).toMatchObject({
      status: "finished",
      observedAt: "2026-11-29T18:22:37.624Z",
    });
    const steps = published(
      replay({
        match: match(PORTONOVO),
        priority,
        observations: early,
        instants: [at(120), at(121), at(600)],
      }),
    );
    expect(steps).toEqual([
      {
        at: "2026-11-29T18:22:37.624Z",
        status: "finished",
        score: { home: 2, away: 1 },
        qualifier: "confirmado",
        rule: "RN-01",
      },
    ]);
  });
});
