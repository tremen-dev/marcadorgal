import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  CompetitionCalendarPage,
  CompetitionOverviewPage,
} from "../app/competition-page.tsx";
import { t } from "../i18n/index.ts";
import {
  type CompetitionExplorer,
  loadCompetitionCalendar,
} from "./competition-data.ts";
import {
  calendarResult,
  type OfficialCalendarResponse,
  type StandingsResponse,
} from "./explorer-client.ts";
import {
  fetchWomenXornadaMatches,
  type WomenExplorer,
} from "./explorer-xornada.ts";

// SPEC-099: dates and results of past rounds of 2ª Fed. Fem. G1 from the
// RFEF, through explorer's calendar (homeScore/awayScore). Fixtures of the
// repo, explorer injected (SPEC-085 CA-2), no network.

const G1 = "segunda-federacion-fem-g1";
const EXPORT_DIR = "src/sources/rfef/fixtures/export";
const readJson = <T>(name: string): T =>
  JSON.parse(readFileSync(`${EXPORT_DIR}/${name}`, "utf8")) as T;
const BASE_STAMP = "2026-11-17T1220Z";
const CALENDAR_17 = readJson<OfficialCalendarResponse>(
  `calendar-${G1}-2026-27-${BASE_STAMP}.json`,
);
const STANDINGS_17 = readJson<StandingsResponse>(
  `standings-${G1}-2026-27-${BASE_STAMP}.json`,
);

type Fixture = OfficialCalendarResponse["matches"][number];

// The 17-11 capture with explorer's new fields on some matches (shape of
// SPEC-099 E-2): a closed match carries its real day and dateConfirmed.
function withResults(
  edits: Record<string, Partial<Fixture> & Record<string, unknown>>,
): OfficialCalendarResponse {
  return {
    ...CALENDAR_17,
    matches: CALENDAR_17.matches.map((m) =>
      edits[m.externalId] ? ({ ...m, ...edits[m.externalId] } as Fixture) : m,
    ),
  };
}

const J9 = CALENDAR_17.matches.filter((m) => m.round === 9);
const [A, B, C, D] = J9;

function explorerOf(
  calendar: OfficialCalendarResponse,
): CompetitionExplorer & { calendar: ReturnType<typeof vi.fn> } {
  return {
    calendar: vi.fn(async () => calendar),
    standings: vi.fn(async () => STANDINGS_17),
  };
}

const render = async (node: Promise<unknown>) =>
  renderToStaticMarkup(
    (await node) as Parameters<typeof renderToStaticMarkup>[0],
  );

const card = (html: string, id: string): string => {
  const at = html.indexOf(`data-match-id="${id}"`);
  if (at < 0) throw new Error(`no card ${id}`);
  const start = html.lastIndexOf("<div", at);
  const next = html.indexOf("data-match-id=", at + 1);
  return html.slice(
    start,
    next < 0 ? undefined : html.lastIndexOf("<div", next),
  );
};
const strip = (html: string) =>
  html
    .replace(/<[^>]+>/g, "|")
    .replace(/\|+/g, "|")
    .replace(/&quot;/g, '"');

describe("SPEC-099 CA-1 the client contract", () => {
  it("a pair of non-negative integers is a result; anything else is none", () => {
    const m = (extra: Record<string, unknown>) =>
      ({ ...A, ...extra }) as Fixture;
    expect(calendarResult(m({ homeScore: 2, awayScore: 1 }))).toEqual({
      home: 2,
      away: 1,
    });
    expect(calendarResult(m({ homeScore: 0, awayScore: 0 }))).toEqual({
      home: 0,
      away: 0,
    });
    expect(calendarResult(m({}))).toBeNull();
    expect(calendarResult(m({ homeScore: 2 }))).toBeNull();
    expect(calendarResult(m({ awayScore: 1 }))).toBeNull();
    expect(calendarResult(m({ homeScore: 1.5, awayScore: 1 }))).toBeNull();
    expect(calendarResult(m({ homeScore: -1, awayScore: 1 }))).toBeNull();
    expect(calendarResult(m({ homeScore: "2", awayScore: 1 }))).toBeNull();
    expect(calendarResult(m({ homeScore: null, awayScore: null }))).toBeNull();
  });

  it("the page data keeps a valid pair and drops an incomplete one, without error", async () => {
    const calendar = withResults({
      [A.externalId]: {
        homeScore: 2,
        awayScore: 1,
        kickoff: "2026-11-14T15:00:00Z",
        timeConfirmed: true,
        dateConfirmed: true,
      },
      [B.externalId]: { homeScore: 3 },
      [C.externalId]: { homeScore: 1, awayScore: 0.5 },
    });
    const res = await loadCompetitionCalendar(G1, explorerOf(calendar));
    expect(res.kind).toBe("ok");
    if (res.kind !== "ok") return;
    const byId = new Map(res.data.matches.map((m) => [m.externalId, m]));
    expect(byId.get(A.externalId)).toMatchObject({
      homeScore: 2,
      awayScore: 1,
    });
    for (const id of [B.externalId, C.externalId, D.externalId]) {
      expect(byId.get(id)).not.toHaveProperty("homeScore");
      expect(byId.get(id)).not.toHaveProperty("awayScore");
    }
  });
});

