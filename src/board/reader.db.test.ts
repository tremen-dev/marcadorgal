import type { TransactionSql } from "postgres";
import { afterAll, describe, expect, it, vi } from "vitest";
import { median } from "@/calendar/current-round";
import { getSql } from "@/db/client";
import { type CompetitionId, PublicMatch } from "@/model";
import { currentXornada } from "./current.ts";
import * as old from "./fixtures/index-path-2026-12-06.ts";
import { createXornadaReader } from "./reader.ts";
import type { XornadaIndexEntry } from "./row.ts";
import { seasonWeeks, weekXornada } from "./weeks.ts";

// SPEC-020 CA-4 against the local Supabase, as web_reader: every case of the
// screen comes out of web.xornada as a valid PublicMatch (F-SPEC-019-3).
const sql = getSql();
const ROLLBACK = Symbol("rollback");
afterAll(() => sql.end());

async function rollback(fn: (tx: TransactionSql) => Promise<void>) {
  await sql
    .begin(async (tx) => {
      await fn(tx);
      throw ROLLBACK;
    })
    .catch((e) => {
      if (e !== ROLLBACK) throw e;
    });
}

type Seed = {
  id: string;
  decision?: Record<string, string | number | boolean | null>;
};

const SEEDS: Seed[] = [
  { id: "t-no-decision" },
  {
    id: "t-scheduled-sen-sinal",
    decision: { status: "scheduled", qualifier: "sen_sinal" },
  },
  {
    id: "t-live-45-3",
    decision: {
      status: "live",
      home_score: 2,
      away_score: 1,
      minute: 45,
      added_minute: 3,
    },
  },
  {
    id: "t-live-sen-sinal",
    decision: {
      status: "live",
      home_score: 0,
      away_score: 0,
      minute: null,
      qualifier: "sen_sinal",
    },
  },
  // SPEC-021 CA-6: a live at half-time, with the minute the source reported.
  {
    id: "t-live-half-time",
    decision: {
      status: "live",
      home_score: 1,
      away_score: 0,
      minute: 45,
      half_time: true,
    },
  },
  {
    id: "t-finished",
    decision: { status: "finished", home_score: 3, away_score: 0 },
  },
  {
    id: "t-postponed-provisional",
    decision: { status: "postponed", qualifier: "provisional" },
  },
  {
    id: "t-suspended",
    decision: { status: "suspended", home_score: 1, away_score: 1 },
  },
];

async function seed(tx: TransactionSql) {
  await tx`insert into competitions (id, season, name, tier) values ('t-comp', '2026-27', 'Test', 4)`;
  await tx`insert into teams (id, name, short_name) values ('t-home', 'Home FC', 'Home'), ('t-away', 'Away CF', null)`;
  for (const [i, s] of SEEDS.entries()) {
    await tx`insert into matches (id, competition_id, season, round, kickoff, home_team_id, away_team_id)
      values (${s.id}, 't-comp', '2026-27', 2, ${`2026-10-10T1${i}:00:00Z`}, 't-home', 't-away')`;
    if (!s.decision) continue;
    const { qualifier = "confirmado", ...rest } = s.decision;
    const state = {
      home_score: null,
      away_score: null,
      minute: null,
      added_minute: null,
      ...rest,
    };
    const [{ id }] = await tx`insert into observations ${tx({
      match_id: s.id,
      source_id: "test",
      observed_at: "2026-10-10T17:00:00Z",
      raw_ref: "raw/test.json",
      ...state,
    })} returning id`;
    await tx`insert into decisions ${tx({
      match_id: s.id,
      qualifier,
      rule: "operator",
      observation_ids: [id],
      ...state,
    })}`;
  }
}

