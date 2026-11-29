import { median } from "../calendar/current-round.ts";
import { nowInstant } from "../clock.ts";
import { getGalicianClub } from "../model/clubs.ts";
import {
  type CompetitionCode,
  type CompetitionMetadata,
  getCompetitionMetadata,
} from "../model/competitions.ts";
import { Instant } from "../model/instant.ts";
import { PublicMatch } from "../model/public.ts";
import type { MatchState } from "../model/state.ts";
import { explorerRowState } from "../sources/rfef/explorer.ts";
import { LIVE_BEFORE_MINUTES, madridToUtc } from "../sources/rfef/state.ts";
import { withDeadline } from "./deadline.ts";
import {
  type DayMatchesResponse,
  getDayMatches,
  getOfficialCalendar,
  getScores,
  type OfficialCalendarResponse,
  type ScoresResponse,
} from "./explorer-client.ts";
import {
  EXPLORER_ENRICHMENT_TIMEOUT_MS,
  sanitizeGoals,
  toMadridDate,
} from "./explorer-enrichment.ts";
import {
  candidateOf,
  type ExplorerRow,
  isSameMatch,
  pickRow,
} from "./explorer-identity.ts";
import {
  type KickoffPrecision,
  kickoffPrecision,
} from "./kickoff-precision.ts";

// SPEC-088 CA-1: only competitions whose calendar in explorer is the
// official one. SPEC-091 CA-2: 2ª Fed. Fem. G1 is official since
// 2026-11-17; 1ª Fed. Fem. is still a generated round-robin.
export const WOMEN_COMPETITIONS: readonly CompetitionCode[] = [
  "liga-f",
  "segunda-federacion-fem-g1",
];

// SPEC-098 CA-2 (ADR-039 §3): the competitions paired only against the
// score feed of explorer, never against the day export.
export const SCORE_FEED_COMPETITIONS: readonly CompetitionCode[] = ["liga-f"];

// SPEC-098 CA-6: a live row of the feed older than this (three lost reads of
// its 2-min cadence) says sen_sinal.
export const FEED_STALE_MS = 6 * 60_000;

const WOMEN_TEAM_NAMES: Readonly<
  Record<string, { name: string; shortName: string }>
