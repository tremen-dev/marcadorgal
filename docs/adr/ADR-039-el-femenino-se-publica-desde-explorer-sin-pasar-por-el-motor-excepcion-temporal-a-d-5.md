---
id: ADR-039
tipo: adr
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-11-29, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-29, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# ADR-039: El femenino se publica desde explorer sin pasar por el motor (excepción temporal a D-5)

- Deciders: sdd-arquitecto propone (2026-11-29) a encargo del orquestador. **Alberto Fojo (titular)** eligió el 2026-11-29 la opción «(b)»: SPEC-098 con el feed aparte más este ADR, con la homogeneización como trabajo posterior. Aprobado por el titular el 2026-11-29.
- Specs relacionadas: SPEC-055 (origen), SPEC-086, SPEC-088, SPEC-091, SPEC-097 (precedente), SPEC-098 (lo consume: feed `/api/export/scores`). ADR-023 §4–§5 (export de partidos, sin cambios), ADR-030 (outbox de tuits).

## Contexto
D-5 dice que solo el motor escribe `Decision`. Desde SPEC-055 el femenino (`liga-f`, `segunda-federacion-fem-g1`) no está en `public.matches`. `fetchWomenXornadaMatches` (`src/lib/explorer-xornada.ts`) lo lee en cada petición, del calendario y de las filas de explorer, y lo publica como `PublicMatch` sin `Decision`. SPEC-086/088/091/097 le añadieron las garantías de D-9 dentro de ese camino. Nunca se escribió como excepción. Hacerlo pasar por el motor exige ampliar D-3 (ADR), llevar la precisión de kickoff `date`/`round` (SPEC-091) al calendario declarado y a RN-05 (`src/decide/`), importadores y alias de las dos competiciones, y un adaptador nuevo: una épica de 6 a 8 specs.

## Decisión
1. **Excepción.** Las competiciones de `WOMEN_COMPETITIONS` se publican desde explorer sin `Decision` ni `Observation`, solo por `src/lib/explorer-xornada.ts`. No entran en el tick, en `public.matches` ni en el outbox (ADR-030). Ninguna otra competición puede usar este camino sin otro ADR.
2. **Garantías mínimas del camino.** Las de SPEC-086/088/097 y SPEC-098 CA-5/CA-6: nada inventado; un fallo de transporte nunca es un estado (D-9); el reloj de la fila es el de la fuente; una fila mala se descarta sola.
3. **Contrato del feed (SPEC-098).** `GET /api/export/scores?date=YYYY-MM-DD`, aparte de `/api/export/matches` y agnóstico a la fuente. Cada fila lleva `canonicalCompetitionId`, `externalId` (del partido en el calendario de explorer), `round`, `canonicalHomeTeamId`, `canonicalAwayTeamId`, `horaTexto`, `estado` (los cinco), `homeScore`, `awayScore`, `minute?`, `addedMinute?`, `halfTime?`, `goals?`, `lastSeenAt` y `liveProvider?` (informativo). En explorer, la fuente va tras una interfaz sustituible (MARCA hoy). `externalId` y `round` dejan el feed listo para que un `SourceAdapter` futuro (D-4) lo lea sin alias.
4. **Temporal. Condición de salida:** se revisa al abrir la épica «femenino por el motor» (de sdd-producto). Esa épica la cierra un ADR que supersede a este.

## Consecuencias
### Positivas
Liga F en directo y finales sin tocar el tick, el motor ni el masculino. Sin riesgo de que una fila femenina rechace el export del tick, ni de alertas `unresolved_team` en masa (8/11). Sin tuits femeninos por accidente.
### Negativas / follow-ups
- Dos caminos de publicación: las reglas de D-9 del femenino viven duplicadas fuera del motor (sin RN-02, sin `Decision` auditables, sin histórico en `public.matches`).
- `/directos` no muestra Liga F.
- Tuits femeninos imposibles mientras dure (requieren `Decision`).

## Alternativas consideradas
- **Homogeneizar ya (femenino por el motor)**: arrastra D-3, la precisión de kickoff en `src/decide/` y RN-05, y retrasa Liga F mucho más allá de la J13. Queda como épica posterior.
- **Filas de Liga F en `/api/export/matches`**: una fila que no cumpla `ExplorerMatch` hace que el tick rechace la fecha entera, y las filas sin acta abren una alerta por tick (`openUnresolvedAlerts`).
- **Adaptador nuevo dentro de SPEC-098**: mismo coste que homogeneizar (D-3, calendario declarado).

<!-- REGLA: un ADR aceptado es INMUTABLE. Para cambiar la decisión, escribe otro ADR que lo supersede (estado del viejo -> bloqueada + nota "superseded por ADR-NNN"). -->