describe("SPEC-020 CA-4 createXornadaReader as web_reader", () => {
  it("reads every case of the screen as a valid PublicMatch", () =>
    rollback(async (tx) => {
      await seed(tx);
      await tx`grant web_reader to postgres`;
      await tx`set local role web_reader`;
      const error = vi.spyOn(console, "error");
      const reader = createXornadaReader(tx);
      const ids = SEEDS.map((s) => s.id);
      const matches = await reader.roundMatches("2026-27", [
        { competitionId: "t-comp" as CompetitionId, round: 2 },
      ]);
      expect(error).not.toHaveBeenCalled();
      expect(matches.map((m) => m.matchId).sort()).toEqual([...ids].sort());
      for (const m of matches) {
        expect(PublicMatch.safeParse(m).success, m.matchId).toBe(true);
        expect(m.kickoff).toMatch(/Z$/);
      }
      const byId = new Map<string, PublicMatch>(
        matches.map((m) => [m.matchId, m]),
      );
      expect(byId.get("t-no-decision")).toMatchObject({
        status: "scheduled",
        qualifier: "confirmado",
        version: 0,
        decidedAt: null,
      });
      expect(byId.get("t-live-45-3")).toMatchObject({
        minute: 45,
        addedMinute: 3,
        version: 1,
      });
      expect(byId.get("t-live-45-3")).toMatchObject({ halfTime: false });
      expect(byId.get("t-live-half-time")).toMatchObject({
        status: "live",
        minute: 45,
        halfTime: true,
      });
      expect(byId.get("t-finished")).not.toHaveProperty("halfTime");
      expect(byId.get("t-postponed-provisional")).toMatchObject({
        status: "postponed",
        qualifier: "provisional",
      });

      // SPEC-113: the summary of the round instead of the index of it.
      const rounds = await reader.rounds("2026-27");
      expect(rounds.filter((r) => r.competitionId === "t-comp")).toEqual([
        {
          competitionId: "t-comp",
          season: "2026-27",
          round: 2,
          // 8 kickoffs, 10:00Z to 17:00Z: the mean of 13:00Z and 14:00Z.
          medianKickoffMs: Date.parse("2026-10-10T13:30:00Z"),
        },
      ]);
    }));
});

// SPEC-113 CA-1/CA-2: a season of its own (2030-31, nothing else in it), so
// that the full index read as the owner is exactly the fixture.
const SEASON = "2030-31";

// [competition, round, kickoff, live?]. Rounds with an odd and an even
// number of matches, a postponed one far away, repeated kickoffs and a
// kickoff with milliseconds (the median of an even round falls on .5 ms).
const SEASON_ROWS: readonly (readonly [string, number, string, boolean?])[] = [
  ["s-a", 1, "2030-09-07T16:00:00Z"],
  ["s-a", 1, "2030-09-08T10:00:00Z"],
  ["s-a", 1, "2030-09-08T18:30:00Z"],
  ["s-a", 2, "2030-09-14T16:00:00Z"],
  ["s-a", 2, "2030-09-14T16:00:00Z"],
  ["s-a", 2, "2030-09-15T16:00:00.001Z"],
  ["s-a", 2, "2030-09-15T19:00:00Z"],
  ["s-a", 3, "2030-09-21T16:00:00Z"],
  ["s-a", 3, "2030-09-22T16:00:00Z"],
  ["s-a", 3, "2031-04-16T19:00:00Z"],
  ["s-a", 4, "2030-09-28T16:00:00Z"],
  ["s-a", 4, "2030-09-28T16:00:00Z"],
  ["s-b", 1, "2030-09-14T15:00:00Z"],
  ["s-b", 1, "2030-09-15T15:00:00Z"],
  ["s-b", 2, "2030-09-21T15:00:00Z"],
  ["s-b", 2, "2030-09-22T15:00:00Z"],
  ["s-b", 3, "2030-09-28T15:00:00Z"],
  ["s-b", 3, "2030-09-29T15:00:00Z"],
  // A match of round 1 of s-b replayed and live in the week of round 3.
  ["s-b", 1, "2030-09-24T18:00:00Z", true],
  // A match of round 2 of s-b moved to the Wednesday of round 1 of s-a.
  ["s-b", 2, "2030-09-11T18:00:00Z"],
];

const seasonId = (i: number) => `s-match-${i}`;

async function seedSeason(tx: TransactionSql) {
  await tx`insert into competitions (id, season, name, tier) values
    ('s-a', ${SEASON}, 'Season A', 4), ('s-b', ${SEASON}, 'Season B', 5)`;
  await tx`insert into teams (id, name, short_name) values ('s-home', 'Home', null), ('s-away', 'Away', null)
    on conflict (id) do nothing`;
  for (const [
    i,
    [competition, round, kickoff, live],
  ] of SEASON_ROWS.entries()) {
    await tx`insert into matches (id, competition_id, season, round, kickoff, home_team_id, away_team_id)
      values (${seasonId(i)}, ${competition}, ${SEASON}, ${round}, ${kickoff}, 's-home', 's-away')`;
    if (!live) continue;
    const state = {
      home_score: 0,
      away_score: 0,
      minute: 10,
      added_minute: null,
    };
    const [{ id }] = await tx`insert into observations ${tx({
      match_id: seasonId(i),
      source_id: "test",
      observed_at: kickoff,
      raw_ref: "raw/test.json",
      status: "live",
      ...state,
    })} returning id`;
    await tx`insert into decisions ${tx({
      match_id: seasonId(i),
      qualifier: "confirmado",
      rule: "operator",
      observation_ids: [id],
      status: "live",
      ...state,
    })}`;
  }
}

