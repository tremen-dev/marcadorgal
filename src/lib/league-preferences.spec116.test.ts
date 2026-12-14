import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HiddenLeaguesScript } from "@/components/layout/HiddenLeaguesScript";
import { HIDDEN_LEAGUES_SCRIPT } from "./hidden-leagues-script";
import {
  ALL_COMPETITION_IDS,
  HIDDEN_ATTRIBUTE,
  HIDDEN_LEAGUES_KEY,
  hiddenForPreset,
  LEAGUES_PREFERENCES_KEY,
  lastVisibleCompetition,
  PRESET_IDS,
  readHiddenCompetitions,
  toggleHidden,
} from "./league-preferences";

const K = ALL_COMPETITION_IDS;
const MEN = [
  "primera-division",
  "segunda-division",
  "primera-rfef-g1",
  "segunda-rfef-g1",
  "tercera-rfef-g1",
];
const WOMEN = ["liga-f", "primera-federacion-fem", "segunda-federacion-fem-g1"];
const json = (value: unknown) => JSON.stringify(value);

// SPEC-116 CA-2: v2 (the hidden list) rules; without it, v1 (the visible
// list) is converted. The inline script (CA-4) is run on the same table.
const STORAGE_TABLE: readonly {
  name: string;
  v2: string | null;
  v1: string | null;
  hidden: readonly string[];
  migrate: boolean;
}[] = [
  { name: "nothing stored", v2: null, v1: null, hidden: [], migrate: false },
  {
    name: "v2 hides one",
    v2: json(["liga-f"]),
    v1: null,
    hidden: ["liga-f"],
    migrate: false,
  },
  {
    name: "v2 keeps its order",
    v2: json(["tercera-rfef-g1", "liga-f"]),
    v1: null,
    hidden: ["tercera-rfef-g1", "liga-f"],
    migrate: false,
  },
  {
    name: "v2 rules over v1",
    v2: json(["liga-f"]),
    v1: json(["liga-f"]),
    hidden: ["liga-f"],
    migrate: false,
  },
  {
    name: "v2 empty",
    v2: json([]),
    v1: json(["liga-f"]),
    hidden: [],
    migrate: false,
  },
  {
    name: "v2 bad JSON",
    v2: "[liga-f",
    v1: null,
    hidden: [],
    migrate: false,
  },
  {
    name: "v2 not an array",
    v2: json({ hidden: ["liga-f"] }),
    v1: null,
    hidden: [],
    migrate: false,
  },
  {
    name: "v2 drops unknown ids, non-strings and repeats",
    v2: json(["foo", "liga-f", 3, null, "liga-f"]),
    v1: null,
    hidden: ["liga-f"],
    migrate: false,
  },
  {
    name: "v2 hiding every known league",
    v2: json([...K]),
    v1: null,
    hidden: [],
    migrate: false,
  },
  {
    name: "v2 hiding every known league plus an unknown one",
    v2: json([...K, "foo"]),
    v1: null,
    hidden: [],
    migrate: false,
  },
  {
    name: "v1 converted: hidden = known − visible",
    v2: null,
    v1: json(MEN),
    hidden: WOMEN,
    migrate: true,
  },
  {
    name: "v1 with an unknown id",
    v2: null,
    v1: json(["liga-f", "foo"]),
    hidden: K.filter((id) => id !== "liga-f"),
    migrate: true,
  },
  {
    name: "v1 with every known league",
    v2: null,
    v1: json([...K]),
    hidden: [],
    migrate: true,
  },
  {
    name: "v1 without any known league",
    v2: null,
    v1: json(["foo", "bar"]),
    hidden: [],
    migrate: true,
  },
  { name: "v1 empty", v2: null, v1: json([]), hidden: [], migrate: true },
  { name: "v1 bad JSON", v2: null, v1: "{", hidden: [], migrate: true },
  {
    name: "v1 not an array",
    v2: null,
    v1: json("liga-f"),
    hidden: [],
    migrate: true,
  },
];

describe("SPEC-116 CA-2 readHiddenCompetitions", () => {
  it.each(STORAGE_TABLE)("$name", ({ v2, v1, hidden, migrate }) => {
    expect(readHiddenCompetitions(v2, v1)).toEqual({ hidden, migrate });
  });

  it("a league added to the known ones after migrating comes out visible", () => {
    const migrated = readHiddenCompetitions(null, json(["primera-division"]));
    const known = [...K, "cuarta-rfef-g1"];
    const after = readHiddenCompetitions(
      json(migrated.hidden),
      null,
      known,
    ).hidden;
    expect(after).toEqual(migrated.hidden);
    expect(after).not.toContain("cuarta-rfef-g1");
  });
});

type Listener = (event: { key: string | null }) => void;

