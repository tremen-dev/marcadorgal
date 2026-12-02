---
id: SPEC-111
tipo: spec
epica: EPIC-FIX
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-12-02, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-12-02, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-12-02, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-12-02, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-12-02, por: sdd-verificador}
---
# SPEC-111 — Los partidos de otra jornada que se juegan hoy salen en la portada bajo su propia jornada

## Problema
2026-12-02, prod: en `/` y `/es`, la tarjeta de Primeira División decía «xornada 15» y, arriba, Real Sociedad–Real Madrid en juego. Ese partido es de la J23 (`data/calendario/2026-27/primera-division.json`: round 23, kickoff 2026-12-02T18:00Z), igual que Barcelona–Atlético (2026-12-02T20:30Z). Los cuatro equipos juegan también en la J15 (Villarreal–Real Sociedad, Athletic–Real Madrid…), así que lo que se veía parecía imposible. Hay tres causas. (1) `currentXornada` (`src/board/current.ts`) elige la ronda de `currentRound` y le suma los `live` de otras rondas (SPEC-020 CA-5, H-2), así que Barcelona–Atlético no sale hasta que empieza, y los dos desaparecen al acabar, con su resultado. (2) `buildXornada`/`roundOf` (`src/xornada/view.ts`) pone una sola cabecera, la jornada más frecuente (SPEC-023 CA-1), y ordena las filas por kickoff (SPEC-033 CA-1) sin decir a qué jornada pertenece cada una. (3) Nada en la tarjeta deja ver que hay dos jornadas.

## Usuarios / roles afectados
Público (`/`, `/es`, sondeo de `/api/board`, y también `/xornada/[semana]` y la demo, que usan el mismo `buildXornada`).

## Criterios de aceptación
«Hoy» = fecha civil Europe/Madrid (como `madridDate`/`weekOf`) del kickoff, comparada con la de `now`. Caso real: el índice de Primera 2026-27 sacado del calendario del repo, con J14 `finished`, J15 entera y la J23 (RSO–RMA y BAR–ATM el 2026-12-02; las otras 8, el 2027-02-07).
- **CA-1 (selección: otra jornada que se juega hoy)**: `currentXornada` devuelve, por competición, la ronda de `currentRound` + los `live` de otras rondas (sin cambios) + los partidos de otras rondas cuyo kickoff cae hoy, **en cualquier estado**. Tabla Vitest (`current.test.ts`): `now` 2026-12-02T17:00Z (los dos de la J23 `scheduled`), 19:00Z (RSO–RMA `live`) y 22:30Z (los dos `finished`) → J15 entera + RSO–RMA + BAR–ATM, sin las 8 de febrero; `now` 2026-12-02T23:30Z (00:30 del día 3 en Madrid), con los dos `finished` → solo la J15. Uno de otra ronda `postponed` y otro `suspended` con kickoff hoy, entran. Uno `scheduled` de otra ronda mañana, no entra. Bordes de la fecha civil: kickoff 2026-12-01T23:30Z sí es «hoy» el día 2; kickoff 2026-12-02T23:30Z no lo es. Se siguen cumpliendo los casos de SPEC-020 CA-5. La función sigue siendo pura (`now` entra como argumento).
- **CA-2 (un `live` de ayer)**: un partido `live` de otra ronda con kickoff de ayer (2026-12-02T22:45Z, `now` 2026-12-03T00:10Z) entra mientras siga `live` (SPEC-020 H-2) y sale cuando pasa a `finished` (ya no es de hoy). Dos casos Vitest (H-2).
- **CA-3 (bloques por jornada en el modelo)**: `XornadaCompetition` gana `blocks: { round; rows }[]`, con un bloque por cada ronda distinta y las filas de cada bloque por kickoff (SPEC-033 CA-1). `round` (SPEC-023 CA-1), `rows` (plana y por kickoff), `liveCount` y el total no cambian. Orden (H-1): primero el bloque de `round` y después el resto por número de ronda ascendente. Vitest (`view.test.ts`): J15 + RSO–RMA `live` + BAR–ATM → `round` 15, 12 `rows`, `liveCount` 1, `blocks` = [15 (10 filas), 23 (RSO–RMA, BAR–ATM)]. Con un aplazado de la J10 añadido → bloques [15, 10, 23]. Una competición de una sola ronda → un único bloque igual a `rows`.
- **CA-4 (pintura)**: `CompetitionSection` deja la jornada de `round` en el `summary` (`competition-round`), igual que hoy. Cada bloque siguiente empieza con su propia cabecera (`data-testid="round-block-head"`), con el texto de `t(locale, "xornada.round", { n })` («xornada 23» / «jornada 23»), y después vienen sus filas. Con un solo bloque, el DOM es el de hoy. No se añaden claves i18n ni colores, y no aparece ningún texto de «adelantado»/«aplazado» (D-8: la cabecera es texto). `XornadaLive` repinta los bloques con cada 200 de `/api/board` (`applyBoard` no cambia).
- **CA-5 (filtros)**: si un filtro de día o de estado (SPEC-023) o de ligas (SPEC-096) deja un bloque sin ninguna fila visible, su cabecera se oculta, y vuelve a verse cuando vuelve a haber filas visibles.
- **CA-6 (portada mixta y navegación sin cambios)**: los partidos que entran por CA-1/CA-2 no cuentan como ronda elegida. Vitest (`weeks*.test.ts`) con el índice del 2026-12-02 y `now` 19:00Z: `homeWeeks` = `["2026-12-05"]`, `homeWeek` = `"2026-12-05"` y `homeArrows` son los mismos que si los dos partidos de la J23 se jugaran el 2027-02-07. `weekXornada("2027-02-06")` sigue incluyendo RSO–RMA y BAR–ATM (SPEC-092 CA-1/CA-2, SPEC-027).
- **CA-7 (e2e)**: Playwright sobre `/demo/xornada` y `/es/demo/xornada`, con la demo (`src/xornada/demo.ts`) ampliada con un partido de otra jornada en una competición (se ajustan los recuentos de los e2e que dependan de ella). Se comprueba que la tarjeta muestra la jornada principal en el `summary` y «xornada M» / «jornada M» en `round-block-head` delante de su fila. Con `#d=` de un día sin ese partido, la cabecera del bloque no se ve. Capturas en `_qa/SPEC-111/`. `xornada.db.spec.ts` sigue en verde: calcula lo esperado con `currentXornada`.
- **CA-8 (contrato y gates)**: `/api/board` devuelve la misma forma (lista de `PublicMatch`); solo cambia qué partidos incluye. Mismo `Cache-Control` (ADR-014 §6), y el ETag por hash del cuerpo (`src/board/http.ts`) ya recoge el cambio de membresía. No se tocan `src/decide`, `src/sources` ni `src/ingest`. `npm run gates` y `npm run e2e` en verde. Versión `patch` (ADR-028, fix).