describe("SPEC-099 CA-2 the page paints day, hour, score and «finished»", () => {
  const calendar = withResults({
    // Day and hour known
    [A.externalId]: {
      homeScore: 2,
      awayScore: 1,
      kickoff: "2026-11-14T15:00:00Z",
      timeConfirmed: true,
      dateConfirmed: true,
    },
    // Day known, hour not
    [B.externalId]: {
      homeScore: 0,
      awayScore: 0,
      kickoff: "2026-11-15T00:00:00Z",
      timeConfirmed: false,
      dateConfirmed: true,
    },
  });

  for (const locale of ["gl", "es"] as const) {
    for (const [page, node] of [
      [
        "/calendario",
        () =>
          CompetitionCalendarPage({
            id: G1,
            locale,
            explorer: explorerOf(calendar),
          }),
      ],
      [
        "/competicion",
        () =>
          CompetitionOverviewPage({
            id: G1,
            locale,
            explorer: explorerOf(calendar),
          }),
      ],
    ] as const) {
      it(`${page} ${locale}: «2–1», «${t(locale, "status.finished")}», day and hour as text`, async () => {
        const html = await render(node());
        const a = strip(card(html, A.externalId));
        expect(a).toContain("2–1");
        expect(a).toContain(t(locale, "status.finished"));
        // 14 Nov 16:00 in Madrid (15:00Z)
        expect(a).toMatch(/14 [^|]+ · 16:00/);
        expect(a).not.toContain(t(locale, "competitions.dateTbd"));
        expect(a).not.toContain(t(locale, "competitions.confirmedTime"));

        const b = strip(card(html, B.externalId));
        expect(b).toContain("0–0");
        expect(b).toContain(t(locale, "status.finished"));
        expect(b).toContain(t(locale, "competitions.tbdTime"));
        expect(b).toMatch(/15 [^|]+\|/);
        expect(b).not.toContain(":00");

        // Without a result, as SPEC-091 CA-7: only «Xornada N» (date tbd)
        const c = strip(card(html, C.externalId));
        expect(c).toContain(t(locale, "competitions.dateTbd"));
        expect(c).not.toContain(t(locale, "status.finished"));
        expect(c).not.toMatch(/\d–\d/);
      });
    }
  }

  it("the score is text with tabular digits, never only color", async () => {
    const html = await render(
      CompetitionCalendarPage({
        id: G1,
        locale: "gl",
        explorer: explorerOf(calendar),
      }),
    );
    const a = card(html, A.externalId);
    expect(a).toMatch(/data-testid="calendar-score"[^>]*>2–1</);
    expect(a).toMatch(/data-testid="calendar-status"[^>]*>Rematado</);
  });
});

// CA-3: cross truth with the export captured after the recovery (CA-1
// fixture). Until that capture is in the folder, this block is skipped and
// the ledger says so: no result is ever corrected by hand.
const RECOVERED = readdirSync(EXPORT_DIR)
  .filter(
    (f) =>
      f.startsWith(`calendar-${G1}-2026-27-`) &&
      f.endsWith(".json") &&
      !f.includes(BASE_STAMP),
  )
  .sort()
  .at(-1);

type Row = {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
};

function tableOf(
  matches: readonly Fixture[],
  maxRound: number,
): Map<string, Row> {
  const table = new Map<string, Row>();
  const row = (id: string) => {
    let r = table.get(id);
    if (!r) {
      r = {
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
      };
      table.set(id, r);
    }
    return r;
  };
  for (const m of matches) {
    if (m.round > maxRound) continue;
    const res = calendarResult(m);
    if (!res) continue;
    const h = row(m.home);
    const a = row(m.away);
    h.played++;
    a.played++;
    h.goalsFor += res.home;
    h.goalsAgainst += res.away;
    a.goalsFor += res.away;
    a.goalsAgainst += res.home;
    if (res.home > res.away) {
      h.won++;
      a.lost++;
      h.points += 3;
    } else if (res.home < res.away) {
      a.won++;
      h.lost++;
      a.points += 3;
    } else {
      h.drawn++;
      a.drawn++;
      h.points++;
      a.points++;
    }
  }
  return table;
}

