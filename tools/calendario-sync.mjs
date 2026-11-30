#!/usr/bin/env node
// Imports the declared calendar of a season from the registered importers and
// merges it into data/calendario/<season>/<competition>.json and
// data/alias/<season>/<source>.json (SPEC-004 CA-7, SPEC-045).
//
// It also corrects the kickoff of the matches already played with the export
// of matches of explorer (SPEC-071, ADR-031): every competition, Tercera
// included, kickoffs in [now - 8 d, now), and from --reales-desde on demand.
// And the kickoff of the declared matches still to be played (Tercera) with
// the hour explorer announces, kickoffs in [now, now + 8 d) (SPEC-106,
// ADR-042).
//
// Usage: npm run calendario:sync -- <season> [competition_id...] [--dry-run] [--reales-desde YYYY-MM-DD]
// Runs on Node's native type stripping: no tsx, no build step.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COMPETITIONS, IMPORTERS } from "../src/calendar/importers.ts";
import { matchId } from "../src/calendar/match-id.ts";
import { validateAliases, validateCalendar } from "../src/calendar/schema.ts";
import { announcedKickoffDays, announcedKickoffs } from "../src/calendar/announced-kickoffs.ts";
import { realKickoffDays, realKickoffs } from "../src/calendar/real-kickoffs.ts";
import { autoAplicable, countUrgent, formatSyncDiff, syncCalendar } from "../src/calendar/sync.ts";
import { getDayMatches } from "../src/lib/explorer-client.ts";
import { madridKickoff } from "../src/lib/explorer-window.ts";

try {
  process.loadEnvFile();
} catch {
  // no .env: rely on the environment
}

const USER_AGENT = "marcador.gal (calendario; https://marcador.gal)";
// The data of the cwd when it has a data/ folder, as the declared importer
// reads it (src/sources/rfef/calendar.ts); else the repo of this tool.
const root = existsSync(path.join(process.cwd(), "data"))
  ? process.cwd()
  : fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");

const sourceArg = args.find((a) => a.startsWith("--source="))?.slice(9) ||
  (args.includes("--source") ? args[args.indexOf("--source") + 1] : undefined);

const realesArg = args.find((a) => a.startsWith("--reales-desde="))?.slice(16) ||
  (args.includes("--reales-desde") ? args[args.indexOf("--reales-desde") + 1] : undefined);

const nonFlags = args.filter((a, idx) => {
  if (a.startsWith("--")) return false;
  if (idx > 0 && (args[idx - 1] === "--source" || args[idx - 1] === "--reales-desde")) return false;
  return true;
});
const [season, ...requested] = nonFlags;

const USAGE =
  "Uso: npm run calendario:sync -- <temporada YYYY-YY> [competition_id...] [--dry-run] [--reales-desde YYYY-MM-DD]";
if (!season || !/^\d{4}-\d{2}$/.test(season)) {
  console.error(USAGE);
  process.exit(1);
}
// The start of the day in Europe/Madrid, as an instant.
const realesDesde =
  realesArg === undefined
    ? undefined
    : /^\d{4}-\d{2}-\d{2}$/.test(realesArg)
      ? madridKickoff(realesArg, "00:00")
      : null;
if (realesDesde === null) {
  console.error(`--reales-desde precisa una fecha YYYY-MM-DD\n${USAGE}`);
  process.exit(1);
}

// Determine default importer based on flags or available credentials
const defaultSourceId = sourceArg || "rfef";

// Only the canonical name (SPEC-093 CA-5, ADR-026 §1).
const apiKey = process.env.RFEF_EXPLORER_TOKEN;

if (!apiKey) {
  console.error("RFEF_EXPLORER_TOKEN no está definida (H-1)");
  process.exit(1);
}
if (!process.env.RFEF_EXPLORER_URL) {
  console.error("RFEF_EXPLORER_URL no está definida (SPEC-093)");
  process.exit(1);
}
const unknown = requested.filter((id) => !COMPETITIONS.some((c) => c.id === id));
if (unknown.length) {
  console.error(`Competiciones desconocidas: ${unknown.join(", ")}`);
  process.exit(1);
}
// The clock of the sync: formatSyncDiff has none of its own (SPEC-015 CA-3).
const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
const diffs = [];