> = {
  // Liga F
  "rc-deportivo": { name: "Deportivo ABANCA", shortName: "Depor ABANCA" },
  "depor-abanca": { name: "Deportivo ABANCA", shortName: "Depor ABANCA" },
  "fc-barcelona": { name: "FC Barcelona", shortName: "Barcelona" },
  "barcelona-femenino": { name: "FC Barcelona", shortName: "Barcelona" },
  "real-madrid-femenino": { name: "Real Madrid", shortName: "Real Madrid" },
  "atletico-madrid": { name: "Atlético de Madrid", shortName: "Atlético" },
  "atletico-madrid-femenino": {
    name: "Atlético de Madrid",
    shortName: "Atlético",
  },
  "athletic-femenino": { name: "Athletic Club", shortName: "Athletic" },
  "sevilla-fc": { name: "Sevilla FC", shortName: "Sevilla" },
  "valencia-cf": { name: "Valencia CF", shortName: "Valencia" },
  "espanyol-femenino": { name: "RCD Espanyol", shortName: "Espanyol" },
  "real-sociedad-femenino": {
    name: "Real Sociedad",
    shortName: "Real Sociedad",
  },
  "eibar-femenino": { name: "SD Eibar", shortName: "Eibar" },
  "granada-femenino": { name: "Granada CF", shortName: "Granada" },
  "logrono-united": { name: "Logroño United", shortName: "Logroño" },
  "madrid-cff": { name: "Madrid CFF", shortName: "Madrid CFF" },
  "badalona-women": { name: "Levante Badalona", shortName: "Badalona" },
  "levante-badalona": { name: "Levante Badalona", shortName: "Badalona" },
  "costa-adeje-tenerife": {
    name: "Costa Adeje Tenerife",
    shortName: "Tenerife",
  },
  alaves: { name: "Deportivo Alavés", shortName: "Alavés" },

  // 1ª Federación Femenina
  "alaves-gloriosas": {
    name: "Deportivo Alavés Gloriosas",
    shortName: "Alavés",
  },
  "albacete-femenino": { name: "CD Alba Fundación", shortName: "Albacete" },
  "alhama-cf": { name: "Alhama CF ElPozo", shortName: "Alhama" },
  "athletic-b": { name: "Athletic Club B", shortName: "Athletic B" },
  "atletico-madrid-b": {
    name: "Atlético de Madrid B",
    shortName: "Atlético B",
  },
  "barcelona-b": { name: "FC Barcelona B", shortName: "Barcelona B" },
  "cacereno-femenino": { name: "CP Cacereño", shortName: "Cacereño" },
  "getafe-femenino": { name: "Getafe CF Femenino", shortName: "Getafe" },
  "madrid-cff-b": { name: "Madrid CFF B", shortName: "Madrid CFF B" },
  "osasuna-femenino": { name: "CA Osasuna", shortName: "Osasuna" },
  "real-madrid-b": { name: "Real Madrid B", shortName: "Real Madrid B" },
  "se-aem": { name: "SE AEM Lleida", shortName: "AEM" },
  "sporting-gijon-femenino": {
    name: "Real Sporting de Gijón",
    shortName: "Sporting",
  },
  "villarreal-femenino": { name: "Villarreal CF", shortName: "Villarreal" },

  // 2ª Federación Femenina - G1 (Galegas e rivais)
  "as-celtas": {
    name: "RC Celta Femenino (As Celtas)",
    shortName: "As Celtas",
  },
  "depor-abanca-b": { name: "Deportivo ABANCA B", shortName: "Depor ABANCA B" },
  "lugo-femenino": { name: "CD Lugo Femenino", shortName: "Lugo Fem." },
  "pm-friol": { name: "Peluquería Mixta Friol", shortName: "PM Friol" },
  "sardoma-cf": { name: "Sárdoma CF", shortName: "Sárdoma" },
  "viajes-interrias-ff": {
    name: "Viajes InterRías FF",
    shortName: "InterRías",
  },
  "victoria-cf": { name: "Victoria CF", shortName: "Victoria CF" },
  "aviles-stadium-femenino": {
    name: "Avilés Stadium CF",
    shortName: "Avilés",
  },
  "bizkerre-club": { name: "Bizkerre Club", shortName: "Bizkerre" },
  "burgos-cf-femenino": { name: "Burgos CF", shortName: "Burgos" },
  "cd-arratia": { name: "CD Arratia", shortName: "Arratia" },
  "eibar-b": { name: "SD Eibar B", shortName: "Eibar B" },
  "osasuna-b": { name: "CA Osasuna B", shortName: "Osasuna B" },
  "racing-santander-femenino": {
    name: "Racing de Santander",
    shortName: "Racing",
  },
  "real-oviedo-femenino": {
    name: "Real Oviedo Femenino",
    shortName: "Oviedo",
  },
  "sporting-gijon-b": { name: "Real Sporting B", shortName: "Sporting B" },

  // SPEC-091 CA-8: the ids of the official G1 calendar of explorer that the
  // entries above do not cover (F-SPEC-091-1 cleans the old ones).
  arratia: { name: "CD Arratia", shortName: "Arratia" },
  "burgos-femenino": { name: "Burgos CF", shortName: "Burgos" },
  "eibar-femenino-b": { name: "SD Eibar B", shortName: "Eibar B" },
  "osasuna-femenino-b": { name: "CA Osasuna B", shortName: "Osasuna B" },
  "rayo-vallecano-femenino": {
    name: "Rayo Vallecano",
    shortName: "Rayo",
  },
  "real-aviles-industrial": {
    name: "Real Avilés Industrial",
    shortName: "Avilés",
  },
};

