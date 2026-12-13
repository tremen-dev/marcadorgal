import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEAGUE_COLORS } from "@/design/tokens";
import { t } from "@/i18n";
import { es } from "@/i18n/es";
import { gl } from "@/i18n/gl";
import {
  ALL_COMPETITION_IDS,
  KNOWN_COMPETITIONS,
  PRESET_IDS,
} from "./league-preferences";

describe("SPEC-057 league-preferences", () => {
  it("KNOWN_COMPETITIONS includes all 8 key competitions", () => {
    expect(KNOWN_COMPETITIONS.length).toBe(8);
  });

  // SPEC-083 CA-1 (amends SPEC-057 CA-3): a switch names its league only.
  it("SPEC-083 CA-1 no item carries a featured team badge", () => {
    for (const comp of KNOWN_COMPETITIONS)
      expect(comp).not.toHaveProperty("featuredBadge");
    const dialog = readFileSync(
      "src/components/xornada/LeaguesPreferencesDialog.tsx",
      "utf8",
    );
    expect(dialog).not.toContain("featuredBadge");
  });

  // SPEC-057 CA-6 (F-3): each league's colour is a token of tokens.ts,
  // consumed through its CSS variable; never a literal rgb()/hsl()/#hex.
  it("each league colour is a var() of a LEAGUE_COLORS token defined in tokens.css", () => {
    const css = readFileSync("src/design/tokens.css", "utf8");
    for (const comp of KNOWN_COMPETITIONS) {
      const token = LEAGUE_COLORS[comp.id as keyof typeof LEAGUE_COLORS];
      expect(token, comp.id).toBeDefined();
      expect(comp.color).toBe(`var(${token.css})`);
      expect(comp.color).not.toMatch(/rgb|hsl|#/);
      expect(css).toContain(`${token.css}: ${token.value};`);
    }
  });

  it("the source of league-preferences has no literal colour", () => {
    const src = readFileSync("src/lib/league-preferences.ts", "utf8");
    expect(src).not.toMatch(/rgba?\(|hsla?\(|#[0-9a-fA-F]{3,8}\b/);
  });

  // SPEC-057 CA-3 (F-4): the switch names come from the dictionaries.
  it("each nameKey resolves in gl and es, and es names are in Spanish", () => {
    for (const comp of KNOWN_COMPETITIONS) {
      expect(t("gl", comp.nameKey).trim()).not.toBe("");
      expect(t("es", comp.nameKey).trim()).not.toBe("");
    }
    expect(t("gl", "competitions.names.primera-division")).toBe(
      "Primeira División",
    );
    expect(t("es", "competitions.names.primera-division")).toBe(
      "Primera División",
    );
    expect(Object.keys(es.competitions.names)).toEqual(
      Object.keys(gl.competitions.names),
    );
  });

  it("presets partition or include correct categories", () => {
    expect(PRESET_IDS.all).toEqual(ALL_COMPETITION_IDS);
    expect(PRESET_IDS.women).toContain("liga-f");
    expect(PRESET_IDS.women).not.toContain("primera-division");
    expect(PRESET_IDS.modest).toEqual([
      "primera-rfef-g1",
      "segunda-rfef-g1",
      "tercera-rfef-g1",
    ]);
    expect(PRESET_IDS.pro).toEqual(["primera-division", "segunda-division"]);
  });

  // SPEC-116 CA-1: reading, writing, blocked storage and the sections live
  // in league-preferences.spec116.test.ts (the store replaced SPEC-096 CA-1).
});
