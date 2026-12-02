import { describe, expect, it } from "vitest";
import * as filterModule from "./filter";
import {
  activeFilterCount,
  competitionCounts,
  countFilters,
  EMPTY_STATE,
  emptyReason,
  formatCount,
  fragmentOf,
  parseFragment,
  roundBlockShown,
  rowMatches,
  toggleDay,
  withFilter,
} from "./filter";

const DAYS = ["2026-10-02", "2026-10-03", "2026-10-04"];

// SPEC-023 CA-4: day and filter live in the fragment.
describe("SPEC-023 CA-4 parseFragment", () => {
  it.each([
    ["", EMPTY_STATE],
    ["#", EMPTY_STATE],
    ["#d=2026-10-03", { day: "2026-10-03", filter: null }],
    ["#f=live", { day: null, filter: "live" }],
    ["#f=finished", { day: null, filter: "finished" }],
    ["#d=2026-10-04&f=finished", { day: "2026-10-04", filter: "finished" }],
    ["d=2026-10-04&f=live", { day: "2026-10-04", filter: "live" }],
    // Invalid values are ignored one by one: whole xornada, Todos.
    ["#d=2026-10-09", EMPTY_STATE],
    ["#d=03-10-2026&f=live", { day: null, filter: "live" }],
    ["#f=scheduled", EMPTY_STATE],
    ["#d=2026-10-02&f=LIVE", { day: "2026-10-02", filter: null }],
    ["#competition-primera-division", EMPTY_STATE],
    ["#d=%zz", EMPTY_STATE],
  ])("%s", (hash, state) => {
    expect(parseFragment(hash, DAYS)).toEqual(state);
  });
});

describe("SPEC-023 CA-4 fragmentOf", () => {
  it.each([
    [EMPTY_STATE, ""],
    [{ day: "2026-10-11", filter: null }, "#d=2026-10-11"],
    [{ day: null, filter: "live" }, "#f=live"],
    [{ day: "2026-10-11", filter: "finished" }, "#d=2026-10-11&f=finished"],
  ] as const)("%j → %s", (state, hash) => {
    expect(fragmentOf(state)).toBe(hash);
  });

  it("round-trips through parseFragment", () => {
    const state = { day: "2026-10-03", filter: "live" } as const;
    expect(parseFragment(fragmentOf(state), DAYS)).toEqual(state);
  });
});

describe("SPEC-023 CA-2 toggleDay, CA-3 withFilter", () => {
  it("choosing a day selects it; choosing the selected one clears it", () => {
    const one = toggleDay(EMPTY_STATE, "2026-10-03");
    expect(one).toEqual({ day: "2026-10-03", filter: null });
    expect(toggleDay(one, "2026-10-04").day).toBe("2026-10-04");
    expect(toggleDay(one, "2026-10-03")).toEqual(EMPTY_STATE);
  });

  it("the filter combines with the day", () => {
    const state = withFilter({ day: "2026-10-03", filter: null }, "finished");
    expect(state).toEqual({ day: "2026-10-03", filter: "finished" });
    expect(withFilter(state, null)).toEqual({
      day: "2026-10-03",
      filter: null,
    });
  });
});

describe("SPEC-023 CA-2/CA-3 rowMatches", () => {
  const row = (status: string, day = "2026-10-03") => ({ status, day });

  it("with no state every row passes", () => {
    for (const status of [
      "scheduled",
      "live",
      "finished",
      "postponed",
      "suspended",
    ])
      expect(rowMatches(row(status), EMPTY_STATE)).toBe(true);
  });

  it("En xogo is live only; Rematados is finished only", () => {
    const live = { day: null, filter: "live" } as const;
    const finished = { day: null, filter: "finished" } as const;
    expect(rowMatches(row("live"), live)).toBe(true);
    expect(rowMatches(row("suspended"), live)).toBe(false);
    expect(rowMatches(row("scheduled"), live)).toBe(false);
    expect(rowMatches(row("finished"), finished)).toBe(true);
    expect(rowMatches(row("live"), finished)).toBe(false);
  });

  it("the day keeps only its rows, and combines with the filter", () => {
    const state = { day: "2026-10-03", filter: "live" } as const;
    expect(rowMatches(row("live", "2026-10-03"), state)).toBe(true);
    expect(rowMatches(row("live", "2026-10-04"), state)).toBe(false);
    expect(rowMatches(row("finished", "2026-10-03"), state)).toBe(false);
  });
});

describe("SPEC-023 CA-3 countFilters", () => {
  const rows = [
    { status: "live", day: "2026-10-03" },
    { status: "live", day: "2026-10-04" },
    { status: "finished", day: "2026-10-03" },
    { status: "scheduled", day: "2026-10-03" },
    { status: "suspended", day: "2026-10-04" },
  ];

  it("counts over the whole xornada with no day", () => {
    expect(countFilters(rows, null)).toEqual({ all: 5, live: 2, finished: 1 });
  });

  it("counts over the chosen day", () => {
    expect(countFilters(rows, "2026-10-03")).toEqual({
      all: 3,
      live: 1,
      finished: 1,
    });
    expect(countFilters(rows, "2026-10-09")).toEqual({
      all: 0,
      live: 0,
      finished: 0,
    });
  });
});

