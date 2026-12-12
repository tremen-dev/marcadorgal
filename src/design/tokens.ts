// The one definition of the design system in code (D-8, ADR-005).
// Colours and families come from docs/diseno/_tokens.css (parity.test.ts);
// scales, roles and measures from the prose and artboards of docs/diseno/.

type Color = { readonly value: string; readonly css: `--${string}` };

export const COLORS = {
  bg: { value: "#111110", css: "--bg" },
  bgElevated: { value: "#1A1815", css: "--bg-elev" },
  bgStep: { value: "#221F1A", css: "--bg-step" },
  line: { value: "#2A2620", css: "--line" },
  lineStrong: { value: "#3D362C", css: "--line-strong" },
  fg: { value: "#F5F1EA", css: "--fg" },
  fgMuted: { value: "#A7A5A0", css: "--fg-muted" },
  fgDim: { value: "#716F6C", css: "--fg-dim" },
  // ADR-029 §1: the sky blue of the Galician flag. A brand fill takes
  // brandInk, never fg (2.90:1).
  brand: { value: "#0099CC", css: "--marca" },
  brandDeep: { value: "#3A93BA", css: "--marca-deep" },
  brandInk: { value: "#00151F", css: "--marca-ink" },
  ember: { value: "#FF6B00", css: "--directo" },
  amber: { value: "#F0B135", css: "--amber" },
  red: { value: "#FF655A", css: "--alerta" },
  // In use across the artboards with no token of their own.
  bgSubtle: { value: "#131211", css: "--bg-subtle" },
  bgLive: { value: "#1E1A16", css: "--bg-live" },
  lineRow: { value: "#1D1A16", css: "--line-row" },
  // ADR-029 §2: a result colour, the W of the form guide (bg on it, 8.53:1).
  // Neither brand nor match state: no brand piece uses it.
  victory: { value: "#4CC38A", css: "--victoria" },
} as const satisfies Record<string, Color>;

export type ColorToken = keyof typeof COLORS;

// SPEC-057 CA-6: the dot of each league in the panel of visible leagues
// (docs/diseno/HERENCIA.md, 2026-11-11). Identification only: never a state,
// and always next to the league's name.
export const LEAGUE_COLORS = {
  "liga-f": { value: "#E4007C", css: "--liga-liga-f" },
  "primera-federacion-fem": {
    value: "#A21CAF",
    css: "--liga-primera-federacion-fem",
  },
  "segunda-federacion-fem-g1": {
    value: "#7C3AED",
    css: "--liga-segunda-federacion-fem-g1",
  },
  "primera-division": { value: "#EF4444", css: "--liga-primera-division" },
  "segunda-division": { value: "#3B82F6", css: "--liga-segunda-division" },
  "primera-rfef-g1": { value: "#10B981", css: "--liga-primera-rfef-g1" },
  "segunda-rfef-g1": { value: "#F59E0B", css: "--liga-segunda-rfef-g1" },
  "tercera-rfef-g1": { value: "#6366F1", css: "--liga-tercera-rfef-g1" },
} as const satisfies Record<string, Color>;

export type LeagueColorToken = keyof typeof LEAGUE_COLORS;

// SPEC-057 CA-6 (F-SPEC-057-7): the veil behind a modal dialog and the
// shadow that lifts its card (docs/diseno/HERENCIA.md, 2026-11-11).
export const ELEVATION = {
  veil: { value: "rgba(0, 0, 0, 0.75)", css: "--velo" },
  dialogShadow: {
    value: "0 16px 40px rgba(0, 0, 0, 0.85)",
    css: "--sombra-dialogo",
  },
} as const satisfies Record<string, Color>;

// SPEC-115 (ADR-045): the three moments of the day. Each is a full set of
// the interface colours (the keys of COLORS and ELEVATION, same variables)
// plus the field behind the surfaces and the flag blue of the wordmark.
// COLORS stays as it was: the rasterised identity (icons, og, manifest)
// keeps the dark palette (ADR-045 §8).
export const MOMENT_NAMES = ["dia", "seran", "noite"] as const;
export type Moment = (typeof MOMENT_NAMES)[number];

const MOMENT_EXTRA_CSS = {
  fieldStripe1: "--campo-franja-1",
  fieldStripe2: "--campo-franja-2",
  fieldChalk: "--campo-cal",
  fieldLight: "--campo-luz",
  // ADR-045 §7: the flag's sky blue, the same in the three moments.
  brandFlag: "--marca-bandera",
} as const;

export type MomentToken =
  | ColorToken
  | keyof typeof ELEVATION
  | keyof typeof MOMENT_EXTRA_CSS;

