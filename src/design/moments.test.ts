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

// no-hex.test.ts scans the tests too: the literals go without their «#».
const h = (digits: string): string => `#${digits}`;

// SPEC-115 CA-1 (ADR-045): the three moments of the day as tokens.

// The annex of SPEC-115, column by column («=» resolved to today's value).
const ANNEX = {
  dia: {
    "--bg": h("E9EFF2"),
    "--bg-subtle": h("EEF3F5"),
    "--bg-elev": h("F8FAFB"),
    "--bg-step": h("DCE4E8"),
    "--line": h("CDD7DC"),
    "--line-row": h("DFE6EA"),
    "--line-strong": h("A9B8BF"),
    "--bg-live": h("FCEEE3"),
    "--fg": h("0E1A22"),
    "--fg-muted": h("46565F"),
    "--fg-dim": h("5F6E77"),
    "--marca": h("006A8E"),
    "--marca-deep": h("00749B"),
    "--marca-ink": h("FFFFFF"),
    "--directo": h("B54500"),
    "--amber": h("7F5600"),
    "--alerta": h("B82B22"),
    "--victoria": h("1A7449"),
    "--velo": "rgba(14, 26, 34, 0.45)",
    "--sombra-dialogo": "0 16px 40px rgba(14, 26, 34, 0.25)",
    "--campo-franja-1": h("E3EBE7"),
    "--campo-franja-2": h("D9E4DE"),
    "--campo-cal": "rgba(255, 255, 255, 0.75)",
    "--campo-luz": "none",
    "--marca-bandera": h("0099CC"),
  },
  seran: {
    "--bg": h("1B2532"),
    "--bg-subtle": h("1D2836"),
    "--bg-elev": h("212D3B"),
    "--bg-step": h("2A3746"),
    "--line": h("334253"),
    "--line-row": h("283444"),
    "--line-strong": h("435467"),
    "--bg-live": h("33291F"),
    "--fg": h("F0F2F5"),
    "--fg-muted": h("AAB4C0"),
    "--fg-dim": h("8994A1"),
    "--marca": h("33B5E3"),
    "--marca-deep": h("4A9CC0"),
    "--marca-ink": h("00151F"),
    "--directo": h("FF7A1A"),
    "--amber": h("F0B135"),
    "--alerta": h("FF7268"),
    "--victoria": h("4CC38A"),
    "--velo": "rgba(0, 0, 0, 0.75)",
    "--sombra-dialogo": "0 16px 40px rgba(0, 0, 0, 0.85)",
    "--campo-franja-1": h("1E2A36"),
    "--campo-franja-2": h("212F3B"),
    "--campo-cal": "rgba(255, 255, 255, 0.07)",
    "--campo-luz":
      "radial-gradient(120% 60% at 50% -20%, rgba(150, 170, 220, 0.18), transparent 60%)",
    "--marca-bandera": h("0099CC"),
  },
  noite: {
    "--bg": h("0D1B26"),
    "--bg-subtle": h("0F1E2A"),
    "--bg-elev": h("13242F"),
    "--bg-step": h("1A2E3B"),
    "--line": h("223947"),
    "--line-row": h("182A36"),
    "--line-strong": h("2F4A5B"),
    "--bg-live": h("2A2420"),
    "--fg": h("EEF3F6"),
    "--fg-muted": h("9DB0BC"),
    "--fg-dim": h("7A8F9D"),
    "--marca": h("2BB0E0"),
    "--marca-deep": h("3E95BB"),
    "--marca-ink": h("00151F"),
    "--directo": h("FF7A1A"),
    "--amber": h("F0B135"),
    "--alerta": h("FF6E63"),
    "--victoria": h("4CC38A"),
    "--velo": "rgba(0, 0, 0, 0.75)",
    "--sombra-dialogo": "0 16px 40px rgba(0, 0, 0, 0.85)",
    "--campo-franja-1": h("0C1A24"),
    "--campo-franja-2": h("10212C"),
    "--campo-cal": "rgba(255, 255, 255, 0.06)",
    "--campo-luz":
      "radial-gradient(40% 45% at 8% -8%, rgba(210, 230, 245, 0.13), transparent 70%), radial-gradient(40% 45% at 92% -8%, rgba(210, 230, 245, 0.13), transparent 70%)",
    "--marca-bandera": h("0099CC"),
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

  it("brandFlag is --marca-bandera, the flag blue, in the three", () => {
    for (const name of MOMENT_NAMES)
      expect(MOMENTS[name].brandFlag).toEqual({
        value: h("0099CC"),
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
      "--bg": h("111110"),
      "--bg-elev": h("1A1815"),
      "--bg-step": h("221F1A"),
      "--line": h("2A2620"),
      "--line-strong": h("3D362C"),
      "--fg": h("F5F1EA"),
      "--fg-muted": h("A7A5A0"),
      "--fg-dim": h("716F6C"),
      "--marca": h("0099CC"),
      "--marca-deep": h("3A93BA"),
      "--marca-ink": h("00151F"),
      "--directo": h("FF6B00"),
      "--amber": h("F0B135"),
      "--alerta": h("FF655A"),
      "--bg-subtle": h("131211"),
      "--bg-live": h("1E1A16"),
      "--line-row": h("1D1A16"),
      "--victoria": h("4CC38A"),
    });
  });

  it("the day league variants exist only for primera-rfef-g1 and segunda-rfef-g1", () => {
    expect(DAY_LEAGUE_COLORS).toEqual({
      "primera-rfef-g1": { value: h("0EA573"), css: "--liga-primera-rfef-g1" },
      "segunda-rfef-g1": { value: h("C98209"), css: "--liga-segunda-rfef-g1" },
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
    expect(dia.get("--liga-primera-rfef-g1")).toBe(h("0EA573"));
    expect(dia.get("--liga-segunda-rfef-g1")).toBe(h("C98209"));
    for (const name of ["seran", "noite"] as const)
      expect(blockOf(css, momentSelector(name)).size).toBe(
        Object.keys(MOMENTS[name]).length,
      );
  });
});
