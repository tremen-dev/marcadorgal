import { mkdirSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { explorerAppPort } from "../playwright.config";
import { THEME_STORAGE_KEY } from "../src/design/moment";
import { MOMENTS, type Moment } from "../src/design/tokens";
import { es } from "../src/i18n/es";
import { gl } from "../src/i18n/gl";
import { rgbOf } from "./momento";

// SPEC-115 (ADR-045): the field behind solid surfaces, three moments of the
// day by the browser's hour and the system's preference, and a manual choice
// in the footer. The browser's clock is Playwright's, fixed before navigating,
// in Madrid's time zone (December: UTC+1).

test.use({ timezoneId: "Europe/Madrid" });

const CAPTURES = process.env.QA_CAPTURE_DIR;
const at = (hhmmss: string): Date => new Date(`2026-12-12T${hhmmss}+01:00`);
const HOUR_OF: Record<Moment, string> = {
  dia: "10:00:00",
  seran: "17:30:00",
  noite: "22:00:00",
};
const MOMENT_NAMES = Object.keys(HOUR_OF) as Moment[];

async function capture(page: Page, name: string) {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await page.screenshot({ path: `${CAPTURES}/${name}.png` });
}

// The build's minifier writes hex in lower case.
const sameHex = (hex: string): RegExp => new RegExp(`^${hex}$`, "i");

const momentOf = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute("data-momento"));

// Records data-momento when <body> is inserted, every value it takes from
// then on, and every value it ever takes (the parser's <html> carries the
// server's noite before the head script runs; nothing is painted before
// <body>).
type Watch = {
  __atBody?: string | null;
  __seen: string[];
  __fromBody: string[];
};
const watchMoment = () => {
  const w = window as unknown as Watch;
  w.__seen = [];
  w.__fromBody = [];
  new MutationObserver(() => {
    const html = document.documentElement;
    if (!html) return;
    const now = html.getAttribute("data-momento") ?? "";
    if (w.__seen.at(-1) !== now) w.__seen.push(now);
    if (w.__atBody === undefined && document.body) w.__atBody = now;
    if (document.body && w.__fromBody.at(-1) !== now) w.__fromBody.push(now);
  }).observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-momento"],
  });
};

const watched = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as Watch;
    return { atBody: w.__atBody, seen: w.__seen, fromBody: w.__fromBody };
  });

const consoleErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test.describe("SPEC-115 CA-5 no flash: the moment is set before <body>", () => {
  for (const path of ["/", "/es"])
    test(`${path}: an inline, synchronous script of at most 1 KB in <head>`, async ({
      page,
    }) => {
      await page.goto(path);
      const script = await page.evaluate(() => {
        const found = [...document.head.querySelectorAll("script")].filter(
          (s) => s.textContent?.includes("data-momento"),
        );
        return found.map((s) => ({
          src: s.hasAttribute("src"),
          async: s.hasAttribute("async"),
          defer: s.hasAttribute("defer"),
          type: s.getAttribute("type"),
          bytes: new TextEncoder().encode(s.textContent ?? "").length,
          beforeBody: s.compareDocumentPosition(document.body) === 4,
          matchMedia: (s.textContent ?? "").includes(
            'matchMedia("(prefers-color-scheme: dark)")',
          ),
        }));
      });
      expect(script).toEqual([
        {
          src: false,
          async: false,
          defer: false,
          type: null,
          bytes: expect.any(Number),
          beforeBody: true,
          matchMedia: true,
        },
      ]);
      expect(script[0].bytes).toBeLessThanOrEqual(1024);
    });

  for (const moment of MOMENT_NAMES)
    test(`automático at ${HOUR_OF[moment]}: ${moment} already when <body> arrives`, async ({
      page,
    }) => {
      await page.addInitScript(watchMoment);
      await page.clock.install({ time: at(HOUR_OF[moment]) });
      await page.goto("/");
      const { atBody, fromBody } = await watched(page);
      expect(atBody).toBe(moment);
      expect(fromBody).toEqual([moment]);
      await expect(page.locator("html")).toHaveCSS(
        "color-scheme",
        moment === "dia" ? "light" : "dark",
      );
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        sameHex(MOMENTS[moment].bgElevated.value),
      );
    });

  test("automático at 10:00 with the system dark: noite from the start, never dia", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      colorScheme: "dark",
      timezoneId: "Europe/Madrid",
    });
    const page = await context.newPage();
    await page.addInitScript(watchMoment);
    await page.clock.install({ time: at("10:00:00") });
    await page.goto("/");
    const { atBody, seen, fromBody } = await watched(page);
    expect(atBody).toBe("noite");
    expect(seen).not.toContain("dia");
    expect(fromBody).toEqual(["noite"]);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await context.close();
  });

  test("without JS the page wears noite", async ({ browser }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      timezoneId: "Europe/Madrid",
    });
    const page = await context.newPage();
    await page.goto("/");
    expect(await momentOf(page)).toBe("noite");
    await expect(page.getByTestId("app-footer")).toHaveCSS(
      "background-color",
      rgbOf(MOMENTS.noite.bgElevated.value),
    );
    await context.close();
  });
});

