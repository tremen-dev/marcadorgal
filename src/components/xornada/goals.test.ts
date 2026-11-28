import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { es } from "@/i18n/es";
import { gl } from "@/i18n/gl";
import type { Instant, MatchId, PublicGoal, Score } from "@/model";
import type { XornadaRow } from "@/xornada/view";
import { pulseIterations } from "@/xornada/recent-goal";
import { TeamGoals } from "../goals/TeamGoals.tsx";
import { MatchRow, type RecentGoalView } from "./MatchRow.tsx";

const MATCH_ID = "liga-f-2026-27-j9-depor-abanca-barcelona" as MatchId;

const mockRow = (overrides?: Partial<XornadaRow>): XornadaRow => ({
  matchId: MATCH_ID,
  status: "live",
  qualifier: "confirmado",
  home: "Deportivo ABANCA",
  away: "FC Barcelona Femení",
  homeGalician: true,
  awayGalician: false,
  score: { home: 1, away: 2 } as Score,
  margin: { kind: "minute", minute: 74, addedMinute: null },
  statusKey: "status.live",
  qualifierKey: null,
  qualifierDisplay: { kind: "none" },
  winner: null,
  day: "2026-11-08",
  date: null,
  part: "second",
  version: 2,
  homeScoredAt: null,
  awayScoredAt: null,
  ...overrides,
});

const render = (
  row: XornadaRow,
  locale: "gl" | "es" = "gl",
  recentGoal?: RecentGoalView,
) => renderToStaticMarkup(createElement(MatchRow, { row, locale, recentGoal }));

// The outer HTML of every element with the given data-testid, in DOM order.
// Elements of one kind never nest, so the first closing tag of the same name
// after the opening one is the right one.
function elements(html: string, testId: string): string[] {
  const out: string[] = [];
  const open = new RegExp(`<(\\w+)[^>]*data-testid="${testId}"[^>]*>`, "g");
  for (const m of html.matchAll(open)) {
    const tag = m[1];
    const start = m.index ?? 0;
    // Nested same-name tags: count depth.
    let depth = 0;
    const tagRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, "g");
    let end = -1;
    for (const t of html.slice(start).matchAll(tagRe)) {
      depth += t[1] === "/" ? -1 : 1;
      if (depth === 0) {
        end = start + (t.index ?? 0) + t[0].length;
        break;
      }
    }
    out.push(html.slice(start, end === -1 ? undefined : end));
  }
  return out;
}

const attr = (el: string, name: string): string | null => {
  const m = el.match(new RegExp(`^<[^>]*\\s${name}="([^"]*)"`));
  return m ? m[1] : null;
};

const text = (el: string): string =>
  el
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");

const count = (html: string, needle: string): number =>
  html.split(needle).length - 1;

const GOALS: PublicGoal[] = [
  { team: "home", player: "Millene", minute: 23, penalty: true },
  { team: "away", player: "Alexia Putellas", minute: 45 },
  { team: "away", player: "Aitana Bonmatí", minute: 61, ownGoal: true },
];

