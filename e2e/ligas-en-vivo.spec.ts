import { expect, type Page, test } from "@playwright/test";
import { es } from "../src/i18n/es";
import { gl } from "../src/i18n/gl";
import { LEAGUES_PREFERENCES_KEY } from "../src/lib/league-preferences";

// SPEC-096: a league that enters the board with a live update respects the
// leagues chosen in «⚙ Ligas». The switch is off (CI): / and /es poll
// /api/board, simulated with page.route (no network). No reader in CI, so
// the page is served unavailable and the first 200 is the served snapshot
// (SPEC-024 CA-4); the next read brings the league in (or takes it out).

const NOW = Date.parse("2026-10-10T17:00:00.000Z");
// 30 s ± 20 %: past the latest request (as in xornada-live.spec.ts).
const POLL = 37_000;

type Competition = "primera-division" | "segunda-division" | "liga-f";
type Match = Record<string, unknown>;

const NAMES: Record<Competition, string> = {
  "primera-division": "Primera División",
  "segunda-division": "Segunda División",
  "liga-f": "Liga F",
};

function match(id: string, competition: Competition, version = 1): Match {
  return {
    matchId: id,
    competitionId: competition,
    competitionName: NAMES[competition],
    tier: competition === "segunda-division" ? 2 : 1,
    round: 9,
    kickoff: "2026-10-10T16:00:00.000Z",
    home: { name: `Local ${id}`, shortName: null },
    away: { name: `Visitante ${id}`, shortName: null },
    status: "live",
    score: { home: 1, away: 0 },
    minute: 50,
    addedMinute: null,
    halfTime: false,
    qualifier: "confirmado",
    version,
    observedAt: new Date(NOW - 30_000).toISOString(),
    decidedAt: new Date(NOW - 25_000).toISOString(),
    homeScoredAt: null,
    awayScoredAt: null,
  };
}

const MEN = [match("p1", "primera-division"), match("s1", "segunda-division")];
const LIGA_F = match("f1", "liga-f");

// Serves the boards in order (the last one forever).
async function routeBoard(page: Page, boards: Match[][]): Promise<void> {
  let n = 0;
  await page.route("**/api/board", (route) => {
    const i = Math.min(n, boards.length - 1);
    n += 1;
    return route.fulfill({
      status: 200,
      headers: { ETag: `"b${i}"`, "Content-Type": "application/json" },
      body: JSON.stringify({ matches: boards[i] }),
    });
  });
}

async function open(
  page: Page,
  path: string,
  preference: readonly string[],
  boards: Match[][],
): Promise<void> {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [LEAGUES_PREFERENCES_KEY, JSON.stringify(preference)] as const,
  );
  await routeBoard(page, boards);
  await page.clock.install({ time: NOW });
  await page.goto(path);
  await expect(page.getByTestId("freshness")).not.toHaveAttribute(
    "data-transport",
    "served",
  );
  // The first request: the served snapshot (SPEC-024 CA-4).
  await page.clock.runFor(POLL);
}

const section = (page: Page, id: string) =>
  page.locator(`section[data-competition="${id}"]`);

const visibleLeagues = (page: Page): Promise<string[]> =>
  page
    .locator("section[data-competition]")
    .evaluateAll((sections) =>
      sections
        .filter((s) => (s as HTMLElement).checkVisibility())
        .map((s) => s.getAttribute("data-competition") ?? ""),
    );

// The filter counters and each header's count, as the screen shows them.
const counts = (page: Page) =>
  page.evaluate(() => ({
    filters: [...document.querySelectorAll<HTMLElement>("[data-count]")].map(
      (el) => `${el.dataset.count}=${el.textContent}`,
    ),
    headers: [
      ...document.querySelectorAll<HTMLElement>("[data-competition-count]"),
    ].map(
      (el) =>
        `${el.dataset.competitionCount}/${el.dataset.show}:${el.hidden ? "hidden" : (el.querySelector("[data-n]")?.textContent ?? "")}`,
    ),
  }));

// SPEC-096 CA-3: a cold load of the same final board with the same
// preference, in a page of its own.
async function coldCounts(
  page: Page,
  path: string,
  preference: readonly string[],
  board: Match[],
) {
  const cold = await page.context().newPage();
  await open(cold, path, preference, [board]);
  await expect(cold.getByTestId("match-row")).toHaveCount(board.length);
  const result = await counts(cold);
  await cold.close();
  return result;
}

const WITHOUT_LIGA_F = ["primera-division", "segunda-division"];
// SPEC-116 CA-8: the leagues hidden live on <html>, no longer on the section.
const LIGA_F_HIDDEN = /(^| )liga-f( |$)/;