const themeButton = (page: Page, label: string) =>
  page.getByTestId("footer-tema").getByRole("button", { name: label });

test.describe("SPEC-115 CA-6 the manual choice in the footer", () => {
  for (const { path, dict } of [
    { path: "/", dict: gl },
    { path: "/es", dict: es },
  ])
    test(`${path}: Día / Noite / Automático, a named group of 44 px toggles`, async ({
      page,
    }) => {
      await page.clock.install({ time: at("10:00:00") });
      await page.goto(path);
      const group = page.getByTestId("footer-tema");
      await expect(group).toBeVisible();
      await expect(group).toHaveAccessibleName(dict.footer.tema.label);
      const labels = [
        dict.footer.tema.dia,
        dict.footer.tema.noite,
        dict.footer.tema.auto,
      ];
      await expect(group.getByRole("button")).toHaveText(labels);
      await expect(themeButton(page, dict.footer.tema.auto)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      for (const label of labels.slice(0, 2))
        await expect(themeButton(page, label)).toHaveAttribute(
          "aria-pressed",
          "false",
        );
      for (const label of labels) {
        const box = await themeButton(page, label).boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
      // The active one is told by weight and underline, not by colour alone.
      const active = themeButton(page, dict.footer.tema.auto);
      const idle = themeButton(page, dict.footer.tema.dia);
      await expect(active).toHaveCSS("font-weight", "600");
      await expect(active).toHaveCSS("text-decoration-line", "underline");
      await expect(idle).toHaveCSS("font-weight", "500");
      await expect(idle).toHaveCSS("text-decoration-line", "none");
    });

  test("hidden without JS", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByTestId("footer-tema")).toBeHidden();
    await context.close();
  });

  test("at 10:00 Noite gives noite, is stored and survives a reload", async ({
    page,
  }) => {
    const errors = consoleErrors(page);
    await page.clock.install({ time: at("10:00:00") });
    await page.goto("/");
    expect(await momentOf(page)).toBe("dia");
    await themeButton(page, gl.footer.tema.noite).click();
    await expect(page.locator("html")).toHaveAttribute("data-momento", "noite");
    await expect(themeButton(page, gl.footer.tema.noite)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        THEME_STORAGE_KEY,
      ),
    ).toBe("noite");
    await page.reload();
    expect(await momentOf(page)).toBe("noite");
    await expect(themeButton(page, gl.footer.tema.noite)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await themeButton(page, gl.footer.tema.auto).click();
    await expect(page.locator("html")).toHaveAttribute("data-momento", "dia");
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        THEME_STORAGE_KEY,
      ),
    ).toBe("auto");
    expect(errors).toEqual([]);
  });

  for (const colorScheme of ["light", "dark"] as const)
    test(`at 22:00 Día gives dia, with the system ${colorScheme} (manual wins); Automático goes back to noite`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        colorScheme,
        timezoneId: "Europe/Madrid",
      });
      const page = await context.newPage();
      await page.clock.install({ time: at("22:00:00") });
      await page.goto("/");
      expect(await momentOf(page)).toBe("noite");
      await themeButton(page, gl.footer.tema.dia).click();
      await expect(page.locator("html")).toHaveAttribute("data-momento", "dia");
      await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
      await page.reload();
      expect(await momentOf(page)).toBe("dia");
      await themeButton(page, gl.footer.tema.auto).click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-momento",
        "noite",
      );
      await context.close();
    });

  test("manual never gives seran: at 17:30 Día is dia and Noite is noite", async ({
    page,
  }) => {
    await page.clock.install({ time: at("17:30:00") });
    await page.goto("/");
    expect(await momentOf(page)).toBe("seran");
    await themeButton(page, gl.footer.tema.dia).click();
    await expect(page.locator("html")).toHaveAttribute("data-momento", "dia");
    await themeButton(page, gl.footer.tema.noite).click();
    await expect(page.locator("html")).toHaveAttribute("data-momento", "noite");
  });

  const broken: [string, () => void][] = [
    [
      "absent",
      () => {
        Object.defineProperty(window, "localStorage", {
          configurable: true,
          get: () => undefined,
        });
      },
    ],
    [
      "throwing",
      () => {
        Object.defineProperty(window, "localStorage", {
          configurable: true,
          get() {
            throw new DOMException(
              "The operation is insecure.",
              "SecurityError",
            );
          },
        });
      },
    ],
    [
      "holding an unknown value",
      () => {
        window.localStorage.setItem("marcador.tema", "seran");
      },
    ],
  ];
  for (const [name, script] of broken)
    test(`localStorage ${name}: automático, and no console errors`, async ({
      page,
    }) => {
      const errors = consoleErrors(page);
      await page.addInitScript(script);
      await page.clock.install({ time: at("10:00:00") });
      await page.goto("/");
      expect(await momentOf(page)).toBe("dia");
      await expect(page.locator("html")).toHaveAttribute("data-tema", "auto");
      await expect(themeButton(page, gl.footer.tema.auto)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await themeButton(page, gl.footer.tema.noite).click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-momento",
        "noite",
      );
      expect(errors).toEqual([]);
    });
});

