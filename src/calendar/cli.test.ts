import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { madridKickoff } from "../lib/explorer-window.ts";
import { MatchId, TeamId } from "../model/index.ts";
import { COMPETITIONS } from "./importers.ts";
import { formatSyncDiff } from "./sync.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
// A cwd without .env, so process.loadEnvFile() finds nothing and the real key
// never enters the child; DATABASE_URL and API_FOOTBALL_KEY are stripped too.
const cleanCwd = mkdtempSync(path.join(tmpdir(), "marcadorgal-cli-"));
const cleanEnv = { ...process.env };
delete cleanEnv.API_FOOTBALL_KEY;
delete cleanEnv.RFEF_EXPLORER_TOKEN;
delete cleanEnv.DATABASE_URL;
// The origin is only read by the fake provider, which never leaves the
// machine; without it the tool stops before asking (SPEC-093 CA-5).
cleanEnv.RFEF_EXPLORER_URL = "https://explorer.test";

const run = (tool: string, ...args: string[]) =>
  spawnSync(process.execPath, [path.join(root, "tools", tool), ...args], {
    cwd: cleanCwd,
    env: cleanEnv,
    encoding: "utf8",
  });

describe("CA-4 COMPETITIONS", () => {
  it("lists the five competitions of D-3 with tiers 1..5", () => {
    expect(COMPETITIONS.map((c) => [c.id, c.tier])).toEqual([
      ["primera-division", 1],
      ["segunda-division", 2],
      ["primera-rfef-g1", 3],
      ["segunda-rfef-g1", 4],
      ["tercera-rfef-g1", 5],
    ]);
  });
});

describe("CA-7 calendario:sync", () => {
  it("exits 1 without RFEF_EXPLORER_TOKEN and never touches data/", () => {
    const r = run("calendario-sync.mjs", "2026-27", "--dry-run");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/RFEF_EXPLORER_TOKEN/);
  });

  it("exits 1 without RFEF_EXPLORER_URL (SPEC-093 CA-5)", () => {
    const r = spawnSync(
      process.execPath,
      [path.join(root, "tools", "calendario-sync.mjs"), "2026-27", "--dry-run"],
      {
        cwd: cleanCwd,
        env: {
          ...cleanEnv,
          RFEF_EXPLORER_TOKEN: "fake",
          RFEF_EXPLORER_URL: "",
        },
        encoding: "utf8",
      },
    );
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/RFEF_EXPLORER_URL/);
  });

  it("exits 1 without a season", () => {
    const r = run("calendario-sync.mjs");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/temporada|season/i);
  });

  it("formats the diff with counters, lists and REVISAR marks", () => {
    const j2 = MatchId.parse("tercera-rfef-g1-2026-27-j2-arenteiro-arosa");
    const text = formatSyncDiff(
      "tercera-rfef-g1",
      {
        newTeams: [
          {
            externalId: "1",
            externalName: "Ourense",
            teamId: TeamId.parse("ourense"),
          },
        ],
        added: [MatchId.parse("tercera-rfef-g1-2026-27-j1-ourense-arenteiro")],
        rescheduled: [
          { id: j2, from: "2026-09-13T16:00:00Z", to: "2026-09-14T18:00:00Z" },
        ],
        missing: [],
        renamedAtProvider: [
          {
            externalId: "2",
            from: "Arenteiro",
            to: "CD Arenteiro",
            teamId: "arenteiro",
          },
        ],
        rematched: [
          {
            externalId: "1003",
            from: j2,
            to: MatchId.parse("tercera-rfef-g1-2026-27-j2-arosa-arenteiro"),
          },
        ],
        unconfirmed: [j2],
        ignoredRounds: { "Promotion Play-offs - final": 2 },
        kickoffs: {
          "tercera-rfef-g1-2026-27-j1-ourense-arenteiro":
            "2026-09-06T16:00:00Z",
        },
      },
      "2026-09-01T00:00:00Z",
    );
    expect(text).toContain("tercera-rfef-g1");
    expect(text).toMatch(/newTeams: 1/);
    expect(text).toMatch(/added: 1/);
    expect(text).toMatch(/rescheduled: 1/);
    expect(text).toMatch(/missing: 0/);
    expect(text).toContain("REVISAR");
    expect(text).toContain("ourense");
    expect(text).toContain("2026-09-14T18:00:00Z");
    expect(text).toContain("CD Arenteiro");
    expect(text).toContain("Promotion Play-offs - final");
    expect(text).toMatch(/rematched: 1/);
    expect(text).toContain("tercera-rfef-g1-2026-27-j2-arosa-arenteiro");
  });
});