// The visible name of an explorer team id (SPEC-091 CA-8): the Galician
// club, then the table, then the name explorer gives; never the id when
// either knows it.
export function resolveTeamNames(
  teamId: string,
  fallbackName?: string,
): { name: string; shortName: string } {
  const galician = getGalicianClub(teamId);
  if (galician) {
    return { name: galician.name, shortName: galician.shortName };
  }
  const known = WOMEN_TEAM_NAMES[teamId];
  if (known) {
    return known;
  }
  const name = fallbackName || teamId;
  return { name, shortName: name };
}

type CalendarMatch = OfficialCalendarResponse["matches"][number];

const DAY_MS = 24 * 60 * 60 * 1000;

// SPEC-097 H-1: a match more than this many days from the median day of its
// round is loose (a postponed or moved match), not of its core.
const CORE_DAYS = 3;

// SPEC-097: the Madrid day of an instant as a day count, so days subtract.
// The nominal day of a `date` or `round` kickoff is its 00:00Z date in Madrid.
function dayNumber(isoInstant: string): number {
  return Date.parse(`${toMadridDate(isoInstant)}T00:00:00Z`) / DAY_MS;
}

type RoundSpan = {
  round: number;
  // The first and last day of the core ([a_R, b_R]).
  start: number;
  end: number;
  core: CalendarMatch[];
};

type Spans = {
  spans: RoundSpan[];
  // The day of every match whose kickoff is an instant.
  days: Map<CalendarMatch, number>;
};

// The core and span of every round (SPEC-097): the matches within CORE_DAYS
// of the median day of its kickoffs (SPEC-020 H-1, in Madrid days). A match
// whose kickoff is not an instant stays in the core of its round, so
// PublicMatch rejects it with its warn (SPEC-086 CA-5); a round with no core
// has no span and is never active. Kept per calendar object: the Madrid day
// of an instant is costly (Intl) and a calendar response is never mutated.
const spansOf = new WeakMap<OfficialCalendarResponse, Spans>();

function roundSpans(calendar: OfficialCalendarResponse): Spans {
  const known = spansOf.get(calendar);
  if (known !== undefined) return known;
  const days = new Map<CalendarMatch, number>();
  const byRound = new Map<number, CalendarMatch[]>();
  for (const m of calendar.matches) {
    if (Instant.safeParse(m.kickoff).success) days.set(m, dayNumber(m.kickoff));
    const list = byRound.get(m.round) ?? [];
    list.push(m);
    byRound.set(m.round, list);
  }
  const spans: RoundSpan[] = [];
  for (const [round, matches] of byRound) {
    const timed = matches.filter((m) => days.has(m));
    if (timed.length === 0) continue;
    const mid = dayNumber(
      new Date(median(timed.map((m) => Date.parse(m.kickoff)))).toISOString(),
    );
    const inCore = timed.filter(
      (m) => Math.abs((days.get(m) as number) - mid) <= CORE_DAYS,
    );
    if (inCore.length === 0) continue;
    const coreDays = inCore.map((m) => days.get(m) as number);
    spans.push({
      round,
      start: Math.min(...coreDays),
      end: Math.max(...coreDays),
      core: [...inCore, ...matches.filter((m) => !days.has(m))],
    });
  }
  const result = { spans: spans.sort((x, y) => x.round - y.round), days };
  spansOf.set(calendar, result);
  return result;
}

// SPEC-097 CA-2: the active rounds (𝒜), ascending. Those in course (from the
// first day of the core to the end of the day after its last, H-2); with
// none, the next one to start (lower round on a tie); with none, the one that
// ended last (end of the season).
function activeSpans(spans: RoundSpan[], today: number): RoundSpan[] {
  const inCourse = spans.filter((s) => s.start <= today && today <= s.end + 1);
  if (inCourse.length > 0) return inCourse;
  let next: RoundSpan | undefined;
  for (const s of spans)
    if (s.start > today && (next === undefined || s.start < next.start))
      next = s;
  if (next !== undefined) return [next];
  let last: RoundSpan | undefined;
  for (const s of spans) if (last === undefined || s.end >= last.end) last = s;
  return last === undefined ? [] : [last];
}

