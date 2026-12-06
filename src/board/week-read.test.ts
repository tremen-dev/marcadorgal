import { describe, expect, it } from "vitest";
import type { PublicMatch } from "@/model";
import { indexReader } from "./fixtures/index-helpers";
import {
  BAR_ATM_ID,
  primeraIndex,
  RSO_RMA_ID,
} from "./fixtures/primera-2026-12-02";
import type { XornadaIndexEntry } from "./row";
import { readHome, readWeekPage } from "./week-read";

// SPEC-027 CA-2, CA-3 (N-1): two reads, at most once each per render; a
// failed read is unavailable. SPEC-113: rounds(season), then the rows of
// the selection (homeMatches) or of the rounds of the week (roundMatches).

const entry = (round: number, kickoff: string): XornadaIndexEntry =>
  ({
    matchId: `segunda-${round}-${kickoff.slice(5, 10)}`,
    competitionId: "segunda",
    season: "2026-27",
    round,
    kickoff,
    status: "scheduled",
  }) as XornadaIndexEntry;

const index = [
  entry(4, "2026-10-03T16:00:00Z"),
  entry(5, "2026-10-10T16:00:00Z"),
  entry(6, "2026-10-17T16:00:00Z"),
];
const now = "2026-10-10T17:00:00Z";
const match = (id: string) => ({ matchId: id }) as unknown as PublicMatch;

// A reader over `rows` that records each read: the season, and the ids of
// the rows each second read brings.
function recording(
  rows: readonly XornadaIndexEntry[],
  fail?: "index" | "matches",
) {
  const calls: unknown[] = [];
  const inner = indexReader(
    () => rows,
    (entries) => entries.map((e) => match(e.matchId)),
  );
  const ids = (out: PublicMatch[]) => out.map((m) => m.matchId as string);
  return {
    calls,
    reader: {
      async rounds(season: string) {
        calls.push(["index", season]);
        if (fail === "index") throw new Error("down");
        return inner.rounds(season);
      },
      async homeMatches(selection: Parameters<typeof inner.homeMatches>[0]) {
        if (fail === "matches") throw new Error("down");
        const out = await inner.homeMatches(selection);
        calls.push(["matches", ids(out)]);
        return out;
      },
      async roundMatches(
        season: string,
        rounds: Parameters<typeof inner.roundMatches>[1],
      ) {
        if (fail === "matches") throw new Error("down");
        const out = await inner.roundMatches(season, rounds);
        calls.push(["matches", ids(out)]);
        return out;
      },
    },
  };
}

const fakeReader = (fail?: "index" | "matches") => recording(index, fail);

describe("SPEC-027 readHome", () => {
  it("the current xornada and the arrows of the home week, from one index", async () => {
    const { reader, calls } = fakeReader();
    const out = await readHome(reader, now, "es");
    expect(out.matches.map((m) => m.matchId)).toEqual(["segunda-5-10-10"]);
    expect(out.arrows).toEqual({
      previous: "/es/xornada/2026-10-03",
      next: "/es/xornada/2026-10-17",
    });
    expect(calls).toEqual([
      ["index", "2026-27"],
      ["matches", ["segunda-5-10-10"]],
    ]);
  });
});

describe("SPEC-027 readWeekPage", () => {
  it("a week of the season: the rows of weekXornada and the arrows", async () => {
    const { reader, calls } = fakeReader();
    const out = await readWeekPage(reader, "2026-10-17", "gl", now);
    expect(out).toEqual({
      kind: "page",
      matches: [match("segunda-6-10-17")],
      arrows: { previous: "/", next: null },
    });
    expect(calls).toEqual([
      ["index", "2026-27"],
      ["matches", ["segunda-6-10-17"]],
    ]);
  });

  it("SPEC-060 CA-3 preserves goals on returned week matches", async () => {
    const matchWithGoals = {
      matchId: "segunda-6-10-17",
      goals: [{ team: "home", player: "Hugo Rama", minute: 55 }],
    } as unknown as PublicMatch;
    const reader = indexReader(
      () => index,
      () => [matchWithGoals],
    );
    const out = await readWeekPage(reader, "2026-10-17", "gl", now);
    expect(out.kind).toBe("page");
    if (out.kind === "page") {
      expect(out.matches[0].goals).toEqual([
        { team: "home", player: "Hugo Rama", minute: 55 },
      ]);
    }
  });

  it("the home week and a week outside: decided from the index alone", async () => {
    const { reader, calls } = fakeReader();
    expect(await readWeekPage(reader, "2026-10-10", "gl", now)).toEqual({
      kind: "redirect",
      status: 307,
      location: "/",
    });
    expect(await readWeekPage(reader, "2026-10-24", "gl", now)).toEqual({
      kind: "notFound",
    });
    expect(calls.filter((c) => (c as unknown[])[0] === "matches")).toEqual([]);
  });

  it.each([
    ["no reader", null],
    ["a failed index", fakeReader("index").reader],
    ["failed rows", fakeReader("matches").reader],
  ])("%s → unavailable", async (_, reader) => {
    expect(await readWeekPage(reader, "2026-10-17", "gl", now)).toEqual({
      kind: "unavailable",
    });
  });
});

// SPEC-111 CA-8: / and /api/board read through readHome; on 2026-12-02 it
// asks for J15 and the two J23 matches played that day (CA-1).
describe("SPEC-111 CA-8 readHome with another round played today", () => {
  it("asks for the whole J15 + RSO–RMA + BAR–ATM", async () => {
    const primera = primeraIndex("live", "scheduled");
    const { reader, calls } = recording(primera);
    await readHome(reader, "2026-12-02T19:00:00Z", "gl");
    const asked = calls.filter((c) => (c as unknown[])[0] === "matches");
    expect(asked).toHaveLength(1);
    expect([...((asked[0] as unknown[])[1] as string[])].sort()).toEqual(
      [
        ...primera.filter((e) => e.round === 15).map((e) => e.matchId),
        RSO_RMA_ID,
        BAR_ATM_ID,
      ].sort(),
    );
  });
});