// The whole tool against a fake provider built from the repo (RN-08: no
// request leaves the machine), with --dry-run so data/ is never written.
describe("SPEC-015 calendario:sync against the fake provider", () => {
  const fake = pathToFileURL(
    path.join(root, "src/calendar/cli.fake-provider.mjs"),
  ).href;
  const sync = (env: Record<string, string> = {}, ...extra: string[]) => {
    const output = path.join(cleanCwd, `github-output-${Math.random()}`);
    writeFileSync(output, "");
    const r = spawnSync(
      process.execPath,
      [
        "--import",
        fake,
        path.join(root, "tools", "calendario-sync.mjs"),
        "2026-27",
        "--dry-run",
        ...extra,
      ],
      {
        cwd: cleanCwd,
        env: {
          ...cleanEnv,
          RFEF_EXPLORER_TOKEN: "fake",
          GITHUB_OUTPUT: output,
          ...env,
        },
        encoding: "utf8",
      },
    );
    return { ...r, githubOutput: readFileSync(output, "utf8") };
  };
  // The tool puts the clock: a kickoff two days from the real now is urgent.
  const soon = new Date(Date.now() + 2 * 86_400_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
  const moved = "primera-division-2026-27-j21-alaves-barcelona";

  it("a clean run says so: no urgent lines, nothing to merge", () => {
    const r = sync();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/rescheduled: 0 .*urgentes: 0/);
    expect(r.githubOutput).toContain("urgentes=0\n");
    expect(r.githubOutput).toContain("auto=no\n");
  });

  it("CA-3 the tool puts the clock and sums the urgent lines", () => {
    const r = sync({
      FAKE_PROVIDER_KICKOFFS: JSON.stringify({ [moved]: soon }),
    });
    expect(r.status, r.stderr).toBe(0);
    const line = r.stdout.split("\n").find((l) => l.includes(moved)) ?? "";
    expect(line).toMatch(/^ {3}~ .*URGENTE$/);
    expect(r.stdout).toMatch(/^urgentes: 1$/m);
    expect(r.githubOutput).toContain("urgentes=1\n");
  });

  it("CA-4 only reschedules: auto=si", () => {
    const r = sync({
      FAKE_PROVIDER_KICKOFFS: JSON.stringify({ [moved]: soon }),
    });
    expect(r.stdout).toMatch(/^auto-aplicable: si$/m);
    expect(r.githubOutput).toContain("auto=si\n");
  });

  it("CA-4 a reschedule plus a rename at the provider: auto=no", () => {
    const r = sync({
      FAKE_PROVIDER_KICKOFFS: JSON.stringify({ [moved]: soon }),
      FAKE_PROVIDER_RENAMES: JSON.stringify({ "529": "FC Barcelona" }),
    });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/renamedAtProvider: 1/);
    expect(r.stdout).toMatch(/^auto-aplicable: no$/m);
    expect(r.githubOutput).toContain("auto=no\n");
  });
});

