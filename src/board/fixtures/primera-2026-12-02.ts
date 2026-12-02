import type { MatchStatus } from "../../model/index.ts";
import type { XornadaIndexEntry } from "../row.ts";

// SPEC-111: Primera 2026-27 on Wednesday 2026-12-02, J14, J15 and J23, the
// round with two matches brought forward to that day (Real Sociedad–Real
// Madrid and Barcelona–Atlético). Origin: data/calendario/2026-27/
// primera-division.json at commit 59ddd55 (round, kickoff, teams only).
// Never read from data/ in a test (SPEC-078): this copy is the fixture.

const J14: readonly (readonly [string, string, string])[] = [
  ["2026-11-27T20:00:00Z", "levante", "racing-santander"],
  ["2026-11-28T13:05:00Z", "real-betis", "rayo-vallecano"],
  ["2026-11-28T15:15:00Z", "malaga", "athletic-club"],
  ["2026-11-28T17:30:00Z", "elche", "atletico-madrid"],
  ["2026-11-28T20:00:00Z", "real-madrid", "alaves"],
  ["2026-11-29T13:00:00Z", "valencia", "osasuna"],
  ["2026-11-29T15:15:00Z", "deportivo", "barcelona"],
  ["2026-11-29T17:30:00Z", "celta", "villarreal"],
  ["2026-11-29T20:00:00Z", "real-sociedad", "sevilla"],
  ["2026-11-30T20:00:00Z", "espanyol", "getafe"],
];

const J15: readonly (readonly [string, string, string])[] = [
  ["2026-12-04T20:00:00Z", "alaves", "espanyol"],
  ["2026-12-05T13:00:00Z", "racing-santander", "deportivo"],
  ["2026-12-05T15:15:00Z", "rayo-vallecano", "levante"],
  ["2026-12-05T17:30:00Z", "villarreal", "real-sociedad"],
  ["2026-12-05T20:00:00Z", "barcelona", "celta"],
  ["2026-12-06T13:00:00Z", "osasuna", "elche"],
  ["2026-12-06T15:15:00Z", "athletic-club", "real-madrid"],
  ["2026-12-06T17:30:00Z", "getafe", "valencia"],
  ["2026-12-06T20:00:00Z", "atletico-madrid", "real-betis"],
  ["2026-12-07T20:00:00Z", "sevilla", "malaga"],
];

export const RSO_RMA = "2026-12-02T18:00:00Z";
export const BAR_ATM = "2026-12-02T20:30:00Z";

const J23: readonly (readonly [string, string, string])[] = [
  [RSO_RMA, "real-sociedad", "real-madrid"],
  [BAR_ATM, "barcelona", "atletico-madrid"],
  ["2027-02-07T16:00:00Z", "alaves", "celta"],
  ["2027-02-07T16:00:00Z", "athletic-club", "osasuna"],
  ["2027-02-07T16:00:00Z", "deportivo", "malaga"],
  ["2027-02-07T16:00:00Z", "elche", "levante"],
  ["2027-02-07T16:00:00Z", "espanyol", "rayo-vallecano"],
  ["2027-02-07T16:00:00Z", "getafe", "villarreal"],
  ["2027-02-07T16:00:00Z", "real-betis", "sevilla"],
  ["2027-02-07T16:00:00Z", "valencia", "racing-santander"],
];

export const idOf = (round: number, home: string, away: string): string =>
  `primera-division-2026-27-${round}-${home}-${away}`;

const entry = (
  round: number,
  [kickoff, home, away]: readonly [string, string, string],
  status: MatchStatus,
): XornadaIndexEntry =>
  ({
    matchId: idOf(round, home, away),
    competitionId: "primera-division",
    season: "2026-27",
    round,
    kickoff,
    status,
  }) as XornadaIndexEntry;

export const RSO_RMA_ID = idOf(23, "real-sociedad", "real-madrid");
export const BAR_ATM_ID = idOf(23, "barcelona", "atletico-madrid");

// The index of that day: J14 finished, J15 scheduled, the two J23 matches
// of December in the given states, the other eight of J23 scheduled.
// `kickoffs` moves them (CA-6: as if they were played in February).
export function primeraIndex(
  rso: MatchStatus = "scheduled",
  bar: MatchStatus = "scheduled",
  kickoffs: { rso?: string; bar?: string } = {},
): XornadaIndexEntry[] {
  const [rsoRow, barRow, ...rest] = J23;
  return [
    ...J14.map((m) => entry(14, m, "finished")),
    ...J15.map((m) => entry(15, m, "scheduled")),
    entry(23, [kickoffs.rso ?? rsoRow[0], rsoRow[1], rsoRow[2]], rso),
    entry(23, [kickoffs.bar ?? barRow[0], barRow[1], barRow[2]], bar),
    ...rest.map((m) => entry(23, m, "scheduled")),
  ];
}
