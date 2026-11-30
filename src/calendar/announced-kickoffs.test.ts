import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DayMatchesResponse } from "../lib/explorer-client.ts";
import type { ExplorerRow } from "../lib/explorer-identity.ts";
import { AliasFile, CompetitionId } from "../model/index.ts";
import { rfefCalendar } from "../sources/rfef/calendar.ts";
import {
  announcedKickoffDays,
  announcedKickoffs,
} from "./announced-kickoffs.ts";
import type { CalendarFile } from "./schema.ts";
import { formatSyncDiff, syncCalendar } from "./sync.ts";

// SPEC-106 CA-1..CA-3 (ADR-042 §1): the kickoff of a declared match of a
// competition without importer, with kickoff in [now, now + 8 d), is
// <fechaIso> <horaTexto> in Europe/Madrid from the only SCHEDULED row that
// pairs it in the window. Pure: calendar, alias, now and the export by day
// come in. The fixtures are the declared file of Tercera live on 2026-11-28
// and the two real exports of the raw bucket at 10:50Z (J13 in SCHEDULED).

const read = (...parts: string[]) =>
  JSON.parse(readFileSync(path.resolve(__dirname, ...parts), "utf8"));
const aliases = AliasFile.parse(read("../../data/alias/2026-27/rfef.json"));
const declared = read(
  "fixtures/tercera-rfef-g1-2026-27-2026-11-28.json",
) as CalendarFile;
const export1128 = read(
  "../sources/rfef/fixtures/export/export-2026-11-28-2026-11-28T1050Z.json",
) as DayMatchesResponse;
const export1129 = read(
  "../sources/rfef/fixtures/export/export-2026-11-29-2026-11-29T1050Z.json",
) as DayMatchesResponse;

const NOW = "2026-11-28T05:00:00Z";
const J13 = (pair: string) => `tercera-rfef-g1-2026-27-j13-${pair}`;
type Rows = Record<string, readonly ExplorerRow[]>;
const realRows: Rows = {
  "2026-11-28": export1128.matches,
  "2026-11-29": export1129.matches,
};
const byDay = (rows: Rows) => new Map(Object.entries(rows));
const run = (
  over: { calendar?: CalendarFile; now?: string; rows?: Rows } = {},
) =>
  announcedKickoffs({
    calendar: over.calendar ?? declared,
    aliases,
    now: over.now ?? NOW,
    rowsByDay: byDay(over.rows ?? realRows),
  });

// A copy of the real export where one row of Tercera J13 is rewritten
// (or dropped with null), found by its home name as explorer writes it.
const tercera = (row: ExplorerRow) => row.codGrupo === "26991073";
const withRow = (
  day: "2026-11-28" | "2026-11-29",
  home: string,
  change: (row: ExplorerRow) => ExplorerRow | ExplorerRow[] | null,
): Rows => {
  const rows = realRows[day] ?? [];
  if (!rows.some((r) => tercera(r) && r.equipoLocal === home))
    throw new Error(`${home} not in the export of ${day}`);
  return {
    ...realRows,
    [day]: rows.flatMap((r) => {
      if (!(tercera(r) && r.equipoLocal === home)) return [r];
      const next = change(r);
      return next === null ? [] : next;
    }),
  };
};
const LALIN = "c.d. lalin";
const LALIN_ID = J13("lalin-boiro");
const correctedIds = (r: ReturnType<typeof run>) =>
  r.corrections.map((c) => c.id);

