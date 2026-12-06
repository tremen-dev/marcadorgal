import { describe, expect, it } from "vitest";
import { indexWeeks } from "./fixtures/index-helpers";
import {
  BAR_ATM_ID,
  primeraIndex,
  RSO_RMA_ID,
} from "./fixtures/primera-2026-12-02";

// SPEC-113: over the summary per round of the index.
const { homeArrows, homeWeek, homeWeeks, weekXornada } = indexWeeks;

// SPEC-111 CA-6: the matches that enter / by CA-1/CA-2 (another round played
// today) are not a chosen round, so the mixed home (SPEC-092 CA-1/CA-2) and
// the navigation (SPEC-027) do not change. Index of 2026-12-02 (fixture).

const NOW = "2026-12-02T19:00:00Z";
const index = primeraIndex("live", "scheduled");
const february = primeraIndex("live", "scheduled", {
  rso: "2027-02-07T16:00:00Z",
  bar: "2027-02-07T16:00:00Z",
});

describe("SPEC-111 CA-6 the home and its navigation", () => {
  it("homeWeeks and homeWeek: only the week of J15", () => {
    expect(homeWeeks(index, NOW)).toEqual(["2026-12-05"]);
    expect(homeWeek(index, NOW)).toBe("2026-12-05");
    expect(homeArrows(index, NOW, "gl")).toEqual({
      previous: "/xornada/2026-11-28",
      next: "/xornada/2027-02-06",
    });
  });

  it("the same as if the two J23 matches were played on 2027-02-07", () => {
    expect(homeWeeks(index, NOW)).toEqual(homeWeeks(february, NOW));
    expect(homeWeek(index, NOW)).toBe(homeWeek(february, NOW));
    for (const locale of ["gl", "es"] as const)
      expect(homeArrows(index, NOW, locale)).toEqual(
        homeArrows(february, NOW, locale),
      );
  });

  it("the week of J23 (2027-02-06) still has RSO–RMA and BAR–ATM", () => {
    const ids = weekXornada(index, "2027-02-06").map((e) => e.matchId);
    expect(ids).toContain(RSO_RMA_ID);
    expect(ids).toContain(BAR_ATM_ID);
    expect(ids).toHaveLength(10);
  });
});
