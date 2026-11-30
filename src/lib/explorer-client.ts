// The origin and the Bearer of explorer: the two variables the tick reads
// (src/ingest/adapters.ts) and no other name (SPEC-093 CA-5, ADR-026 §1).
// Without either one, the request never leaves: the error names the variable
// instead of falling back to a fixed url and an empty token.
function requiredEnv(
  name: "RFEF_EXPLORER_URL" | "RFEF_EXPLORER_TOKEN",
): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const getExplorerUrl = (): string => requiredEnv("RFEF_EXPLORER_URL");
const getApiToken = (): string => requiredEnv("RFEF_EXPLORER_TOKEN");

export type OfficialCalendarResponse = {
  competition: string;
  season: string;
  exportedAt: string;
  teams: Array<{ externalId: string; externalName: string }>;
  matches: Array<{
    externalId: string;
    round: number;
    kickoff: string;
    home: string;
    away: string;
    timeConfirmed: boolean;
    // SPEC-091 CA-3: absent means true; false means kickoff is the nominal
    // date at 00:00Z and only orders (kickoff-precision.ts).
    dateConfirmed?: boolean;
    // SPEC-099 CA-1: the final result of a closed match (explorer E-2), both
    // or neither, integers >= 0. Anything else is read as no result
    // (calendarResult), never as an error.
    homeScore?: number;
    awayScore?: number;
  }>;
  ignoredRounds: Record<string, unknown>;
};

export { calendarResult } from "./calendar-result.ts";

export type DayMatchesResponse = {
  date: string;
  exportedAt: string;
  matches: Array<{
    matchKey?: string;
    codActa?: string | null;
    // Contract fields of ADR-023 §4 the pairing reads (SPEC-070): the group
    // gives the competition through the rfef alias, the hour breaks a tie.
    codGrupo?: string;
    horaTexto?: string;
    // The Madrid day of the row (ADR-042 §1): the announced kickoff is
    // <fechaIso> <horaTexto>.
    fechaIso?: string;
    canonicalCompetitionId?: string;
    canonicalHomeTeamId?: string;
    canonicalAwayTeamId?: string;
    homeTeam?: string;
    awayTeam?: string;
    equipoLocal?: string;
    equipoVisitante?: string;
    homeScore?: number | null;
    awayScore?: number | null;
    golesLocal?: number | null;
    golesVisitante?: number | null;
    estado:
      | "SCHEDULED"
      | "LIVE_PROVISIONAL"
      | "FINISHED"
      | "POSTPONED"
      | "SUSPENDED";
    // Open list (SPEC-069): "marca", "rfef", "espn", "football-data", ...
    liveProvider?: string;
    goals?: Array<{
      team: "home" | "away";
      player: string;
      // SPEC-094 CA-4: explorer may send a goal without minute.
      minute?: number | null;
      penalty?: boolean;
      ownGoal?: boolean;
    }>;
    minute?: number | null;
    addedMinute?: number | null;
    halfTime?: boolean;
    // The instant of the last answer of the RFEF in which explorer read the
    // row (export-matches.ts of explorer, ADR-023 §5): the clock of the row
    // (SPEC-086 CA-6). Read as untrusted: validated before use.
    lastSeenAt?: string;
  }>;
};

// SPEC-098 CA-1: the score feed of explorer (GET /api/export/scores, ADR-039
// §3), apart from the day export. Each row has the semantics of a row of
// DayMatchesResponse; externalId and round are those of the official
// calendar of explorer. Read as untrusted: validated before use.
export type ScoresResponse = {
  date: string;
  exportedAt: string;
  matches: Array<
    DayMatchesResponse["matches"][number] & {
      externalId?: string;
      round?: number;
    }
  >;
};

export type StandingsResponse = {
  competition: string;
  season: string;
  updatedAt: string;
  isLive?: boolean;
  standings: Array<{
    position: number;
    teamId: string;
    teamName: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    points: number;
    form?: string[];
  }>;
};

export type ScorersResponse = {
  competition: string;
  season?: string;
  scorers: Array<{
    rank: number;
    player: string;
    teamId: string;
    goals: number;
    penalties?: number;
  }>;
};