describe("SPEC-106 CA-1 the announced kickoff of Tercera J13", () => {
  it("now = 2026-11-28T05:00Z: exactly the 9 of J13, from -> <fechaIso> <horaTexto> Madrid", () => {
    const r = run();
    expect(
      [...r.corrections]
        .sort((a, b) => a.to.localeCompare(b.to) || a.id.localeCompare(b.id))
        .map((c) => [c.id, c.to]),
    ).toEqual([
      [J13("pontevedra-b-celtiga"), "2026-11-28T15:00:00Z"],
      [J13("somozas-alondras"), "2026-11-28T16:00:00Z"],
      [J13("silva-celta-c"), "2026-11-28T17:00:00Z"],
      [J13("lalin-boiro"), "2026-11-28T19:00:00Z"],
      [J13("arenteiro-viveiro"), "2026-11-29T11:00:00Z"],
      [J13("antela-montaneros"), "2026-11-29T15:30:00Z"],
      [J13("portonovo-villalbes"), "2026-11-29T16:00:00Z"],
      [J13("sarriana-atletico-arteixo"), "2026-11-29T16:00:00Z"],
      [J13("barco-estradense"), "2026-11-29T16:15:00Z"],
    ]);
    expect(
      Object.fromEntries(r.corrections.map((c) => [c.id, c.from])),
    ).toMatchObject({
      [J13("pontevedra-b-celtiga")]: "2026-11-29T15:00:00Z",
      [J13("arenteiro-viveiro")]: "2026-11-29T17:00:00Z",
    });
    expect(r.unresolved).toEqual([]);
  });

  it("announcedKickoffDays: the window days of the matches in [now, now + 8 d), each once", () => {
    // J13 (11-29) only: J14 (12-06 17:00Z) is not before now + 8 d.
    expect(announcedKickoffDays(declared, NOW)).toEqual([
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
    const primera = {
      ...declared,
      competition: {
        ...declared.competition,
        id: CompetitionId.parse("primera-division"),
      },
    };
    expect(announcedKickoffDays(primera, NOW)).toEqual([]);
  });
});

describe("SPEC-106 CA-2 it never invents", () => {
  it("no row: not corrected, listed", () => {
    const r = run({ rows: withRow("2026-11-28", LALIN, () => null) });
    expect(correctedIds(r)).not.toContain(LALIN_ID);
    expect(r.corrections).toHaveLength(8);
    expect(r.unresolved).toEqual([
      { id: LALIN_ID, reason: "sin-fila", candidates: [] },
    ]);
  });

  it("two rows pair it: not corrected, listed with both", () => {
    const r = run({
      rows: withRow("2026-11-28", LALIN, (row) => [
        row,
        { ...row, horaTexto: "18:00" },
      ]),
    });
    expect(correctedIds(r)).not.toContain(LALIN_ID);
    expect(r.unresolved.map((u) => [u.id, u.reason])).toEqual([
      [LALIN_ID, "ambiguo"],
    ]);
    expect(r.unresolved[0]?.candidates.map((c) => c.horaTexto)).toEqual([
      "20:00",
      "18:00",
    ]);
  });

  it.each([
    ["empty", ""],
    ["absent", undefined],
    ["not HH:MM", "20h"],
    ["00:00", "00:00"],
  ])("horaTexto %s: not corrected, listed", (_, horaTexto) => {
    const r = run({
      rows: withRow("2026-11-28", LALIN, (row) => ({ ...row, horaTexto })),
    });
    expect(correctedIds(r)).not.toContain(LALIN_ID);
    expect(r.corrections).toHaveLength(8);
    expect(r.unresolved.map((u) => [u.id, u.reason])).toEqual([
      [LALIN_ID, "sin-hora"],
    ]);
  });

  it.each(["POSTPONED", "SUSPENDED"] as const)(
    "the row is %s: not corrected",
    (estado) => {
      const r = run({
        rows: withRow("2026-11-28", LALIN, (row) => ({ ...row, estado })),
      });
      expect(correctedIds(r)).not.toContain(LALIN_ID);
      expect(r.corrections).toHaveLength(8);
    },
  );

  it("a past kickoff is ADR-031's: nothing", () => {
    // Every declared J13 kickoff (≤ 11-29 17:00Z) is before now.
    const r = run({ now: "2026-11-29T17:00:01Z" });
    expect(r.corrections).toEqual([]);
    // J14 is in range and has no row in the fixture; no J13 is listed.
    expect(r.unresolved.filter((u) => /-j13-/.test(u.id))).toEqual([]);
  });

  it("a kickoff at now + 8 d or later: nothing", () => {
    // now + 8 d = 11-29 17:00Z, the declared kickoff of 8 of J13: out.
    const r = run({ now: "2026-11-21T17:00:00Z" });
    expect(correctedIds(r)).toEqual([J13("pontevedra-b-celtiga")]);
    // What is in range and has no row is J12 (its days are not in the
    // fixture); none of J13 is listed.
    expect(r.unresolved.length).toBeGreaterThan(0);
    for (const u of r.unresolved) {
      expect(u.id).toMatch(/-j12-/);
      expect(u.reason).toBe("sin-fila");
    }
  });

  it("a competition with importer (primera-division): nothing, whatever pairs", () => {
    const asPrimera = (id: string): CalendarFile => ({
      ...declared,
      competition: { ...declared.competition, id: CompetitionId.parse(id) },
    });
    const primeraRow = (row: ExplorerRow): ExplorerRow => ({
      ...row,
      codGrupo: "primera",
      canonicalCompetitionId: "primera-division",
    });
    const rows = Object.fromEntries(
      Object.entries(realRows).map(([d, rs]) => [
        d,
        rs.map((r) => (tercera(r) ? primeraRow(r) : r)),
      ]),
    );
    for (const id of [
      "primera-division",
      "segunda-division",
      "primera-rfef-g1",
      "segunda-rfef-g1",
    ]) {
      const r = run({ calendar: asPrimera(id), rows });
      expect(r.corrections).toEqual([]);
      expect(r.unresolved).toEqual([]);
    }
  });
});

describe("SPEC-106 CA-3 idempotent", () => {
  it("the file already corrected with the 9 of CA-1: 0 corrections and 0 lines of diff", async () => {
    const importer = rfefCalendar;
    const asImport = (calendar: CalendarFile) =>
      importer.parse({
        declared: "tercera-rfef-g1",
        season: "2026-27",
        calendar,
      });
    const sync = (calendar: CalendarFile) =>
      syncCalendar({
        current: calendar,
        aliases,
        imported: asImport(calendar),
        competition: calendar.competition,
        sourceId: "rfef",
        now: NOW,
        announcedKickoffs: run({ calendar }).corrections,
      });
    const first = sync(declared);
    expect(first.diff.rescheduled).toHaveLength(9);
    const corrected = JSON.parse(JSON.stringify(first.calendar));
    expect(run({ calendar: corrected }).corrections).toEqual([]);
    const second = sync(corrected);
    expect(second.diff.rescheduled).toEqual([]);
    expect(JSON.stringify(second.calendar, null, 2)).toBe(
      JSON.stringify(corrected, null, 2),
    );
    expect(
      formatSyncDiff("tercera-rfef-g1", second.diff, NOW)
        .split("\n")
        .filter((l) => /^ {3}[~+?!]/.test(l)),
    ).toEqual([]);
  });
});
