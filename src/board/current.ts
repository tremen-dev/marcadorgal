import { closestRound } from "../calendar/current-round.ts";
import type { CompetitionId, Instant, PublicMatch } from "../model/index.ts";
import {
  type HomeSelection,
  madridDayBounds,
  type RoundRef,
  type RoundSummary,
  type XornadaReader,
} from "./rounds.ts";

// «La xornada actual» (SPEC-020 CA-5, H-1, H-2). Pure: no clock, no db. It
// does not exist as one set across competitions (ADR-014 §5), so it is chosen
// per competition: the round of currentRound (median kickoff closest to now,
// lower on a tie, as calendario:xornada) plus the live matches of other
// rounds of that competition (a postponed match played midweek), plus
// (SPEC-111 CA-1, H-2) the matches of other rounds whose kickoff falls today,
// the civil date of Europe/Madrid, whatever their state. SPEC-113: chosen
// over the summary per round; the rows come from the selection.

// Seasons start in summer: before July the season began the previous year
// (the rule of calendario:xornada).
export function seasonOf(now: Instant): string {
  const d = new Date(now);
  const start =
    d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

// The round of currentRound per competition of the season of now.
export function chosenRounds(
  rounds: readonly RoundSummary[],
  now: Instant,
): RoundRef[] {
  const season = seasonOf(now);
  const byCompetition = new Map<CompetitionId, RoundSummary[]>();
  for (const r of rounds) {
    if (r.season !== season) continue;
    const group = byCompetition.get(r.competitionId) ?? [];
    group.push(r);
    byCompetition.set(r.competitionId, group);
  }
  const chosen: RoundRef[] = [];
  for (const [competitionId, group] of byCompetition) {
    const round = closestRound(group, now);
    if (round !== null) chosen.push({ competitionId, round });
  }
  return chosen;
}

export function currentXornada(
  rounds: readonly RoundSummary[],
  now: Instant,
): HomeSelection {
  return {
    season: seasonOf(now),
    rounds: chosenRounds(rounds, now),
    ...madridDayBounds(now),
  };
}

// The reader is passed in (SPEC-020 CA-7): the summary of the season of
// now, the selection, and then the full rows of the selection only.
export async function readCurrentXornada(
  reader: Pick<XornadaReader, "rounds" | "homeMatches">,
  now: Instant,
): Promise<PublicMatch[]> {
  const rounds = await reader.rounds(seasonOf(now));
  return reader.homeMatches(currentXornada(rounds, now));
}