describe("SPEC-068 CA-1 every list hangs from its team", () => {
  it("puts each block right after its team's score inside .sides, the home one before the away name", () => {
    const html = render(mockRow({ goals: GOALS }));
    const blocks = elements(html, "team-goals");
    expect(blocks).toHaveLength(2);
    expect(blocks.map((b) => attr(b, "data-team"))).toEqual(["home", "away"]);
    expect(attr(blocks[0], "id")).toBe(`goals-${MATCH_ID}-home`);
    expect(attr(blocks[1], "id")).toBe(`goals-${MATCH_ID}-away`);

    // Vitest names CSS module classes `_sides_<hash>`.
    const sidesOpen = html.search(/<div class="[^"]*_sides_/);
    const names = [...html.matchAll(/data-testid="team-name"/g)].map(
      (m) => m.index ?? -1,
    );
    const scores = [...html.matchAll(/data-testid="score"/g)].map(
      (m) => m.index ?? -1,
    );
    const homeBlock = html.indexOf(`id="goals-${MATCH_ID}-home"`);
    const awayBlock = html.indexOf(`id="goals-${MATCH_ID}-away"`);
    expect(sidesOpen).toBeGreaterThan(-1);
    expect(names).toHaveLength(2);
    expect(scores).toHaveLength(2);
    // home name < home score < home block < away name < away score < away block
    expect(sidesOpen).toBeLessThan(names[0]);
    expect(names[0]).toBeLessThan(scores[0]);
    expect(scores[0]).toBeLessThan(homeBlock);
    expect(homeBlock).toBeLessThan(names[1]);
    expect(names[1]).toBeLessThan(scores[1]);
    expect(scores[1]).toBeLessThan(awayBlock);
    // The away block is still inside .sides: nothing closes the row's grid
    // between the sides and it (the next sibling of .sides, if any, is rowAge).
    const sidesClose = html.indexOf("</div>", awayBlock);
    expect(sidesClose).toBeGreaterThan(awayBlock);
  });

  // SPEC-094 CA-2 (H-1): a side with goals in the score and no scorer
  // gets «gol» lines; only a side with 0 in the score emits no block.
  it("emits «gol» lines for a team without scorers and no block for a team with 0", () => {
    const html = render(
      mockRow({ goals: [{ team: "away", player: "Alexia", minute: 45 }] }),
    );
    const blocks = elements(html, "team-goals");
    expect(blocks.map((b) => attr(b, "data-team"))).toEqual(["home", "away"]);
    const homeLines = elements(blocks[0], "goal-line");
    expect(homeLines).toHaveLength(1);
    expect(attr(homeLines[0], "data-unknown")).toBe("true");
    expect(text(elements(homeLines[0], "goal-player")[0])).toBe(
      gl.xornada.goalUnknownScorer,
    );

    const nil = render(
      mockRow({
        score: { home: 0, away: 1 } as Score,
        goals: [{ team: "away", player: "Alexia", minute: 45 }],
      }),
    );
    const only = elements(nil, "team-goals");
    expect(only).toHaveLength(1);
    expect(attr(only[0], "data-team")).toBe("away");
    expect(nil).not.toContain(`id="goals-${MATCH_ID}-home"`);
  });

  it("has no ⚽, no match-goals and no team name outside its team-name and the aria-label", () => {
    const row = mockRow({ goals: GOALS });
    const html = render(row);
    expect(html).not.toContain("⚽");
    expect(html).not.toContain('data-testid="match-goals"');
    // Once in the aria-label, once in the team-name span.
    expect(count(html, row.home)).toBe(2);
    expect(count(html, row.away)).toBe(2);
    for (const name of elements(html, "team-name"))
      expect([row.home, row.away]).toContain(text(name));
  });
});

describe("SPEC-068 CA-2 minute first, whole name, ordered by minute", () => {
  it("gives every line its minute first, as {minute}', and the player as it comes", () => {
    const html = render(
      mockRow({
        score: { home: 1, away: 0 } as Score,
        goals: [
          {
            team: "home",
            player: "FRANCISCO JOSÉ sánchez-rodríguez da Silva",
            minute: 7,
          },
        ],
      }),
    );
    const lines = elements(html, "goal-line");
    expect(lines).toHaveLength(1);
    const minute = elements(lines[0], "goal-minute");
    const player = elements(lines[0], "goal-player");
    expect(minute).toHaveLength(1);
    expect(player).toHaveLength(1);
    expect(text(minute[0])).toBe("7'");
    expect(text(player[0])).toBe("FRANCISCO JOSÉ sánchez-rodríguez da Silva");
    expect(lines[0].indexOf('data-testid="goal-minute"')).toBeLessThan(
      lines[0].indexOf('data-testid="goal-player"'),
    );
    expect(attr(lines[0], "data-team")).toBe("home");
  });

  it("orders the lines of a block by minute ascending, arrival order on a tie, whatever the arrival order", () => {
    const html = render(
      mockRow({
        score: { home: 5, away: 1 } as Score,
        goals: [
          { team: "away", player: "Alexia", minute: 45 },
          { team: "home", player: "Tercera", minute: 88 },
          { team: "home", player: "Primera", minute: 12 },
          { team: "home", player: "Segunda A", minute: 40 },
          { team: "home", player: "Segunda B", minute: 40 },
          { team: "home", player: "Cero", minute: 0 },
        ],
      }),
    );
    const [homeBlock, awayBlock] = elements(html, "team-goals");
    const order = (block: string) =>
      elements(block, "goal-line").map((l) => [
        text(elements(l, "goal-minute")[0]),
        text(elements(l, "goal-player")[0]),
      ]);
    expect(order(homeBlock)).toEqual([
      ["0'", "Cero"],
      ["12'", "Primera"],
      ["40'", "Segunda A"],
      ["40'", "Segunda B"],
      ["88'", "Tercera"],
    ]);
    expect(order(awayBlock)).toEqual([["45'", "Alexia"]]);
    for (const line of elements(homeBlock, "goal-line"))
      expect(attr(line, "data-team")).toBe("home");
  });
});

