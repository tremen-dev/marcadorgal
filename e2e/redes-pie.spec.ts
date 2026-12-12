import { mkdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { es } from "../src/i18n/es";
import { gl } from "../src/i18n/gl";
import { SOCIAL_PROFILES } from "../src/lib/social-profiles";
import { WORN_COLORS, wearMoment } from "./momento";

// SPEC-115 CA-11: a fixed moment, whatever the hour of the run.
test.beforeEach(async ({ context }) => {
  await wearMoment(context);
});

// SPEC-109: the links to marcador.gal's accounts in the footer. Plain links,
// nothing of X or Instagram is loaded.

const CAPTURES = "_qa/SPEC-109";
const pages = [
  { path: "/", dict: gl },
  { path: "/es", dict: es },
  { path: "/aviso-legal", dict: gl },
  { path: "/es/aviso-legal", dict: es },
] as const;

const THIRD_PARTY =
  /(?:^|\.)(?:x\.com|twitter\.com|twimg\.com|instagram\.com|cdninstagram\.com|facebook\.com|fbcdn\.net)$/;

const rgb = (hex: string): string => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

const noPageScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  );

/** Tabs from the last legal link until `testId` holds the focus. */
async function tabTo(page: Page, testId: string) {
  await page.getByTestId("link-cookies").focus();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    const active = await page.evaluate(() =>
      document.activeElement?.getAttribute("data-testid"),
    );
    if (active === testId) return;
  }
  throw new Error(`Tab never reached ${testId}`);
}

for (const { path, dict } of pages)
  for (const width of [360, 1440])
    test(`SPEC-109 CA-2/3/4 ${path} at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const footer = page.getByTestId("app-footer");
      const group = footer.getByTestId("footer-social");
      await expect(group.locator("a")).toHaveCount(2);

      const links = [
        {
          id: "social-x",
          name: dict.footer.social.x,
          url: SOCIAL_PROFILES.x.url,
        },
        {
          id: "social-instagram",
          name: dict.footer.social.instagram,
          url: SOCIAL_PROFILES.instagram.url,
        },
      ];
      for (const { id, name, url } of links) {
        // CA-3: reachable by its accessible name, inside the footer.
        const link = footer.getByRole("link", { name, exact: true });
        await expect(link).toHaveCount(1);
        await expect(link).toHaveAttribute("data-testid", id);
        await expect(link).toHaveAttribute("href", url);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "me noopener");
        // CA-4: visible, a 44 × 44 px target, a 20 px icon.
        await expect(link).toBeVisible();
        const box = await link.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
        const icon = await link.locator("svg").boundingBox();
        expect(icon?.width).toBe(20);
        expect(icon?.height).toBe(20);
        await expect(link).toHaveCSS("color", rgb(WORN_COLORS.fgMuted.value));
      }
      // Right before gl·es.
      const order = await footer.evaluate((el) => {
        const social = el.querySelector('[data-testid="footer-social"]');
        const locales = el.querySelector('[data-testid="locale-switch"]');
        return social && locales
          ? social.compareDocumentPosition(locales) &
              Node.DOCUMENT_POSITION_FOLLOWING
          : 0;
      });
      expect(order).toBeGreaterThan(0);
      expect(await noPageScroll(page)).toBe(true);

      // CA-4: the keyboard focus wears the global ring in --marca.
      for (const { id } of links) {
        await tabTo(page, id);
        const focused = footer.getByTestId(id);
        await expect(focused).toHaveCSS("outline-style", "solid");
        await expect(focused).toHaveCSS(
          "outline-color",
          rgb(WORN_COLORS.brand.value),
        );
      }
      if (path === "/" || path === "/es") {
        mkdirSync(CAPTURES, { recursive: true });
        await footer.getByTestId("social-x").focus();
        await footer.screenshot({
          path: `${CAPTURES}/ca4-${path === "/" ? "gl" : "es"}-${width}.png`,
        });
      }
    });

for (const { path } of pages.filter((p) => p.path !== "/es/aviso-legal"))
  test(`SPEC-109 CA-5 ${path}: nothing from X or Instagram is loaded`, async ({
    page,
  }) => {
    const hosts: string[] = [];
    page.on("request", (request) => {
      hosts.push(new URL(request.url()).hostname);
    });
    await page.goto(path, { waitUntil: "networkidle" });
    expect(hosts.length).toBeGreaterThan(0);
    expect(hosts.filter((host) => THIRD_PARTY.test(host))).toEqual([]);
    const embedded = await page.evaluate(() =>
      [...document.querySelectorAll("script, iframe, img, link")]
        .map(
          (el) =>
            el.getAttribute("src") ??
            el.getAttribute("href") ??
            el.getAttribute("srcset") ??
            "",
        )
        .filter((ref) => /^(?:https?:)?\/\//.test(ref))
        .map((ref) => new URL(ref, location.href).hostname),
    );
    expect(embedded.filter((host) => THIRD_PARTY.test(host))).toEqual([]);
  });
