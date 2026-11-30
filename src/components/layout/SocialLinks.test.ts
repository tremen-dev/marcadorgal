import { globSync, readFileSync } from "node:fs";
import { relative } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { es } from "@/i18n/es";
import { gl } from "@/i18n/gl";
import { SOCIAL_PROFILES } from "@/lib/social-profiles";
import { Footer } from "./Footer";

// SPEC-109: the links to marcador.gal's own accounts (X and Instagram) in the
// footer of SPEC-058. Plain links with inline glyphs, nothing of third
// parties embedded.

const read = (file: string) => readFileSync(file, "utf8");
const sources = (): string[] =>
  globSync("src/**/*.{ts,tsx,css,mjs,js}")
    .map((file) => relative(process.cwd(), file).replaceAll("\\", "/"))
    .filter((file) => !/\.test\./.test(file))
    .sort();

const footer = (locale: "gl" | "es") =>
  renderToStaticMarkup(createElement(Footer, { locale }));

/** The markup of the social group of the footer. */
const socialGroup = (html: string): string => {
  const start = html.indexOf('data-testid="footer-social"');
  expect(start).toBeGreaterThan(-1);
  const open = html.lastIndexOf("<", start);
  const tag = html.slice(open + 1).match(/^(\w+)/)?.[1] ?? "";
  const close = html.indexOf(`</${tag}>`, start);
  return html.slice(open, close + tag.length + 3);
};

const anchors = (markup: string): string[] =>
  [...markup.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);

const attr = (markup: string, name: string): string | undefined =>
  markup.match(new RegExp(`^<a\\b[^>]*\\s${name}="([^"]*)"`))?.[1];

describe("SPEC-109 CA-1 a single source for the profiles", () => {
  it("exports SOCIAL_PROFILES with the X and Instagram accounts", () => {
    expect(SOCIAL_PROFILES).toEqual({
      x: { url: "https://x.com/marcadorgal", handle: "@marcadorgal" },
      instagram: {
        url: "https://www.instagram.com/marcador.gal",
        handle: "@marcador.gal",
      },
    });
    expect(read("src/lib/social-profiles.ts")).toMatch(/\}\s*as const;/);
  });

  it("no other file under src/ (tests aside) spells the profile urls", () => {
    const files = sources();
    expect(files.length).toBeGreaterThan(10);
    const offenders = files
      .filter((file) => file !== "src/lib/social-profiles.ts")
      .filter((file) =>
        /x\.com\/marcadorgal|instagram\.com\/marcador\.gal/.test(read(file)),
      );
    expect(offenders).toEqual([]);
  });
});

