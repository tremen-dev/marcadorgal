---
id: ADR-042
tipo: adr
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# ADR-042: El calendario de Tercera toma la fecha y la hora anunciadas por explorer antes de la jornada

- Deciders: sdd-arquitecto propone (2026-11-30) a encargo del orquestador, tras el spike `docs/investigaciones/2026-11-30-rfef-en-partidos-sin-directo.md` (E3). **Alberto Fojo (titular)** decidió el 2026-11-30 que el arreglo salta la cola (EPIC-FIX). Lo aprueba él en el gate.
- Specs relacionadas: SPEC-106 (lo ejecuta). **Precisa, sin superseder:** ADR-031 (§1 y §4 siguen rigiendo el pasado; este ADR abre el futuro solo para Tercera). Respeta SPEC-090 CA-1: Tercera sigue construyéndose desde su fichero declarado, y aquí solo se corrige el kickoff. Se apoya en D-3, en SPEC-015 H-1 y en la identidad de SPEC-070.

## Contexto
`tercera-rfef-g1` no tiene importador: el bot devuelve el fichero declarado (SPEC-090). Por eso toda jornada futura lleva el kickoff nominal (domingo a las 17:00Z, 147 de 306 partidos). Solo ADR-031 lo corrige, y lo hace después de jugarse. El motor mide la ventana y el directo contra el kickoff declarado (ADR-023 §5, ADR-002 §2). Con el de relleno, en J10–J13 vio `live` desde el inicio en 0, 1, 0 y 0 de 9 partidos, mientras la rfef lo daba en 9 de 9. Explorer **sí** sabe el día y la hora antes: lee cada jornada de Tercera el **miércoles hacia las 03:00Z**, y su export de partidos (`/api/export/matches?date=`, ADR-023 §4) da la fila `SCHEDULED` con `fechaIso` y `horaTexto`. En J10–J13 (36 partidos, `explorer.match_events`), la hora del descubrimiento era la del inicio real en 36 de 36. Ningún partido cambió de horario antes de jugarse. Solo dos se retocaron después, con la hora del acta (16:45→16:47 y 20:00→20:18).

## Decisión
1. **Kickoff anunciado.** Para una competición sin importador (`DECLARED_COMPETITIONS`, hoy solo `tercera-rfef-g1`), el kickoff de un partido declarado con kickoff **futuro** es `<fechaIso> <horaTexto>` (Europe/Madrid, pasado a UTC con `Z`). Sale de la **única** fila `SCHEDULED` que lo empareja con la identidad de SPEC-070, dentro de la ventana de ±3 días Madrid de ADR-031. Si no hay fila, si hay más de una, si `horaTexto` no tiene forma `HH:MM` (o es `00:00`) o si la fila está `POSTPONED`/`SUSPENDED`, no se corrige nada: queda el declarado y se lista. Nunca se inventa.
2. **Quién y cuándo.** Lo hace `calendario:sync`, el bot de SPEC-015 (de martes a sábado a las 05:00Z), sobre los partidos con kickoff en `[now, now + 8 días)`. Pide los mismos días del export que ADR-031, uno por día y sin duplicados. Escribe en `data/calendario/**` y llega a la base por `calendario:load`. Nada escribe `public.matches.kickoff` por otra vía (D-3).
3. **Reprogramación pura.** Cada corrección es una línea `~` del diff, marcada URGENTE si cae en los próximos 7 días. El bot la fusiona y la carga solo (SPEC-015 H-1, como ADR-031 §3). Si falla el export de un día, esa competición se queda sin correcciones anunciadas y el resto del sync sigue igual. Un día caído no es un dato (D-9).
4. **Convivencia con ADR-031.** Antes del partido manda la hora anunciada. Después, ADR-031 la sustituye por la del acta (`horaTexto` del `FINISHED`). Las otras cuatro competiciones no cambian: su hora viene del importador.

## Consecuencias
### Positivas
- Tercera entra en ventana a su hora real desde el miércoles: la rfef deja de caer en `ambiguous_state` y los partidos de mañana ya no se quedan fuera.
- La web enseña el día y la hora reales de Tercera antes de la jornada.
- Sin código nuevo en el tick ni en el motor. `src/decide/` sigue puro.
### Negativas / follow-ups
- Un cambio de horario anunciado después del sábado a las 05:00Z no llega hasta la siguiente ejecución del bot. En los datos de J10–J13 no ha pasado nunca.
- Depende del cron de GitHub, que llega tarde: en martes se han visto ejecuciones a las 13–16Z. El margen es el que va del miércoles al sábado.
- Unas 7 peticiones más a explorer por ejecución del bot. Es un servicio propio y no pide nada a la RFEF.
- Un partido que explorer aún no ha anunciado sigue con la hora de relleno en la web, sin marca de «por confirmar».

## Alternativas consideradas
- **Que el tick use la hora de la fila de explorer para la ventana:** contradice ADR-023 §5. El tick tendría que pedir días vecinos para encontrar los partidos movidos de día, y la web seguiría mostrando el día equivocado.
- **Importar Tercera de `/api/export/calendar` de explorer (futgal):** reabre SPEC-090 CA-1. Además reconstruye los 306 partidos con otra identidad, y eso daría diffs que no son reprogramaciones puras. Queda como opción para otra spec si el titular la quiere.
- **Aplicarlo a las cinco competiciones:** pelearía con el importador de las otras cuatro, que ya trae la hora anunciada.
- **Corregir a mano cada semana:** es justo el daño que se quiere evitar.

<!-- REGLA: un ADR aceptado es INMUTABLE. Para cambiar la decisión, escribe otro ADR que lo supersede (estado del viejo -> bloqueada + nota "superseded por ADR-NNN"). -->
