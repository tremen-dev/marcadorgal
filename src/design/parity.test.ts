import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { momentSelector } from "./css";
import {
  COLORS,
  DAY_LEAGUE_COLORS,
  FAMILIES,
  MOMENT_NAMES,
  MOMENTS,
} from "./tokens";

const rootOf = (css: string): Map<string, string> => {
  const block = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";
  const vars = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    vars.set(m[1], m[2].trim());
  }
  return vars;
};

const normalize = (value: string): string =>
  value
    .replace(/["']/g, "")
    .replace(/\s+/g, "")
    .replace(/(?<![\d.])0\./g, ".")
    .toLowerCase();

// SPEC-115 CA-3: the variables of one `[data-momento="…"]` block.
const momentOf = (css: string, name: string): Map<string, string> => {
  const selector = momentSelector(name);
  const at = css.indexOf(selector);
  const vars = new Map<string, string>();
  if (at < 0) return vars;
  const open = css.indexOf("{", at);
  const block = css.slice(open + 1, css.indexOf("}", open));
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    vars.set(m[1], m[2].trim());
  }
  return vars;
};

const systemCss = readFileSync("docs/diseno/_tokens.css", "utf8");
const generatedCss = readFileSync("src/design/tokens.css", "utf8");

const system = rootOf(systemCss);
const generated = rootOf(generatedCss);

const tokensByCssVar = new Map<string, string>([
  ...Object.values(COLORS).map((c) => [c.css, c.value] as [string, string]),
  ...Object.entries(FAMILIES).map(
    ([name, stack]) => [`--${name}`, stack] as [string, string],
  ),
]);

describe("CA-6 parity with docs/diseno/_tokens.css", () => {
  it("parses the system's :root", () => {
    expect(system.size).toBeGreaterThanOrEqual(17);
    expect(system.get("--fg-prov")).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  const inherited = [...system].filter(([name]) => name !== "--fg-prov");

  it.each(inherited)(
    "%s is in tokens.ts with the same value",
    (name, value) => {
      expect(tokensByCssVar.has(name), `${name} missing in tokens.ts`).toBe(
        true,
      );
      expect(normalize(tokensByCssVar.get(name) ?? "")).toBe(normalize(value));
    },
  );

  it.each(inherited)(
    "%s is in tokens.css with the same value",
    (name, value) => {
      expect(generated.has(name), `${name} missing in tokens.css`).toBe(true);
      expect(normalize(generated.get(name) ?? "")).toBe(normalize(value));
    },
  );

  it("--fg-prov is neither in tokens.ts nor in tokens.css", () => {
    expect(tokensByCssVar.has("--fg-prov")).toBe(false);
    expect(generated.has("--fg-prov")).toBe(false);
  });
});

describe("SPEC-115 CA-3 parity of the moments with docs/diseno/_tokens.css", () => {
  const dayLeagues = new Set(
    Object.values(DAY_LEAGUE_COLORS).map((c) => c.css),
  );

  it("the system's :root is still the photo of 2026-09-12", () => {
    expect(system.get("--bg")).toBe(COLORS.bg.value);
    expect(system.has("--marca-bandera")).toBe(false);
    expect(system.has("--campo-franja-1")).toBe(false);
    expect(system.size).toBe(19);
  });

  describe.each(MOMENT_NAMES)("%s", (name) => {
    const inSystem = momentOf(systemCss, name);
    const inGenerated = momentOf(generatedCss, name);
    const inTokens = new Map<string, string>(
      Object.values(MOMENTS[name]).map((c) => [c.css, c.value]),
    );

    it("the system has the block, with --marca-bandera and the field", () => {
      expect(inSystem.size).toBeGreaterThan(0);
      for (const v of [
        "--marca-bandera",
        "--campo-franja-1",
        "--campo-franja-2",
        "--campo-cal",
        "--campo-luz",
      ])
        expect(inSystem.has(v), v).toBe(true);
    });

    it("_tokens.css → MOMENTS: every variable, same value", () => {
      for (const [v, value] of inSystem) {
        expect(inTokens.has(v), `${v} missing in MOMENTS`).toBe(true);
        expect(normalize(inTokens.get(v) ?? ""), v).toBe(normalize(value));
      }
    });

    it("MOMENTS → _tokens.css: every variable, same value", () => {
      for (const [v, value] of inTokens) {
        expect(inSystem.has(v), `${v} missing in _tokens.css`).toBe(true);
        expect(normalize(inSystem.get(v) ?? ""), v).toBe(normalize(value));
      }
    });

    it("_tokens.css ↔ tokens.css: same variables and values (tokens.css adds only the day league dots)", () => {
      const extra = [...inGenerated.keys()].filter((v) => !inSystem.has(v));
      expect(extra.sort()).toEqual(
        name === "dia" ? [...dayLeagues].sort() : [],
      );
      for (const [v, value] of inSystem) {
        expect(inGenerated.has(v), `${v} missing in tokens.css`).toBe(true);
        expect(normalize(inGenerated.get(v) ?? ""), v).toBe(normalize(value));
      }
    });
  });
});

describe("SPEC-115 CA-3 HERENCIA.md", () => {
  const herencia = readFileSync("docs/diseno/HERENCIA.md", "utf8").replace(
    /\s+/g,
    " ",
  );

  it("has a dated entry «SPEC-115, ADR-045» with moments, schedule, field and surfaces", () => {
    const at = herencia.indexOf("**2026-12-12 (SPEC-115, ADR-045).**");
    expect(at).toBeGreaterThan(0);
    const entry = herencia.slice(at);
    for (const word of [
      '[data-momento="dia"|"seran"|"noite"]',
      "[08:00, 17:00)",
      "[17:00, 19:00)",
      "--campo-franja-1",
      "--marca-bandera",
      "Superficies sólidas en `--bg-elev`",
    ])
      expect(entry, word).toContain(word);
  });
});
