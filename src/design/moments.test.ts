import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { momentSelector, renderTokensCss } from "./css";
import {
  COLORS,
  DAY_LEAGUE_COLORS,
  ELEVATION,
  LEAGUE_COLORS,
  MOMENT_NAMES,
  MOMENTS,
} from "./tokens";

// SPEC-115 CA-1 (ADR-045): the three moments of the day as tokens.

// The annex of SPEC-115, column by column («=» resolved to today's value).
const ANNEX = {
  dia: {
    "--bg": "#E9EFF2",
    "--bg-subtle": "#EEF3F5",
    "--bg-elev": "#F8FAFB",
    "--bg-step": "#DCE4E8",
    "--line": "#CDD7DC",
    "--line-row": "#DFE6EA",
    "--line-strong": "#A9B8BF",
    "--bg-live": "#FCEEE3",
    "--fg": "#0E1A22",
    "--fg-muted": "#46565F",
    "--fg-dim": "#5F6E77",
    "--marca": "#006A8E",
    "--marca-deep": "#00749B",
    "--marca-ink": "#FFFFFF",
    "--directo": "#B54500",
    "--amber": "#7F5600",
    "--alerta": "#B82B22",
    "--victoria": "#1A7449",
    "--velo": "rgba(14, 26, 34, 0.45)",
    "--sombra-dialogo": "0 16px 40px rgba(14, 26, 34, 0.25)",
    "--campo-franja-1": "#E3EBE7",
    "--campo-franja-2": "#D9E4DE",
    "--campo-cal": "rgba(255, 255, 255, 0.75)",
    "--campo-luz": "none",
    "--marca-bandera": "#0099CC",
  },
  seran: {
    "--bg": "#1B2532",
    "--bg-subtle": "#1D2836",
    "--bg-elev": "#212D3B",
    "--bg-step": "#2A3746",
    "--line": "#334253",
    "--line-row": "#283444",
    "--line-strong": "#435467",
    "--bg-live": "#33291F",
    "--fg": "#F0F2F5",
    "--fg-muted": "#AAB4C0",
    "--fg-dim": "#8994A1",
    "--marca": "#33B5E3",
    "--marca-deep": "#4A9CC0",
    "--marca-ink": "#00151F",
    "--directo": "#FF7A1A",
    "--amber": "#F0B135",
    "--alerta": "#FF7268",
    "--victoria": "#4CC38A",
    "--velo": "rgba(0, 0, 0, 0.75)",
    "--sombra-dialogo": "0 16px 40px rgba(0, 0, 0, 0.85)",
    "--campo-franja-1": "#1E2A36",
    "--campo-franja-2": "#212F3B",
    "--campo-cal": "rgba(255, 255, 255, 0.07)",
    "--campo-luz":
      "radial-gradient(120% 60% at 50% -20%, rgba(150, 170, 220, 0.18), transparent 60%)",
    "--marca-bandera": "#0099CC",
  },
  noite: {
    "--bg": "#0D1B26",
    "--bg-subtle": "#0F1E2A",
    "--bg-elev": "#13242F",
    "--bg-step": "#1A2E3B",
    "--line": "#223947",
    "--line-row": "#182A36",
    "--line-strong": "#2F4A5B",
    "--bg-live": "#2A2420",
    "--fg": "#EEF3F6",
    "--fg-muted": "#9DB0BC",
    "--fg-dim": "#7A8F9D",
    "--marca": "#2BB0E0",
    "--marca-deep": "#3E95BB",
    "--marca-ink": "#00151F",
    "--directo": "#FF7A1A",
    "--amber": "#F0B135",
    "--alerta": "#FF6E63",
    "--victoria": "#4CC38A",
    "--velo": "rgba(0, 0, 0, 0.75)",
    "--sombra-dialogo": "0 16px 40px rgba(0, 0, 0, 0.85)",
    "--campo-franja-1": "#0C1A24",
    "--campo-franja-2": "#10212C",
    "--campo-cal": "rgba(255, 255, 255, 0.06)",
    "--campo-luz":
      "radial-gradient(40% 45% at 8% -8%, rgba(210, 230, 245, 0.13), transparent 70%), radial-gradient(40% 45% at 92% -8%, rgba(210, 230, 245, 0.13), transparent 70%)",
    "--marca-bandera": "#0099CC",
  },
} as const;

const FIELD_KEYS = [
  "fieldStripe1",
  "fieldStripe2",
  "fieldChalk",
  "fieldLight",
  "brandFlag",
];