// Stand-ins for the browser: a storage that can throw, the window's
// `storage` listeners and <html>'s attributes.
function browser(
  stored: Record<string, string> = {},
  storage: "ok" | "setItem-throws" | "access-throws" = "ok",
) {
  const data = { ...stored };
  const listeners: Listener[] = [];
  const html: Record<string, string> = {};
  const localStorage = {
    getItem: vi.fn((key: string) => data[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      if (storage === "setItem-throws")
        throw new DOMException("full", "QuotaExceededError");
      data[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete data[key];
    }),
  };
  const win = {
    addEventListener: vi.fn((type: string, listener: Listener) => {
      if (type === "storage") listeners.push(listener);
    }),
    removeEventListener: vi.fn(),
  };
  Object.defineProperty(win, "localStorage", {
    get() {
      if (storage === "access-throws")
        throw new DOMException("blocked", "SecurityError");
      return localStorage;
    },
  });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    documentElement: {
      setAttribute: (k: string, v: string) => {
        html[k] = v;
      },
      removeAttribute: (k: string) => {
        delete html[k];
      },
      getAttribute: (k: string) => html[k] ?? null,
    },
  });
  return {
    data,
    html,
    localStorage,
    storageEvent: (key: string | null) => {
      for (const listener of listeners) listener({ key });
    },
  };
}

// The store is module state: a fresh module per test.
async function freshStore() {
  vi.resetModules();
  return import("./league-preferences");
}

describe("SPEC-116 CA-1 the store", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("the server snapshot hides none and is stable", async () => {
    const { hiddenCompetitionsStore: store } = await freshStore();
    expect(store.getServerSnapshot()).toEqual([]);
    expect(store.getServerSnapshot()).toBe(store.getServerSnapshot());
  });

  it("getSnapshot reads the storage once and keeps its reference", async () => {
    const b = browser({ [HIDDEN_LEAGUES_KEY]: json(["liga-f"]) });
    const { hiddenCompetitionsStore: store } = await freshStore();
    const first = store.getSnapshot();
    expect(first).toEqual(["liga-f"]);
    expect(store.getSnapshot()).toBe(first);
    expect(b.localStorage.getItem).toHaveBeenCalledTimes(1);
    expect(b.html["data-hidden-competitions"]).toBe("liga-f");
  });

  it("a change notifies each subscriber once and writes v2", async () => {
    const b = browser();
    const { hiddenCompetitionsStore: store, setHiddenCompetitions } =
      await freshStore();
    const one = vi.fn();
    const two = vi.fn();
    store.subscribe(one);
    store.subscribe(two);
    setHiddenCompetitions(["liga-f", "tercera-rfef-g1"]);
    expect(one).toHaveBeenCalledTimes(1);
    expect(two).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toEqual(["liga-f", "tercera-rfef-g1"]);
    expect(b.data[HIDDEN_LEAGUES_KEY]).toBe(
      json(["liga-f", "tercera-rfef-g1"]),
    );
    expect(b.html["data-hidden-competitions"]).toBe("liga-f tercera-rfef-g1");
  });

  it("the same list again notifies nobody; an unsubscribed listener hears nothing", async () => {
    browser({ [HIDDEN_LEAGUES_KEY]: json(["liga-f"]) });
    const { hiddenCompetitionsStore: store, setHiddenCompetitions } =
      await freshStore();
    const one = vi.fn();
    const off = store.subscribe(one);
    setHiddenCompetitions(["liga-f"]);
    expect(one).not.toHaveBeenCalled();
    off();
    setHiddenCompetitions([]);
    expect(one).not.toHaveBeenCalled();
  });

  it("none hidden removes v2 and the attribute of <html>", async () => {
    const b = browser({ [HIDDEN_LEAGUES_KEY]: json(["liga-f"]) });
    const { hiddenCompetitionsStore: store, setHiddenCompetitions } =
      await freshStore();
    store.getSnapshot();
    setHiddenCompetitions([]);
    expect(store.getSnapshot()).toEqual([]);
    expect(b.data).not.toHaveProperty(HIDDEN_LEAGUES_KEY);
    expect(b.html).not.toHaveProperty("data-hidden-competitions");
  });

  it("drops unknown ids and never hides every known league", async () => {
    browser();
    const { hiddenCompetitionsStore: store, setHiddenCompetitions } =
      await freshStore();
    setHiddenCompetitions(["foo", "liga-f", "liga-f"]);
    expect(store.getSnapshot()).toEqual(["liga-f"]);
    setHiddenCompetitions([...K]);
    expect(store.getSnapshot()).toEqual(["liga-f"]);
  });

  it("v1 is migrated on the first read: v2 written, v1 removed", async () => {
    const b = browser({ [LEAGUES_PREFERENCES_KEY]: json(MEN) });
    const { hiddenCompetitionsStore: store } = await freshStore();
    expect(store.getSnapshot()).toEqual(WOMEN);
    expect(b.data[HIDDEN_LEAGUES_KEY]).toBe(json(WOMEN));
    expect(b.data).not.toHaveProperty(LEAGUES_PREFERENCES_KEY);
  });
});