for (const route of [
  { path: "/", lang: "gl", dict: gl },
  { path: "/es", lang: "es", dict: es },
] as const) {
  test.describe(`SPEC-096 ${route.path} (${route.lang})`, () => {
    test("CA-2 a league that enters live, out of the preference, stays hidden", async ({
      page,
    }) => {
      await open(page, route.path, WITHOUT_LIGA_F, [MEN, [...MEN, LIGA_F]]);
      await expect(page.getByTestId("match-row")).toHaveCount(MEN.length);
      await expect(section(page, "liga-f")).toHaveCount(0);
      expect(await visibleLeagues(page)).toEqual(WITHOUT_LIGA_F);

      await page.clock.runFor(POLL);
      await expect(page.getByTestId("match-row")).toHaveCount(MEN.length + 1);
      const ligaF = section(page, "liga-f");
      await expect(ligaF).toHaveCount(1);
      await expect(page.locator("html")).toHaveAttribute(
        "data-hidden-competitions",
        LIGA_F_HIDDEN,
      );
      expect(await ligaF.evaluate((s) => s.checkVisibility())).toBe(false);
      expect(await visibleLeagues(page)).toEqual(WITHOUT_LIGA_F);
      await expect(page.getByTestId("xornada-empty")).toBeHidden();

      // CA-4: a section already marked that React repaints stays hidden.
      await page.unroute("**/api/board");
      await routeBoard(page, [[...MEN, match("f1", "liga-f", 2)]]);
      await page.clock.runFor(POLL);
      await expect(page.locator("html")).toHaveAttribute(
        "data-hidden-competitions",
        LIGA_F_HIDDEN,
      );
      expect(await ligaF.evaluate((s) => s.checkVisibility())).toBe(false);
      expect(await visibleLeagues(page)).toEqual(WITHOUT_LIGA_F);

      // CA-3: the counters are those of a cold load of the same board.
      expect(await counts(page)).toEqual(
        await coldCounts(page, route.path, WITHOUT_LIGA_F, [
          ...MEN,
          match("f1", "liga-f", 2),
        ]),
      );
    });

    test("CA-3 the only chosen league entering live clears the empty state", async ({
      page,
    }) => {
      const empty = page.getByTestId("xornada-empty");
      await open(page, route.path, ["liga-f"], [MEN, [...MEN, LIGA_F]]);
      await expect(page.getByTestId("match-row")).toHaveCount(MEN.length);
      await expect(empty).toBeVisible();
      await expect(empty).toHaveText(route.dict.xornada.leaguesEmpty);
      expect(await visibleLeagues(page)).toEqual([]);

      await page.clock.runFor(POLL);
      await expect(section(page, "liga-f")).toHaveCount(1);
      await expect(empty).toBeHidden();
      expect(await visibleLeagues(page)).toEqual(["liga-f"]);
      await expect(page.locator("html")).not.toHaveAttribute(
        "data-hidden-competitions",
        LIGA_F_HIDDEN,
      );
      expect(await counts(page)).toEqual(
        await coldCounts(page, route.path, ["liga-f"], [...MEN, LIGA_F]),
      );
    });

    test("CA-3 the only chosen league leaving live shows the leagues' empty state", async ({
      page,
    }) => {
      const empty = page.getByTestId("xornada-empty");
      await open(page, route.path, ["liga-f"], [[...MEN, LIGA_F], MEN]);
      await expect(page.getByTestId("match-row")).toHaveCount(MEN.length + 1);
      await expect(empty).toBeHidden();
      expect(await visibleLeagues(page)).toEqual(["liga-f"]);

      await page.clock.runFor(POLL);
      await expect(section(page, "liga-f")).toHaveCount(0);
      await expect(empty).toBeVisible();
      await expect(empty).toHaveText(route.dict.xornada.leaguesEmpty);
      expect(await visibleLeagues(page)).toEqual([]);
      expect(await counts(page)).toEqual(
        await coldCounts(page, route.path, ["liga-f"], MEN),
      );
    });

    // SPEC-116 CA-5: born hidden. A MutationObserver reads its visibility in
    // the very callback of the insertion, before any effect or repaint.
    test("SPEC-116 CA-5 the league entering live is hidden when it is inserted", async ({
      page,
    }) => {
      await open(page, route.path, WITHOUT_LIGA_F, [MEN, [...MEN, LIGA_F]]);
      await expect(section(page, "liga-f")).toHaveCount(0);
      await page.evaluate(() => {
        const w = window as unknown as { __born: boolean[] };
        w.__born = [];
        new MutationObserver((records) => {
          for (const record of records)
            for (const node of record.addedNodes) {
              if (!(node instanceof HTMLElement)) continue;
              const found = node.matches('section[data-competition="liga-f"]')
                ? [node]
                : [
                    ...node.querySelectorAll<HTMLElement>(
                      'section[data-competition="liga-f"]',
                    ),
                  ];
              for (const s of found) w.__born.push(s.checkVisibility());
            }
        }).observe(document.body, { childList: true, subtree: true });
      });

      await page.clock.runFor(POLL);
      await expect(section(page, "liga-f")).toHaveCount(1);
      const born = await page.evaluate(
        () => (window as unknown as { __born: boolean[] }).__born,
      );
      expect(born.length).toBeGreaterThan(0);
      expect(born.every((visible) => visible === false)).toBe(true);
      expect(await visibleLeagues(page)).toEqual(WITHOUT_LIGA_F);
      await expect(page.getByTestId("xornada-empty")).toBeHidden();
      // Counts as SPEC-096 CA-3: those of a cold load of the same board.
      expect(await counts(page)).toEqual(
        await coldCounts(page, route.path, WITHOUT_LIGA_F, [...MEN, LIGA_F]),
      );
    });
  });
}