export function findActiveRounds(
  calendar: OfficialCalendarResponse,
  nowIso: string,
): number[] {
  return activeSpans(roundSpans(calendar).spans, dayNumber(nowIso)).map(
    (s) => s.round,
  );
}

// SPEC-097 CA-2: the matches of the xornada, in calendar order. The cores of
// the active rounds and the loose matches of any round whose day falls in the
// window W, from the first day of the active cores (or today) to the last one
// (or today).
export function selectXornadaMatches(
  calendar: OfficialCalendarResponse,
  nowIso: string,
): CalendarMatch[] {
  const today = dayNumber(nowIso);
  const { spans, days } = roundSpans(calendar);
  const active = activeSpans(spans, today);
  const from = Math.min(today, ...active.map((s) => s.start));
  const to = Math.max(today, ...active.map((s) => s.end));
  const activeCore = new Set(active.flatMap((s) => s.core));
  const anyCore = new Set(spans.flatMap((s) => s.core));
  return calendar.matches.filter((m) => {
    if (activeCore.has(m)) return true;
    const day = days.get(m);
    if (anyCore.has(m) || day === undefined) return false;
    return from <= day && day <= to;
  });
}

// The lowest active round (SPEC-097 CA-2); the highest round or 1 when no
// round has a core.
export function findActiveRound(
  calendar: OfficialCalendarResponse,
  nowIso: string,
): number {
  const active = findActiveRounds(calendar, nowIso);
  if (active.length > 0) return active[0] as number;
  const rounds = calendar.matches.map((m) => m.round);
  return rounds.length > 0 ? Math.max(...rounds) : 1;
}

// The Explorer reads of the women xornada (SPEC-085 CA-2; SPEC-098 CA-1 the
// score feed): injected by the board read, the client by default.
export type WomenExplorer = {
  calendar(
    competition: string,
    season: string,
  ): Promise<OfficialCalendarResponse>;
  dayMatches(date: string): Promise<DayMatchesResponse>;
  scores(date: string): Promise<ScoresResponse>;
};

// Every request with its deadline (SPEC-085 CA-3, M-15): it aborts the socket.
export const clientExplorer = (timeoutMs: number): WomenExplorer => ({
  calendar: (competition, season) =>
    getOfficialCalendar(competition, season, undefined, { timeoutMs }),
  dayMatches: (date) => getDayMatches(date, undefined, { timeoutMs }),
  scores: (date) => getScores(date, undefined, { timeoutMs }),
});

const readsFeed = (comp: CompetitionCode): boolean =>
  SCORE_FEED_COMPETITIONS.includes(comp);

// SPEC-085 CA-3: the whole read (calendars, then days) has one deadline,
// EXPLORER_ENRICHMENT_TIMEOUT_MS by default; past it, no women ([]).
export async function fetchWomenXornadaMatches(
  nowIso: string = nowInstant(),
  season: string = "2026-27",
  explorer?: WomenExplorer,
  options: { timeoutMs?: number } = {},
): Promise<PublicMatch[]> {
  const timeoutMs = options.timeoutMs ?? EXPLORER_ENRICHMENT_TIMEOUT_MS;
  try {
    return await withDeadline(
      womenMatches(nowIso, season, explorer ?? clientExplorer(timeoutMs)),
      timeoutMs,
      "explorer-xornada",
    );
  } catch (e) {
    console.error("fetchWomenXornadaMatches failed:", e);
    return [];
  }
}

