// SPEC-057: the leagues shown on the home, kept in localStorage.
// SPEC-116: one store of the hidden leagues (v2); v1 is only migrated.

import { LEAGUE_COLORS, type LeagueColorToken } from "@/design/tokens";
import type { TranslationKey } from "@/i18n";

// SPEC-057 CA-4: the visible leagues. SPEC-116 CA-2: read only to migrate it.
export const LEAGUES_PREFERENCES_KEY =
  "marcadorgal:preferences:visible-leagues:v1";
// SPEC-116 CA-2: the hidden leagues, so a new league comes out visible.
export const HIDDEN_LEAGUES_KEY = "marcadorgal:preferences:hidden-leagues:v2";

export interface CompetitionPreferenceItem {
  id: LeagueColorToken;
  // SPEC-057 CA-3: the switch's name, resolved in the page's language.
  nameKey: `competitions.names.${LeagueColorToken}` & TranslationKey;
  category: "femenino" | "masculino";
  // SPEC-057 CA-6: the CSS variable of the league's token (tokens.ts).
  color: string;
}

const item = (
  id: LeagueColorToken,
  category: CompetitionPreferenceItem["category"],
): CompetitionPreferenceItem => ({
  id,
  nameKey: `competitions.names.${id}`,
  category,
  color: `var(${LEAGUE_COLORS[id].css})`,
});

export const KNOWN_COMPETITIONS: readonly CompetitionPreferenceItem[] = [
  item("liga-f", "femenino"),
  item("primera-federacion-fem", "femenino"),
  item("segunda-federacion-fem-g1", "femenino"),
  item("primera-division", "masculino"),
  item("segunda-division", "masculino"),
  item("primera-rfef-g1", "masculino"),
  item("segunda-rfef-g1", "masculino"),
  item("tercera-rfef-g1", "masculino"),
];

export const ALL_COMPETITION_IDS: readonly string[] = KNOWN_COMPETITIONS.map(
  (c) => c.id,
);

export const PRESET_IDS = {
  all: ALL_COMPETITION_IDS,
  women: KNOWN_COMPETITIONS.filter((c) => c.category === "femenino").map(
    (c) => c.id,
  ),
  modest: ["primera-rfef-g1", "segunda-rfef-g1", "tercera-rfef-g1"],
  pro: ["primera-division", "segunda-division"],
} as const;