describe("SPEC-068 CA-3 penalty and own goal as a grey note", () => {
  it("adds goal-kind after the player with the i18n text of gl and es", () => {
    const row = mockRow({
      score: { home: 3, away: 0 } as Score,
      goals: [
        { team: "home", player: "Millene", minute: 23, penalty: true },
        { team: "home", player: "Aitana", minute: 61, ownGoal: true },
        { team: "home", player: "Alexia", minute: 70 },
      ],
    });
    for (const locale of ["gl", "es"] as const) {
      const dict = locale === "gl" ? gl : es;
      const lines = elements(render(row, locale), "goal-line");
      expect(lines).toHaveLength(3);
      const kinds = lines.map((l) => elements(l, "goal-kind"));
      expect(kinds.map((k) => k.length)).toEqual([1, 1, 0]);
      expect(text(kinds[0][0])).toBe(dict.xornada.goalPenalty);
      expect(text(kinds[1][0])).toBe(dict.xornada.goalOwnGoal);
      // After the player, and the player's text stays whole.
      expect(lines[0].indexOf('data-testid="goal-player"')).toBeLessThan(
        lines[0].indexOf('data-testid="goal-kind"'),
      );
      expect(text(elements(lines[0], "goal-player")[0])).toBe("Millene");
    }
    expect(gl.xornada.goalPenalty).toBe("(p.)");
    expect(gl.xornada.goalOwnGoal).toBe("(p.p.)");
    expect(es.xornada.goalPenalty).toBe("(p.)");
    expect(es.xornada.goalOwnGoal).toBe("(p.p.)");
  });
});

describe("SPEC-068 CA-4 recent scorer", () => {
  const now = Date.parse("2026-11-08T18:30:00.000Z");
  const oneMinAgo = new Date(now - 60_000).toISOString() as Instant;
  const recent: RecentGoalView = { now, minutes: 5, mark: "label" };
  const row = mockRow({
    homeScoredAt: oneMinAgo,
    score: { home: 3, away: 1 } as Score,
    goals: [
      // Arrives out of order: the recent one is the last by minute, not
      // the last to arrive.
      { team: "home", player: "Ainhoa Marín", minute: 73 },
      { team: "home", player: "Millene", minute: 23 },
      { team: "away", player: "Alexia", minute: 45 },
      { team: "home", player: "Tere Abelleira", minute: 60 },
    ],
  });

  it("marks only the last line by minute of the side that just scored, with the GOL pill after the name", () => {
    const html = render(row, "gl", recent);
    const [homeBlock, awayBlock] = elements(html, "team-goals");
    const homeLines = elements(homeBlock, "goal-line");
    expect(homeLines.map((l) => attr(l, "data-recent"))).toEqual([
      "false",
      "false",
      "true",
    ]);
    expect(text(elements(homeLines[2], "goal-player")[0])).toBe("Ainhoa Marín");
    const badges = elements(homeLines[2], "recent-scorer-badge");
    expect(badges).toHaveLength(1);
    expect(text(badges[0])).toBe(gl.xornada.recentGoalLabel);
    expect(homeLines[2].indexOf('data-testid="goal-player"')).toBeLessThan(
      homeLines[2].indexOf('data-testid="recent-scorer-badge"'),
    );
    // One pulse per second left, so it stops on its own (SPEC-041 CA-4).
    expect(badges[0]).toMatch(/animation-iteration-count:\s*240/);
    // Nothing on the other lines nor on the other side.
    expect(elements(homeLines[0], "recent-scorer-badge")).toHaveLength(0);
    expect(elements(homeLines[1], "recent-scorer-badge")).toHaveLength(0);
    for (const line of elements(awayBlock, "goal-line"))
      expect(attr(line, "data-recent")).toBe("false");
    expect(elements(awayBlock, "recent-scorer-badge")).toHaveLength(0);
  });

  it("marks nothing without a recent goal, nor once the window is over", () => {
    for (const html of [
      render(row, "gl"),
      render(row, "gl", { ...recent, now: now + 6 * 60_000 }),
    ]) {
      expect(html).not.toContain('data-recent="true"');
      expect(html).not.toContain('data-testid="recent-scorer-badge"');
    }
  });
});

