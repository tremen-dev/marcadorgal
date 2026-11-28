import { type Locale, t } from "@/i18n";
import type { Instant, PublicGoal } from "@/model";
import { isRecent, pulseIterations } from "@/xornada/recent-goal";
import type { ScorerLine } from "@/xornada/scorers";
import styles from "./TeamGoals.module.css";

// SPEC-068: the scorers of one side, hung from their team. The position
// attributes the goal, so the block carries no team name, icon nor rule.
// Shared by MatchRow (folded, SPEC-056) and DirectosView (always open).
// SPEC-094 CA-2: it paints the side's squared list (squareGoals) and nothing
// else, so its lines always add up to the side's score.

export type TeamSide = "home" | "away";

type Props = {
  team: TeamSide;
  // The side's lines, squared with its score by squareGoals.
  lines: readonly ScorerLine[];
  locale: Locale;
  // `goals-{matchId}-{home|away}`, the target of the row's aria-controls.
  id?: string;
  // Folded block (MatchRow): served closed, toggled by the row. Undefined
  // means always visible, without interaction (DirectosView).
  expanded?: boolean;
  // CA-4 (SPEC-041, SPEC-056 CA-3): the side scored a little while ago. The
  // instant its mark ends and the clock to read it with (the render's, then
  // the browser's); the pill pulses once per second left.
  recent?: { until: Instant; now: number } | null;
  // SPEC-095 CA-3: the match is live, so a line without author may still get
  // one; only then its bar pulses. DirectosView does not pass it.
  live?: boolean;
};

const cx = (...names: (string | false | undefined)[]): string =>
  names.filter(Boolean).join(" ");

// CA-3: the note after the name, a grey annotation and never a state.
function kindKey(goal: PublicGoal) {
  if (goal.penalty) return "xornada.goalPenalty" as const;
  if (goal.ownGoal) return "xornada.goalOwnGoal" as const;
  return null;
}

export function TeamGoals({
  team,
  lines,
  locale,
  id,
  expanded,
  recent = null,
  live = false,
}: Props) {
  if (lines.length === 0) return null;
  const folded = expanded !== undefined;
  // CA-4: only the last line of a side that just scored (SPEC-094: the last
  // of the squared list, also a line without author).
  const marked =
    recent !== null && isRecent(recent.until, recent.now) ? recent : null;
  return (
    <div
      id={id}
      className={cx(
        styles.block,
        folded && styles.folded,
        folded && expanded && styles.expanded,
      )}
      data-testid="team-goals"
      data-team={team}
      data-expanded={folded ? (expanded ? "true" : "false") : undefined}
    >
      <div className={styles.clip}>
        <div className={styles.list}>
          {lines.map((line, idx) => {
            const goal = line.kind === "scorer" ? line.goal : null;
            const kind = goal === null ? null : kindKey(goal);
            const isLast = idx === lines.length - 1;
            const scorer = isLast ? marked : null;
            // SPEC-095 CA-3, CA-5: the pill's very count, so both stop together.
            const pulse =
              scorer === null
                ? undefined
                : {
                    animationIterationCount: pulseIterations(
                      scorer.until,
                      scorer.now,
                    ),
                  };
            const pulsing = live && pulse !== undefined;
            return (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: goals have no id
                key={`${goal?.minute ?? ""}-${goal?.player ?? ""}-${idx}`}
                className={styles.line}
                data-testid="goal-line"
                data-team={team}
                data-unknown={goal === null ? "true" : undefined}
                data-recent={scorer !== null ? "true" : "false"}
              >
                {/* SPEC-094 CA-3, CA-4: without author or without minute the
                    column stays, empty. */}
                <span className={styles.minute} data-testid="goal-minute">
                  {goal?.minute !== undefined && <>{goal.minute}&apos;</>}
                </span>
                <span className={styles.player} data-testid="goal-player">
                  {goal === null ? (
                    // SPEC-095 CA-1, CA-2: a neutral bar in the place of the
                    // name, its words only for screen readers.
                    <>
                      <span
                        className={styles.unknownBar}
                        style={pulsing ? pulse : undefined}
                        data-testid="goal-unknown-bar"
                        data-pulse={pulsing ? "true" : "false"}
                        aria-hidden="true"
                      />
                      <span className={styles.srOnly}>
                        {t(locale, "xornada.goalUnknownScorer")}
                      </span>
                    </>
                  ) : (
                    goal.player
                  )}
                </span>
                {kind !== null && (
                  <span className={styles.kind} data-testid="goal-kind">
                    {t(locale, kind)}
                  </span>
                )}
                {scorer !== null && (
                  <span
                    className={styles.badge}
                    style={pulse}
                    data-testid="recent-scorer-badge"
                  >
                    {t(locale, "xornada.recentGoalLabel")}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