const cssOf = <T extends Record<string, Color>>(
  group: T,
): Readonly<Record<keyof T, `--${string}`>> =>
  Object.fromEntries(
    Object.entries(group).map(([key, c]) => [key, c.css]),
  ) as unknown as Record<keyof T, `--${string}`>;

const MOMENT_CSS: Readonly<Record<MomentToken, `--${string}`>> = {
  ...cssOf(COLORS),
  ...cssOf(ELEVATION),
  ...MOMENT_EXTRA_CSS,
};

const MOMENT_KEYS = Object.keys(MOMENT_CSS) as MomentToken[];

const moment = (
  values: Readonly<Record<MomentToken, string>>,
): Readonly<Record<MomentToken, Color>> =>
  Object.fromEntries(
    MOMENT_KEYS.map((key) => [
      key,
      { value: values[key], css: MOMENT_CSS[key] },
    ]),
  ) as Record<MomentToken, Color>;

const BRAND_FLAG = "#0099CC";

export const MOMENTS: Readonly<
  Record<Moment, Readonly<Record<MomentToken, Color>>>
> = {
  // Néboa.
  dia: moment({
    bg: "#E9EFF2",
    bgElevated: "#F8FAFB",
    bgStep: "#DCE4E8",
    line: "#CDD7DC",
    lineStrong: "#A9B8BF",
    fg: "#0E1A22",
    fgMuted: "#46565F",
    fgDim: "#5F6E77",
    brand: "#006A8E",
    brandDeep: "#00749B",
    brandInk: "#FFFFFF",
    ember: "#B54500",
    amber: "#7F5600",
    red: "#B82B22",
    bgSubtle: "#EEF3F5",
    bgLive: "#FCEEE3",
    lineRow: "#DFE6EA",
    victory: "#1A7449",
    veil: "rgba(14, 26, 34, 0.45)",
    dialogShadow: "0 16px 40px rgba(14, 26, 34, 0.25)",
    fieldStripe1: "#E3EBE7",
    fieldStripe2: "#D9E4DE",
    fieldChalk: "rgba(255, 255, 255, 0.75)",
    fieldLight: "none",
    brandFlag: BRAND_FLAG,
  }),
  seran: moment({
    bg: "#1B2532",
    bgElevated: "#212D3B",
    bgStep: "#2A3746",
    line: "#334253",
    lineStrong: "#435467",
    fg: "#F0F2F5",
    fgMuted: "#AAB4C0",
    fgDim: "#8994A1",
    brand: "#33B5E3",
    brandDeep: "#4A9CC0",
    brandInk: COLORS.brandInk.value,
    ember: "#FF7A1A",
    amber: COLORS.amber.value,
    red: "#FF7268",
    bgSubtle: "#1D2836",
    bgLive: "#33291F",
    lineRow: "#283444",
    victory: COLORS.victory.value,
    veil: ELEVATION.veil.value,
    dialogShadow: ELEVATION.dialogShadow.value,
    fieldStripe1: "#1E2A36",
    fieldStripe2: "#212F3B",
    fieldChalk: "rgba(255, 255, 255, 0.07)",
    fieldLight:
      "radial-gradient(120% 60% at 50% -20%, rgba(150, 170, 220, 0.18), transparent 60%)",
    brandFlag: BRAND_FLAG,
  }),
  // Atlántico.
  noite: moment({
    bg: "#0D1B26",
    bgElevated: "#13242F",
    bgStep: "#1A2E3B",
    line: "#223947",
    lineStrong: "#2F4A5B",
    fg: "#EEF3F6",
    fgMuted: "#9DB0BC",
    fgDim: "#7A8F9D",
    brand: "#2BB0E0",
    brandDeep: "#3E95BB",
    brandInk: "#00151F",
    ember: "#FF7A1A",
    amber: COLORS.amber.value,
    red: "#FF6E63",
    bgSubtle: "#0F1E2A",
    bgLive: "#2A2420",
    lineRow: "#182A36",
    victory: COLORS.victory.value,
    veil: ELEVATION.veil.value,
    dialogShadow: ELEVATION.dialogShadow.value,
    fieldStripe1: "#0C1A24",
    fieldStripe2: "#10212C",
    fieldChalk: "rgba(255, 255, 255, 0.06)",
    fieldLight:
      "radial-gradient(40% 45% at 8% -8%, rgba(210, 230, 245, 0.13), transparent 70%), radial-gradient(40% 45% at 92% -8%, rgba(210, 230, 245, 0.13), transparent 70%)",
    brandFlag: BRAND_FLAG,
  }),
};