test.describe("SPEC-115 CA-7 automático follows the clock and the system, live", () => {
  test("open at 16:59:30, 90 s later it is seran without reloading", async ({
    page,
  }) => {
    await page.clock.install({ time: at("16:59:30") });
    await page.goto("/");
    expect(await momentOf(page)).toBe("dia");
    await expect(page.getByTestId("footer-tema")).toBeVisible();
    await page.clock.runFor(90_000);
    await expect(page.locator("html")).toHaveAttribute("data-momento", "seran");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      "content",
      sameHex(MOMENTS.seran.bgElevated.value),
    );
  });

  test("at 10:00 the system turning dark gives noite, and light gives dia back", async ({
    page,
  }) => {
    await page.clock.install({ time: at("10:00:00") });
    await page.goto("/");
    expect(await momentOf(page)).toBe("dia");
    await expect(page.getByTestId("footer-tema")).toBeVisible();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-momento", "noite");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-momento", "dia");
  });

  test("manual: neither the clock nor the system change it", async ({
    page,
  }) => {
    await page.clock.install({ time: at("16:59:30") });
    await page.goto("/");
    await themeButton(page, gl.footer.tema.dia).click();
    await expect(page.locator("html")).toHaveAttribute("data-momento", "dia");
    await page.clock.runFor(90_000);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.clock.runFor(60_000);
    expect(await momentOf(page)).toBe("dia");
  });
});