describe("SPEC-068 CA-5 served folded, aria-controls lists the blocks", () => {
  it("serves every block with data-expanded=false and aria-controls with the present ids, in DOM order, each unique", () => {
    const both = render(mockRow({ goals: GOALS }));
    expect(attr(elements(both, "match-row")[0], "aria-controls")).toBe(
      `goals-${MATCH_ID}-home goals-${MATCH_ID}-away`,
    );
    for (const block of elements(both, "team-goals"))
      expect(attr(block, "data-expanded")).toBe("false");
    for (const side of ["home", "away"])
      expect(count(both, `id="goals-${MATCH_ID}-${side}"`)).toBe(1);

    const awayOnly = render(
      mockRow({
        score: { home: 0, away: 1 } as Score,
        goals: [{ team: "away", player: "Alexia", minute: 45 }],
      }),
    );
    expect(attr(elements(awayOnly, "match-row")[0], "aria-controls")).toBe(
      `goals-${MATCH_ID}-away`,
    );
  });
});

describe("SPEC-068 CA-9 the old drawer's classes are gone from the CSS", () => {
  it("keeps none of goalsTeams, teamGoalsCol, teamGoalsName, teamGoalsList, goalPill, goalPenalty, goalsBox, goalItem", () => {
    for (const file of [
      "src/components/xornada/Xornada.module.css",
      "src/components/directos/DirectosView.module.css",
      "src/components/goals/TeamGoals.module.css",
    ]) {
      const css = readFileSync(file, "utf8");
      for (const name of [
        "goalsTeams",
        "teamGoalsCol",
        "teamGoalsName",
        "teamGoalsList",
        "goalPill",
        "goalPenalty",
        "goalsBox",
        "goalItem",
        "matchGoals",
        "recentScorerBadge",
      ])
        expect(css, `${file} ${name}`).not.toContain(`.${name}`);
    }
  });
});