// SPEC-090: tercera-rfef-g1 comes from its declared file, so explorer's 503
// for it cannot stop the merge of the other four; nor are the women's ones
// asked for.
describe("SPEC-090 calendario:sync does not ask explorer for what is not its own", () => {
  const fake = pathToFileURL(
    path.join(root, "src/calendar/cli.fake-provider.mjs"),
  ).href;
  const soon = new Date(Date.now() + 2 * 86_400_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
  const moved = "primera-division-2026-27-j21-alaves-barcelona";

  it("CA-4 tercera answers 503 and one reschedule in primera: exit 0, no tercera request, auto=si", () => {
    const output = path.join(cleanCwd, `github-output-${Math.random()}`);
    const log = path.join(cleanCwd, `provider-log-${Math.random()}`);
    writeFileSync(output, "");
    writeFileSync(log, "");
    const r = spawnSync(
      process.execPath,
      [
        "--import",
        fake,
        path.join(root, "tools", "calendario-sync.mjs"),
        "2026-27",
        "--dry-run",
      ],
      {
        cwd: cleanCwd,
        env: {
          ...cleanEnv,
          RFEF_EXPLORER_TOKEN: "fake",
          GITHUB_OUTPUT: output,
          FAKE_PROVIDER_LOG: log,
          FAKE_CALENDAR_STATUS: JSON.stringify({ "tercera-rfef-g1": 503 }),
          FAKE_PROVIDER_KICKOFFS: JSON.stringify({ [moved]: soon }),
        },
        encoding: "utf8",
      },
    );
    expect(r.status, r.stderr).toBe(0);
    const calendarRequests = readFileSync(log, "utf8")
      .split("\n")
      .filter((u) => u.includes("/api/export/calendar"));
    expect(calendarRequests).toHaveLength(4);
    expect(
      calendarRequests.filter((u) => u.includes("competition=tercera-rfef-g1")),
    ).toEqual([]);
    expect(r.stdout).toMatch(/rescheduled: 1/);
    expect(readFileSync(output, "utf8")).toContain("auto=si\n");
  });

  it("CA-3 segunda-federacion-fem-g1 is still an unknown competition: exit 1", () => {
    const r = spawnSync(
      process.execPath,
      [
        "--import",
        fake,
        path.join(root, "tools", "calendario-sync.mjs"),
        "2026-27",
        "segunda-federacion-fem-g1",
        "--dry-run",
      ],
      {
        cwd: cleanCwd,
        env: { ...cleanEnv, RFEF_EXPLORER_TOKEN: "fake" },
        encoding: "utf8",
      },
    );
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/desconocidas: segunda-federacion-fem-g1/);
  });
});

// SPEC-071 CA-6: the tool corrects the kickoff of a match already played with
// the export of matches; Tercera included, from --reales-desde on demand.
describe("SPEC-071 calendario:sync corrects the real kickoffs", () => {
  const fake = pathToFileURL(
    path.join(root, "src/calendar/cli.fake-provider.mjs"),
  ).href;
  const sync = (exportMatches: object, ...extra: string[]) =>
    spawnSync(
      process.execPath,
      [
        "--import",
        fake,
        path.join(root, "tools", "calendario-sync.mjs"),
        "2026-27",
        "--dry-run",
        ...extra,
      ],
      {
        cwd: cleanCwd,
        env: {
          ...cleanEnv,
          RFEF_EXPLORER_TOKEN: "fake",
          GITHUB_OUTPUT: "",
          FAKE_EXPORT_MATCHES: JSON.stringify(exportMatches),
        },
        encoding: "utf8",
      },
    );
  const declared = (competition: string, home: string, away: string) => {
    const file = JSON.parse(
      readFileSync(
        path.join(root, "data", "calendario", "2026-27", `${competition}.json`),
        "utf8",
      ),
    ) as { matches: { kickoff: string; home: string; away: string }[] };
    const m = file.matches.find((x) => x.home === home && x.away === away);
    if (!m) throw new Error(`${home}-${away} not in ${competition}`);
    return m.kickoff;
  };
  // The day before the declared one, at an hour nobody declares: whatever
  // the repo says today, the row moves the match.
  const dayBefore = (kickoff: string) =>
    new Date(Date.parse(kickoff) - 86_400_000).toISOString().slice(0, 10);
  const celta = "segunda-division-2026-27-j12-celta-fortuna-cordoba";
  const celtaKickoff = declared("segunda-division", "celta-fortuna", "cordoba");
  const celtaDay = dayBefore(celtaKickoff);
  const celtaRow = {
    codActa: "70695028",
    codGrupo: "33836087",
    horaTexto: "12:34",
    equipoLocal: "RC Celta Fortuna",
    equipoVisitante: "Córdoba CF",
    golesLocal: 2,
    golesVisitante: 2,
    estado: "FINISHED",
  };
  const celtiga = "tercera-rfef-g1-2026-27-j8-celtiga-somozas";
  const celtigaKickoff = declared("tercera-rfef-g1", "celtiga", "somozas");
  const celtigaDay = dayBefore(celtigaKickoff);
  const celtigaRow = {
    codActa: "1428016",
    codGrupo: "26991073",
    horaTexto: "12:34",
    equipoLocal: "CELTIGA F.C.",
    equipoVisitante: "U.D. SOMOZAS",
    golesLocal: 1,
    golesVisitante: 1,
    estado: "FINISHED",
  };
  const lineOf = (stdout: string, id: string) =>
    stdout.split("\n").find((l) => l.includes(id)) ?? "";

  it("with --reales-desde, a FINISHED row moves the match: ~ id: from -> to  PASADO, Tercera too, auto=si", () => {
    const r = sync(
      { [celtaDay]: [celtaRow], [celtigaDay]: [celtigaRow] },
      "--reales-desde",
      "2026-08-14",
    );
    expect(r.status, r.stderr).toBe(0);
    expect(lineOf(r.stdout, celta)).toBe(
      `   ~ ${celta}: ${celtaKickoff} -> ${madridKickoff(celtaDay, "12:34")}  PASADO`,
    );
    expect(lineOf(r.stdout, celtiga)).toBe(
      `   ~ ${celtiga}: ${celtigaKickoff} -> ${madridKickoff(celtigaDay, "12:34")}  PASADO`,
    );
    expect(r.stdout).toMatch(/^auto-aplicable: si$/m);
    expect(r.stdout).toContain("(--dry-run: no se ha escrito nada)");
  });

  it("without --reales-desde only the last 8 days are looked at", () => {
    const r = sync({ [celtaDay]: [celtaRow], [celtigaDay]: [celtigaRow] });
    expect(r.status, r.stderr).toBe(0);
    expect(lineOf(r.stdout, celta)).toBe("");
    expect(r.stdout).toMatch(/rescheduled: 0 /);
  });

  it("a POSTPONED row corrects nothing", () => {
    const r = sync(
      { [celtaDay]: [{ ...celtaRow, estado: "POSTPONED" }] },
      "--reales-desde",
      "2026-08-14",
    );
    expect(r.status, r.stderr).toBe(0);
    expect(lineOf(r.stdout, celta)).toBe("");
  });

  it("an invalid --reales-desde exits 1", () => {
    const r = sync({}, "--reales-desde", "ayer");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/--reales-desde/);
  });
});

