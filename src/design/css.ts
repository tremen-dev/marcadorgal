import {
  COLORS,
  DAY_LEAGUE_COLORS,
  ELEVATION,
  FAMILIES,
  FOCUS_RING_PX,
  GRID,
  HAIRLINE_PX,
  INPUT_FONT_PX,
  LEAGUE_COLORS,
  LIVE_DOT,
  LIVE_EDGE,
  MEASURE,
  MOMENT_NAMES,
  MOMENTS,
  RADIUS,
  SPACE,
  TOUCH_TARGET_PX,
  TYPE,
} from "./tokens.ts";

export const GENERATED_HEADER =
  "/* GENERATED from tokens.ts by tools/tokens-css.mjs — do not edit */";

const kebab = (name: string): string =>
  name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function renderTokensCss(): string {
  const vars: [string, string][] = [];
  for (const color of Object.values(COLORS))
    vars.push([color.css, color.value]);
  for (const color of Object.values(LEAGUE_COLORS))
    vars.push([color.css, color.value]);
  for (const layer of Object.values(ELEVATION))
    vars.push([layer.css, layer.value]);
  for (const [name, stack] of Object.entries(FAMILIES))
    vars.push([`--${name}`, stack]);
  for (const [role, t] of Object.entries(TYPE)) {
    vars.push([
      `--font-${role}`,
      `${t.weight} ${t.px}px/${t.leading} var(--${t.family})`,
    ]);
    if (t.tracking) vars.push([`--tracking-${role}`, t.tracking]);
  }
  for (const step of SPACE) vars.push([`--space-${step}`, `${step}px`]);
  for (const [name, px] of Object.entries(RADIUS))
    vars.push([`--radius-${name}`, `${px}px`]);
  for (const [name, px] of Object.entries(MEASURE))
    vars.push([`--${kebab(name)}`, `${px}px`]);
  for (const [name, columns] of Object.entries(GRID))
    vars.push([`--grid-${kebab(name)}`, columns]);
  vars.push(["--live-dot-size", `${LIVE_DOT.sizePx}px`]);
  vars.push(["--live-dot-glow", LIVE_DOT.glow]);
  vars.push(["--live-edge", LIVE_EDGE]);
  vars.push(["--touch-target", `${TOUCH_TARGET_PX}px`]);
  vars.push(["--focus-ring", `${FOCUS_RING_PX}px`]);
  vars.push(["--input-font", `${INPUT_FONT_PX}px`]);
  vars.push(["--hairline", `${HAIRLINE_PX}px`]);

  return `${GENERATED_HEADER}\n${block(":root", vars)}${MOMENT_NAMES.map(
    (name) => block(momentSelector(name), momentVars(name)),
  ).join("")}`;
}

// SPEC-115 CA-1: one block per moment, after :root; the inline script of
// the layouts sets data-momento on <html> (ADR-045 §5).
export const momentSelector = (name: string): string =>
  `[data-momento="${name}"]`;

function momentVars(name: (typeof MOMENT_NAMES)[number]): [string, string][] {
  const vars: [string, string][] = Object.values(MOMENTS[name]).map((c) => [
    c.css,
    c.value,
  ]);
  if (name === "dia")
    for (const color of Object.values(DAY_LEAGUE_COLORS))
      vars.push([color.css, color.value]);
  return vars;
}

function block(selector: string, vars: [string, string][]): string {
  const body = vars.map(([name, value]) => `  ${name}: ${value};`).join("\n");
  return `${selector} {\n${body}\n}\n`;
}