// SPEC-071 CA-6: the real kickoffs of [since, now). Each day of the export is
// asked once per run, whatever the competitions that need it.
const EIGHT_DAYS_MS = 8 * 24 * 60 * 60 * 1000;
const lastWeek = new Date(Date.parse(now) - EIGHT_DAYS_MS).toISOString().replace(/\.\d{3}Z$/, "Z");
const since = realesDesde !== undefined && realesDesde < lastWeek ? realesDesde : lastWeek;
console.log(`reales: kickoffs en [${since}, ${now})`);
const exportDays = new Map();
const exportOf = (day) => {
  if (!exportDays.has(day)) {
    exportDays.set(
      day,
      getDayMatches(day, globalThis.fetch).then((r) => r.matches ?? []),
    );
  }
  return exportDays.get(day);
};
const correctionsOf = async (competitionId, calendar) => {
  if (!calendar) return [];
  const rowsByDay = new Map();
  for (const day of realKickoffDays(calendar, now, since)) {
    try {
      rowsByDay.set(day, await exportOf(day));
    } catch (e) {
      // A missing day could hide the FINISHED row of a replayed match: no
      // correction in this competition rather than a wrong one.
      console.error(`${competitionId}: reales: el export de ${day} falló (${e.message}); sin correcciones`);
      return [];
    }
  }
  const r = realKickoffs({ calendar, aliases: aliasesFor("rfef"), now, since, rowsByDay });
  for (const a of r.ambiguous)
    console.log(
      `   reales: ambiguo ${a.id}: ${a.candidates.map((c) => `${c.date} ${c.codActa ?? "sen acta"} ${c.home ?? "?"}–${c.away ?? "?"}`).join("; ")}`,
    );
  return r.corrections;
};
// SPEC-106 (ADR-042 §2, §3): the announced kickoffs of [now, now + 8 d) of a
// declared competition, from the same days of the export. A failed day is
// not a datum (D-9): no announced correction in this competition.
const announcedOf = async (competitionId, calendar) => {
  if (!calendar) return [];
  const rowsByDay = new Map();
  for (const day of announcedKickoffDays(calendar, now)) {
    try {
      rowsByDay.set(day, await exportOf(day));
    } catch (e) {
      console.error(`${competitionId}: anunciados: el export de ${day} falló (${e.message}); sin correcciones`);
      return [];
    }
  }
  const r = announcedKickoffs({ calendar, aliases: aliasesFor("rfef"), now, rowsByDay });
  for (const u of r.unresolved)
    console.log(
      `   anunciados: ${u.reason} ${u.id}${u.candidates.length ? `: ${u.candidates.map((c) => `${c.date} ${c.horaTexto ?? "?"} ${c.home ?? "?"}–${c.away ?? "?"}`).join("; ")}` : ""}`,
    );
  return r.corrections;
};
const competitions = COMPETITIONS.filter((c) => !requested.length || requested.includes(c.id));

const calendarDir = path.join(root, "data", "calendario", season);
const aliasDir = path.join(root, "data", "alias", season);
const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null);
const writeJson = (file, value) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};
const nonEmpty = (errors) =>
  Array.isArray(errors) ? errors.length > 0 : errors && typeof errors === "object" && Object.keys(errors).length > 0;
const printIssues = (file, issues) => {
  console.error(`${file}: ${issues.length} problema(s)`);
  for (const i of issues) console.error(`  ${i.path}: ${i.message}`);
};

// Team and derived match ids of every calendar of the season on disk, so the
// shared alias file validates against the union (CA-3, CA-11; SPEC-005 CA-3).
const knownTeams = new Map();
const knownMatches = new Map();
const derivedIds = (competitionId, calendar) =>
  (calendar?.matches ?? []).map((m) =>
    matchId({ competitionId, season, round: m.round, homeTeamId: m.home, awayTeamId: m.away }),
  );