async function womenMatches(
  nowIso: string,
  season: string,
  explorer: WomenExplorer,
): Promise<PublicMatch[]> {
  const calendarResults = await Promise.allSettled(
    WOMEN_COMPETITIONS.map(async (comp) => {
      const cal = await explorer.calendar(comp, season);
      return { comp, cal };
    }),
  );

  const compDataList: Array<{
    comp: CompetitionCode;
    meta: CompetitionMetadata | undefined;
    roundMatches: OfficialCalendarResponse["matches"];
    teamsMap: Map<string, string>;
  }> = [];

  // The day export for the other competitions (and today, as before); the
  // score feed for SCORE_FEED_COMPETITIONS (SPEC-098 CA-2).
  const allDates = new Set<string>([nowIso.slice(0, 10)]);
  const feedDates = new Set<string>();

  for (const res of calendarResults) {
    if (
      res.status !== "fulfilled" ||
      !res.value.cal?.matches ||
      res.value.cal.matches.length === 0
    ) {
      continue;
    }
    const { comp, cal } = res.value;
    // SPEC-097: the active rounds and the loose matches of their window.
    const roundMatches = selectXornadaMatches(cal, nowIso);
    if (roundMatches.length === 0) continue;

    const dates = readsFeed(comp) ? feedDates : allDates;
    for (const m of roundMatches) {
      for (const d of rowDays(m, nowIso)) dates.add(d);
    }

    const meta = getCompetitionMetadata(comp);
    const teamsMap = new Map(
      (cal.teams || []).map((t) => [t.externalId, t.externalName]),
    );

    compDataList.push({
      comp,
      meta,
      roundMatches,
      teamsMap,
    });
  }

  if (compDataList.length === 0) {
    return [];
  }

  // Every row of each day, never keyed by teams alone: a Map by
  // home-away kept the last row of any competition (SPEC-070 CA-6). A day
  // that cannot be read stays out of the map (SPEC-086 CA-1): its matches do
  // not come out, never as scheduled.
  const rowsByDate = new Map<string, ExplorerRow[]>();
  // SPEC-098 CA-5: a day of the feed that cannot be read is not dropped
  // like the export's; its matches say scheduled (sen_sinal past the term).
  const feedByDate = new Map<string, ExplorerRow[]>();
  await Promise.all([
    ...[...allDates].map(async (d) => {
      try {
        const res = await explorer.dayMatches(d);
        if (!Array.isArray(res?.matches)) throw new Error("no matches");
        rowsByDate.set(d, res.matches);
      } catch (e) {
        console.error(
          `[explorer-xornada] o día ${d} non se puido ler, os seus partidos non saen:`,
          e,
        );
      }
    }),
    ...[...feedDates].map(async (d) => {
      try {
        const res = await explorer.scores(d);
        if (!Array.isArray(res?.matches)) throw new Error("no matches");
        feedByDate.set(d, res.matches);
      } catch (e) {
        console.error(
          `[explorer-xornada] o feed de marcadores do día ${d} non se puido ler, os seus partidos saen sen sinal:`,
          e,
        );
      }
    }),
  ]);

  const results: PublicMatch[] = [];

  for (const { comp, meta, roundMatches, teamsMap } of compDataList) {
    const competitionName = meta?.name || meta?.officialName || comp;
    const tier = (meta?.tier ?? 1) as 1 | 2 | 3 | 4 | 5;

    const feed = readsFeed(comp);
    const source = feed ? feedByDate : rowsByDate;
    for (const m of roundMatches) {
      const precision = kickoffPrecision(m);
      // SPEC-086 CA-1: a day that cannot be read leaves its matches out; a
      // round match needs both of its days (SPEC-091 CA-5). SPEC-098 CA-5: a
      // day of the feed that cannot be read never says live nor finished.
      const days = rowDays(m, nowIso);
      const unread = days.some((d) => !source.has(d));
      if (unread && !feed) continue;
      const rowDay = new Map<ExplorerRow, string>();
      for (const d of days)
        for (const r of source.get(d) ?? []) rowDay.set(r, d);
      const rows = [...rowDay.keys()];

      // Identity of SPEC-070 without alias: the competition of the row is
      // its canonicalCompetitionId and each side a canonical id equal to
      // the calendar's (or the calendar's without -femenino).
      const homeIds = [m.home, m.home.replace(/-femenino$/, "")];
      const pairing = pickRow(
        rows,
        (row) =>
          homeIds.some((homeTeamId) =>
            isSameMatch(
              { competitionId: comp, homeTeamId, awayTeamId: m.away },
              row,
              null,
            ),
          ),
        m.kickoff,
      );
      if (pairing.kind === "ambiguous") {
        // SPEC-086 CA-1 (refines SPEC-070 CA-6): the match does not come out.
        console.warn(
          `[explorer-xornada] ${m.externalId}: varias filas do export cumpren a identidade, o partido non sae:`,
          pairing.candidates
            .map((r) => {
              const c = candidateOf(r);
              return `${c.codActa ?? "sen acta"} ${c.home ?? "?"}–${c.away ?? "?"}`;
            })
            .join("; "),
        );
        continue;
      }
      const dayMatch =
        pairing.kind === "paired" && !unread ? pairing.row : null;
      // A match without a confirmed hour (date or round) has no real
      // kickoff: its live window runs from the hour of the row, on the day of
      // the row (SPEC-091 CA-5/CA-6, V-1); with no reliable hour, the row's
      // Madrid day (V-3). Never the nominal 00:00Z.
      const stateKickoff =
        precision !== "exact" && dayMatch !== null
          ? (liveKickoff(rowDay.get(dayMatch), dayMatch) ?? m.kickoff)
          : m.kickoff;
      const view = unread
        ? unreadFeedView(precision, m.kickoff, nowIso)
        : viewOf(dayMatch, precision, m.kickoff, stateKickoff, nowIso);
      if (view === null) continue;
      // SPEC-098 CA-6: a live row of the feed not seen for FEED_STALE_MS.
      const stale =
        feed &&
        view.state.status === "live" &&
        view.at !== null &&
        Date.parse(nowIso) - Date.parse(view.at) >= FEED_STALE_MS;

      const homeNames = resolveTeamNames(m.home, teamsMap.get(m.home));
      const awayNames = resolveTeamNames(m.away, teamsMap.get(m.away));
      const goals = sanitizeGoals(dayMatch?.goals ?? []);

      const candidate = {
        ...view.state,
        matchId: m.externalId,
        competitionId: comp,
        competitionName,
        tier,
        round: m.round,
        kickoff: m.kickoff,
        // SPEC-091 CA-5/CA-6: absent is exact (every male match).
        ...(precision === "exact" ? {} : { kickoffPrecision: precision }),
        home: { name: homeNames.name, shortName: homeNames.shortName },
        away: { name: awayNames.name, shortName: awayNames.shortName },
        qualifier:
          view.senSinal === true || stale
            ? ("sen_sinal" as const)
            : ("confirmado" as const),
        // SPEC-086 CA-6: the clocks are the row's, never the render's.
        version: view.at === null ? 0 : 1,
        observedAt: view.at,
        decidedAt: view.at,
        homeScoredAt: null,
        awayScoredAt: null,
        ...(goals.length > 0 ? { goals } : {}),
      };

      // SPEC-086 CA-5: one match that does not validate is dropped alone.
      const parsed = PublicMatch.safeParse(candidate);
      if (!parsed.success) {
        console.warn(
          `[explorer-xornada] ${m.externalId}: non valida como PublicMatch, descartado:`,
          parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        );
        continue;
      }
      results.push(parsed.data);
    }
  }

  return results;
}

