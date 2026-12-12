import type { BrowserContext, Page } from "@playwright/test";
import { THEME_STORAGE_KEY } from "../src/design/moment";
import { MOMENTS } from "../src/design/tokens";

// SPEC-115 CA-11: the e2e that compare literal colours wear a fixed moment,
// chosen by hand (noite, what a page without JS wears too), and read its
// colours from MOMENTS. Whatever the hour of the run, the same colours.
export const WORN_MOMENT = "noite";
export const WORN_COLORS = MOMENTS[WORN_MOMENT];

export async function wearMoment(
  target: BrowserContext | Page,
  choice: "dia" | "noite" = WORN_MOMENT,
): Promise<void> {
  await target.addInitScript(
    ([key, value]) => {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Storage blocked: the test that blocks it expects auto.
      }
    },
    [THEME_STORAGE_KEY, choice] as const,
  );
}

// «#RRGGBB» as getComputedStyle writes it.
export const rgbOf = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) =>
    Number.parseInt(hex.slice(i, i + 2), 16),
  );
  return `rgb(${r}, ${g}, ${b})`;
};
