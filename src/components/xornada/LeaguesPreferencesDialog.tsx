"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { type Locale, t } from "@/i18n";
import {
  hiddenCompetitionsStore,
  hiddenForPreset,
  KNOWN_COMPETITIONS,
  lastVisibleCompetition,
  PRESET_IDS,
  setHiddenCompetitions,
  toggleHidden,
} from "@/lib/league-preferences";
import styles from "./Xornada.module.css";

export function LeaguesPreferencesTrigger({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  // SPEC-116 CA-1: the switches follow the store, the one source (this tab,
  // another tab, storage blocked); the server and hydration see none hidden.
  const hidden = useSyncExternalStore(
    hiddenCompetitionsStore.subscribe,
    hiddenCompetitionsStore.getSnapshot,
    hiddenCompetitionsStore.getServerSnapshot,
  );
  // SPEC-116 CA-3: the last known league visible cannot be switched off.
  const last = lastVisibleCompetition(hidden);
  const titleId = useId();

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const preset = (visible: readonly string[]) =>
    setHiddenCompetitions(hiddenForPreset(visible));

  return (
    <>
      <button
        type="button"
        className={styles.pillPreferences}
        onClick={() => setOpen(true)}
        data-testid="leagues-preferences-trigger"
        aria-label={t(locale, "competitions.preferencesTitle")}
        aria-haspopup="dialog"
      >
        <span className={styles.pillPreferencesIcon} aria-hidden="true">
          ⚙
        </span>
        <span>{t(locale, "competitions.preferencesButton")}</span>
      </button>

      {open && (
        <div className={styles.dialogOverlay}>
          <button
            type="button"
            className={styles.dialogBackdrop}
            aria-label={t(locale, "competitions.close")}
            onClick={() => setOpen(false)}
            tabIndex={-1}
          />
          <div
            className={styles.dialogCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            data-testid="leagues-preferences-dialog"
          >
            <div className={styles.dialogHeader}>
              <div>
                <h2 id={titleId} className={styles.dialogTitle}>
                  {t(locale, "competitions.preferencesTitle")}
                </h2>
                <p className={styles.dialogSubtitle}>
                  {t(locale, "competitions.preferencesSubtitle")}
                </p>
              </div>
              <button
                type="button"
                className={styles.dialogClose}
                onClick={() => setOpen(false)}
                data-testid="preferences-close"
                aria-label={t(locale, "competitions.close")}
              >
                ✕
              </button>
            </div>

            <div
              className={styles.presetsBar}
              role="toolbar"
              aria-label={t(locale, "competitions.presetsLabel")}
            >
              <button
                type="button"
                className={styles.presetButton}
                onClick={() => preset(PRESET_IDS.all)}
                data-testid="preset-all"
              >
                {t(locale, "competitions.presetAll")}
              </button>
              <button
                type="button"
                className={styles.presetButton}
                onClick={() => preset(PRESET_IDS.women)}
                data-testid="preset-women"
              >
                {t(locale, "competitions.presetWomen")}
              </button>
              <button
                type="button"
                className={styles.presetButton}
                onClick={() => preset(PRESET_IDS.modest)}
                data-testid="preset-modest"
              >
                {t(locale, "competitions.presetModest")}
              </button>
              <button
                type="button"
                className={styles.presetButton}
                onClick={() => preset(PRESET_IDS.pro)}
                data-testid="preset-pro"
              >
                {t(locale, "competitions.presetPro")}
              </button>
            </div>

            <ul className={styles.competitionsList}>
              {KNOWN_COMPETITIONS.map((comp) => {
                const checked = !hidden.includes(comp.id);
                const disabled = comp.id === last;
                return (
                  <li key={comp.id} className={styles.competitionItem}>
                    <label className={styles.switchLabel}>
                      <span className={styles.itemMeta}>
                        <span
                          className={styles.leagueDot}
                          style={{ backgroundColor: comp.color }}
                          aria-hidden="true"
                        />
                        <span className={styles.itemName}>
                          {t(locale, comp.nameKey)}
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        className={styles.switchInput}
                        checked={checked}
                        disabled={disabled}
                        onChange={() =>
                          setHiddenCompetitions(toggleHidden(hidden, comp.id))
                        }
                        data-testid={`toggle-competition-${comp.id}`}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>

            {last !== null && (
              <p className={styles.dialogNotice}>
                {t(locale, "competitions.atLeastOne")}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