// SPEC-023 iteration 2 (F-4): the sidebar and each header follow the day and
// the filter chosen.
describe("SPEC-023 F-4 competitionCounts", () => {
  const rows = [
    { status: "live", day: "2026-10-03" },
    { status: "live", day: "2026-10-04" },
    { status: "finished", day: "2026-10-03" },
    { status: "scheduled", day: "2026-10-04" },
  ];

  it("the whole xornada with no state", () => {
    expect(competitionCounts(rows, EMPTY_STATE)).toEqual({
      matching: 4,
      live: 2,
    });
  });

  it("only the rows of the chosen day", () => {
    expect(
      competitionCounts(rows, { day: "2026-10-03", filter: null }),
    ).toEqual({ matching: 2, live: 1 });
  });

  it("only the rows of the chosen filter, combined with the day", () => {
    expect(competitionCounts(rows, { day: null, filter: "finished" })).toEqual({
      matching: 1,
      live: 0,
    });
    expect(
      competitionCounts(rows, { day: "2026-10-04", filter: "live" }),
    ).toEqual({ matching: 1, live: 1 });
  });
});

// SPEC-023 iteration 2 (B-3): «1 partido», «N partidos».
describe("SPEC-023 B-3 formatCount", () => {
  const templates = { one: "{n} partido", other: "{n} partidos" };
  it.each([
    [0, "0 partidos"],
    [1, "1 partido"],
    [2, "2 partidos"],
    [11, "11 partidos"],
  ])("%i → %s", (n, text) => {
    expect(formatCount(templates, n)).toBe(text);
  });
});

// SPEC-028 CA-2: a sidebar anchor in the fragment is not filter state.
describe("SPEC-028 CA-2 parseFragment ignores #xornada-<id>", () => {
  it.each(["#xornada-primera-division", "#xornada-segunda-federacion-g1"])(
    "%s → whole xornada, Todos",
    (hash) => {
      expect(parseFragment(hash, DAYS)).toEqual(EMPTY_STATE);
    },
  );
});

// SPEC-040 CA-3 (replaces SPEC-033 CA-3's headers): there are no day groups
// left to show or hide; the rows and the competitions are all there is.
describe("SPEC-040 CA-3 no day groups", () => {
  it("dayGroupView is gone", () => {
    expect(filterModule).not.toHaveProperty("dayGroupView");
  });

  it("a day and a filter still decide every row on its own", () => {
    const rows = [
      { status: "finished", day: "2026-10-03" },
      { status: "scheduled", day: "2026-10-03" },
      { status: "scheduled", day: "2026-10-04" },
    ];
    const state = { day: "2026-10-03", filter: "finished" as const };
    expect(rows.map((row) => rowMatches(row, state))).toEqual([
      true,
      false,
      false,
    ]);
  });
});

// SPEC-082 CA-5: the number on the folded filters button.
describe("SPEC-082 CA-5 activeFilterCount", () => {
  it.each([
    [EMPTY_STATE, [], 0],
    [{ day: null, filter: "live" }, [], 1],
    [{ day: null, filter: "finished" }, [], 1],
    [EMPTY_STATE, ["liga-f"], 1],
    [EMPTY_STATE, ["liga-f", "primera-division"], 1],
    [{ day: null, filter: "live" }, ["liga-f"], 2],
    // The day is the strip's, outside the panel: it never counts.
    [{ day: "2026-10-03", filter: null }, [], 0],
    [{ day: "2026-10-03", filter: "finished" }, ["tercera-rfef-g1"], 2],
  ] as const)("%o with hidden %o → %i", (state, hidden, n) => {
    expect(activeFilterCount(state, hidden)).toBe(n);
  });
});

// SPEC-083 CA-4: why nothing is left on the screen. The leagues, when no
// chosen league has a section; the status filter otherwise.
describe("SPEC-083 CA-4 emptyReason", () => {
  const s = (userHidden: boolean, anyMatch: boolean) => ({
    userHidden,
    anyMatch,
  });

  it("nothing to say while a section shows", () => {
    expect(emptyReason([s(false, true), s(true, true)])).toBeNull();
  });

  it("the leagues when every section is of a league not chosen", () => {
    expect(emptyReason([s(true, true), s(true, false)])).toBe("leagues");
  });

  it("the status filter when a chosen league has no matching row", () => {
    expect(emptyReason([s(false, false), s(true, true)])).toBe("filter");
  });

  it("the status filter when there are no sections at all", () => {
    expect(emptyReason([])).toBe("filter");
  });
});

// SPEC-111 CA-5: the head of a block of another round goes with its rows: it
// is hidden while the state leaves none of them, and comes back with them.
describe("SPEC-111 CA-5 roundBlockShown", () => {
  const block = [
    { status: "live", day: "2026-10-03" },
    { status: "scheduled", day: "2026-10-03" },
  ];

  it.each([
    [{ day: null, filter: null }, true],
    [{ day: "2026-10-03", filter: null }, true],
    [{ day: "2026-10-04", filter: null }, false],
    [{ day: null, filter: "live" }, true],
    [{ day: null, filter: "finished" }, false],
    [{ day: "2026-10-03", filter: "finished" }, false],
  ] as const)("%o → %s", (state, shown) => {
    expect(roundBlockShown(block, state)).toBe(shown);
  });

  it("an empty block is never shown", () => {
    expect(roundBlockShown([], EMPTY_STATE)).toBe(false);
  });
});
