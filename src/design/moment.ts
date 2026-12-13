import type { Moment } from "./tokens";

// SPEC-115 (ADR-045 §4, §5): which moment of the day the page wears. Look
// only, never data (D-9): nothing under src/decide, src/model, src/sources
// or src/ingest imports this module (src/arch/moment-boundary.test.ts).

export type ThemeChoice = "dia" | "noite" | "auto";

export const THEME_CHOICES: readonly ThemeChoice[] = ["dia", "noite", "auto"];

// SPEC-057's pattern: the device's localStorage, never a cookie.
export const THEME_STORAGE_KEY = "marcador.tema";

// Minutes since local midnight: dia [08:00, 17:00), seran [17:00, 19:00),
// noite the rest.
export const DAY_FROM = 8 * 60;
export const DUSK_FROM = 17 * 60;
export const NIGHT_FROM = 19 * 60;

// SPEC-115 CA-4: the rule of «automático». Pure: the caller reads the clock
// and the system's preference. With the system dark, never `dia`: its hours
// give `noite`.
export function autoMoment(
  hour: number,
  minute: number,
  prefersDark: boolean,
): Moment {
  const at = hour * 60 + minute;
  if (at < DAY_FROM || at >= NIGHT_FROM) return "noite";
  if (at >= DUSK_FROM) return "seran";
  return prefersDark ? "noite" : "dia";
}

// SPEC-115 CA-6: a missing, unknown or unreadable value is «automático».
export function parseThemeChoice(raw: unknown): ThemeChoice {
  return raw === "dia" || raw === "noite" ? raw : "auto";
}

// Manual wins over the clock and the system, and never gives `seran`.
export function momentFor(
  choice: ThemeChoice,
  hour: number,
  minute: number,
  prefersDark: boolean,
): Moment {
  return choice === "auto" ? autoMoment(hour, minute, prefersDark) : choice;
}