const asRow = (s: StandingsResponse["standings"][number]): Row => ({
  played: s.played,
  won: s.won,
  drawn: s.drawn,
  lost: s.lost,
  goalsFor: s.goalsFor,
  goalsAgainst: s.goalsAgainst,
  points: s.points,
});

describe("SPEC-099 CA-3 the reconstructed table (helper)", () => {
  it("counts a win, a draw and a loss", () => {
    const fx = (home: string, away: string, h: number, a: number): Fixture =>
      ({
        externalId: `${home}-${away}`,
        round: 1,
        kickoff: "2026-09-06T10:00:00Z",
        home,
        away,
        timeConfirmed: true,
        dateConfirmed: true,
        homeScore: h,
        awayScore: a,
      }) as Fixture;
    const t3 = tableOf(
      [fx("x", "y", 2, 1), fx("y", "z", 0, 0), fx("z", "x", 3, 0)],
      1,
    );
    expect(t3.get("x")).toEqual({
      played: 2,
      won: 1,
      drawn: 0,
      lost: 1,
      goalsFor: 2,
      goalsAgainst: 4,
      points: 3,
    });
    expect(t3.get("y")?.points).toBe(1);
    expect(t3.get("z")?.points).toBe(4);
  });
});

describe.skipIf(!RECOVERED)(
  `SPEC-099 CA-3 cross truth with ${RECOVERED ?? "(no recovered capture yet)"}`,
  () => {
    const recovered = RECOVERED
      ? readJson<OfficialCalendarResponse>(RECOVERED)
      : CALENDAR_17;

    it("the 70 matches of J1–J10 have a result and dateConfirmed:true", () => {
      const played = recovered.matches.filter((m) => m.round <= 10);
      expect(played).toHaveLength(70);
      const missing = played.filter(
        (m) => !calendarResult(m) || m.dateConfirmed !== true,
      );
      expect(missing.map((m) => m.externalId)).toEqual([]);
    });

    it("(a) J1–J9 rebuild the standings of 17-11 (between J9 and J10) row by row", () => {
      const table = tableOf(recovered.matches, 9);
      for (const s of STANDINGS_17.standings) {
        expect({ team: s.teamId, ...table.get(s.teamId) }).toEqual({
          team: s.teamId,
          ...asRow(s),
        });
      }
    });

    // (b) The standings saved with the recovered calendar, same moment.
    const standingsFile = RECOVERED?.replace("calendar-", "standings-");
    const sameMoment =
      standingsFile &&
      readdirSync(EXPORT_DIR).includes(standingsFile) &&
      readJson<StandingsResponse>(standingsFile);
    const pj = sameMoment
      ? sameMoment.standings.reduce((n, s) => n + s.played, 0)
      : 0;

    it.skipIf(!sameMoment || pj !== 140)(
      `(b) J1–J10 rebuild the standings of the same moment (sum of PJ ${pj}; evaluated only if 140)`,
      () => {
        const table = tableOf(recovered.matches, 10);
        for (const s of (sameMoment as StandingsResponse).standings) {
          expect({ team: s.teamId, ...table.get(s.teamId) }).toEqual({
            team: s.teamId,
            ...asRow(s),
          });
        }
      },
    );
  },
);

describe("SPEC-099 CA-4 no regression", () => {
  it("a calendar without results gives the same view as before (no score, no «finished»)", async () => {
    const html = await render(
      CompetitionCalendarPage({
        id: G1,
        locale: "gl",
        explorer: explorerOf(CALENDAR_17),
      }),
    );
    expect(html).not.toContain('data-testid="calendar-score"');
    expect(html).not.toContain('data-testid="calendar-status"');
  });

  it("the xornada does not read homeScore of the calendar: same board with and without it", async () => {
    const scored = withResults(
      Object.fromEntries(
        CALENDAR_17.matches
          .filter((m) => m.round <= 10)
          .map((m) => [m.externalId, { homeScore: 1, awayScore: 0 }]),
      ),
    );
    const explorerWith = (cal: OfficialCalendarResponse): WomenExplorer => ({
      calendar: async (competition, season) =>
        competition === G1
          ? cal
          : {
              competition,
              season,
              exportedAt: "2026-11-22T00:00:00Z",
              teams: [],
              ignoredRounds: {},
              matches: [],
            },
      dayMatches: async (date) => ({ date, exportedAt: date, matches: [] }),
      scores: async (date) => ({ date, exportedAt: date, matches: [] }),
    });
    for (const nowIso of ["2026-11-17T12:00:00Z", "2026-11-22T12:00:00Z"]) {
      const before = await fetchWomenXornadaMatches(
        nowIso,
        "2026-27",
        explorerWith(CALENDAR_17),
      );
      const after = await fetchWomenXornadaMatches(
        nowIso,
        "2026-27",
        explorerWith(scored),
      );
      expect(after).toEqual(before);
    }
  });
});
