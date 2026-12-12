import { describe, expect, it } from "vitest";
import {
  DAY_LEAGUE_COLORS,
  LEAGUE_COLORS,
  MOMENT_NAMES,
  MOMENTS,
  type MomentToken,
} from "./tokens";

// no-hex.test.ts scans the tests too: the literals go without their «#».
const h = (digits: string): string => `#${digits}`;

// SPEC-115 CA-2 (ADR-045 §6): every text token reads at 4.5:1 on every
// surface of its moment; the league dots at 3:1 on --bg-elev.

const channel = (hex: string, at: number): number => {
  const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number =>
  0.2126 * channel(hex, 1) +
  0.7152 * channel(hex, 3) +
  0.0722 * channel(hex, 5);

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT: MomentToken[] = [
  "fg",
  "fgMuted",
  "fgDim",
  "brand",
  "brandDeep",
  "ember",
  "amber",
  "red",
  "victory",
];
const SURFACES: MomentToken[] = ["bg", "bgSubtle", "bgElevated", "bgLive"];

const cases = MOMENT_NAMES.flatMap((name) => [
  ...TEXT.flatMap((text) =>
    SURFACES.map((surface) => [name, text, surface] as const),
  ),
  ...(["fg", "fgMuted"] as const).map(
    (text) => [name, text, "bgStep"] as const,
  ),
  [name, "brandInk", "brand"] as const,
]);

describe("SPEC-115 CA-2 contrast per moment", () => {
  it("the formula matches WCAG on known pairs", () => {
    expect(contrast(h("000000"), h("FFFFFF"))).toBeCloseTo(21, 5);
    expect(contrast(h("777777"), h("FFFFFF"))).toBeCloseTo(4.48, 2);
  });

  it("covers 3 moments × (9 × 4 + 2 + 1) pairs", () => {
    expect(cases).toHaveLength(3 * 39);
  });

  it.each(cases)("%s: %s on %s ≥ 4.5:1", (name, text, surface) => {
    const m = MOMENTS[name];
    expect(contrast(m[text].value, m[surface].value)).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

describe("SPEC-115 CA-2 league dots", () => {
  const dayLeague = (id: keyof typeof LEAGUE_COLORS): string =>
    (DAY_LEAGUE_COLORS as Partial<Record<string, { value: string }>>)[id]
      ?.value ?? LEAGUE_COLORS[id].value;

  it.each(Object.keys(LEAGUE_COLORS) as (keyof typeof LEAGUE_COLORS)[])(
    "dia: %s ≥ 3:1 on --bg-elev",
    (id) => {
      expect(
        contrast(dayLeague(id), MOMENTS.dia.bgElevated.value),
      ).toBeGreaterThanOrEqual(3);
    },
  );

  it("today's two dots would not reach 3:1 by day (why the variants exist)", () => {
    for (const id of Object.keys(
      DAY_LEAGUE_COLORS,
    ) as (keyof typeof DAY_LEAGUE_COLORS)[])
      expect(
        contrast(LEAGUE_COLORS[id].value, MOMENTS.dia.bgElevated.value),
      ).toBeLessThan(3);
  });
});