// SPEC-106 CA-4 (ADR-042 §2, §3): calendario:sync takes the announced kickoff
// of Tercera for the matches in [now, now + 8 d). The data of the run is a
// copy of data/ with the declared file of Tercera live on 2026-11-28
// (cwd/data wins over the repo's, as in the declared importer), the clock is
// fixed at 2026-11-28T05:00Z (FAKE_NOW) and the export of 11-28 and 11-29 is
// the real raw of 10:50Z: no request leaves the machine.
describe("SPEC-106 CA-4 calendario:sync takes the announced kickoff of Tercera", () => {
  const fake = pathToFileURL(
    path.join(root, "src/calendar/cli.fake-provider.mjs"),
  ).href;
  const NOW = "2026-11-28T05:00:00Z";
  const fixture = (...parts: string[]) =>
    readFileSync(path.join(root, ...parts), "utf8");
  const exportOf = (day: string) =>
    (
      JSON.parse(
        fixture(
          "src/sources/rfef/fixtures/export",
          `export-${day}-${day}T1050Z.json`,
        ),
      ) as { matches: unknown[] }
    ).matches;
  const exportMatches = {
    "2026-11-28": exportOf("2026-11-28"),
    "2026-11-29": exportOf("2026-11-29"),
  };
  const cwd = mkdtempSync(path.join(tmpdir(), "marcadorgal-spec106-"));
  for (const dir of ["calendario", "alias"]) {
    const from = path.join(root, "data", dir, "2026-27");
    const to = path.join(cwd, "data", dir, "2026-27");
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from))
      copyFileSync(path.join(from, name), path.join(to, name));
  }
  writeFileSync(
    path.join(cwd, "data", "calendario", "2026-27", "tercera-rfef-g1.json"),
    fixture("src/calendar/fixtures/tercera-rfef-g1-2026-27-2026-11-28.json"),
  );
  const sync = (env: Record<string, string> = {}) => {
    const output = path.join(cwd, `github-output-${Math.random()}`);
    writeFileSync(output, "");
    const r = spawnSync(
      process.execPath,
      [
        "--import",
        fake,
        path.join(root, "tools", "calendario-sync.mjs"),
        "2026-27",
        "--dry-run",
      ],
      {
        cwd,
        env: {
          ...cleanEnv,
          RFEF_EXPLORER_TOKEN: "fake",
          GITHUB_OUTPUT: output,
          FAKE_NOW: NOW,
          FAKE_EXPORT_MATCHES: JSON.stringify(exportMatches),
          ...env,
        },
        encoding: "utf8",
      },
    );
    return { ...r, githubOutput: readFileSync(output, "utf8") };
  };
  const J13 = (pair: string) => `tercera-rfef-g1-2026-27-j13-${pair}`;
  const announced = [
    [J13("antela-montaneros"), "2026-11-29T17:00:00Z", "2026-11-29T15:30:00Z"],
    [J13("arenteiro-viveiro"), "2026-11-29T17:00:00Z", "2026-11-29T11:00:00Z"],
    [J13("barco-estradense"), "2026-11-29T17:00:00Z", "2026-11-29T16:15:00Z"],
    [J13("lalin-boiro"), "2026-11-29T17:00:00Z", "2026-11-28T19:00:00Z"],
    [
      J13("pontevedra-b-celtiga"),
      "2026-11-29T15:00:00Z",
      "2026-11-28T15:00:00Z",
    ],
    [
      J13("portonovo-villalbes"),
      "2026-11-29T17:00:00Z",
      "2026-11-29T16:00:00Z",
    ],
    [
      J13("sarriana-atletico-arteixo"),
      "2026-11-29T17:00:00Z",
      "2026-11-29T16:00:00Z",
    ],
    [J13("silva-celta-c"), "2026-11-29T17:00:00Z", "2026-11-28T17:00:00Z"],
    [J13("somozas-alondras"), "2026-11-29T17:00:00Z", "2026-11-28T16:00:00Z"],
  ];
  const changeLines = (stdout: string) =>
    stdout.split("\n").filter((l) => /^ {3}[~+?!]/.test(l));
  // The diff of one competition: from its == header to the next one.
  const sectionOf = (stdout: string, competitionId: string) => {
    const lines = stdout.split("\n");
    const start = lines.indexOf(`== ${competitionId}`);
    if (start < 0) return null;
    const end = lines.findIndex(
      (l, i) => i > start && /^(==|urgentes:)/.test(l),
    );
    return lines.slice(start, end < 0 ? undefined : end).join("\n");
  };
  const OTHERS = [
    "primera-division",
    "segunda-division",
    "primera-rfef-g1",
    "segunda-rfef-g1",
  ];

  it("the 9 lines ~ <id>: <from> -> <to> with URGENTE, auto=si and exit 0", () => {
    const r = sync();
    expect(r.status, r.stderr).toBe(0);
    expect(changeLines(sectionOf(r.stdout, "tercera-rfef-g1") ?? "")).toEqual(
      announced.map(
        ([id, from, to]) => `   ~ ${id}: ${from} -> ${to}  URGENTE`,
      ),
    );
    expect(r.stdout).toMatch(/^auto-aplicable: si$/m);
    expect(r.githubOutput).toContain("auto=si\n");
    expect(r.githubOutput).toContain("urgentes=9\n");
    expect(r.stdout).toContain("(--dry-run: no se ha escrito nada)");
  });

  it("a day of the export answers 503: its matches stay, exit 0, the other four diffs do not change", () => {
    const clean = sync();
    const r = sync({
      FAKE_EXPORT_STATUS: JSON.stringify({ "2026-11-29": 503 }),
    });
    expect(r.status, r.stderr).toBe(0);
    // A failed day is not a datum (ADR-042 §3): Tercera keeps its declared
    // kickoffs, those of 11-29 and the rest, and says why.
    expect(changeLines(sectionOf(r.stdout, "tercera-rfef-g1") ?? "")).toEqual(
      [],
    );
    expect(r.stderr).toMatch(
      /tercera-rfef-g1: anunciados: el export de 2026-11-29 falló/,
    );
    expect(r.githubOutput).toContain("auto=no\n");
    for (const id of OTHERS)
      expect(sectionOf(r.stdout, id), id).toBe(sectionOf(clean.stdout, id));
  });
});
