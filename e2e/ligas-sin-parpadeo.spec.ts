import { expect, type Page, test } from "@playwright/test";
import { es } from "../src/i18n/es";
import { gl } from "../src/i18n/gl";
import {
  HIDDEN_LEAGUES_KEY,
  LEAGUES_PREFERENCES_KEY,
} from "../src/lib/league-preferences";
import { openFilters } from "./filters-panel";

// SPEC-116: the leagues filter never switches on or off by itself. Over the
// demo (five men's leagues) at 390 px: no flash on load (CA-4), the last
// real league (CA-3), two tabs (CA-6) and storage blocked or full (CA-7).

const routes = [
  { path: "/demo/xornada", lang: "gl", dict: gl },
  { path: "/es/demo/xornada", lang: "es", dict: es },
] as const;

const MOBILE = { width: 390, height: 844 };
const HIDDEN = "segunda-division";
const OTHER = "tercera-rfef-g1";
const DEMO_LEAGUES = [
  "primera-division",
  "segunda-division",
  "primera-rfef-g1",
  "segunda-rfef-g1",
  "tercera-rfef-g1",
];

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

const seed = (page: Page, key: string, value: readonly string[]) =>
  page.addInitScript(
    ([k, v]) => {
      // Only on the first load of the page's storage: a later navigation
      // keeps what the screen wrote.
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      window.localStorage.setItem(k, v);
    },
    [key, JSON.stringify(value)] as const,
  );

const openLeagues = async (page: Page) => {
  await openFilters(page);
  await page.getByTestId("leagues-preferences-trigger").click();
  await expect(page.getByTestId("leagues-preferences-dialog")).toBeVisible();
};

const stored = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), HIDDEN_LEAGUES_KEY);

for (const route of routes) {
  test.describe(`SPEC-116 ${route.path} (${route.lang})`, () => {
    test.use({ viewport: MOBILE });

    test("CA-4 a hidden league is never painted, before or after hydration", async ({
      page,
    }) => {
      const messages: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" || m.type() === "warning")
          messages.push(m.text());
      });
      await seed(page, HIDDEN_LEAGUES_KEY, [HIDDEN]);
      // Every frame from the very start: is the section there, is it shown?
      await page.addInitScript((id) => {
        const w = window as unknown as {
          __frames: { present: boolean; visible: boolean }[];
        };
        w.__frames = [];
        const sample = () => {
          const s = document.querySelector<HTMLElement>(
            `section[data-competition="${id}"]`,
          );
          w.__frames.push({
            present: s !== null,
            visible: s?.checkVisibility() ?? false,
          });
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }, HIDDEN);
      // The scripts arrive 3 s late; the stylesheets (render-blocking, not
      // hydration) come at once.
      await page.route("**/_next/static/**", async (r) => {
        if (!r.request().url().endsWith(".css"))
          await new Promise((done) => setTimeout(done, 3_000));
        await r.continue();
      });
      await page.goto(route.path, { waitUntil: "commit" });

      // Before hydration: in the DOM, not shown; the others are.
      await expect(section(page, HIDDEN)).toHaveCount(1);
      await page.waitForFunction(() =>
        [
          ...document.querySelectorAll<HTMLLinkElement>(
            'link[rel="stylesheet"]',
          ),
        ].every((link) => link.sheet !== null),
      );
      expect(await page.getByTestId("filters-badge").count()).toBe(0);
      expect(
        await section(page, HIDDEN).evaluate((s) => s.checkVisibility()),
      ).toBe(false);
      expect(await visibleLeagues(page)).toEqual(
        DEMO_LEAGUES.filter((id) => id !== HIDDEN),
      );

      // Hydrated: the badge comes with the store.
      await expect(page.getByTestId("filters-badge")).toHaveText("1", {
        timeout: 15_000,
      });
      await page.waitForTimeout(2_000);
      const frames = await page.evaluate(
        () =>
          (
            window as unknown as {
              __frames: { present: boolean; visible: boolean }[];
            }
          ).__frames,
      );
      expect(frames.filter((f) => f.present).length).toBeGreaterThan(10);
      expect(frames.filter((f) => f.visible)).toEqual([]);
      expect(await visibleLeagues(page)).toEqual(
        DEMO_LEAGUES.filter((id) => id !== HIDDEN),
      );
      // CA-8: no hydration warnings.
      expect(messages.filter((t) => /hydrat/i.test(t))).toEqual([]);
    });

    test("CA-3 a v1 with one known league and an unknown id: its switch is disabled", async ({
      page,
    }) => {
      await seed(page, LEAGUES_PREFERENCES_KEY, ["liga-f", "foo"]);
      await page.goto(route.path);
      await expect(page.getByTestId("xornada-empty")).toHaveText(
        route.dict.xornada.leaguesEmpty,
      );
      await openLeagues(page);
      const ligaF = page.getByTestId("toggle-competition-liga-f");
      await expect(ligaF).toBeChecked();
      await expect(ligaF).toBeDisabled();
      await expect(
        page.getByTestId("leagues-preferences-dialog"),
      ).toContainText(route.dict.competitions.atLeastOne);
      for (const id of DEMO_LEAGUES) {
        await expect(
          page.getByTestId(`toggle-competition-${id}`),
        ).not.toBeChecked();
        await expect(
          page.getByTestId(`toggle-competition-${id}`),
        ).toBeEnabled();
      }
      // Migrated: v2 written, v1 gone.
      expect(
        await page.evaluate(
          (k) => localStorage.getItem(k),
          LEAGUES_PREFERENCES_KEY,
        ),
      ).toBeNull();
      expect(JSON.parse((await stored(page)) ?? "[]")).not.toContain("liga-f");
    });

    test("CA-7 storage blocked or full: the change holds in memory", async ({
      page,
    }) => {
      for (const mode of ["blocked", "full"] as const) {
        const errors: string[] = [];
        const p = await page.context().newPage();
        p.on("pageerror", (e) => errors.push(e.message));
        await p.addInitScript((m) => {
          if (m === "blocked")
            Object.defineProperty(window, "localStorage", {
              configurable: true,
              get() {
                throw new DOMException("insecure", "SecurityError");
              },
            });
          else
            Storage.prototype.setItem = () => {
              throw new DOMException("full", "QuotaExceededError");
            };
        }, mode);
        await p.goto(route.path);
        const badge = p.getByTestId("filters-badge");
        await openLeagues(p);
        await p.getByTestId(`toggle-competition-${HIDDEN}`).click();
        await expect(badge).toHaveText("1");
        await expect(p.locator("html")).toHaveAttribute(
          "data-hidden-competitions",
          HIDDEN,
        );
        expect(await visibleLeagues(p)).toEqual(
          DEMO_LEAGUES.filter((id) => id !== HIDDEN),
        );
        await p.getByTestId(`toggle-competition-${HIDDEN}`).click();
        await expect(badge).toHaveCount(0);
        expect(await visibleLeagues(p)).toEqual(DEMO_LEAGUES);
        expect(errors, mode).toEqual([]);
        await p.close();
      }
    });
  });
}