describe("SPEC-116 CA-6 another tab", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("notifies with a storage event of its key or key === null, not with others", async () => {
    const b = browser();
    const { hiddenCompetitionsStore: store } = await freshStore();
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.getSnapshot()).toEqual([]);

    b.data[HIDDEN_LEAGUES_KEY] = json(["liga-f"]);
    b.storageEvent("marcador.tema");
    b.storageEvent(LEAGUES_PREFERENCES_KEY);
    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toEqual([]);

    b.storageEvent(HIDDEN_LEAGUES_KEY);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toEqual(["liga-f"]);
    expect(b.html["data-hidden-competitions"]).toBe("liga-f");

    delete b.data[HIDDEN_LEAGUES_KEY];
    b.storageEvent(null);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot()).toEqual([]);
    expect(b.html).not.toHaveProperty("data-hidden-competitions");
  });
});

describe("SPEC-116 CA-7 storage blocked or full", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(["setItem-throws", "access-throws"] as const)(
    "with %s the change holds in memory",
    async (mode) => {
      const b = browser({}, mode);
      const { hiddenCompetitionsStore: store, setHiddenCompetitions } =
        await freshStore();
      const listener = vi.fn();
      store.subscribe(listener);
      expect(() => setHiddenCompetitions(["liga-f"])).not.toThrow();
      expect(listener).toHaveBeenCalledTimes(1);
      expect(store.getSnapshot()).toEqual(["liga-f"]);
      expect(b.html["data-hidden-competitions"]).toBe("liga-f");
      setHiddenCompetitions([]);
      expect(listener).toHaveBeenCalledTimes(2);
      expect(b.html).not.toHaveProperty("data-hidden-competitions");
    },
  );
});

// SPEC-116 CA-3: the panel's decisions, pure. Unknown ids never count.
describe("SPEC-116 CA-3 at least one real league", () => {
  const allBut = (id: string) => K.filter((x) => x !== id);

  it("names the only known league left visible", () => {
    expect(lastVisibleCompetition(allBut("liga-f"))).toBe("liga-f");
    expect(lastVisibleCompetition([...allBut("liga-f"), "foo"])).toBe("liga-f");
    expect(lastVisibleCompetition([])).toBeNull();
    expect(lastVisibleCompetition(["liga-f"])).toBeNull();
  });

  it("only the known list decides what counts", () => {
    const known = [...K, "foo"];
    expect(lastVisibleCompetition(allBut("liga-f"), K)).toBe("liga-f");
    expect(lastVisibleCompetition(allBut("liga-f"), known)).toBe(null);
  });

  it("toggling hides at the end, shows again, and never hides the last one", () => {
    expect(toggleHidden([], "liga-f")).toEqual(["liga-f"]);
    expect(toggleHidden(["liga-f"], "segunda-division")).toEqual([
      "liga-f",
      "segunda-division",
    ]);
    expect(toggleHidden(["liga-f", "segunda-division"], "liga-f")).toEqual([
      "segunda-division",
    ]);
    expect(toggleHidden(allBut("liga-f"), "liga-f")).toEqual(allBut("liga-f"));
  });

  it("a preset hides every known league out of it", () => {
    expect(hiddenForPreset(PRESET_IDS.all)).toEqual([]);
    expect(hiddenForPreset(PRESET_IDS.women)).toEqual(MEN);
    expect(hiddenForPreset(PRESET_IDS.pro)).toEqual([
      ...WOMEN,
      "primera-rfef-g1",
      "segunda-rfef-g1",
      "tercera-rfef-g1",
    ]);
  });
});

