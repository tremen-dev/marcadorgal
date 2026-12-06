import "server-only";
import postgres, { type Sql, type TransactionSql } from "postgres";
import { sqlOptionsFor } from "../db/connect.ts";
import type { Instant, PublicMatch } from "../model/index.ts";
import { readCurrentXornada } from "./current.ts";
import type { RoundRef, RoundSummary, XornadaReader } from "./rounds.ts";
import { toPublicMatches, type XornadaDbRow } from "./row.ts";

// The public reader (SPEC-020 CA-4, ADR-014 §4): the only module that reads
// DATABASE_URL_PUBLIC, the login of web_reader, which can SELECT web.xornada
// and nothing else. The owner URL of the tick is never touched here.
// SPEC-113: a regeneration reads the summary per round of the season and
// then the rows it paints; never the season match by match (egress).

export type { XornadaReader } from "./rounds.ts";

type RoundRow = {
  competition_id: string;
  season: string;
  round: number;
  median_kickoff_ms: number;
};

// The pairs (competition, round) as two parallel arrays for unnest.
const pairs = (rounds: readonly RoundRef[]) => ({
  competitions: rounds.map((r) => r.competitionId as string),
  numbers: rounds.map((r) => r.round),
});

// A pool or a transaction (the tests read as web_reader inside one that is
// rolled back); both are queried the same way.
export function createXornadaReader(db: Sql | TransactionSql): XornadaReader {
  const sql = db as Sql;
  return {
    // CA-1: one row per round; the median of median() (the mean of the two
    // central kickoffs when even) in exact milliseconds.
    async rounds(season) {
      const rows = await sql<RoundRow[]>`
        select competition_id, season, round,
          (percentile_cont(0.5) within group (
            order by floor(extract(epoch from kickoff) * 1000)))::float8
            as median_kickoff_ms
        from web.xornada where season = ${season}
        group by competition_id, season, round`;
      return rows.map((r) => ({
        competitionId: r.competition_id,
        season: r.season,
        round: r.round,
        medianKickoffMs: Number(r.median_kickoff_ms),
      })) as RoundSummary[];
    },
    // CA-2: the WHERE of inHomeSelection.
    async homeMatches(selection) {
      const { competitions, numbers } = pairs(selection.rounds);
      const rows = await sql<XornadaDbRow[]>`
        select * from web.xornada
        where season = ${selection.season} and (
          (competition_id, round) in (
            select c, r from unnest(${competitions}::text[], ${numbers}::int[]) as t(c, r))
          or status = 'live'
          or (kickoff >= ${selection.dayStart}::timestamptz
            and kickoff < ${selection.dayEnd}::timestamptz))
        order by kickoff, match_id`;
      return toPublicMatches(rows);
    },
    // CA-2: the WHERE of inRounds.
    async roundMatches(season, rounds) {
      if (rounds.length === 0) return [];
      const { competitions, numbers } = pairs(rounds);
      const rows = await sql<XornadaDbRow[]>`
        select * from web.xornada
        where season = ${season} and (competition_id, round) in (
          select c, r from unnest(${competitions}::text[], ${numbers}::int[]) as t(c, r))
        order by kickoff, match_id`;
      return toPublicMatches(rows);
    },
  };
}

// One small pool per runtime, opened on first use, never at import time:
// next build runs without DATABASE_URL_PUBLIC (CA-7). null when the variable
// is missing: the caller says «not available», it never invents a xornada.
let pool: Sql | undefined;

export function publicXornadaReader(): XornadaReader | null {
  const url = process.env.DATABASE_URL_PUBLIC;
  if (!url) return null;
  pool ??= postgres(url, {
    ...sqlOptionsFor(url),
    max: 2,
    idle_timeout: 20,
    connect_timeout: 5,
  });
  return createXornadaReader(pool);
}

// SPEC-024 CA-6: the season of the served xornada names the Realtime
// channel (board:<season>); the page takes it from here, like its data.
export { seasonOf } from "./current.ts";

// The current xornada for the page and /api/board (CA-6, CA-7): null when
// there is no reader; a failed read throws and the caller decides.
export async function readPublicXornada(
  now: Instant,
): Promise<PublicMatch[] | null> {
  const reader = publicXornadaReader();
  return reader === null ? null : readCurrentXornada(reader, now);
}
