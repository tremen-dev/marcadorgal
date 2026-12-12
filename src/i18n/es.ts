import type { Dictionary } from "./gl";

export const es: Dictionary = {
  common: {
    title: "marcador.gal",
    claim: "Todo el fútbol gallego en una pantalla",
    description:
      "Resultados gallegos en directo de 1ª, 2ª, 1ª RFEF, 2ª RFEF y 3ª RFEF",
    switchLocale: "Galego",
  },
  waiting: {
    heading: "Todo el fútbol gallego en una pantalla",
    body: "Estamos preparando el marcador. Vuelve pronto.",
  },
  status: {
    scheduled: "Programado",
    live: "En juego",
    finished: "Finalizado",
    postponed: "Aplazado",
    suspended: "Suspendido",
  },
  qualifier: {
    confirmado: "confirmado",
    provisional: "provisional",
    sen_sinal: "sin señal",
    provisionalLegend:
      "* provisional: dato de una sola fuente, aún sin confirmar",
  },
  freshness: {
    lastData: "último dato hace {n} min",
    servedAt: "Actualizado a las {time}",
    now: "Actualizado ahora",
    ago: "Actualizado hace {n} min",
    polling: "Sin tiempo real: se actualiza cada 30 s",
    offline: "Sin conexión",
  },
  xornada: {
    title: "Jornada",
    liveCount: "{n} en juego",
    locale: "Idioma",
    unavailable: "Los resultados no están disponibles en este momento.",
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
    firstPartLong: "primera parte",
    secondPartLong: "segunda parte",
    empty: "nada aquí",
    // SPEC-083 CA-4: empty because none of the chosen leagues plays.
    leaguesEmpty:
      "Ninguna de tus ligas juega en esta jornada. Cámbialas en ⚙ Ligas.",
    round: "jornada {n}",
    // SPEC-091 CA-6: a scheduled match whose hour is not fixed yet.
    timeTbd: "Hora por confirmar",
    matchCountOne: "{n} partido",
    matchCount: "{n} partidos",
    // SPEC-027 CA-6: the arrows of the strip, to the neighbour weeks.
    previous: "Jornada anterior",
    next: "Jornada siguiente",
    // SPEC-028 CA-4: the logo, back to the current xornada.
    home: "marcador.gal, jornada actual",
    // SPEC-081 CA-2: the motto by the logo, always in Galician (also in /es).
    lema: "todo o fútbol galego",
    // SPEC-028 CA-5, CA-6: the visible title, «Xornada · 10–12 out».
    heading: "Jornada · {range}",
    rangeOneDay: "{day} {month}",
    rangeSameMonth: "{from}–{to} {month}",
    rangeTwoMonths: "{from} {fromMonth} – {to} {toMonth}",
    // SPEC-041 CA-4: the recent number, for screen readers; the pill of
    // the «label» variant (aria-hidden: the words above say it).
    recentGoal: "gol reciente",
    recentGoalLabel: "GOL",
    // SPEC-056: expand/collapse goals drawer
    expandGoals: "Desplegar goleadores",
    collapseGoals: "Plegar goleadores",
    // SPEC-068 CA-3: the note after a scorer's name, penalty or own goal.
    goalPenalty: "(p.)",
    goalOwnGoal: "(p.p.)",
    // SPEC-095 CA-2: the words of the bar of a goal without known scorer
    // (visually hidden).
    goalUnknownScorer: "goleador por confirmar",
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
    wed: "mié",
    thu: "jue",
    fri: "vie",
    sat: "sáb",
    sun: "dom",
  },
  month: {
    jan: "ene",
    feb: "feb",
    mar: "mar",
    apr: "abr",
    may: "may",
    jun: "jun",
    jul: "jul",
    aug: "ago",
    sep: "sep",
    oct: "oct",
    nov: "nov",
    dec: "dic",
  },
  filter: {
    label: "Filtro",
    all: "Todos",
    live: "En juego",
    finished: "Finalizados",
  },
  competitions: {
    title: "Competiciones",
    all: "Todo",
    men: "Masculino",
    women: "Fútbol Femenino",
    standings: "Clasificación",
    calendar: "Calendario",
    overview: "Competición",
    backToHome: "Volver a la jornada",
    tableLink: "Tabla",
    tableLinkLabel: "Tabla de {name}",
    viewFullTable: "Ver tabla completa",
    viewRounds: "Ver jornadas",
    preferencesButton: "Ligas",
    preferencesTitle: "Ligas visibles",
    preferencesSubtitle: "Personaliza las ligas que quieres ver",
    presetsLabel: "Accesos rápidos",
    presetAll: "Todas",
    presetWomen: "Femenino",
    presetModest: "RFEF / Gallegas",
    presetPro: "Profesional",
    close: "Cerrar",
    atLeastOne: "Debes mantener al menos una liga visible",
    goals: "Goles",
    played: "PJ",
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
    dateTbd: "Fecha por confirmar",
    // SPEC-089 CA-4/CA-5: no official data in marcador.gal, not a failure.
    calendarNotOffered:
      "El calendario oficial de esta competición aún no está en marcador.gal.",
    standingsNotOffered:
      "La clasificación oficial de esta competición aún no está en marcador.gal.",
    live: "En directo",
    noMatches: "No hay partidos registrados para esta fecha.",
    galicianTeam: "Equipo gallego",
    names: {
      "liga-f": "Liga F Moeve",
      "primera-federacion-fem": "1ª Federación Fem.",
      "segunda-federacion-fem-g1": "2ª Federación Fem. G1",
      "primera-division": "Primera División",
      "segunda-division": "Segunda División",
      "primera-rfef-g1": "1ª RFEF G1",
      "segunda-rfef-g1": "2ª RFEF G1",
      "tercera-rfef-g1": "3ª RFEF G1",
    },
  },
  directos: {
    // SPEC-087 CA-4: explorer failed; never the text of an empty day (D-9).
    unavailable: "Los directos no están disponibles en este momento.",
  },
  footer: {
    by: "Un proyecto de",
    version: "versión",
    legalNotice: "Aviso legal",
    privacy: "Privacidad",
    cookies: "Cookies",
    contact: "Contacto",
    disclaimer: "Información deportiva sin valor oficial",
    antiSpamNotice:
      "Buzón para afición, medios e incidencias. No se admite publicidad ni spam.",
    // SPEC-109 CA-3: the accessible names of the footer's social links.
    social: {
      x: "Síguenos en X",
      instagram: "Síguenos en Instagram",
    },
    // SPEC-115 CA-6: the look of the page (ADR-045 §5), next to gl·es.
    tema: {
      label: "Apariencia",
      dia: "Día",
      noite: "Noche",
      auto: "Automático",
    },
  },
  legal: {
    backToHome: "Volver al marcador",
    lastUpdated: "Última actualización: {date}",
  },
  locales: { gl: "gl", es: "es" },
};