// SPEC-115 CA-2: by day two league dots fall under 3:1 on --bg-elev; these
// darker tones replace them in `dia` only. The rest, and seran/noite, keep
// LEAGUE_COLORS.
export const DAY_LEAGUE_COLORS = {
  "primera-rfef-g1": {
    value: "#0EA573",
    css: LEAGUE_COLORS["primera-rfef-g1"].css,
  },
  "segunda-rfef-g1": {
    value: "#C98209",
    css: LEAGUE_COLORS["segunda-rfef-g1"].css,
  },
} as const satisfies Partial<Record<LeagueColorToken, Color>>;

export type StateSemantic = "live" | "awaiting" | "alert";
export type StateColorToken = "ember" | "amber" | "red";

// ADR-005: awaiting = aprazado, suspendido, provisional; alert = sen sinal, conflicto.
export const STATE_COLOR: Readonly<Record<StateSemantic, StateColorToken>> = {
  live: "ember",
  awaiting: "amber",
  alert: "red",
};

export const FAMILIES = {
  sans: "'Geist',ui-sans-serif,system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif",
  mono: "'Geist Mono',ui-monospace,'SF Mono',Menlo,Consolas,monospace",
  // ADR-035: only the brand motto, never data. Geist's stack behind it, not
  // the generic `cursive` (Comic Sans on Windows).
  hand: "'Caveat','Geist',ui-sans-serif,system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif",
} as const;

export type FamilyToken = keyof typeof FAMILIES;

export type TypeRole = {
  readonly px: number;
  readonly weight: number;
  readonly family: FamilyToken;
  readonly leading: number;
  readonly tracking?: string;
  readonly uppercase?: boolean;
};

export type TypeRoleName = "display" | "score" | "team" | "status" | "eyebrow";

export const TYPE: Readonly<Record<TypeRoleName, TypeRole>> = {
  display: {
    px: 44,
    weight: 800,
    family: "sans",
    leading: 1,
    tracking: "-0.045em",
  },
  score: { px: 20, weight: 600, family: "mono", leading: 1 },
  team: {
    px: 15,
    weight: 500,
    family: "sans",
    leading: 1.2,
    tracking: "-0.01em",
  },
  status: { px: 13, weight: 600, family: "mono", leading: 1 },
  eyebrow: {
    px: 11,
    weight: 600,
    family: "mono",
    leading: 1,
    tracking: "0.15em",
    uppercase: true,
  },
};

export const SPACE = [4, 8, 12, 16, 24, 32, 48] as const;

export const RADIUS = { sm: 8, md: 10, lg: 14, pill: 999 } as const;

export const MEASURE = {
  barDesktopTop: 56,
  barDesktopFilter: 44,
  barMobileHeader: 52,
  barMobileDays: 40,
  barMobileSegment: 42,
  barMobileBottom: 60,
  rowWide: 52,
  rowCompact: 30,
  panel: 372,
  // SPEC-023 CA-7: from here up, the desktop layout (ADR-005 leaves it to the
  // screen's spec).
  breakpointDesktop: 1024,
  // SPEC-040 CA-4 (H-2, N-2): the width of a competition's column on desktop,
  // the narrowest phone D-2 already proves. The sidebar's 236 is gone (H-5,
  // ADR-022 Anexo A).
  competitionColumn: 360,
} as const;

export const GRID = {
  rowWide: "56px minmax(0, 1fr) 52px 32px",
  rowCompact: "32px minmax(0, 1fr) 46px minmax(0, 1fr) 14px",
} as const;

export const LIVE_DOT = { sizePx: 6, glow: "0 0 8px" } as const;

export const LIVE_EDGE = "inset 2px 0 0";

export const TOUCH_TARGET_PX = 44;
export const FOCUS_RING_PX = 2;
export const INPUT_FONT_PX = 16;
export const HAIRLINE_PX = 1;

// The self-hosted faces served from public/fonts/ and declared in globals.css.
export const FACES = [
  { family: "Geist", weight: 400, file: "Geist-Regular.woff2" },
  { family: "Geist", weight: 500, file: "Geist-Medium.woff2" },
  { family: "Geist", weight: 600, file: "Geist-SemiBold.woff2" },
  { family: "Geist", weight: 800, file: "Geist-ExtraBold.woff2" },
  { family: "Geist Mono", weight: 500, file: "GeistMono-Medium.woff2" },
  { family: "Geist Mono", weight: 600, file: "GeistMono-SemiBold.woff2" },
  // ADR-035: the motto's hand, latin subset (with «ú»), OFL in Caveat-OFL.txt.
  { family: "Caveat", weight: 400, file: "Caveat-Regular.woff2" },
] as const;