// SPEC-115 CA-8: the field's layers, as the browser computed them.
const fieldOf = (page: Page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.body, "::before");
    const image = s.backgroundImage;
    return {
      position: s.position,
      zIndex: s.zIndex,
      url: /url\(/.test(image),
      repeating: (image.match(/repeating-linear-gradient\(/g) ?? []).length,
      linear: (image.match(/(?<!repeating-)linear-gradient\(/g) ?? []).length,
      radial: (image.match(/radial-gradient\(/g) ?? []).length,
    };
  });

// The colours of one row of the screenshot, read through a canvas.
async function rowOf(page: Page, y: number): Promise<string[]> {
  const png = (await page.screenshot()).toString("base64");
  const blank = await page.context().newPage();
  const row = await blank.evaluate(
    async ({ data, y }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.drawImage(img, 0, 0);
      const px = ctx.getImageData(0, y, img.width, 1).data;
      const out: string[] = [];
      for (let i = 0; i < px.length; i += 4)
        out.push(`rgb(${px[i]}, ${px[i + 1]}, ${px[i + 2]})`);
      return out;
    },
    { data: png, y },
  );
  await blank.close();
  return row;
}

// Runs of the same colour along a row: [colour, length][].
const runs = (row: string[]): [string, number][] =>
  row.reduce<[string, number][]>((acc, c) => {
    const last = acc.at(-1);
    if (last && last[0] === c) last[1]++;
    else acc.push([c, 1]);
    return acc;
  }, []);

test.describe("SPEC-115 CA-8 the field", () => {
  for (const moment of MOMENT_NAMES)
    test(`${moment}: 16 stripes, the halfway line, the circle and its spot on desktop; 8 stripes alone below`, async ({
      page,
    }) => {
      const m = MOMENTS[moment];
      const stripes = [m.fieldStripe1.value, m.fieldStripe2.value].map(rgbOf);
      await page.clock.install({ time: at(HOUR_OF[moment]) });

      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/");
      expect(await fieldOf(page)).toEqual({
        position: "fixed",
        zIndex: "-1",
        url: false,
        repeating: 1,
        linear: 1,
        radial: 2 + { dia: 0, seran: 1, noite: 2 }[moment],
      });
      // / without a reader: the field shows under the cards. Row y = 450 is
      // the circle's centre line (24vmin = 216 px), clear of any surface.
      if (moment === "dia") {
        const row = await rowOf(page, 450);
        const field = runs(row.slice(0, 500)).filter(([, n]) => n >= 40);
        expect(field.map(([c]) => c).slice(0, 5)).toEqual([
          stripes[0],
          stripes[1],
          stripes[0],
          stripes[1],
          stripes[0],
        ]);
        expect(field[1][1]).toBe(90);
        // The chalk: off the stripes at the halfway line and the circle.
        expect(stripes).not.toContain(row[720]);
        expect(row.slice(930, 942).some((c) => !stripes.includes(c))).toBe(
          true,
        );
      }
      await capture(page, `ca8-${moment}-1440`);

      await page.setViewportSize({ width: 1024, height: 900 });
      expect((await fieldOf(page)).repeating).toBe(1);
      expect((await fieldOf(page)).linear).toBe(1);
      await capture(page, `ca8-${moment}-1024`);

      await page.setViewportSize({ width: 360, height: 800 });
      expect(await fieldOf(page)).toEqual({
        position: "fixed",
        zIndex: "-1",
        url: false,
        repeating: 1,
        linear: 0,
        radial: 0,
      });
      if (moment === "dia") {
        // A row between the last card and the footer: only the field.
        const y = await page.evaluate(() => {
          const main = document.querySelector("main")?.getBoundingClientRect();
          const foot = document
            .querySelector('[data-testid="app-footer"]')
            ?.getBoundingClientRect();
          return Math.floor(((main?.bottom ?? 0) + (foot?.top ?? 0)) / 2);
        });
        const row = await rowOf(page, y);
        expect(runs(row).map(([c, n]) => [c, n])).toEqual(
          Array.from({ length: 8 }, (_, i) => [stripes[i % 2], 45]),
        );
      }
      await capture(page, `ca8-${moment}-360`);
    });

  // Evidence of CA-8: the Xornada with rows over the field.
  for (const moment of MOMENT_NAMES)
    for (const width of [360, 1024, 1440])
      test(`captures ${moment} at ${width} px on /demo/xornada`, async ({
        page,
      }) => {
        test.skip(!CAPTURES, "only with QA_CAPTURE_DIR");
        await page.clock.install({ time: at(HOUR_OF[moment]) });
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/demo/xornada");
        await expect(page.locator("html")).toHaveAttribute(
          "data-momento",
          moment,
        );
        await capture(page, `campo-${moment}-${width}`);
      });

  test("loading / asks for nothing new: the same resources as main", async ({
    page,
  }) => {
    const urls: string[] = [];
    page.on("request", (r) => urls.push(new URL(r.url()).pathname));
    await page.goto("/", { waitUntil: "networkidle" });
    const outsideNext = urls.filter((u) => !u.startsWith("/_next/static/"));
    expect(outsideNext.sort()).toEqual(MAIN_RESOURCES.outsideNext);
    const kinds = urls
      .filter((u) => u.startsWith("/_next/static/"))
      .map((u) => u.replace(/^.*\./, ""));
    expect(kinds.filter((k) => k === "css")).toHaveLength(MAIN_RESOURCES.css);
    expect(kinds.filter((k) => k === "js")).toHaveLength(MAIN_RESOURCES.js);
    expect(kinds.filter((k) => k !== "css" && k !== "js")).toEqual([]);
  });
});

// Measured on main (2d8ddc0, `next build` + `next start`, no reader) the
// 2026-12-12: the document, the seven faces, two stylesheets and eleven
// scripts. Chunk names are hashes, so the chunks are counted by kind.
const MAIN_RESOURCES = {
  outsideNext: [
    "/",
    "/fonts/Caveat-Regular.woff2",
    "/fonts/Geist-ExtraBold.woff2",
    "/fonts/Geist-Medium.woff2",
    "/fonts/Geist-Regular.woff2",
    "/fonts/Geist-SemiBold.woff2",
    "/fonts/GeistMono-Medium.woff2",
    "/fonts/GeistMono-SemiBold.woff2",
  ],
  css: 2,
  js: 11,
};

// SPEC-115 CA-9: solid surfaces, and no text on the field.
type Kind = "header" | "filters" | "block" | "footer";
const SURFACE_PAGES: { url: (base: string) => string; kinds: Kind[] }[] = [
  // Without a reader / is served unavailable: no filter bar, no columns.
  { url: () => "/", kinds: ["header", "footer"] },
  { url: () => "/es", kinds: ["header", "footer"] },
  {
    url: () => "/demo/xornada",
    kinds: ["header", "filters", "block", "footer"],
  },
  {
    url: () =>
      `http://localhost:${explorerAppPort}/competicion/primera-rfef-g1`,
    kinds: ["header", "filters", "block", "footer"],
  },
  { url: () => "/directos", kinds: ["filters", "footer"] },
  { url: () => "/aviso-legal", kinds: ["block", "footer"] },
];

const surfacesOf = (page: Page) =>
  page.evaluate(() => {
    const opaque = (el: Element) => {
      const c = getComputedStyle(el).backgroundColor;
      const parts = c.match(/[\d.]+/g) ?? [];
      return parts.length === 3 || (parts.length === 4 && parts[3] === "1");
    };
    const surfaces = [...document.querySelectorAll("[data-surface]")]
      .filter((el) => (el as HTMLElement).checkVisibility())
      .map((el) => ({
        kind: el.getAttribute("data-surface") ?? "",
        background: getComputedStyle(el).backgroundColor,
      }));
    const bare: string[] = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim()) continue;
      if (
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const box = range.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      let up: Element | null = el;
      while (up && up !== document.body && !opaque(up)) up = up.parentElement;
      if (!up || up === document.body)
        bare.push(n.textContent.trim().slice(0, 40));
    }
    return { surfaces, bare };
  });

async function checkSurfaces(browser: Browser, moment: Moment, width: number) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    timezoneId: "Europe/Madrid",
  });
  const page = await context.newPage();
  await page.clock.install({ time: at(HOUR_OF[moment]) });
  const elevated = rgbOf(MOMENTS[moment].bgElevated.value);
  for (const { url, kinds } of SURFACE_PAGES) {
    const where = `${url("")} ${moment} ${width}`;
    await page.goto(url(""));
    expect(await momentOf(page), where).toBe(moment);
    const { surfaces, bare } = await surfacesOf(page);
    expect([...new Set(surfaces.map((s) => s.kind))].sort(), where).toEqual(
      [...kinds].sort(),
    );
    for (const s of surfaces)
      expect(s.background, `${where} ${s.kind}`).toBe(elevated);
    expect(bare, where).toEqual([]);
    await capture(
      page,
      `ca9-${moment}-${width}-${new URL(url(""), "http://x").pathname.replace(/\W+/g, "_")}`,
    );
  }
  await context.close();
}

test.describe("SPEC-115 CA-9 solid surfaces, nothing written on the field", () => {
  for (const moment of MOMENT_NAMES)
    for (const width of [360, 1440])
      test(`${moment} at ${width} px`, async ({ browser }) => {
        test.setTimeout(90_000);
        await checkSurfaces(browser, moment, width);
      });
});
