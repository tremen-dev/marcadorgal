import type { MatchStatus, Qualifier } from "@/model";

// Keys of status and qualifier mirror the model enums (dominio.md, ADR-005 §1-2).
export const gl = {
  common: {
    title: "marcador.gal",
    claim: "Todo o fútbol galego nunha pantalla",
    description:
      "Resultados galegos en directo de 1ª, 2ª, 1ª RFEF, 2ª RFEF e 3ª RFEF",
    switchLocale: "Castellano",
  },
  waiting: {
    heading: "Todo o fútbol galego nunha pantalla",
    body: "Estamos a preparar o marcador. Volve pronto.",
  },
  status: {
    scheduled: "Programado",
    live: "En xogo",
    finished: "Rematado",
    postponed: "Aprazado",
    suspended: "Suspendido",
  },
  qualifier: {
    confirmado: "confirmado",
    provisional: "provisional",
    sen_sinal: "sen sinal",
    // SPEC-034 CA-3: the legend of the mark `*`, at the foot of the list.
    provisionalLegend:
      "* provisional: dato dunha soa fonte, aínda sen confirmar",
  },
  // SPEC-024 CA-8, CA-9 (D-9, RN-11): the row (source clock) and the line
  // of the screen (browser clock), never mixed.
  freshness: {
    lastData: "último dato hai {n} min",
    servedAt: "Actualizado ás {time}",
    now: "Actualizado agora",
    ago: "Actualizado hai {n} min",
    polling: "Sen tempo real: actualízase cada 30 s",
    offline: "Sen conexión",
  },
  xornada: {
    title: "Xornada",
    liveCount: "{n} en xogo",
    locale: "Lingua",
    unavailable: "Os resultados non están dispoñibles agora mesmo.",
    // SPEC-021: half-time, a moment inside live (never an abbreviation).
    halfTime: "Descanso",
    // SPEC-023: the strip of days, the filters, the counts.
    days: "Días",
    dayLabel: "{weekday} {day}",
    dayMonthLabel: "{weekday} {day} {month}",
    // SPEC-040 CA-2 (was SPEC-033's day header): the date of a row.
    rowDate: "{weekday} {day} {month}",
    // SPEC-040 CA-2: the part of a live match, under its minute; the long
    // words are for screen readers.
    firstPart: "1ª P",
    secondPart: "2ª P",
    firstPartLong: "primeira parte",
    secondPartLong: "segunda parte",
    empty: "nada aquí",
    // SPEC-083 CA-4: empty because none of the chosen leagues plays.
    leaguesEmpty:
      "Ningunha das túas ligas xoga nesta xornada. Cámbiaas en ⚙ Ligas.",
    round: "xornada {n}",
    // SPEC-091 CA-6: a scheduled match whose hour is not fixed yet.
    timeTbd: "Hora por confirmar",
    matchCountOne: "{n} partido",
    matchCount: "{n} partidos",
    // SPEC-027 CA-6: the arrows of the strip, to the neighbour weeks.
    previous: "Xornada anterior",
    next: "Xornada seguinte",
    // SPEC-028 CA-4: the logo, back to the current xornada.
    home: "marcador.gal, xornada actual",
    // SPEC-081 CA-2: the motto by the logo, always in Galician (also in /es).
    lema: "todo o fútbol galego",
    // SPEC-028 CA-5, CA-6: the visible title, «Xornada · 10–12 out».
    heading: "Xornada · {range}",
    rangeOneDay: "{day} {month}",
    rangeSameMonth: "{from}–{to} {month}",
    rangeTwoMonths: "{from} {fromMonth} – {to} {toMonth}",
    // SPEC-041 CA-4: the recent number, for screen readers; the pill of
    // the «label» variant (aria-hidden: the words above say it).
    recentGoal: "gol recente",
    recentGoalLabel: "GOL",
    // SPEC-056: expand/collapse goals drawer
    expandGoals: "Despregar goleadores",
    collapseGoals: "Pregar goleadores",
    // SPEC-068 CA-3: the note after a scorer's name, penalty or own goal.
    goalPenalty: "(p.)",
    goalOwnGoal: "(p.p.)",
    // SPEC-095 CA-2: the words of the bar of a goal without known scorer
    // (visually hidden).
    goalUnknownScorer: "goleador sen confirmar",
    // SPEC-082 CA-5: the name of the folded filters button (mobile), with
    // no filter on and with n of them on.
    filters: "Filtros",
    filtersActive: {
      one: "Filtros: {n} activo",
      other: "Filtros: {n} activos",
    },
  },
  weekday: {
    mon: "lun",
    tue: "mar",
    wed: "mér",
    thu: "xov",
    fri: "ven",
    sat: "sáb",
    sun: "dom",
  },
  month: {
    jan: "xan",
    feb: "feb",
    mar: "mar",
    apr: "abr",
    may: "maio",
    jun: "xuñ",
    jul: "xul",
    aug: "ago",
    sep: "set",
    oct: "out",
    nov: "nov",
    dec: "dec",
  },
  filter: {
    label: "Filtro",
    all: "Todos",
    live: "En xogo",
    finished: "Rematados",
  },
  competitions: {
    title: "Competicións",
    all: "Todo",
    men: "Masculino",
    women: "Fútbol Feminino",
    standings: "Clasificación",
    calendar: "Calendario",
    overview: "Competición",
    backToHome: "Volver á xornada",
    tableLink: "Táboa",
    tableLinkLabel: "Táboa de {name}",
    viewFullTable: "Ver táboa completa",
    viewRounds: "Ver xornadas",
    preferencesButton: "Ligas",
    preferencesTitle: "Ligas visibles",
    preferencesSubtitle: "Personaliza as ligas que queres ver",
    presetsLabel: "Atallos rápidos",
    presetAll: "Todas",
    presetWomen: "Feminino",
    presetModest: "RFEF / Galegas",
    presetPro: "Profesional",
    close: "Pechar",
    atLeastOne: "Debes manter polo menos unha liga visible",
    goals: "Goles",
    played: "PX",
    won: "V",
    drawn: "E",
    lost: "D",
    goalsFor: "GF",
    goalsAgainst: "GC",
    diff: "DG",
    points: "Pts",
    form: "Forma",
    confirmedTime: "Horario confirmado",
    tbdTime: "Horario por confirmar",
    // SPEC-091 CA-7: a match whose date is only nominal.
    dateTbd: "Data por confirmar",
    // SPEC-089 CA-4/CA-5: no official data in marcador.gal, not a failure.
    calendarNotOffered:
      "O calendario oficial desta competición aínda non está en marcador.gal.",
    standingsNotOffered:
      "A clasificación oficial desta competición aínda non está en marcador.gal.",
    live: "En directo",
    noMatches: "Non hai partidos rexistrados para esta data.",
    galicianTeam: "Equipo galego",
    names: {
      "liga-f": "Liga F Moeve",
      "primera-federacion-fem": "1ª Federación Fem.",
      "segunda-federacion-fem-g1": "2ª Federación Fem. G1",
      "primera-division": "Primeira División",
      "segunda-division": "Segunda División",
      "primera-rfef-g1": "1ª RFEF G1",
      "segunda-rfef-g1": "2ª RFEF G1",
      "tercera-rfef-g1": "3ª RFEF G1",
    },
  },
  directos: {
    // SPEC-087 CA-4: explorer failed; never the text of an empty day (D-9).
    unavailable: "Os directos non están dispoñibles agora mesmo.",
  },
  footer: {
    by: "Un proxecto de",
    version: "versión",
    legalNotice: "Aviso legal",
    privacy: "Privacidade",
    cookies: "Cookies",
    contact: "Contacto",
    disclaimer: "Información deportiva sen valor oficial",
    antiSpamNotice:
      "Buzón para afición, medios e incidencias. Non se admite publicidade nin spam.",
    // SPEC-109 CA-3: the accessible names of the footer's social links.
    social: {
      x: "Séguenos en X",
      instagram: "Séguenos en Instagram",
    },
    // SPEC-115 CA-6: the look of the page (ADR-045 §5), next to gl·es.
    tema: {
      label: "Aparencia",
      dia: "Día",
      noite: "Noite",
      auto: "Automático",
    },
  },
  legal: {
    backToHome: "Volver ao marcador",
    lastUpdated: "Última actualización: {date}",
  },
  locales: { gl: "gl", es: "es" },
} as const satisfies {
  [group: string]: unknown;
  status: Record<MatchStatus, string>;
  qualifier: Record<Qualifier, string> & { provisionalLegend: string };
};

type Shape<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : Shape<T[K]>;
};

export type Dictionary = Shape<typeof gl>;