export type GoalkeepersResponse = {
  competition: string;
  season?: string;
  minMatches: number;
  goalkeepers: Array<{
    rank: number;
    player: string;
    teamId: string;
    goalsConceded: number;
    matchesPlayed: number;
    coefficient: number;
    qualified: boolean;
  }>;
};

// Per-call options. Without timeoutMs the request has no deadline (the
// historic behaviour every caller but the enrichment keeps); with it, the
// request is aborted with a TimeoutError after that many milliseconds.
export type ExplorerRequestOptions = { timeoutMs?: number };

export async function fetchExplorer<T>(
  path: string,
  params?: Record<string, string>,
  customFetch: typeof fetch = fetch,
  options: ExplorerRequestOptions = {},
): Promise<T> {
  const url = new URL(path, getExplorerUrl());
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
  }

  const token = getApiToken();
  const res = await customFetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    // Next.js ISR revalidation when called in server components
    ...(typeof fetch !== "undefined" && "next" in customFetch
      ? { next: { revalidate: 15 } }
      : {}),
    ...(options.timeoutMs !== undefined
      ? { signal: AbortSignal.timeout(options.timeoutMs) }
      : {}),
  });

  if (!res.ok) {
    throw new Error(`[explorer] Error ${res.status} en ${path}`);
  }

  return res.json() as Promise<T>;
}

// 1. Calendario oficial (reemplaza API-Football)
export async function getOfficialCalendar(
  competition: string,
  season: string = "2026-27",
  customFetch?: typeof fetch,
  options?: ExplorerRequestOptions,
): Promise<OfficialCalendarResponse> {
  return fetchExplorer<OfficialCalendarResponse>(
    "/api/export/calendar",
    { competition, season },
    customFetch,
    options,
  );
}

// 2. Partidos con goles en directo embebidos
export async function getDayMatches(
  date: string,
  customFetch?: typeof fetch,
  options?: ExplorerRequestOptions,
): Promise<DayMatchesResponse> {
  return fetchExplorer<DayMatchesResponse>(
    "/api/export/matches",
    { date },
    customFetch,
    options,
  );
}

// SPEC-098 CA-1: the rows of the score feed of a Madrid date.
export async function getScores(
  date: string,
  customFetch?: typeof fetch,
  options?: ExplorerRequestOptions,
): Promise<ScoresResponse> {
  return fetchExplorer<ScoresResponse>(
    "/api/export/scores",
    { date },
    customFetch,
    options,
  );
}

// The same request as getDayMatches, unparsed, whatever the status (SPEC-060,
// ADR-034 §4): the caller keeps the raw before it reads it. The token goes
// only in the header, never in the url that is stored.
export type ExplorerRawResponse = {
  url: string;
  status: number;
  contentType: string | null;
  body: string;
};

export async function getDayMatchesRaw(
  date: string,
  customFetch: typeof fetch = fetch,
): Promise<ExplorerRawResponse> {
  const url = new URL("/api/export/matches", getExplorerUrl());
  url.searchParams.set("date", date);
  const res = await customFetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${getApiToken()}`,
      Accept: "application/json",
    },
  });
  return {
    url: url.toString(),
    status: res.status,
    contentType: res.headers.get("content-type"),
    body: await res.text(),
  };
}

// 3. Clasificación
export async function getStandings(
  competition: string,
  season: string = "2026-27",
  customFetch?: typeof fetch,
): Promise<StandingsResponse> {
  return fetchExplorer<StandingsResponse>(
    "/api/export/standings",
    { competition, season },
    customFetch,
  );
}

// 4. Pichichi (Goleadores)
export async function getScorers(
  competition: string,
  season: string = "2026-27",
  customFetch?: typeof fetch,
): Promise<ScorersResponse> {
  return fetchExplorer<ScorersResponse>(
    "/api/export/stats/scorers",
    { competition, season },
    customFetch,
  );
}

// 5. Zamora (Porteros menos goleados)
export async function getGoalkeepers(
  competition: string,
  minMatches: number = 10,
  season: string = "2026-27",
  customFetch?: typeof fetch,
): Promise<GoalkeepersResponse> {
  return fetchExplorer<GoalkeepersResponse>(
    "/api/export/stats/goalkeepers",
    {
      competition,
      season,
      minMatches: minMatches.toString(),
    },
    customFetch,
  );
}