describe("SPEC-056 kept: affordance, button role and localized label", () => {
  it("renders the affordance and the button role when the row has goals", () => {
    const html = render(mockRow({ goals: GOALS }));
    expect(html).toContain('data-has-goals="true"');
    expect(html).toContain('role="button"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('data-testid="goals-affordance"');
    expect(html).toContain("▸");
  });

  // SPEC-094 CA-2 (H-1): goals in the score without any scorer still give
  // the row its folded box, with «gol» lines.
  it("renders the box with «gol» lines when the score has goals and there is no scorer", () => {
    for (const goals of [[], undefined]) {
      const html = render(mockRow({ goals }));
      expect(html).toContain('data-has-goals="true"');
      expect(html).toContain('role="button"');
      expect(attr(elements(html, "match-row")[0], "aria-controls")).toBe(
        `goals-${MATCH_ID}-home goals-${MATCH_ID}-away`,
      );
      expect(html).toContain('data-testid="goals-affordance"');
      const lines = elements(html, "goal-line");
      expect(lines).toHaveLength(3);
      for (const line of lines) expect(attr(line, "data-unknown")).toBe("true");
    }
  });

  it("renders no block nor interactive role when the score has no goals", () => {
    const listed = [{ team: "home" as const, player: "Alexia", minute: 45 }];
    for (const [score, goals] of [
      [null, listed],
      [{ home: 0, away: 0 }, listed],
      [{ home: 0, away: 0 }, []],
      [null, undefined],
    ] as const) {
      const html = render(
        mockRow({
          score: score as Score | null,
          goals: goals as PublicGoal[] | undefined,
        }),
      );
      expect(html).not.toContain('data-testid="team-goals"');
      expect(html).not.toContain('data-has-goals="true"');
      expect(html).not.toContain('role="button"');
      expect(html).not.toContain("aria-controls");
      expect(html).not.toContain('data-testid="goals-affordance"');
    }
  });

  it("renders localized aria-label in gl and es", () => {
    const row = mockRow({ goals: GOALS });
    expect(render(row, "gl")).toContain("Despregar goleadores");
    expect(render(row, "es")).toContain("Desplegar goleadores");
  });

  it("renders half-time state correctly", () => {
    const html = render(
      mockRow({ margin: { kind: "halfTime" }, part: "halfTime" }),
    );
    expect(html).toContain("DESCANSO");
  });
});

describe("SPEC-094 CA-2 the block paints only the squared list", () => {
  it("1–0 with two home scorers: exactly one home goal-line, the earliest", () => {
    const html = render(
      mockRow({
        score: { home: 1, away: 0 } as Score,
        goals: [
          { team: "home", player: "Late", minute: 80 },
          { team: "home", player: "Early", minute: 12 },
        ],
      }),
    );
    const blocks = elements(html, "team-goals");
    expect(blocks.map((b) => attr(b, "data-team"))).toEqual(["home"]);
    const lines = elements(blocks[0], "goal-line");
    expect(lines).toHaveLength(1);
    expect(text(elements(lines[0], "goal-player")[0])).toBe("Early");
  });

  it("the goal-lines of each side add up to its score", () => {
    const html = render(
      mockRow({
        score: { home: 3, away: 1 } as Score,
        goals: [
          { team: "home", player: "A", minute: 10 },
          { team: "away", player: "B", minute: 20 },
          { team: "away", player: "C", minute: 30 },
        ],
      }),
    );
    const [home, away] = elements(html, "team-goals");
    expect(elements(home, "goal-line")).toHaveLength(3);
    expect(elements(away, "goal-line")).toHaveLength(1);
  });

  it("marks the last line of the squared list, also a «gol» line", () => {
    const now = Date.parse("2026-11-08T18:30:00.000Z");
    const html = render(
      mockRow({
        score: { home: 2, away: 0 } as Score,
        homeScoredAt: new Date(now - 60_000).toISOString() as Instant,
        goals: [{ team: "home", player: "Known", minute: 30 }],
      }),
      "gl",
      { now, minutes: 5, mark: "label" },
    );
    const lines = elements(elements(html, "team-goals")[0], "goal-line");
    expect(lines.map((l) => attr(l, "data-recent"))).toEqual(["false", "true"]);
    expect(attr(lines[1], "data-unknown")).toBe("true");
    expect(elements(lines[1], "recent-scorer-badge")).toHaveLength(1);
  });
});

// SPEC-095 CA-1, CA-2 (replaces SPEC-094 CA-3's «gol»): a bar in the place
// of the name, and the words for screen readers.
describe("SPEC-094 CA-3 / SPEC-095 CA-1, CA-2 the line without author", () => {
  it("is a goal-line with data-unknown, an empty minute, the bar, its words in gl and es and no kind", () => {
    const row = mockRow({ score: { home: 1, away: 0 } as Score, goals: [] });
    for (const locale of ["gl", "es"] as const) {
      const dict = locale === "gl" ? gl : es;
      const lines = elements(render(row, locale), "goal-line");
      expect(lines).toHaveLength(1);
      expect(attr(lines[0], "data-unknown")).toBe("true");
      const minute = elements(lines[0], "goal-minute");
      expect(minute).toHaveLength(1);
      expect(text(minute[0])).toBe("");
      const player = elements(lines[0], "goal-player")[0];
      expect(text(player)).toBe(dict.xornada.goalUnknownScorer);
      const bar = elements(player, "goal-unknown-bar");
      expect(bar).toHaveLength(1);
      expect(attr(bar[0], "aria-hidden")).toBe("true");
      expect(text(bar[0])).toBe("");
      // The words live in a visually hidden span, never the bar.
      expect(player).toMatch(/<span class="[^"]*_srOnly_[^"]*">/);
      expect(elements(lines[0], "goal-kind")).toHaveLength(0);
    }
    expect(gl.xornada.goalUnknownScorer).toBe("goleador sen confirmar");
    expect(es.xornada.goalUnknownScorer).toBe("goleador por confirmar");
    expect("goalUnknown" in gl.xornada).toBe(false);
    expect("goalUnknown" in es.xornada).toBe(false);
  });

  it("a known scorer's line carries no data-unknown", () => {
    const html = render(
      mockRow({
        score: { home: 1, away: 0 } as Score,
        goals: [{ team: "home", player: "Known", minute: 3 }],
      }),
    );
    expect(attr(elements(html, "goal-line")[0], "data-unknown")).toBeNull();
  });

  it("reads with the same tokens as the name: no colour of its own in the CSS", () => {
    const css = readFileSync(
      "src/components/goals/TeamGoals.module.css",
      "utf8",
    );
    expect(css).not.toMatch(/data-unknown/);
  });
});

describe("SPEC-094 CA-4 a goal without minute", () => {
  it("paints an empty goal-minute without ', after the lines with minute", () => {
    const html = render(
      mockRow({
        score: { home: 2, away: 0 } as Score,
        goals: [
          { team: "home", player: "NoMinute" },
          { team: "home", player: "Fifty", minute: 50 },
        ],
      }),
    );
    const lines = elements(html, "goal-line");
    expect(lines.map((l) => text(elements(l, "goal-player")[0]))).toEqual([
      "Fifty",
      "NoMinute",
    ]);
    expect(text(elements(lines[0], "goal-minute")[0])).toBe("50'");
    expect(text(elements(lines[1], "goal-minute")[0])).toBe("");
    expect(attr(lines[1], "data-unknown")).toBeNull();
  });
});

// SPEC-095: the line without author, a neutral bar that pulses only while
// its author may still be arriving.
describe("SPEC-095 CA-1, CA-4 the bar in the CSS", () => {
  const css = readFileSync(
    "src/components/goals/TeamGoals.module.css",
    "utf8",
  ).replace(/\r\n/g, "\n");
  const rule = (selector: string): string => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf("}", at));
  };

  it("draws a fixed 48 x 6 pill in --fg-dim, without hex nor the font shorthand", () => {
    const bar = rule(".unknownBar");
    for (const decl of [
      "display: inline-block;",
      "width: 48px;",
      "height: 6px;",
      "border-radius: var(--radius-pill);",
      "background: var(--fg-dim);",
      "vertical-align: middle;",
    ])
      expect(bar).toContain(decl);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/(^|[\s;{])font:/m);
  });

  it("pulses only with data-pulse, by opacity, and never with reduced motion", () => {
    const pulse = rule('.unknownBar[data-pulse="true"]');
    expect(pulse).toContain("animation-name: unknown-scorer-pulse;");
    expect(pulse).toContain("animation-duration: 1s;");
    expect(pulse).toContain("animation-timing-function: ease-in-out;");
    const at = css.indexOf("@keyframes unknown-scorer-pulse");
    expect(at).toBeGreaterThan(-1);
    const frames = css.slice(at, css.indexOf("\n}\n", at));
    expect(frames).toMatch(/0%,\s*100% \{\s*opacity: 1;\s*\}/);
    expect(frames).toMatch(/50% \{\s*opacity: 0\.45;\s*\}/);
    expect(frames).not.toMatch(/transform|background-position/);
    const reduced = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(reduced).toMatch(
      /\.unknownBar\[data-pulse="true"\] \{\s*animation-name: none;/,
    );
  });
});