const blockOf = (css: string, selector: string): Map<string, string> => {
  const at = css.indexOf(`${selector} {`);
  const body = at < 0 ? "" : css.slice(at, css.indexOf("}", at));
  const vars = new Map<string, string>();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))
    vars.set(m[1], m[2].trim());
  return vars;
};

describe("SPEC-115 CA-1 MOMENTS", () => {
  it("exports dia, seran and noite, in that order", () => {
    expect(MOMENT_NAMES).toEqual(["dia", "seran", "noite"]);
    expect(Object.keys(MOMENTS)).toEqual(["dia", "seran", "noite"]);
  });

  it("each moment has the same keys: COLORS, ELEVATION, the field and the flag", () => {
    const expected = [
      ...Object.keys(COLORS),
      ...Object.keys(ELEVATION),
      ...FIELD_KEYS,
    ];
    for (const name of MOMENT_NAMES)
      expect(Object.keys(MOMENTS[name]), name).toEqual(expected);
  });

  it("keeps the variable names of COLORS and ELEVATION", () => {
    for (const name of MOMENT_NAMES) {
      const m = MOMENTS[name] as Record<string, { css: string }>;
      for (const [key, c] of Object.entries({ ...COLORS, ...ELEVATION }))
        expect(m[key].css, `${name}.${key}`).toBe(c.css);
    }
  });

  it.each(MOMENT_NAMES)("%s carries the annex's values", (name) => {
    const actual = Object.fromEntries(
      Object.values(MOMENTS[name]).map((c) => [c.css, c.value]),
    );
    expect(actual).toEqual(ANNEX[name]);
  });

  it("brandFlag is --marca-bandera #0099CC in the three", () => {
    for (const name of MOMENT_NAMES)
      expect(MOMENTS[name].brandFlag).toEqual({
        value: "#0099CC",
        css: "--marca-bandera",
      });
  });

  it("no colour token is called --panel (MEASURE.panel owns it)", () => {
    const names = [
      ...Object.values(COLORS),
      ...Object.values(LEAGUE_COLORS),
      ...Object.values(ELEVATION),
      ...MOMENT_NAMES.flatMap((n) => Object.values(MOMENTS[n])),
    ].map((c) => c.css);
    expect(names).not.toContain("--panel");
  });

  it("COLORS does not change", () => {
    expect(
      Object.fromEntries(Object.values(COLORS).map((c) => [c.css, c.value])),
    ).toEqual({
      "--bg": "#111110",
      "--bg-elev": "#1A1815",
      "--bg-step": "#221F1A",
      "--line": "#2A2620",
      "--line-strong": "#3D362C",
      "--fg": "#F5F1EA",
      "--fg-muted": "#A7A5A0",
      "--fg-dim": "#716F6C",
      "--marca": "#0099CC",
      "--marca-deep": "#3A93BA",
      "--marca-ink": "#00151F",
      "--directo": "#FF6B00",
      "--amber": "#F0B135",
      "--alerta": "#FF655A",
      "--bg-subtle": "#131211",
      "--bg-live": "#1E1A16",
      "--line-row": "#1D1A16",
      "--victoria": "#4CC38A",
    });
  });

  it("the day league variants exist only for primera-rfef-g1 and segunda-rfef-g1", () => {
    expect(DAY_LEAGUE_COLORS).toEqual({
      "primera-rfef-g1": { value: "#0EA573", css: "--liga-primera-rfef-g1" },
      "segunda-rfef-g1": { value: "#C98209", css: "--liga-segunda-rfef-g1" },
    });
  });
});

describe("SPEC-115 CA-1 tokens.css", () => {
  const css = renderTokensCss();
  const committed = readFileSync("src/design/tokens.css", "utf8");

  it("the committed file is the generated one", () => {
    expect(committed).toBe(css);
  });

  it.each(MOMENT_NAMES)("emits a [data-momento=%s] block", (name) => {
    expect(css).toContain(`[data-momento="${name}"] {\n`);
    const vars = blockOf(css, momentSelector(name));
    for (const c of Object.values(MOMENTS[name]))
      expect(vars.get(c.css), `${name} ${c.css}`).toBe(c.value);
  });

  it("the day block adds the two league variants and nothing else", () => {
    const dia = blockOf(css, momentSelector("dia"));
    expect(dia.size).toBe(Object.keys(MOMENTS.dia).length + 2);
    expect(dia.get("--liga-primera-rfef-g1")).toBe("#0EA573");
    expect(dia.get("--liga-segunda-rfef-g1")).toBe("#C98209");
    for (const name of ["seran", "noite"] as const)
      expect(blockOf(css, momentSelector(name)).size).toBe(
        Object.keys(MOMENTS[name]).length,
      );
  });
});