describe("SPEC-109 CA-2 the markup", () => {
  for (const locale of ["gl", "es"] as const)
    it(`${locale}: two links, X then Instagram, with inline glyphs`, () => {
      const group = socialGroup(footer(locale));
      const links = anchors(group);
      expect(links).toHaveLength(2);
      const expected = [
        { id: "social-x", url: SOCIAL_PROFILES.x.url },
        { id: "social-instagram", url: SOCIAL_PROFILES.instagram.url },
      ];
      links.forEach((link, i) => {
        expect(attr(link, "data-testid")).toBe(expected[i].id);
        expect(attr(link, "href")).toBe(expected[i].url);
        expect(attr(link, "target")).toBe("_blank");
        expect(attr(link, "rel")).toBe("me noopener");
        const svgs = link.match(/<svg\b[^>]*>/g) ?? [];
        expect(svgs).toHaveLength(1);
        expect(svgs[0]).toContain('aria-hidden="true"');
        expect(svgs[0]).toContain('focusable="false"');
        for (const [, value] of link.matchAll(/\s(?:fill|stroke)="([^"]*)"/g))
          expect(["currentColor", "none"]).toContain(value);
        expect(link).toMatch(/(?:fill|stroke)="currentColor"/);
        expect(link).not.toMatch(/<image\b|<use\b|xlink/);
      });
    });

  it("adds no dependency to package.json", () => {
    const pkg = JSON.parse(read("package.json")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(
      names.filter((n) => /icon|social|twitter|instagram/i.test(n)),
    ).toEqual([]);
  });

  it("sits in the top row, right before gl·es", () => {
    const html = footer("gl");
    const social = html.indexOf('data-testid="footer-social"');
    const locales = html.indexOf('data-testid="locale-switch"');
    const bottom = html.indexOf('data-testid="footer-disclaimer"');
    expect(social).toBeGreaterThan(html.indexOf('data-testid="link-cookies"'));
    expect(social).toBeLessThan(locales);
    expect(locales).toBeLessThan(bottom);
  });
});

describe("SPEC-109 CA-3 i18n and accessible names", () => {
  it("gl and es dictionaries carry the keys", () => {
    expect(gl.footer.social).toEqual({
      x: "Séguenos en X",
      instagram: "Séguenos en Instagram",
    });
    expect(es.footer.social).toEqual({
      x: "Síguenos en X",
      instagram: "Síguenos en Instagram",
    });
  });

  for (const [locale, dict] of [
    ["gl", gl],
    ["es", es],
  ] as const)
    it(`${locale}: each link is named in its language`, () => {
      const [x, instagram] = anchors(socialGroup(footer(locale)));
      expect(attr(x, "aria-label")).toBe(dict.footer.social.x);
      expect(attr(instagram, "aria-label")).toBe(dict.footer.social.instagram);
    });
});

describe("SPEC-109 CA-4 the design of the links", () => {
  const css = read("src/components/layout/Footer.module.css");
  const rules = (selector: string): string => {
    const re = new RegExp(`\\.${selector}(?::hover)?\\s*\\{[^}]*\\}`, "g");
    return (css.match(re) ?? []).join("\n");
  };

  it("tokens only: --fg-muted at rest, --fg on hover, --touch-target box", () => {
    const link = rules("socialLink");
    expect(link).toMatch(/\.socialLink\s*\{[^}]*color:\s*var\(--fg-muted\)/);
    expect(link).toMatch(/\.socialLink:hover\s*\{[^}]*color:\s*var\(--fg\)/);
    expect(link).toMatch(/min-width:\s*var\(--touch-target\)/);
    expect(link).toMatch(/min-height:\s*var\(--touch-target\)/);
    expect(rules("social")).toMatch(/gap:\s*var\(--space-\d+\)/);
    expect(rules("socialIcon")).toMatch(/width:\s*20px/);
    expect(rules("socialIcon")).toMatch(/height:\s*20px/);
    const all = `${rules("social")}\n${link}\n${rules("socialIcon")}`;
    expect(all).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(all).not.toMatch(/overflow:\s*hidden|outline:\s*(?:none|0)/);
  });

  it("no shorthand font: in the footer CSS", () => {
    expect(css).not.toMatch(/(?<![\w-])font\s*:/);
  });
});

describe("SPEC-109 CA-5 no third party in the footer", () => {
  const HOSTS =
    /[\w.-]*(?:x\.com|twitter\.com|twimg\.com|instagram\.com|cdninstagram\.com|facebook\.com|fbcdn\.net)/g;

  for (const locale of ["gl", "es"] as const)
    it(`${locale}: those hosts appear only in the two hrefs`, () => {
      const html = footer(locale);
      const hrefs = [SOCIAL_PROFILES.x.url, SOCIAL_PROFILES.instagram.url];
      let rest = html;
      for (const href of hrefs) rest = rest.replace(`href="${href}"`, "");
      expect(rest.match(HOSTS) ?? []).toEqual([]);
      expect(html.match(HOSTS)).toHaveLength(2);
      expect(html).not.toMatch(/<(?:script|iframe|img|link)\b/);
    });
});

describe("SPEC-109 CA-6 no new client JS", () => {
  const SOCIAL = "src/components/layout/SocialLinks.tsx";

  it("SocialLinks is a Server Component", () => {
    const source = read(SOCIAL);
    expect(source).not.toMatch(/["']use client["']/);
    expect(source).not.toMatch(/\buse[A-Z]\w*\s*\(/);
    expect(read("src/components/layout/Footer.tsx")).not.toMatch(
      /["']use client["']/,
    );
  });

  it("no module with use client imports it", () => {
    const importers = sources()
      .filter((file) => /^\s*["']use client["']/m.test(read(file)))
      .filter((file) => /SocialLinks/.test(read(file)));
    expect(importers).toEqual([]);
  });
});

describe("SPEC-109 CA-7 the design record", () => {
  it("HERENCIA.md carries the dated entry: shape, tokens and position", () => {
    const herencia = read("docs/diseno/HERENCIA.md");
    const entry =
      herencia
        .split(/\r?\n(?=- \*\*)/)
        .find((block) => block.includes("SPEC-109")) ?? "";
    expect(entry).toMatch(/^- \*\*2026-11-30 \(SPEC-109, solo en código, sin/);
    expect(entry).toMatch(/sin\s+artboard/);
    for (const token of ["--fg-muted", "--fg`", "--touch-target", "--marca"])
      expect(entry).toContain(token);
    expect(entry).toMatch(/20 px/);
    expect(entry).toMatch(/fila superior/);
    expect(entry).toMatch(/justo antes de\s+`gl·es`/);
  });
});