if (existsSync(calendarDir)) {
  for (const name of readdirSync(calendarDir).filter((f) => f.endsWith(".json"))) {
    const file = readJson(path.join(calendarDir, name));
    knownTeams.set(name.slice(0, -5), (file?.teams ?? []).map((t) => t.id));
    knownMatches.set(name.slice(0, -5), derivedIds(name.slice(0, -5), file));
  }
}

const aliasFiles = new Map();
const aliasesFor = (sourceId) => {
  if (!aliasFiles.has(sourceId)) {
    const file = path.join(aliasDir, `${sourceId}.json`);
    aliasFiles.set(sourceId, readJson(file) ?? { source: sourceId, season, teams: [] });
  }
  return aliasFiles.get(sourceId);
};

let failed = false;
for (const competition of competitions) {
  const importer = sourceArg
    ? IMPORTERS.find((i) => i.id === sourceArg && i.covers(competition.id, season))
    : (defaultSourceId
        ? IMPORTERS.find((i) => i.id === defaultSourceId && i.covers(competition.id, season))
        : IMPORTERS.find((i) => i.covers(competition.id, season)));

  if (!importer) {
    console.error(`${competition.id}: ningún importador cubre la temporada ${season}`);
    failed = true;
    continue;
  }
  let raw;
  try {
    raw = await importer.fetch(competition.id, season, { apiKey, fetch: globalThis.fetch, userAgent: USER_AGENT });
  } catch (e) {
    console.error(`${competition.id}: ${e.message}`);
    failed = true;
    continue;
  }
  if (nonEmpty(raw?.errors)) {
    console.error(`${competition.id}: el proveedor devolvió errors: ${JSON.stringify(raw.errors)}`);
    failed = true;
    continue;
  }
  const calendarFile = path.join(calendarDir, `${competition.id}.json`);
  const current = readJson(calendarFile);
  const result = syncCalendar({
    current,
    realKickoffs: await correctionsOf(competition.id, current),
    announcedKickoffs: await announcedOf(competition.id, current),
    aliases: aliasesFor(importer.id),
    imported: importer.parse(raw),
    competition: { id: competition.id, season, name: competition.name, tier: competition.tier },
    sourceId: importer.id,
    now,
  });
  console.log(formatSyncDiff(competition.id, result.diff, now));
  diffs.push(result.diff);

  const issues = validateCalendar(result.calendar, { season, competitionId: competition.id });
  if (issues.length) {
    printIssues(calendarFile, issues);
    failed = true;
    continue;
  }
  knownTeams.set(competition.id, result.calendar.teams.map((t) => t.id));
  knownMatches.set(competition.id, derivedIds(competition.id, result.calendar));
  aliasFiles.set(importer.id, result.aliases);
  if (!dryRun) writeJson(calendarFile, result.calendar);
}

const allTeams = [...knownTeams.values()].flat();
const allMatches = [...knownMatches.values()].flat();
for (const [sourceId, aliases] of aliasFiles) {
  const file = path.join(aliasDir, `${sourceId}.json`);
  const issues = validateAliases(aliases, { season, sourceId, knownTeams: allTeams, knownMatches: allMatches });
  if (issues.length) {
    printIssues(file, issues);
    failed = true;
    continue;
  }
  if (!dryRun) writeJson(file, aliases);
}

// For the workflow: the title of the PR carries the urgent count, and a sync
// of pure reschedules merges on its own (SPEC-015 CA-3, CA-4). A failed run
// never merges: the step fails before the workflow reads this.
const urgentes = diffs.reduce((n, d) => n + countUrgent(d, now), 0);
const auto = !failed && autoAplicable(diffs) ? "si" : "no";
console.log(`urgentes: ${urgentes}`);
console.log(`auto-aplicable: ${auto}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `urgentes=${urgentes}\nauto=${auto}\n`);

if (dryRun) console.log("(--dry-run: no se ha escrito nada)");
process.exit(failed ? 1 : 0);
