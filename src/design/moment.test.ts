import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  autoMoment,
  momentFor,
  parseThemeChoice,
  THEME_STORAGE_KEY,
} from "./moment";
import { DARK_QUERY, MOMENT_SCRIPT } from "./moment-script";

// SPEC-115 CA-4: the rule of «automático», pure.
describe("SPEC-115 CA-4 autoMoment", () => {
  const table = [
    [7, 59, "noite"],
    [8, 0, "dia"],
    [16, 59, "dia"],
    [17, 0, "seran"],
    [18, 59, "seran"],
    [19, 0, "noite"],
    [0, 0, "noite"],
  ] as const;

  it.each(table)("%i:%i with the system light → %s", (h, m, expected) => {
    expect(autoMoment(h, m, false)).toBe(expected);
  });

  it.each(
    table.map(
      ([h, m, expected]) =>
        [h, m, expected === "dia" ? "noite" : expected] as const,
    ),
  )("%i:%i with the system dark → %s (never dia)", (h, m, expected) => {
    expect(autoMoment(h, m, true)).toBe(expected);
  });

  it("never gives dia with the system dark, any minute of the day", () => {
    for (let h = 0; h < 24; h++)
      for (let m = 0; m < 60; m++)
        expect(autoMoment(h, m, true)).not.toBe("dia");
  });

  it("has no clock, no Date and no matchMedia inside", () => {
    const source = readFileSync("src/design/moment.ts", "utf8");
    expect(source).not.toMatch(/\bDate\b/);
    expect(source).not.toMatch(/matchMedia/);
    expect(source).not.toMatch(/\bwindow\b|\bdocument\b|performance\./);
    expect(source).not.toMatch(/^import (?!type)/m);
  });
});

describe("SPEC-115 CA-6 choice", () => {
  it("parses dia and noite; anything else is auto", () => {
    expect(parseThemeChoice("dia")).toBe("dia");
    expect(parseThemeChoice("noite")).toBe("noite");
    expect(parseThemeChoice("auto")).toBe("auto");
    for (const raw of [null, undefined, "", "seran", "DIA", "light", 1])
      expect(parseThemeChoice(raw)).toBe("auto");
  });

  it("manual wins over the clock and the system, and never gives seran", () => {
    expect(momentFor("dia", 22, 0, true)).toBe("dia");
    expect(momentFor("noite", 10, 0, false)).toBe("noite");
    expect(momentFor("auto", 17, 30, false)).toBe("seran");
    for (let h = 0; h < 24; h++) {
      expect(momentFor("dia", h, 30, false)).toBe("dia");
      expect(momentFor("noite", h, 30, true)).toBe("noite");
    }
  });
});

// SPEC-115 CA-5: the inline script applies the same rule. Run it with stand-ins
// for the browser's globals.
type Run = {
  hour: number;
  minute: number;
  dark: boolean;
  stored?: string | null;
  storage?: "throws" | "absent";
};

function runScript({ hour, minute, dark, stored = null, storage }: Run) {
  const attributes = new Map<string, string>([["data-momento", "noite"]]);
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) =>
        attributes.set(name, value),
    },
  };
  const localStorage =
    storage === "absent"
      ? undefined
      : {
          getItem: (key: string) => {
            if (storage === "throws") throw new Error("SecurityError");
            return key === THEME_STORAGE_KEY ? stored : null;
          },
        };
  const queries: string[] = [];
  const matchMedia = (query: string) => {
    queries.push(query);
    return { matches: dark };
  };
  class FakeDate {
    getHours = () => hour;
    getMinutes = () => minute;
  }
  new Function("document", "localStorage", "matchMedia", "Date", MOMENT_SCRIPT)(
    document,
    localStorage,
    matchMedia,
    FakeDate,
  );
  return {
    moment: attributes.get("data-momento"),
    theme: attributes.get("data-tema"),
    queries,
  };
}

describe("SPEC-115 CA-5 inline script", () => {
  it("is at most 1 KB", () => {
    expect(new TextEncoder().encode(MOMENT_SCRIPT).length).toBeLessThanOrEqual(
      1024,
    );
  });

  it("agrees with autoMoment on every minute of the day, light and dark", () => {
    for (const dark of [false, true])
      for (let hour = 0; hour < 24; hour++)
        for (let minute = 0; minute < 60; minute++) {
          const run = runScript({ hour, minute, dark });
          expect(run.moment, `${hour}:${minute} ${dark}`).toBe(
            autoMoment(hour, minute, dark),
          );
          expect(run.theme).toBe("auto");
        }
  });

  it("asks the system with (prefers-color-scheme: dark)", () => {
    expect(DARK_QUERY).toBe("(prefers-color-scheme: dark)");
    expect(runScript({ hour: 10, minute: 0, dark: true }).queries).toEqual([
      DARK_QUERY,
    ]);
  });

  it("applies a manual choice whatever the hour and the system", () => {
    expect(
      runScript({ hour: 22, minute: 0, dark: true, stored: "dia" }),
    ).toMatchObject({
      moment: "dia",
      theme: "dia",
    });
    expect(
      runScript({ hour: 10, minute: 0, dark: false, stored: "noite" }),
    ).toMatchObject({
      moment: "noite",
      theme: "noite",
    });
  });

  it.each([
    ["an unknown value", { stored: "seran" }],
    ["auto", { stored: "auto" }],
    ["storage that throws", { storage: "throws" as const }],
    ["no storage", { storage: "absent" as const }],
  ])("falls back to auto with %s", (_, extra) => {
    expect(
      runScript({ hour: 10, minute: 0, dark: false, ...extra }),
    ).toMatchObject({
      moment: "dia",
      theme: "auto",
    });
  });
});