type View = {
  state: MatchState;
  at: string | null;
  senSinal?: boolean;
};

const SCHEDULED: View = {
  state: { status: "scheduled", score: null, minute: null },
  at: null,
};

// SPEC-088 CA-2/CA-3: how long a match with no played row may still say
// scheduled. A confirmed time, until kickoff plus the margin the ingest
// grants before it; an unconfirmed one (00:00Z is "that day"), the whole
// Madrid day of its kickoff. SPEC-091 CA-5: a round match, its nominal day.
function stillScheduled(
  precision: KickoffPrecision,
  kickoff: string,
  nowIso: string,
): boolean {
  // A kickoff that is not an instant is not judged here: PublicMatch rejects
  // it below, with its warn (SPEC-086 CA-5).
  if (!Instant.safeParse(kickoff).success) return true;
  if (precision === "exact") {
    return (
      Date.parse(nowIso) < Date.parse(kickoff) + LIVE_BEFORE_MINUTES * 60_000
    );
  }
  return toMadridDate(nowIso) <= toMadridDate(kickoff);
}

// SPEC-098 CA-5: a match whose day of the feed cannot be read. Scheduled
// while stillScheduled; then scheduled sen_sinal until the end of the Madrid
// day of its kickoff; then it does not come out. Never live nor finished.
function unreadFeedView(
  precision: KickoffPrecision,
  kickoff: string,
  nowIso: string,
): View | null {
  if (stillScheduled(precision, kickoff, nowIso)) return SCHEDULED;
  if (toMadridDate(nowIso) <= toMadridDate(kickoff))
    return { ...SCHEDULED, senSinal: true };
  return null;
}

