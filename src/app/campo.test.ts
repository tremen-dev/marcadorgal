import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MomentScript } from "@/components/layout/MomentScript";
import { MOMENT_SCRIPT } from "@/design/moment-script";
import { MEASURE } from "@/design/tokens";

// SPEC-115 (ADR-045): the layouts, the field and the surfaces, read as code.

const read = (file: string): string =>
  readFileSync(file, "utf8").replace(/\r\n/g, "\n");

type Rule = { selectors: string[]; body: string; media: string | null };

// Innermost rules, with the @media they sit in (one level is all we use).
function rulesOf(css: string): Rule[] {
  const rules: Rule[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const media = /@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g;
  const plain = /([^{}]+)\{([^{}]*)\}/g;
  const push = (text: string, where: string | null) => {
    for (const m of text.matchAll(plain))
      rules.push({
        selectors: m[1].split(",").map((s) => s.trim().replace(/\s+/g, " ")),
        body: m[2],
        media: where,
      });
  };
  for (const m of clean.matchAll(media)) push(m[2], m[1].trim());
  push(clean.replace(media, ""), null);
  return rules;
}

describe("SPEC-115 CA-5 layouts", () => {
  it.each([
    ["src/app/(gl)/layout.tsx", "gl"],
    ["src/app/(es)/es/layout.tsx", "es"],
  ])("%s: <html> in noite, the script first in <head>", (file, lang) => {
    const source = read(file);
    expect(source).toContain(
      `<html lang="${lang}" data-momento="noite" suppressHydrationWarning>`,
    );
    // SPEC-116 CA-4: the leagues script follows it in <head>.
    expect(source).toMatch(
      /<head>\s*<MomentScript \/>\s*<HiddenLeaguesScript \/>\s*<\/head>\s*<body>/,
    );
  });

  it("MomentScript is a bare inline <script> with the moment's code", () => {
    expect(renderToStaticMarkup(createElement(MomentScript))).toBe(
      `<script>${MOMENT_SCRIPT}</script>`,
    );
  });
});

const globals = read("src/app/globals.css");
const globalRules = rulesOf(globals);
const ruleFor = (selector: string, media: string | null = null): string =>
  globalRules
    .filter((r) => r.selectors.includes(selector) && r.media === media)
    .map((r) => r.body.replace(/\s+/g, " ").trim())
    .join(" ");

describe("SPEC-115 CA-5 color-scheme", () => {
  it("dark by default, light by day", () => {
    expect(ruleFor("html")).toMatch(/color-scheme: dark/);
    expect(ruleFor('html[data-momento="dia"]')).toBe("color-scheme: light;");
  });
});

describe("SPEC-115 CA-8 the field (globals.css)", () => {
  const desktop = `(min-width: ${MEASURE.breakpointDesktop}px)`;
  const mobile = ruleFor("body::before");
  const wide = ruleFor("body::before", desktop);

  it("is a layer fixed to the viewport, behind everything", () => {
    expect(mobile).toContain("position: fixed;");
    expect(mobile).toContain("inset: 0;");
    expect(mobile).toContain("z-index: -1;");
    expect(mobile).toContain("pointer-events: none;");
  });

  it("uses no url() at all", () => {
    // Only the @font-face sources load anything.
    expect(globals.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(
      /url\((?!\/fonts\/)/,
    );
    expect(`${mobile} ${wide}`).not.toContain("url(");
  });

  it("below the breakpoint: 8 stripes of 12.5vw and nothing else", () => {
    expect(mobile).toContain(
      "background-image: repeating-linear-gradient( 90deg, var(--campo-franja-1) 0 12.5vw, var(--campo-franja-2) 12.5vw 25vw );",
    );
    expect(mobile).not.toContain("radial-gradient");
    expect(mobile).not.toContain("--campo-cal");
    expect(mobile).not.toContain("--campo-luz");
  });

  it("from MEASURE.breakpointDesktop: light, spot, circle, halfway line and 16 stripes", () => {
    const layers = wide
      .replace(/^.*background-image: /, "")
      .replace(/;$/, "")
      .split(
        /,\s(?=var\(--campo-luz\)|radial-gradient|linear-gradient|repeating-linear-gradient)/,
      )
      .map((l) => l.trim());
    expect(layers).toEqual([
      "var(--campo-luz)",
      "radial-gradient(circle at 50% 50vh, var(--campo-cal) 2px, transparent 2px)",
      "radial-gradient( circle at 50% 50vh, transparent calc(24vmin - 1px), var(--campo-cal) calc(24vmin - 1px) calc(24vmin + 1px), transparent calc(24vmin + 1px) )",
      "linear-gradient( 90deg, transparent calc(50% - 1px), var(--campo-cal) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px) )",
      "repeating-linear-gradient( 90deg, var(--campo-franja-1) 0 6.25vw, var(--campo-franja-2) 6.25vw 12.5vw )",
    ]);
  });
});

// SPEC-115 CA-7: a change of moment is instant. The rules of html, body, the
// field and the surfaces carry no transition and no animation.
const SURFACES: [string, string[]][] = [
  [
    "src/app/globals.css",
    ["html", 'html[data-momento="dia"]', "body", "body::before"],
  ],
  ["src/components/layout/Footer.module.css", [".footer"]],
  [
    "src/components/xornada/Xornada.module.css",
    [
      ".bar",
      ".controls",
      ".competition",
      ".freshness",
      ".empty",
      ".legend",
      ".unavailable",
    ],
  ],
  ["src/components/competition/CompetitionHeader.module.css", [".header"]],
  ["src/components/navigation/CompetitionNav.module.css", [".wrapper"]],
  ["src/app/CompetitionPage.module.css", [".block"]],
  ["src/components/directos/DirectosView.module.css", [".competitionSection"]],
  ["src/components/legal/LegalPage.module.css", [".page"]],
];

describe("SPEC-115 CA-7/CA-9 the surfaces", () => {
  it.each(SURFACES)(
    "%s: no transition or animation on %s",
    (file, selectors) => {
      const rules = rulesOf(read(file));
      for (const selector of selectors) {
        const own = rules.filter((r) => r.selectors.includes(selector));
        expect(own.length, `${file} ${selector}`).toBeGreaterThan(0);
        for (const r of own)
          expect(r.body, `${file} ${selector}`).not.toMatch(
            /\b(transition|animation)[\w-]*\s*:/,
          );
      }
    },
  );

  it.each(SURFACES.slice(1))("%s: %s paint --bg-elev", (file, selectors) => {
    const rules = rulesOf(read(file));
    for (const selector of selectors)
      expect(
        rules
          .filter((r) => r.selectors.includes(selector) && r.media === null)
          .some((r) => /background(-color)?:\s*var\(--bg-elev\)/.test(r.body)),
        `${file} ${selector}`,
      ).toBe(true);
  });

  it("the desktop filter bar keeps --bg-elev (it was --bg-subtle)", () => {
    const desktop = rulesOf(
      read("src/components/xornada/Xornada.module.css"),
    ).filter((r) => r.selectors.includes(".controls") && r.media !== null);
    expect(desktop.map((r) => r.body).join(" ")).toMatch(
      /background-color:\s*var\(--bg-elev\)/,
    );
  });

  it("the competition page's shell no longer paints over the field", () => {
    const page = rulesOf(read("src/app/CompetitionPage.module.css")).filter(
      (r) => r.selectors.includes(".page"),
    );
    for (const r of page) expect(r.body).not.toMatch(/background/);
  });

  it("the wordmark's block is the flag blue in every moment", () => {
    expect(read("src/components/brand/Wordmark.module.css")).toMatch(
      /background:\s*var\(--marca-bandera\)/,
    );
  });
});
