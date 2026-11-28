import { describe, expect, it } from "vitest";
import { PublicMatch } from "@/model";
import { DEMO_MATCHES, DEMO_NOW, demoMatches, isDemoAvailable } from "./demo";
import { recentGoals } from "./recent-goal";
import { squareGoals } from "./scorers";
import { buildXornada, xornadaDays } from "./view";

const xornada = buildXornada([...DEMO_MATCHES]);
const rows = xornada.flatMap((c) => c.rows);

describe("SPEC-019 CA-5 demonstration data", () => {
  it("every match validates against PublicMatch", () => {
    for (const m of DEMO_MATCHES) {
      expect(PublicMatch.safeParse(m).error).toBeUndefined();
    }
  });

  it("has the five competitions of D-3, one per tier", () => {
    expect(xornada.map((c) => [c.tier, c.name])).toEqual([
      [1, "Primeira División"],
      [2, "Segunda División"],
      [3, "Primeira Federación · Grupo 1"],
      [4, "Segunda Federación · Grupo 1"],
      [5, "Terceira Federación · Grupo 1"],
    ]);
  });

  it("includes Bilbao Athletic and teams without shortName (CA-4)", () => {
    const names = DEMO_MATCHES.flatMap((m) => [m.home, m.away]);
    expect(names.map((t) => t.name)).toContain("Bilbao Athletic");
    expect(names.filter((t) => t.shortName === null).length).toBeGreaterThan(0);
  });

  it("covers every state × allowed qualifier of CA-2", () => {
    const seen = new Set(DEMO_MATCHES.map((m) => `${m.status}·${m.qualifier}`));
    for (const pair of [
      "scheduled·confirmado",
      "scheduled·sen_sinal",
      "live·confirmado",
      "live·provisional",
      "live·sen_sinal",
      "finished·confirmado",
      "finished·provisional",
      "postponed·confirmado",
      "postponed·provisional",
      "suspended·confirmado",
      "suspended·provisional",
    ]) {
      expect(seen, pair).toContain(pair);
    }
  });

  it("covers 45+3 and 46, live without minute, a draw and both winners", () => {
    const minutes = rows.flatMap((r) =>
      r.margin.kind === "minute" ? [r.margin] : [],
    );
    expect(minutes).toContainEqual({
      kind: "minute",
      minute: 45,
      addedMinute: 3,
    });
    expect(minutes).toContainEqual({
      kind: "minute",
      minute: 46,
      addedMinute: null,
    });
    expect(
      rows.some((r) => r.status === "live" && r.margin.kind === "status"),
    ).toBe(true);
    const finished = rows.filter((r) => r.status === "finished");
    expect(finished.map((r) => r.winner)).toEqual(
      expect.arrayContaining([null, "home", "away"]),
    );
  });
});

describe("SPEC-021 CA-7 half-time in the demonstration data", () => {
  it("has a live at half-time and a live at half-time sen sinal, both with no minute", () => {
    const halfTimes = rows.filter((r) => r.margin.kind === "halfTime");
    expect(halfTimes.map((r) => [r.status, r.qualifier])).toEqual(
      expect.arrayContaining([
        ["live", "confirmado"],
        ["live", "sen_sinal"],
      ]),
    );
    expect(halfTimes).toHaveLength(2);
  });
});

describe("SPEC-019 CA-5 isDemoAvailable", () => {
  it("is false in production and true anywhere else", () => {
    expect(isDemoAvailable({ VERCEL_ENV: "production" })).toBe(false);
    expect(isDemoAvailable({ VERCEL_ENV: "preview" })).toBe(true);
    expect(isDemoAvailable({ VERCEL_ENV: "development" })).toBe(true);
    expect(isDemoAvailable({})).toBe(true);
  });
});

describe("SPEC-023 CA-8 demonstration days", () => {
  const days = xornadaDays(DEMO_MATCHES, DEMO_NOW);

  it("spans at least three days, one of them today", () => {
    expect(days.length).toBeGreaterThanOrEqual(3);
    expect(days.filter((d) => d.today)).toHaveLength(1);
  });

  it("two of its days have live, finished and scheduled rows", () => {
    const full = days.filter((d) => {
      const statuses = new Set<string>(
        rows.filter((r) => r.day === d.date).map((r) => r.status),
      );
      return ["live", "finished", "scheduled"].every((s) => statuses.has(s));
    });
    expect(full.length).toBeGreaterThanOrEqual(2);
  });
});