// The full index of the season, as the reader read it before SPEC-113.
async function fullIndex(tx: TransactionSql): Promise<XornadaIndexEntry[]> {
  const rows = await tx<
    {
      match_id: string;
      competition_id: string;
      season: string;
      round: number;
      kickoff: Date;
      status: string;
    }[]
  >`select match_id, competition_id, season, round, kickoff, status
    from web.xornada where season = ${SEASON}`;
  return rows.map((r) => ({
    matchId: r.match_id,
    competitionId: r.competition_id,
    season: r.season,
    round: r.round,
    kickoff: r.kickoff.toISOString(),
    status: r.status,
  })) as XornadaIndexEntry[];
}

async function asWebReader(tx: TransactionSql) {
  await seedSeason(tx);
  const index = await fullIndex(tx);
  await tx`grant web_reader to postgres`;
  await tx`set local role web_reader`;
  return { index, reader: createXornadaReader(tx) };
}

const ids = (rows: readonly { matchId: string }[]) =>
  rows.map((r): string => r.matchId).sort();

describe("SPEC-113 CA-1 reader.rounds as web_reader", () => {
  it("one row per round, the median of median() in exact milliseconds", () =>
    rollback(async (tx) => {
      const { reader } = await asWebReader(tx);
      const rounds = await reader.rounds(SEASON);
      const expected = new Map<string, number[]>();
      for (const [competition, round, kickoff] of SEASON_ROWS) {
        const key = `${competition} ${round}`;
        expected.set(key, [...(expected.get(key) ?? []), Date.parse(kickoff)]);
      }
      expect(rounds).toHaveLength(expected.size);
      for (const r of rounds) {
        expect(r.season).toBe(SEASON);
        expect(r.medianKickoffMs, `${r.competitionId} J${r.round}`).toBe(
          median(expected.get(`${r.competitionId} ${r.round}`) ?? []),
        );
      }
      // The even round with milliseconds: the median falls on .5 ms.
      expect(
        rounds.find((r) => r.competitionId === "s-a" && r.round === 2)
          ?.medianKickoffMs,
      ).toBe(Date.parse("2030-09-15T04:00:00Z") + 0.5);
    }));
});

const NOWS = [
  "2030-09-07T17:00:00Z",
  "2030-09-11T19:00:00Z",
  "2030-09-14T15:30:00Z",
  "2030-09-17T12:00:00Z",
  "2030-09-24T18:30:00Z",
  "2030-09-24T22:30:00Z",
  "2030-10-20T12:00:00Z",
  "2031-04-16T19:30:00Z",
];

describe("SPEC-113 CA-2 the second read brings the rows painted", () => {
  it("homeMatches: the ids of currentXornada over the full index", () =>
    rollback(async (tx) => {
      const { index, reader } = await asWebReader(tx);
      for (const now of NOWS) {
        const rounds = await reader.rounds(SEASON);
        const rows = await reader.homeMatches(currentXornada(rounds, now));
        expect(ids(rows), now).toEqual(ids(old.currentXornada(index, now)));
        expect(rows.length, now).toBeGreaterThan(0);
      }
    }));

  it("roundMatches: the ids of weekXornada over the full index, every week", () =>
    rollback(async (tx) => {
      const { index, reader } = await asWebReader(tx);
      const rounds = await reader.rounds(SEASON);
      const weeks = old.seasonWeeks(index);
      expect(seasonWeeks(rounds)).toEqual(weeks);
      for (const week of weeks) {
        const rows = await reader.roundMatches(
          SEASON,
          weekXornada(rounds, week),
        );
        expect(ids(rows), week).toEqual(ids(old.weekXornada(index, week)));
      }
      expect(await reader.roundMatches(SEASON, [])).toEqual([]);
    }));
});