test.describe("SPEC-116 CA-6 two tabs", () => {
  test.use({ viewport: MOBILE });

  test("what one tab hides, the other hides too, without reloading", async ({
    page: a,
  }) => {
    const b = await a.context().newPage();
    await a.goto("/demo/xornada");
    await b.goto("/demo/xornada");
    await expect(a.getByTestId("filters-toggle")).toHaveAttribute(
      "aria-label",
      gl.xornada.filters,
    );
    await openLeagues(b);

    // A hides X: B follows, panel and button included.
    await openLeagues(a);
    await a.getByTestId(`toggle-competition-${HIDDEN}`).click();
    await expect
      .poll(() => section(b, HIDDEN).evaluate((s) => s.checkVisibility()), {
        timeout: 2_000,
      })
      .toBe(false);
    await expect(b.getByTestId(`toggle-competition-${HIDDEN}`)).not.toBeChecked(
      {
        timeout: 2_000,
      },
    );
    await expect(b.getByTestId("filters-toggle")).toHaveAttribute(
      "aria-label",
      gl.xornada.filtersActive.one.replace("{n}", "1"),
      { timeout: 2_000 },
    );

    // B hides Y afterwards: X stays hidden in both, v2 = [X, Y].
    await b.getByTestId(`toggle-competition-${OTHER}`).click();
    for (const p of [a, b]) {
      await expect
        .poll(() => visibleLeagues(p), { timeout: 2_000 })
        .toEqual(DEMO_LEAGUES.filter((id) => id !== HIDDEN && id !== OTHER));
      await expect(
        p.getByTestId(`toggle-competition-${HIDDEN}`),
      ).not.toBeChecked();
      await expect(
        p.getByTestId(`toggle-competition-${OTHER}`),
      ).not.toBeChecked();
    }
    expect(JSON.parse((await stored(a)) ?? "null")).toEqual([HIDDEN, OTHER]);

    // Todas in A: B without hidden leagues nor badge.
    await a.getByTestId("preset-all").click();
    await expect
      .poll(() => visibleLeagues(b), { timeout: 2_000 })
      .toEqual(DEMO_LEAGUES);
    await expect(b.getByTestId("filters-badge")).toHaveCount(0);
    await b.close();
  });
});