// SPEC-041 CA-6: relative to the render, a home goal of 1 min ago in a live,
// an away goal of 1 min ago in a finished, one of 6 min ago (no mark) and
// (SPEC-095 CA-6) an away goal of 1 min ago in CD Barco 0–2 Montañeros, a
// live; the demo's longest name on a marked side.
describe("SPEC-041 CA-6 recent goals in the demonstration", () => {
  const NOW = "2026-11-02T18:00:00.000Z";
  const now = Date.parse(NOW);
  const matches = demoMatches(NOW);
  const marked = matches.flatMap((m) => {
    const r = recentGoals(m, now, 5);
    return [
      ...(r.home === null ? [] : [{ m, side: m.home }]),
      ...(r.away === null ? [] : [{ m, side: m.away }]),
    ];
  });

  it("every match still validates, and only four have an instant", () => {
    for (const m of matches)
      expect(PublicMatch.safeParse(m).error).toBeUndefined();
    const scored = matches.filter(
      (m) => m.homeScoredAt !== null || m.awayScoredAt !== null,
    );
    expect(scored).toHaveLength(4);
  });

  it("a home goal of 1 min ago in a live and away goals of 1 min ago in a finished and in a live are marked", () => {
    expect(
      marked.map(({ m, side }) => [
        m.status,
        side === m.home ? "home" : "away",
      ]),
    ).toEqual(
      expect.arrayContaining([
        ["live", "home"],
        ["finished", "away"],
        ["live", "away"],
      ]),
    );
    expect(marked).toHaveLength(3);
    const ago = matches
      .flatMap((m) => [m.homeScoredAt, m.awayScoredAt])
      .filter((x) => x !== null)
      .map((x) => (now - Date.parse(x)) / 60_000)
      .sort();
    expect(ago).toEqual([1, 1, 1, 6]);
  });

  it("the longest name of the demonstration is on a marked side", () => {
    const shown = (t: { name: string; shortName: string | null }) =>
      t.shortName ?? t.name;
    const longest = Math.max(
      ...matches.flatMap((m) => [shown(m.home).length, shown(m.away).length]),
    );
    expect(marked.map(({ side }) => shown(side).length)).toContain(longest);
    expect(marked.map(({ side }) => side.name)).toContain("Bilbao Athletic");
  });

  it("DEMO_MATCHES keeps no instant (the days and the other tests)", () => {
    for (const m of DEMO_MATCHES) {
      expect([m.homeScoredAt, m.awayScoredAt]).toEqual([null, null]);
    }
  });
});

// SPEC-068 CA-8: the demonstration carries scorers, coherent with the
// score, in every case the row has to show.
describe("SPEC-068 CA-8 scorers in the demonstration", () => {
  const NOW = "2026-11-02T18:00:00.000Z";
  const matches = demoMatches(NOW);
  const withGoals = matches.filter((m) => (m.goals?.length ?? 0) > 0);

  // SPEC-094 CA-6: the scorers no longer add up in every row on purpose;
  // what adds up is the squared list each row paints.
  it("every match with goals has a score, and its squared lines add up to it", () => {
    expect(withGoals.length).toBeGreaterThan(0);
    for (const m of withGoals) {
      expect(m.score, m.matchId).not.toBeNull();
      const squared = squareGoals(m.goals, m.score);
      expect(
        { home: squared.home.length, away: squared.away.length },
        m.matchId,
      ).toEqual(m.score);
    }
  });

  it("has a finished row with goals of both sides, a penalty and an own goal", () => {
    const rows = withGoals.filter((m) => {
      const goals = m.goals ?? [];
      return (
        m.status === "finished" &&
        goals.some((g) => g.team === "home") &&
        goals.some((g) => g.team === "away") &&
        goals.some((g) => g.penalty) &&
        goals.some((g) => g.ownGoal)
      );
    });
    expect(rows.length).toBeGreaterThanOrEqual(1);
  });

  it("has a row whose goals are all of one side", () => {
    const oneSided = withGoals.filter((m) => {
      const teams = new Set((m.goals ?? []).map((g) => g.team));
      return teams.size === 1;
    });
    expect(oneSided.length).toBeGreaterThanOrEqual(1);
  });

  it("has a scorer whose name does not fit one line at 360 px", () => {
    // 360 px: 254 px for .sides, minus the 4ch minute and its gap, leaves
    // ~220 px; at 12 px sans a name of 40+ characters wraps.
    const longest = Math.max(
      ...withGoals.flatMap((m) => (m.goals ?? []).map((g) => g.player.length)),
    );
    expect(longest).toBeGreaterThanOrEqual(40);
  });

  it("gives the live row with the recent goal of SPEC-041 CA-6 its scorer", () => {
    const live = matches.find(
      (m) =>
        m.matchId === "primera-rfef-g1-2026-27-j6-bilbao-athletic-ud-ourense",
    );
    expect(live?.status).toBe("live");
    expect(live?.homeScoredAt).not.toBeNull();
    const home = (live?.goals ?? []).filter((g) => g.team === "home");
    expect(home).toHaveLength(1);
  });

  it("keeps rows without goals", () => {
    const without = matches.filter(
      (m) => m.goals === undefined || m.goals.length === 0,
    );
    expect(without.length).toBeGreaterThan(0);
    // Among them, rows with a score (0-0 or no list), not only scheduled.
    expect(without.some((m) => m.score !== null)).toBe(true);
  });
});

describe("SPEC-094 CA-6 the demonstration squares the scorers", () => {
  const matches = demoMatches("2026-11-02T18:00:00.000Z");
  const side = (m: (typeof matches)[number], team: "home" | "away") =>
    (m.goals ?? []).filter((g) => g.team === team).length;
  const scoreOf = (m: (typeof matches)[number], team: "home" | "away") =>
    m.score?.[team] ?? 0;
  const sides = ["home", "away"] as const;

  it("has a side with fewer scorers than goals, in a row that has scorers", () => {
    expect(
      matches.some(
        (m) =>
          (m.goals?.length ?? 0) > 0 &&
          sides.some((t) => side(m, t) > 0 && side(m, t) < scoreOf(m, t)),
      ),
    ).toBe(true);
  });

  it("has a side with more scorers than goals", () => {
    expect(
      matches.some((m) => sides.some((t) => side(m, t) > scoreOf(m, t))),
    ).toBe(true);
  });

  it("has a goal without minute", () => {
    expect(
      matches.some((m) => (m.goals ?? []).some((g) => g.minute === undefined)),
    ).toBe(true);
  });

  it("keeps Sevilla 2–1 Getafe with goals in the score and no scorer", () => {
    const sevilla = matches.find(
      (m) => m.matchId === "primera-division-2026-27-j8-sevilla-fc-getafe-cf",
    );
    expect(sevilla?.score).toEqual({ home: 2, away: 1 });
    expect(sevilla?.goals ?? []).toEqual([]);
  });
});
