import type { Locale } from "../i18n/index.ts";
import type { Instant, PublicMatch } from "../model/index.ts";
import { currentXornada, seasonOf } from "./current.ts";
import type { RoundSummary, XornadaReader } from "./rounds.ts";
import { weekPage } from "./week-route.ts";
import { homeArrows, type Neighbours } from "./weeks.ts";

// SPEC-027 (N-1): the pages read the season of now and then the rows they
// paint, through the reader they are given (the public one in the app). No
// clock. SPEC-113: the first read is the summary per round, not the index
// of every match; still two reads per regeneration.

export type { XornadaReader } from "./rounds.ts";

// / and /es: the current xornada (SPEC-020 CA-5) and the arrows of the home
// (SPEC-092 CA-2). A failed read throws and the page decides, as before.
export async function readHome(
  reader: XornadaReader,
  now: Instant,
  locale: Locale,
): Promise<{ matches: PublicMatch[]; arrows: Neighbours }> {
  const rounds = await reader.rounds(seasonOf(now));
  const matches = await reader.homeMatches(currentXornada(rounds, now));
  return { matches, arrows: homeArrows(rounds, now, locale) };
}

export type WeekRead =
  | Exclude<ReturnType<typeof weekPage>, { kind: "page" }>
  | { kind: "page"; matches: PublicMatch[]; arrows: Neighbours };

const failed = (e: unknown): WeekRead => {
  console.error(
    `xornada: read failed: ${e instanceof Error ? e.message : String(e)}`,
  );
  return { kind: "unavailable" };
};

// /xornada/[fecha] once the date is a week key (weekParam).
export async function readWeekPage(
  reader: XornadaReader | null,
  week: string,
  locale: Locale,
  now: Instant,
): Promise<WeekRead> {
  // No reader: unavailable, as weekPage says for a null summary.
  if (reader === null) return { kind: "unavailable" };
  const season = seasonOf(now);
  let rounds: RoundSummary[];
  try {
    rounds = await reader.rounds(season);
  } catch (e) {
    return failed(e);
  }
  const decision = weekPage(week, locale, now, rounds);
  if (decision.kind !== "page") return decision;
  try {
    return {
      kind: "page",
      matches: await reader.roundMatches(season, decision.rounds),
      arrows: decision.arrows,
    };
  } catch (e) {
    return failed(e);
  }
}