## Entidades y reglas afectadas
Xornada (`dominio.md`), `XornadaIndexEntry`, `PublicMatch` (no cambia), `XornadaCompetition` (+`blocks`). Amplía SPEC-020 CA-5/H-2 (+ los de hoy). Mantiene SPEC-023 CA-1 (`round` = la del bloque principal). Precisa SPEC-033 CA-1 y SPEC-040 CA-2: una lista por bloque de jornada y, como hasta ahora, sin cabeceras por día. No cambian SPEC-092 CA-1/CA-2, SPEC-024 (membresía por 200), SPEC-096, SPEC-097 (selección femenina) ni ADR-014 §5/§6. D-8.

## Fuera de alcance
- Decir si un partido está adelantado o aplazado: no lo sabemos con certeza.
- La selección femenina (`src/lib/explorer-xornada.ts`, SPEC-097). Sus tarjetas sí tendrán bloques si mezclan rondas, porque pasan por `buildXornada`.
- La selección de `/xornada/[semana]` (`weekXornada`): la J23 vive en la semana 2027-02-06, con sus partidos de diciembre.
- `applyDelta` (Realtime apagado, ADR-036) y la página de competición (`CalendarView` ya agrupa por ronda).

## Notas para el gate humano
**Decidido en el gate (2026-12-02, Alberto Fojo):** H-1 (A), bloque de `round` primero y el resto por número de jornada; H-2 fecha civil estricta de Madrid; H-3 y H-4 aceptadas tal cual.
- **H-1 Orden de los bloques.** Recomendado: **(A)** primero la jornada principal y después las demás por número de ronda. Así la cabecera del `summary` sigue siendo la de la tarjeta, también plegada, y SPEC-023 CA-1 no cambia. El directo de la J23 queda debajo de las 10 filas de la J15, pero la píldora «1 en directo», la marca de hoy y el filtro de día llevan hasta él. Alternativa **(B)**: bloques por orden cronológico de su primer kickoff, con el directo arriba. Obliga a sacar la jornada del `summary` y a poner una cabecera en cada bloque (cambia CA-3/CA-4 y SPEC-023 CA-1).
- **H-2 El límite de «hoy».** Recomendado: fecha civil estricta. Un `live` de ayer sigue mientras esté en juego, porque un directo nunca desaparece a mitad de partido, y los acabados de otra jornada salen a las 00:00 de Madrid. Consecuencia: a la mañana siguiente, el resultado de RSO–RMA solo está en `/xornada/2027-02-06` y en la página de competición. Alternativa: incluir los de otra ronda cuya semana de juego (`weekOf(kickoff)`) es la de la portada. Saldrían de martes a lunes, también con su resultado, pero aparecerían días antes de jugarse. Es otra regla y otra spec.
- **H-3 Sin ADR.** Solo cambian reglas de specs (selección y vista), sin infraestructura nueva ni cambio de contrato.
- **H-4 Consecuencia visible.** La tira de días y el rango del título ganan el día del partido de otra jornada («2–7 dec»). Ya pasaba hoy con los `live`.