// The Madrid days whose export rows a calendar match is paired against: its
// day; a round match also today, since the RFEF may play the round on
// another day of the weekend (SPEC-091 CA-5, nota 5).
function rowDays(
  match: { kickoff: string; timeConfirmed: boolean; dateConfirmed?: boolean },
  nowIso: string,
): string[] {
  const nominal = toMadridDate(match.kickoff);
  if (kickoffPrecision(match) !== "round") return [nominal];
  const today = toMadridDate(nowIso);
  return today === nominal ? [nominal] : [nominal, today];
}

// The instant of the row's own day and hour in Madrid ("HH:MM"), or null.
function rowKickoff(
  date: string | undefined,
  horaTexto: string | undefined,
): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  const h = /^(\d{2}):(\d{2})$/.exec(horaTexto ?? "");
  if (d === null || h === null) return null;
  const ms = madridToUtc(
    Number(d[1]),
    Number(d[2]),
    Number(d[3]),
    Number(h[1]),
    Number(h[2]),
  );
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

// The kickoff that opens the live window of a match without a confirmed
// hour, off its row: the row's hour on the row's day; without a reliable
// hour, the row's Madrid day is the window (SPEC-088 CA-3 reads a 00:00Z
// kickoff as "that day"), so a row seen that day is judged from its own
// lastSeenAt and one seen on another day is not (null).
function liveKickoff(
  date: string | undefined,
  row: ExplorerRow,
): string | null {
  const byHour = rowKickoff(date, row.horaTexto);
  if (byHour !== null) return byHour;
  const seen = Instant.safeParse(row.lastSeenAt);
  if (!seen.success || date === undefined) return null;
  return toMadridDate(seen.data) === date ? seen.data : null;
}

// The state of a calendar match off its export row, with the rules of the
// ingest (explorerRowState, ADR-023 §5): null when it must not come out.
// Without a row, or with a SCHEDULED one, it is scheduled without a Decision
// while stillScheduled (SPEC-088 CA-2..CA-4); past it, it does not come out.
// `stateKickoff` is the kickoff of the live window (SPEC-091 CA-5).
function viewOf(
  row: ExplorerRow | null,
  precision: KickoffPrecision,
  kickoff: string,
  stateKickoff: string,
  nowIso: string,
): View | null {
  if (row === null || row.estado === "SCHEDULED") {
    return stillScheduled(precision, kickoff, nowIso) ? SCHEDULED : null;
  }
  // SPEC-086 CA-6: a row that has played without its clock does not come out.
  const lastSeenAt = Instant.safeParse(row.lastSeenAt);
  if (!lastSeenAt.success) return null;
  // SPEC-086 CA-2: one score per side, either naming; never a 0 of our own.
  const state = explorerRowState(
    {
      estado: row.estado,
      golesLocal: row.homeScore ?? row.golesLocal ?? null,
      golesVisitante: row.awayScore ?? row.golesVisitante ?? null,
      lastSeenAt: lastSeenAt.data,
      minute: row.minute,
      addedMinute: row.addedMinute,
      halfTime: row.halfTime,
    },
    stateKickoff,
  );
  if (typeof state === "string") return null;
  return {
    // PublicMatch says halfTime explicitly in live (SPEC-021 CA-6).
    state:
      state.status === "live"
        ? { ...state, halfTime: state.halfTime ?? false }
        : state,
    at: lastSeenAt.data,
  };
}