const parseList = (raw: string): unknown[] | null => {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

// SPEC-116 CA-2: the stored preference, pure. v2 (hidden leagues) rules;
// without it, v1 (visible leagues, SPEC-057) is converted and `migrate` asks
// the caller to write v2 and remove v1. Only known ids count; hiding every
// known league, or anything unreadable, means none hidden.
export function readHiddenCompetitions(
  v2: string | null,
  v1: string | null,
  known: readonly string[] = ALL_COMPETITION_IDS,
): { hidden: string[]; migrate: boolean } {
  const knownOf = (list: unknown[] | null): string[] => [
    ...new Set(
      (list ?? []).filter(
        (x): x is string => typeof x === "string" && known.includes(x),
      ),
    ),
  ];
  let hidden: string[];
  if (v2 !== null) hidden = knownOf(parseList(v2));
  else if (v1 !== null) {
    const visible = knownOf(parseList(v1));
    hidden =
      visible.length === 0 ? [] : known.filter((id) => !visible.includes(id));
  } else hidden = [];
  if (hidden.length >= known.length) hidden = [];
  return { hidden, migrate: v2 === null && v1 !== null };
}

// SPEC-116 CA-1: the one source of the preference. A module store for
// useSyncExternalStore, shared by the panel, the filters button and
// XornadaFilters; setHiddenCompetitions is its only write. <html> carries
// the hidden ids (CA-4: a CSS rule per known league hides their sections, so
// one mounted live is born hidden, CA-5). The storage is a copy: when it
// fails (blocked or full) the change still holds in memory (CA-7).

const NONE: readonly string[] = Object.freeze([]);
export const HIDDEN_ATTRIBUTE = "data-hidden-competitions";

let hidden: readonly string[] = NONE;
let loaded = false;
const listeners = new Set<() => void>();

// SPEC-057 CA-5: merely touching window.localStorage may throw
// (SecurityError when the browser blocks storage), so it is inside the try.
function storage(): Storage | null {
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function readStorage(): readonly string[] {
  const store = storage();
  if (store === null) return NONE;
  try {
    const v2 = store.getItem(HIDDEN_LEAGUES_KEY);
    const read = readHiddenCompetitions(
      v2,
      v2 === null ? store.getItem(LEAGUES_PREFERENCES_KEY) : null,
    );
    if (read.migrate) {
      writeStorage(read.hidden);
      store.removeItem(LEAGUES_PREFERENCES_KEY);
    }
    return read.hidden.length === 0 ? NONE : read.hidden;
  } catch {
    return NONE;
  }
}

// None hidden is no key: a v1 written later (a rollback) is read again.
function writeStorage(ids: readonly string[]): void {
  try {
    const store = storage();
    if (store === null) return;
    if (ids.length === 0) store.removeItem(HIDDEN_LEAGUES_KEY);
    else store.setItem(HIDDEN_LEAGUES_KEY, JSON.stringify(ids));
  } catch {
    // Quota or security: the change holds in memory.
  }
}

function paintHtml(): void {
  const html = document.documentElement;
  if (hidden.length === 0) html.removeAttribute(HIDDEN_ATTRIBUTE);
  else html.setAttribute(HIDDEN_ATTRIBUTE, hidden.join(" "));
}

const same = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id, i) => id === b[i]);

function change(next: readonly string[]): void {
  if (same(hidden, next)) return;
  hidden = next;
  paintHtml();
  for (const listener of listeners) listener();
}

// SPEC-116 CA-6: another tab wrote the key (or cleared the storage).
function onStorage(event: { key: string | null }): void {
  if (event.key === HIDDEN_LEAGUES_KEY || event.key === null)
    change(readStorage());
}

function load(): void {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  hidden = readStorage();
  paintHtml();
  window.addEventListener("storage", onStorage);
}

export const hiddenCompetitionsStore = {
  subscribe(listener: () => void): () => void {
    load();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): readonly string[] {
    load();
    return hidden;
  },
  // The server paints every league (SPEC-057 CA-5: without JS, all).
  getServerSnapshot: (): readonly string[] => NONE,
};

// Unknown ids are dropped; hiding every known league is refused (SPEC-057:
// at least one).
export function setHiddenCompetitions(ids: readonly string[]): void {
  load();
  const next = [
    ...new Set(ids.filter((id) => ALL_COMPETITION_IDS.includes(id))),
  ];
  if (next.length >= ALL_COMPETITION_IDS.length) return;
  writeStorage(next);
  change(next.length === 0 ? NONE : next);
}

// SPEC-116 CA-3: the only known league still visible, whose switch is
// disabled (SPEC-057: at least one); null while two or more are.
export function lastVisibleCompetition(
  hiddenIds: readonly string[],
  known: readonly string[] = ALL_COMPETITION_IDS,
): string | null {
  const visible = known.filter((id) => !hiddenIds.includes(id));
  return visible.length === 1 ? visible[0] : null;
}

// A switch: shows a hidden league again, or hides one at the end of the
// list, never the last one visible.
export function toggleHidden(
  hiddenIds: readonly string[],
  id: string,
): readonly string[] {
  if (hiddenIds.includes(id)) return hiddenIds.filter((x) => x !== id);
  if (lastVisibleCompetition(hiddenIds) !== null) return hiddenIds;
  return [...hiddenIds, id];
}

export const hiddenForPreset = (
  visible: readonly string[],
): readonly string[] =>
  ALL_COMPETITION_IDS.filter((id) => !visible.includes(id));