describe("SPEC-095 CA-3, CA-5 which bar pulses", () => {
  const now = Date.parse("2026-11-08T18:30:00.000Z");
  const ago = (min: number) =>
    new Date(now - min * 60_000).toISOString() as Instant;
  const recentGoal: RecentGoalView = { now, minutes: 5, mark: "label" };
  // Home 3–0 with one known scorer: two bars, the last one marked.
  const row = (overrides?: Partial<XornadaRow>) =>
    mockRow({
      score: { home: 3, away: 0 } as Score,
      homeScoredAt: ago(1),
      goals: [{ team: "home", player: "Known", minute: 30 }],
      ...overrides,
    });
  const bars = (html: string) => elements(html, "goal-unknown-bar");

  it("live, recent and the last line: data-pulse and the pill's iteration count", () => {
    const html = render(row(), "gl", recentGoal);
    const [first, last] = bars(html);
    expect(attr(last, "data-pulse")).toBe("true");
    const iterations = pulseIterations(ago(-4), now);
    expect(attr(last, "style")).toBe(
      `animation-iteration-count:${iterations}`,
    );
    // The other bars of the side stay fixed.
    expect(attr(first, "data-pulse")).toBe("false");
    expect(attr(first, "style")).toBeNull();
  });

  it("CA-5: the pill after the bar, with the very same inline style", () => {
    const html = render(row(), "gl", recentGoal);
    const lines = elements(elements(html, "team-goals")[0], "goal-line");
    const last = lines[lines.length - 1];
    const bar = elements(last, "goal-unknown-bar")[0];
    const badge = elements(last, "recent-scorer-badge")[0];
    expect(last.indexOf(bar)).toBeLessThan(last.indexOf(badge));
    expect(attr(bar, "style")).not.toBeNull();
    expect(attr(bar, "style")).toBe(attr(badge, "style"));
  });

  it("a finished row inside the window: no pulse", () => {
    const html = render(row({ status: "finished" }), "gl", recentGoal);
    expect(elements(html, "recent-scorer-badge")).toHaveLength(1);
    expect(bars(html)).toHaveLength(2);
    for (const bar of bars(html)) {
      expect(attr(bar, "data-pulse")).toBe("false");
      expect(attr(bar, "style")).toBeNull();
    }
  });

  it("a live row whose window is over: no pulse", () => {
    const html = render(row({ homeScoredAt: ago(6) }), "gl", recentGoal);
    expect(bars(html)).toHaveLength(2);
    for (const bar of bars(html)) {
      expect(attr(bar, "data-pulse")).toBe("false");
      expect(attr(bar, "style")).toBeNull();
    }
  });

  it("an expired mark handed to a live TeamGoals: no pulse", () => {
    const html = renderToStaticMarkup(
      createElement(TeamGoals, {
        team: "home",
        lines: [{ kind: "unknown" }],
        locale: "gl",
        live: true,
        recent: { until: ago(1), now },
      }),
    );
    expect(attr(bars(html)[0], "data-pulse")).toBe("false");
    expect(attr(bars(html)[0], "style")).toBeNull();
  });

  it("/directos (no live prop), even with a recent mark: no pulse", () => {
    const html = renderToStaticMarkup(
      createElement(TeamGoals, {
        team: "home",
        lines: [{ kind: "unknown" }],
        locale: "gl",
        recent: { until: ago(-4), now },
      }),
    );
    expect(attr(bars(html)[0], "data-pulse")).toBe("false");
    expect(attr(bars(html)[0], "style")).toBeNull();
  });

});
