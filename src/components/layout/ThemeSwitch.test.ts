import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "./Footer";
import { ThemeSwitch } from "./ThemeSwitch";

// SPEC-115 CA-6: Día / Noite / Automático in the footer.
describe("SPEC-115 CA-6 ThemeSwitch", () => {
  it.each([
    ["gl", "Aparencia", ["Día", "Noite", "Automático"]],
    ["es", "Apariencia", ["Día", "Noche", "Automático"]],
  ] as const)(
    "%s: a named group of three toggle buttons",
    (locale, name, labels) => {
      const html = renderToStaticMarkup(createElement(ThemeSwitch, { locale }));
      expect(html).toContain('data-testid="footer-tema"');
      // A fieldset: the implicit role is group.
      expect(html).toMatch(/^<fieldset /);
      expect(html).toContain(`aria-label="${name}"`);
      const buttons = [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)];
      expect(buttons.map((b) => b[2])).toEqual(labels);
      for (const [, attrs] of buttons) {
        expect(attrs).toContain('type="button"');
        expect(attrs).toMatch(/aria-pressed="(true|false)"/);
      }
      expect(
        buttons.map((b) => b[1].match(/data-tema-opcion="(\w+)"/)?.[1]),
      ).toEqual(["dia", "noite", "auto"]);
    },
  );

  it("the footer carries it right after gl·es", () => {
    const html = renderToStaticMarkup(createElement(Footer, { locale: "gl" }));
    const locales = html.indexOf('data-testid="locale-switch"');
    const theme = html.indexOf('data-testid="footer-tema"');
    expect(locales).toBeGreaterThan(0);
    expect(theme).toBeGreaterThan(locales);
  });

  describe("its CSS", () => {
    const css = readFileSync("src/components/layout/Footer.module.css", "utf8");
    const rule = (selector: string): string => {
      const at = css.indexOf(`${selector} {`);
      expect(at, selector).toBeGreaterThanOrEqual(0);
      return css.slice(at, css.indexOf("}", at));
    };

    it("is hidden until the inline script marks <html> with data-tema (no JS, no control)", () => {
      expect(rule(".theme")).toMatch(/display:\s*none/);
      expect(rule(":global(html[data-tema]) .theme")).toMatch(
        /display:\s*inline-flex/,
      );
    });

    it("each button is a 44 × 44 px target", () => {
      const button = rule(".themeOption");
      expect(button).toContain("min-width: var(--touch-target)");
      expect(button).toContain("min-height: var(--touch-target)");
      // A <button> does not inherit the digits (SPEC-003 CA-7).
      expect(button).toContain("font-variant-numeric: tabular-nums");
    });

    it("marks the active one with more than colour: weight, border and underline", () => {
      const active = rule('.themeOption[aria-pressed="true"]');
      expect(active).toMatch(/font-weight:\s*600/);
      expect(active).toMatch(/border-color:\s*var\(--line-strong\)/);
      expect(active).toMatch(/text-decoration-line:\s*underline/);
    });
  });
});
