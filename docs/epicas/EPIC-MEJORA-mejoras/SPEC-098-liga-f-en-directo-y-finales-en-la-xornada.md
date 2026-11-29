---
id: SPEC-098
tipo: spec
epica: EPIC-MEJORA
estado: en-revision
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-29, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-29, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-11-29, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-29, por: sdd-implementador}
---
# SPEC-098 — Liga F en directo y finales en la xornada

## Problema
Liga F no tiene filas en `/api/export/matches` de explorer (targets femeninos apagados, SPEC-088). Sin fila, `viewOf`/`stillScheduled` (`src/lib/explorer-xornada.ts`, SPEC-088 CA-2) quita el partido a K+10 min: la portada nunca enseña un Liga F en juego ni terminado. Explorer ya lee la API de eventos de MARCA (torneo `0122`) para las fechas del calendario (PR #4 de explorer), y trae marcador, estado y goles. Meter esas filas en el export de partidos no vale: el tick valida el export entero contra `ExplorerMatch` (una fila mala calla todo el masculino de esa fecha) y las filas `marca-grupo` ya provocaron 381 alertas `unresolved_team` (INCIDENCIA_MARCA_20261108 de explorer).

## Usuarios / roles afectados
Público de la xornada (`/`, `/es`, `/api/board`) que sigue Liga F. Titular (operación de explorer).

## Criterios de aceptación
«Feed» = endpoint nuevo de explorer `GET /api/export/scores?date=YYYY-MM-DD` (mismo Bearer). «Fila del feed» = `{canonicalCompetitionId, externalId, round, canonicalHomeTeamId, canonicalAwayTeamId, horaTexto, estado, homeScore, awayScore, minute?, addedMinute?, halfTime?, goals?, lastSeenAt, liveProvider?}`, con la semántica de `DayMatchesResponse.matches` (`src/lib/explorer-client.ts`): ids, `externalId` (del partido) y `round` = los del calendario oficial de explorer, `estado` en el enum cerrado de cinco, `lastSeenAt` = instante (UTC, `Z`) de la última respuesta buena de la fuente que leyó la fila (nunca el `lastUpdate` de MARCA). **E-n**: en explorer (vitest de su repo con fixtures, sin red; commit y salida al ledger). **CA-n**: en marcador.gal (Vitest, `WomenExplorer` inyectado, reloj = `nowIso`).
- **E-1 (contrato agnóstico)**: el feed devuelve `200 {date, exportedAt, matches}`; fecha inválida → 400; sin datos → `matches: []`. Ninguna fila lleva campos propios de la fuente (ids, `period`, URLs). `liveProvider` es informativo. Con los fixtures de E-3, cada fila lleva el `externalId` y el `round` (12) de su partido del calendario de `liga-f`; una lectura que no empareja con el calendario no se sirve y se cuenta.
- **E-2 (fuente sustituible)**: la lectura vive tras una interfaz (`ScoreSource.readDay(competition, date)`), con MARCA como única implementación; el feed sirve solo lecturas guardadas. Test: una fuente falsa alimenta el feed sin tocar el export.
- **E-3 (crudo y mapeo)**: cada respuesta de la fuente se guarda cruda (status, cuerpo, instante) antes de interpretarse. Con `_qa/SPEC-098/marca-events-0122-2026-11-2{1,2,3}.json` (copiados al repo de explorer) salen 8 filas `FINISHED` con su marcador (Badalona 2-1 Depor … Espanyol 2-0 Valencia) y goles; un 204 = cero eventos. Mapeo: `period.id` 0 → `SCHEDULED` sin marcador; 100 → `FINISHED`; 6/7 → `LIVE_PROVISIONAL`; 31 → `LIVE_PROVISIONAL` + `halfTime`; aplazado/suspendido por nombre; otro valor → lectura descartada y contada, nunca un estado.
- **E-4 (D-9 en explorer)**: un fallo de la fuente (red, timeout, no-2xx salvo 204, no JSON, `status ≠ success`) no cambia ninguna fila ni mueve su `lastSeenAt`; una respuesta vacía no borra filas guardadas; una fila `FINISHED` no vuelve a `LIVE`/`SCHEDULED`.
- **E-5 (cadencia)**: cron cada minuto; con reloj falso, una fecha se lee cada 2 min mientras algún partido suyo esté en [K−10 min, terminal+30 min] (terminal = primera lectura `FINISHED|POSTPONED|SUSPENDED`; sin ella, tope K+180 min); fuera de ventana, una lectura de hoy por día de Madrid. Nunca dos lecturas de la misma fecha en < 2 min.
- **E-6 (prescindibles)**: `goals` solo si cada lado suma el marcador de esa misma lectura (si no, sin clave); `minute`/`addedMinute` solo en `LIVE_PROVISIONAL` y solo si se derivan de la lectura. Dos interruptores de configuración quitan minuto y goles del feed sin tocar marcador ni estado; **arrancan encendidos** (decisión del titular, 2026-11-29) y se validan en CA-9.
- **CA-1 (cliente)**: `getScores(date)` en `explorer-client.ts` y `WomenExplorer.scores(date)`; la lectura entra en el plazo único de SPEC-085 CA-3. Fixture: una respuesta real del feed guardada tal cual en `src/lib/fixtures/` (comando y fecha en el ledger) y filas sintéticas para directo.
- **CA-2 (emparejamiento)**: los partidos de `liga-f` se emparejan solo contra filas del feed (`SCORE_FEED_COMPETITIONS = ["liga-f"]`, identidad de SPEC-070 sin alias, `pickRow`); `segunda-federacion-fem-g1` sigue contra el export de partidos. Con el fixture de J12 y now `2026-11-22T20:00Z`: los 7 jugados salen `finished` con su marcador y Espanyol–Valencia `scheduled`.
- **CA-3 (directo)**: fila `LIVE_PROVISIONAL` 1-0 a K+30 → `live` 1-0; con `halfTime` → `live` en descanso; sin `minute` → `live` sin minuto, la fila sale igual. Reglas de `explorerRowState` (ventana 130/140) sin cambio.
- **CA-4 (SPEC-088 CA-2 afinado)**: con fila no `SCHEDULED`, el estado de la fila, también pasado K+10; sin fila o `SCHEDULED`, la regla actual (CA-2/CA-3 de SPEC-088).
- **CA-5 (fallo del feed, D-9)**: si `scores(D)` rechaza o viene sin `matches`, un Liga F de D sale `scheduled` mientras `stillScheduled`; después, `scheduled` con `qualifier: "sen_sinal"` hasta acabar el día de Madrid del kickoff, y luego no sale. Nunca `live` ni `finished`; G1 no cambia; `console.error` con la fecha.
- **CA-6 (frescura)**: una fila `live` con `lastSeenAt` ≥ 6 min antes de `now` sale con `qualifier: "sen_sinal"` (y `rowAge` dice su edad aunque no haya minuto); < 6 min, `confirmado`. `finished` nunca se marca.
- **CA-7 (goles)**: los goles del feed pasan por `sanitizeGoals` y se pintan cuadrados (`squareGoals`, SPEC-094); sin `goals`, barras de SPEC-095. Caso: Barcelona 6-0 Athletic con el propia puerta de Gurtubay en `home`.
- **CA-8 (sin regresión y gates)**: tick, `/directos`, enriquecimiento y G1 no cambian; tests de SPEC-086/088/091/097 verdes salvo los textos que esta spec afina (SPEC-086 CA-1 y CA-7 para `liga-f`). `npm run gates` verde.
- **CA-9 (campo, J13: 8–9 dic)**: con explorer desplegado y minuto y descanso encendidos, un Liga F se ve `live` y después `finished` en la portada; crudo de la fuente y feed guardados. Si el minuto o el descanso no cuadran con la fuente, el titular apaga el interruptor (E-6) y se anota.

## Entidades y reglas afectadas
D-5 (excepción temporal: ADR-039), D-7, D-9 (FOUNDATION); `PublicMatch` y `sen_sinal` (ADR-013 §2, ADR-014 §3); ADR-023 §4–§5 (no se amplía `/api/export/matches`); SPEC-055, SPEC-070, SPEC-085 CA-3, SPEC-086, SPEC-088 (CA-2 afinado), SPEC-091, SPEC-094/095, SPEC-097. ADR-028: `minor`.

## Fuera de alcance
- Liga F en `/directos`, en la ingesta o en el motor; tuits de gol (EPIC-007): el feed no entra en el tick, no hay Decision ni outbox (ADR-030), así que **no se activan solos**.
- Otras competiciones femeninas en el feed (G1 ya viene de la RFEF); una segunda fuente (E-2 deja la puerta).
- Cambiar `ROW_AGE_MIN_MS` (2 min) o el texto de `sen_sinal`.
- Hacer pasar el femenino por el motor (homogeneizar): épica posterior «femenino por el motor», de sdd-producto. Al abrirla se revisa ADR-039.

## Notas para el gate humano
1. **D-5 — opción (b) del titular (2026-11-29).** Este camino no pasa por el motor, como todo el femenino desde SPEC-055. ADR-039 (borrador, pendiente del titular) lo registra como excepción temporal, con el contrato del feed; la homogeneización queda para una épica posterior. Aprobar esta spec presupone aprobar ADR-039.
2. **Endpoint aparte y no filas en el export** (decidido por el titular): aísla tick, `/directos` y alertas. Coste: una lectura más por día dentro del plazo de SPEC-085. `externalId` y `round` en cada fila lo dejan listo para un adaptador futuro.
3. **API de MARCA, 21–23 nov (J12, 8 partidos)**: marcador (`score.*.totalScore`), estado (`score.period.id` 100 / `sportEvent.status.id` 2) y `startDate` presentes y coherentes con el calendario; goles en `scoreDetails.goals.{homeTeam,awayTeam}[]` (`matchTime`, `playerCommonName`, `type.id` 1/2 p.p./3 p.) **suman el marcador en 8/8**, sin ordenar (Granada–Madrid: 45, 51, 46…), propia puerta en el lado que se beneficia, añadido como 45. Sin campo de minuto en un final. **No hay muestra en directo**: no hay Liga F hasta el 8 dic (28/29/30 nov y 6 dic → 204). Minuto y descanso salen de la lógica que explorer ya usa para el masculino con MARCA, no verificada en Liga F: por eso CA-9 e interruptor.
4. **Umbral de 6 min** (CA-6) = tres vueltas perdidas; con cadencia de 2 min, `rowAge` dirá «hai 2 min» a menudo en Liga F. CA-5 afina SPEC-086 CA-1 para Liga F: ante un fallo, «sen sinal» en vez de borrar.
