import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type MatchStatus, PublicMatch } from "@/model";
import { buildXornada } from "@/xornada/view";
import { CompetitionSection } from "./CompetitionSection";

// SPEC-111 CA-4: the round of `round` stays in the summary; every following
// block opens with its own head («xornada 23» / «jornada 23») and then its
// rows. With a single block, the DOM of today: one list, no block head.

function match(
  id: string,
  round: number,
  kickoff: string,
  status: MatchStatus = "scheduled",
): PublicMatch {
  const scored = status === "live" || status === "finished";
  return PublicMatch.parse({
    matchId: id,
    competitionId: "primera-division",
    competitionName: "Primeira División",
    tier: 1,
    round,
    kickoff,
    home: { name: "Real Sociedad", shortName: null },
    away: { name: "Real Madrid", shortName: null },
    status,
    score: scored ? { home: 1, away: 0 } : null,
    minute: status === "live" ? 30 : null,
    ...(status === "live" ? { addedMinute: null, halfTime: false } : {}),
    qualifier: "confirmado",
    version: 3,
    observedAt: "2026-12-02T18:30:00Z",
    decidedAt: "2026-12-02T18:30:02Z",
    homeScoredAt: null,
    awayScoredAt: null,
  });
}

const J15 = [
  match("j15-a", 15, "2026-12-05T13:00:00Z"),
  match("j15-b", 15, "2026-12-06T13:00:00Z"),
  match("j15-c", 15, "2026-12-07T20:00:00Z"),
];
const J23 = [
  match("j23-rso-rma", 23, "2026-12-02T18:00:00Z", "live"),
  match("j23-bar-atm", 23, "2026-12-02T20:30:00Z"),
];

const html = (locale: "gl" | "es", matches: PublicMatch[]): string => {
  const [competition] = buildXornada(matches);
  return renderToStaticMarkup(
    createElement(CompetitionSection, {
      competition,
      locale,
      showTableLink: false,
    }),
  );
};

const heads = (markup: string): string[] =>
  [
    ...markup.matchAll(
      /<[a-z0-9]+[^>]*data-testid="round-block-head"[^>]*>([^<]*)</g,
    ),
  ].map((m) => m[1]);

const summaryRound = (markup: string): string | null =>
  /data-testid="competition-round"[^>]*>([^<]*)</.exec(markup)?.[1] ?? null;

describe("SPEC-111 CA-4 CompetitionSection with blocks by round", () => {
  it.each([
    ["gl", "xornada 15", "xornada 23"],
    ["es", "jornada 15", "jornada 23"],
  ] as const)(
    "%s: «%s» in the summary, «%s» heading its block",
    (locale, main, other) => {
      const markup = html(locale, [...J23, ...J15]);
      expect(summaryRound(markup)).toBe(main);
      expect(heads(markup)).toEqual([other]);
      const at = (id: string) => markup.indexOf(`data-match-id="${id}"`);
      const head = markup.indexOf('data-testid="round-block-head"');
      // The J15 rows first, then the head, then the J23 rows.
      for (const m of J15) expect(at(m.matchId)).toBeGreaterThan(-1);
      for (const m of J15) expect(at(m.matchId)).toBeLessThan(head);
      for (const m of J23) expect(at(m.matchId)).toBeGreaterThan(head);
      expect(at("j23-rso-rma")).toBeLessThan(at("j23-bar-atm"));
    },
  );

  it("the head is text: no colour, no «adelantado»/«aplazado»", () => {
    const markup = html("gl", [...J23, ...J15]);
    const tag = /<[^>]*data-testid="round-block-head"[^>]*>/.exec(markup)?.[0];
    expect(tag).toBeDefined();
    expect(tag).not.toContain("style=");
    expect(markup.toLowerCase()).not.toMatch(
      /adiantad|adelantad|aprazad|aplazad/,
    );
  });

  it("a single block: one list and no block head, as today", () => {
    const markup = html("gl", J15);
    expect(heads(markup)).toEqual([]);
    expect(markup.match(/<ul\b/g)).toHaveLength(1);
    expect(markup).not.toContain("data-round-block");
  });
});
