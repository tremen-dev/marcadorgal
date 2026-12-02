import { mkdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { es } from "../src/i18n/es";
import { gl } from "../src/i18n/gl";
import { LEAGUES_PREFERENCE_EVENT } from "../src/lib/league-preferences";
import { DEMO_MATCHES } from "../src/xornada/demo";

// SPEC-111 CA-7 (CA-4, CA-5): over the demo (Friday 2 to Monday 5 of
// October 2026), Primera has its J8 and a match of its J12 on Saturday 3.
// The card keeps J8 in its summary and opens a block «xornada 12» /
// «jornada 12» before that row; a day or a status without it hides the head.
// Captures: QA_CAPTURE_DIR=docs/epicas/EPIC-FIX/_qa/SPEC-111
const routes = [
  { path: "/demo/xornada", lang: "gl", dict: gl },
  { path: "/es/demo/xornada", lang: "es", dict: es },
] as const;

const CAPTURES = process.env.QA_CAPTURE_DIR;
const PRIMERA = "primera-division";
const OTHER = DEMO_MATCHES.find(
  (m) => m.competitionId === PRIMERA && m.round !== 8,
);
const MAIN_IDS = DEMO_MATCHES.filter(
  (m) => m.competitionId === PRIMERA && m.round === 8,
).map((m) => m.matchId);

const round = (dict: typeof gl | typeof es, n: number) =>
  dict.xornada.round.replace("{n}", String(n));

async function capture(page: Page, name: string) {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${CAPTURES}/${name}.png`, fullPage: true });
}

// Where each row stands against the head: -1 before it, 1 after it.
const sides = (page: Page) =>
  page.locator(`section[data-competition="${PRIMERA}"]`).evaluate((section) => {
    const head = section.querySelector('[data-testid="round-block-head"]');
    return Object.fromEntries(
      [...section.querySelectorAll("li[data-match-id]")].map((row) => [
        row.getAttribute("data-match-id") ?? "",
        head === null
          ? 0
          : head.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING
            ? 1
            : -1,
      ]),
    );
  });

test("the demo has one Primera match of another round, on Saturday 3", () => {
  expect(OTHER?.round).toBe(12);
  expect(OTHER?.kickoff.slice(0, 10)).toBe("2026-10-03");
});

for (const route of routes) {
  test.describe(`SPEC-111 ${route.path} (${route.lang})`, () => {
    test("CA-4/CA-7 the main round in the summary, the other one heading its row", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(route.path);
      const section = page.locator(`section[data-competition="${PRIMERA}"]`);
      await expect(section.getByTestId("competition-round")).toHaveText(
        round(route.dict, 8),
      );
      // Only Primera mixes rounds: one block head on the screen.
      await expect(page.getByTestId("round-block-head")).toHaveCount(1);
      const head = section.getByTestId("round-block-head");
      await expect(head).toBeVisible();
      await expect(head).toHaveText(round(route.dict, 12));
      const seen = await sides(page);
      for (const id of MAIN_IDS) expect(seen[id], id).toBe(-1);
      expect(seen[OTHER?.matchId ?? ""]).toBe(1);
      await section.scrollIntoViewIfNeeded();
      await capture(page, `bloques-${route.lang}-1440`);
    });

    test("CA-4/CA-7 on mobile too, the head says its round", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 900 });
      await page.goto(route.path);
      const head = page
        .locator(`section[data-competition="${PRIMERA}"]`)
        .getByTestId("round-block-head");
      await expect(head).toBeVisible();
      await expect(head).toHaveText(round(route.dict, 12));
      await head.scrollIntoViewIfNeeded();
      await capture(page, `bloques-${route.lang}-360`);
    });

    test("CA-5/CA-7 a day without that match hides the head; it comes back with its row", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(`${route.path}#d=2026-10-04`);
      const section = page.locator(`section[data-competition="${PRIMERA}"]`);
      const head = section.getByTestId("round-block-head");
      // Sunday has Betis–Deportivo (J8): the card stays, the head goes.
      await expect(section).toBeVisible();
      await expect(head).toBeHidden();
      await capture(page, `bloques-${route.lang}-dia-sen-partido`);
      await page.goto(`${route.path}#d=2026-10-03`);
      await expect(head).toBeVisible();
      await page.goto(`${route.path}#d=2026-10-04`);
      await expect(head).toBeHidden();
      // Clearing the day (toggling it in the strip) shows it again.
      await page.locator('a[data-day-link="2026-10-04"]').click();
      await expect(head).toBeVisible();
    });

    test("CA-5 a status filter without that match hides the head", async ({
      page,
    }) => {
      await page.goto(`${route.path}#f=live`);
      const head = page
        .locator(`section[data-competition="${PRIMERA}"]`)
        .getByTestId("round-block-head");
      await expect(head).toBeHidden();
      await page.goto(`${route.path}#f=finished`);
      await expect(head).toBeHidden();
      await page.goto(route.path);
      await expect(head).toBeVisible();
    });

    test("CA-5 the leagues: hidden with its card, back with it", async ({
      page,
    }) => {
      await page.goto(route.path);
      const section = page.locator(`section[data-competition="${PRIMERA}"]`);
      const head = section.getByTestId("round-block-head");
      await expect(head).toBeVisible();
      const leagues = (ids: string[]) =>
        page.evaluate(
          ([event, detail]) =>
            window.dispatchEvent(new CustomEvent(event, { detail })),
          [LEAGUES_PREFERENCE_EVENT, ids] as const,
        );
      await leagues(["segunda-division"]);
      await expect(section).toBeHidden();
      await expect(head).toBeHidden();
      await leagues([
        "primera-division",
        "segunda-division",
        "primera-rfef-g1",
        "segunda-rfef-g1",
        "tercera-rfef-g1",
      ]);
      await expect(section).toBeVisible();
      await expect(head).toBeVisible();
    });
  });
}
