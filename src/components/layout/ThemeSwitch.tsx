"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  momentFor,
  parseThemeChoice,
  THEME_CHOICES,
  THEME_STORAGE_KEY,
  type ThemeChoice,
} from "@/design/moment";
import { DARK_QUERY } from "@/design/moment-script";
import type { Moment } from "@/design/tokens";
import { type Locale, t } from "@/i18n";
import styles from "./Footer.module.css";

// SPEC-057 CA-5: merely touching window.localStorage may throw.
function readChoice(): ThemeChoice {
  try {
    return parseThemeChoice(window.localStorage?.getItem(THEME_STORAGE_KEY));
  } catch {
    return "auto";
  }
}

function saveChoice(choice: ThemeChoice): void {
  try {
    window.localStorage?.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Storage blocked: the choice lives until the page closes.
  }
}

// SPEC-115 CA-5: the browser's bar takes the --bg-elev of the moment.
function apply(choice: ThemeChoice, moment: Moment): void {
  const html = document.documentElement;
  html.setAttribute("data-tema", choice);
  html.setAttribute("data-momento", moment);
  const elevated = getComputedStyle(html).getPropertyValue("--bg-elev").trim();
  if (!elevated) return;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]'))
    meta.setAttribute("content", elevated);
}

const toNextMinute = (now: Date): number =>
  60_000 - (now.getSeconds() * 1000 + now.getMilliseconds());

// SPEC-115 CA-6, CA-7: Día / Noite / Automático next to gl·es. The inline
// script of the layout already chose the moment before the first paint; this
// keeps it: a manual choice applies at once, and «automático» follows the
// clock (each minute) and the system's preference without reloading.
export function ThemeSwitch({ locale }: { locale: Locale }) {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    setChoice(readChoice());
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a navigation may re-render the theme-color meta; re-apply after it.
  useEffect(() => {
    if (choice === null) return;
    const media = window.matchMedia(DARK_QUERY);
    const update = () => {
      const now = new Date();
      apply(
        choice,
        momentFor(choice, now.getHours(), now.getMinutes(), media.matches),
      );
    };
    update();
    if (choice !== "auto") return;
    let timer = 0;
    const tick = () => {
      timer = window.setTimeout(() => {
        update();
        tick();
      }, toNextMinute(new Date()));
    };
    tick();
    media.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      media.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [choice, pathname]);

  const choose = (next: ThemeChoice) => {
    saveChoice(next);
    setChoice(next);
  };

  return (
    <fieldset
      aria-label={t(locale, "footer.tema.label")}
      className={styles.theme}
      data-testid="footer-tema"
    >
      {THEME_CHOICES.map((option) => (
        <button
          key={option}
          type="button"
          className={styles.themeOption}
          aria-pressed={choice === option}
          data-tema-opcion={option}
          onClick={() => choose(option)}
        >
          {t(locale, `footer.tema.${option}`)}
        </button>
      ))}
    </fieldset>
  );
}
