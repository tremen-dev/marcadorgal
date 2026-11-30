import { candidateOf, isSameMatch } from "../lib/explorer-identity.ts";
import {
  madridKickoff,
  type RowsByDay,
  rowsInWindow,
  windowDays,
} from "../lib/explorer-window.ts";
import { type AliasFile, DAY_MS, type Instant } from "../model/index.ts";
import { DECLARED_COMPETITIONS } from "../sources/rfef/calendar.ts";
import { matchId } from "./match-id.ts";
import type { KickoffCorrection } from "./real-kickoffs.ts";
import type { CalendarFile, CalendarMatch } from "./schema.ts";

// The announced kickoff of the declared matches still to be played (SPEC-106,
// ADR-042 §1): for a competition without importer (DECLARED_COMPETITIONS),
// every match with kickoff in [now, now + 8 d) takes <fechaIso> <horaTexto>
// in Europe/Madrid from the only row of the export that pairs it in the
// window (±3 days, identity of SPEC-070), when that row is SCHEDULED. No row,
// two rows or a horaTexto that is not a real hour correct nothing and are
// listed; a POSTPONED or SUSPENDED row corrects nothing. Never invents. Pure:
// the clock and the export come in. The past stays ADR-031's (real-kickoffs).

export const ANNOUNCED_HORIZON_MS = 8 * DAY_MS;

export type AnnouncedKickoffsInput = {
  calendar: CalendarFile;
  aliases: AliasFile | null;
  now: Instant;
  rowsByDay: RowsByDay;
};

export type Unresolved = {
  id: string;
  reason: "sin-fila" | "ambiguo" | "sin-hora";
  candidates: (ReturnType<typeof candidateOf> & {
    date: string;
    horaTexto?: string;
  })[];
};

export type AnnouncedKickoffs = {
  corrections: KickoffCorrection[];
  unresolved: Unresolved[];
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const upcomingMatches = (
  calendar: CalendarFile,
  now: Instant,
): CalendarMatch[] => {
  if (!DECLARED_COMPETITIONS.has(calendar.competition.id)) return [];
  const from = Date.parse(now);
  const until = from + ANNOUNCED_HORIZON_MS;
  return calendar.matches.filter((m) => {
    const t = Date.parse(m.kickoff);
    return t >= from && t < until;
  });
};

// The days of the export the correction needs: the window of every match in
// [now, now + 8 d) of a declared competition, each once and in order.
export function announcedKickoffDays(
  calendar: CalendarFile,
  now: Instant,
): string[] {
  const days = new Set(
    upcomingMatches(calendar, now).flatMap((m) => windowDays(m.kickoff)),
  );
  return [...days].sort();
}

export function announcedKickoffs(
  input: AnnouncedKickoffsInput,
): AnnouncedKickoffs {
  const { calendar, aliases, now, rowsByDay } = input;
  const { id: competitionId, season } = calendar.competition;
  const result: AnnouncedKickoffs = { corrections: [], unresolved: [] };
  for (const m of upcomingMatches(calendar, now)) {
    const id = matchId({
      competitionId,
      season,
      round: m.round,
      homeTeamId: m.home,
      awayTeamId: m.away,
    });
    const local = { competitionId, homeTeamId: m.home, awayTeamId: m.away };
    const candidates = rowsInWindow(rowsByDay, m.kickoff).filter((c) =>
      isSameMatch(local, c.row, aliases),
    );
    const listed = candidates.map((c) => ({
      date: c.date,
      horaTexto: c.row.horaTexto,
      ...candidateOf(c.row),
    }));
    const [one] = candidates;
    if (!one) {
      result.unresolved.push({ id, reason: "sin-fila", candidates: listed });
      continue;
    }
    if (candidates.length > 1) {
      result.unresolved.push({ id, reason: "ambiguo", candidates: listed });
      continue;
    }
    // POSTPONED, SUSPENDED or already in play: not an announcement.
    if (one.row.estado !== "SCHEDULED") continue;
    const day =
      one.row.fechaIso !== undefined && ISO_DAY.test(one.row.fechaIso)
        ? one.row.fechaIso
        : one.date;
    const to =
      one.row.horaTexto === "00:00"
        ? null
        : madridKickoff(day, one.row.horaTexto);
    if (to === null) {
      result.unresolved.push({ id, reason: "sin-hora", candidates: listed });
      continue;
    }
    if (Date.parse(to) === Date.parse(m.kickoff)) continue;
    result.corrections.push({ id, from: m.kickoff, to });
  }
  return result;
}