// SPEC-116 CA-1: the panel, the filters button and XornadaFilters read the
// store only; nothing under src/components/xornada/ reads the storage.
describe("SPEC-116 CA-1 one source (source)", () => {
  const dir = "src/components/xornada";
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"))
    .filter((f) => !f.includes(".test."));
  const read = (f: string) => readFileSync(`${dir}/${f}`, "utf8");

  it.each(files)("%s never touches localStorage nor reads it", (f) => {
    const src = read(f);
    expect(src).not.toMatch(/localStorage\s*\??\.|localStorage\s*\[/);
    expect(src).not.toMatch(/readHiddenCompetitions|getStored|saveStored/);
  });

  it.each([
    "LeaguesPreferencesDialog.tsx",
    "FiltersToggle.tsx",
    "XornadaFilters.tsx",
  ])("%s reads hiddenCompetitionsStore and copies it into no useState", (f) => {
    const src = read(f);
    expect(src).toContain("hiddenCompetitionsStore");
    for (const [, init] of src.matchAll(/useState(?:<[^>]*>)?\(([^)]*)\)/g))
      expect(init, f).not.toMatch(/Set|\[|ids|hidden|visible|selected/i);
    expect(src).not.toMatch(
      /useState<(?:ReadonlySet|readonly string|string\[)/,
    );
  });

  it("data-user-hidden, the reapply and the old event are gone from src", () => {
    const gone =
      /data-user-hidden|reapplyStoredVisibleCompetitions|applyVisibleCompetitionsToDom|LEAGUES_PREFERENCE_EVENT/;
    const hits = readdirSync("src", { recursive: true, encoding: "utf8" })
      .map((f) => f.replaceAll("\\", "/"))
      .filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes(".test."))
      .filter((f) => gone.test(readFileSync(`src/${f}`, "utf8")));
    expect(hits).toEqual([]);
  });
});

// SPEC-116 CA-4: the inline script in <head> marks <html> before the first
// paint with the same rule as readHiddenCompetitions, and writes nothing.
function runScript(
  stored: { v2: string | null; v1: string | null },
  storage: "ok" | "throws" | "absent" = "ok",
) {
  const html = new Map<string, string>();
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => html.set(name, value),
    },
  };
  const writes: string[] = [];
  const localStorage =
    storage === "absent"
      ? undefined
      : {
          getItem: (key: string) => {
            if (storage === "throws")
              throw new DOMException("blocked", "SecurityError");
            if (key === HIDDEN_LEAGUES_KEY) return stored.v2;
            if (key === LEAGUES_PREFERENCES_KEY) return stored.v1;
            return null;
          },
          setItem: (key: string) => writes.push(`set ${key}`),
          removeItem: (key: string) => writes.push(`remove ${key}`),
        };
  new Function("document", "localStorage", HIDDEN_LEAGUES_SCRIPT)(
    document,
    localStorage,
  );
  const value = html.get(HIDDEN_ATTRIBUTE);
  return { hidden: value === undefined ? [] : value.split(" "), writes, html };
}

describe("SPEC-116 CA-4 inline script", () => {
  it.each(STORAGE_TABLE)("agrees with readHiddenCompetitions: $name", (row) => {
    const run = runScript(row);
    expect(run.hidden).toEqual(readHiddenCompetitions(row.v2, row.v1).hidden);
    expect(run.writes).toEqual([]);
  });

  it("marks nothing when none is hidden (no empty attribute)", () => {
    expect(runScript({ v2: null, v1: null }).html.size).toBe(0);
  });

  it.each(["throws", "absent"] as const)(
    "with storage %s it marks nothing and does not throw",
    (storage) => {
      expect(() => runScript({ v2: "[]", v1: null }, storage)).not.toThrow();
      expect(
        runScript({ v2: json(["liga-f"]), v1: null }, storage).html.size,
      ).toBe(0);
    },
  );

  it("is plain ES5 and at most 1 KB", () => {
    expect(HIDDEN_LEAGUES_SCRIPT).not.toMatch(/=>|\blet\b|\bconst\b|`|\.\.\./);
    expect(
      new TextEncoder().encode(HIDDEN_LEAGUES_SCRIPT).length,
    ).toBeLessThanOrEqual(1024);
  });

  it("HiddenLeaguesScript is a bare inline <script> with that code", () => {
    expect(renderToStaticMarkup(createElement(HiddenLeaguesScript))).toBe(
      `<script>${HIDDEN_LEAGUES_SCRIPT}</script>`,
    );
  });

  it.each(["src/app/(gl)/layout.tsx", "src/app/(es)/es/layout.tsx"])(
    "%s renders it in <head>, after MomentScript",
    (file) => {
      const source = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
      expect(source).toMatch(
        /<head>\s*<MomentScript \/>\s*<HiddenLeaguesScript \/>\s*<\/head>/,
      );
    },
  );
});

// SPEC-116 CA-4: a static rule per known league, under [data-xornada].
describe("SPEC-116 CA-4 CSS rules", () => {
  const css = readFileSync("src/app/globals.css", "utf8").replace(
    /\r\n/g,
    "\n",
  );

  it.each(K)("%s has its rule", (id) => {
    const rule = new RegExp(
      `html\\[data-hidden-competitions~="${id}"\\]\\s+\\[data-xornada\\]\\s+section\\[data-competition="${id}"\\]\\s*\\{\\s*display:\\s*none;\\s*\\}`,
    );
    expect(css).toMatch(rule);
  });

  it("and no rule for anything else", () => {
    const ids = [...css.matchAll(/data-hidden-competitions~="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(ids).toEqual([...K]);
  });
});
