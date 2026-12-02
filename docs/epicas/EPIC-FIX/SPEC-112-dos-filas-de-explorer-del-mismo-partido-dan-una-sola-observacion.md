---
id: SPEC-112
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
# SPEC-112 — Dos filas de explorer del mismo partido dan una sola observación

## Problema
2026-12-02, prod: Real Sociedad–Real Madrid (Primera J23, final 0-4). Desde las 19:11Z el marcador público alterna entre el real y 0-0 sin minuto (58 versiones de la Decision; los tuits de gol se saltan, `not_watched`). Sondeo de `/api/board`: v45 `live 0-2 min=66 observedAt 19:24:21Z` → v46 `live 0-0 min=null observedAt 19:26:09.412Z` → 19:28 `0-2 69'`. A las 19:26:09Z explorer cerró un ciclo `live` de la RFEF con `Cambios=0`. Causa: el export del día traía **dos filas** del partido. Una es la del acta (`acta:70694753`, `liveProvider` espn, con minuto y goles, `codActa` null). La otra es la compuesta (`33836085:J23:realsociedaddefutbol-vs-realmadridcf`, rfef, 0-0 sin minuto: la RFEF no da marcador en directo de Primera). `createRfefExplorer.parseRequest` (`src/sources/rfef/explorer.ts`) resuelve cada fila por identidad y emite una observación por fila: dos observaciones `rfef` del mismo partido. RN-01 se queda con la de `observedAt` (= `lastSeenAt`) más reciente, y RN-03 no frena la bajada porque el dueño del lado es la propia `rfef`. La causa raíz ya está arreglada en explorer (PR #10). Esta spec es la defensa de marcador.gal.

## Usuarios / roles afectados
Público (portada, `/es`, tuits de gol). Titular: lee el aviso en los logs del tick.

## Criterios de aceptación
Vitest sin red. Calendario declarado inline en el test (SPEC-078): `real-sociedad`–`real-madrid`, `primera-division`, J23, kickoff `2026-12-02T18:00:00Z`. Alias de `fixtures/alias-2026-27-rfef.json`. **Fixture** nuevo `src/sources/rfef/fixtures/export/export-2026-12-02-real-sociedad-real-madrid-duplicada.json` (`date` 2026-12-02), con dos filas de `codGrupo` 33836085, `jornada` "23", `fechaIso` 2026-12-02, «Real Sociedad de Fútbol» – «Real Madrid CF» y `codActa` null en ambas, como se sirvieron. **A (acta)**: `LIVE_PROVISIONAL` 0-4, `liveProvider` "espn", `minute` 88, sin `goals` (campo ausente; H-5). **B (compuesta)**: `LIVE_PROVISIONAL` 0-0, `liveProvider` "rfef", `minute` null, `halfTime` false, `lastSeenAt` posterior al de A. Ambos `lastSeenAt` dentro de la ventana de directo. Se documenta en el README de la carpeta como **no byte a byte**.
- **CA-1 (una observación, la buena)**: Dado el fixture, cuando `parse` lo interpreta, entonces sale exactamente una observación para el partido: `live` 0-4 con el minuto de A y `observedAt` = `lastSeenAt` de A. Ninguna observación 0-0. El resultado es el mismo con las filas en orden inverso y con los `lastSeenAt` intercambiados. Esto último reproduce el vaivén entre ticks.
- **CA-2 (aviso de una línea)**: En ese mismo parse se escribe exactamente un `console.warn`: `[rfef-explorer] filas-duplicadas matchId=<id> filas=<n> elegida=<i> | <i>:codActa=<x|null> estado=<E> marcador=<h-a|null> min=<m|-> descanso=<si|no> proveedor=<p|-> lastSeenAt=<iso> | …`. Va una sección por fila, y `i` es su posición en el export. El test compara la línea exacta. Hay una línea por partido duplicado y petición. En los fixtures desplegados sin duplicados (`export-2026-11-01.json`, `export-2026-11-29-*.json`…) no sale ninguna.
- **CA-3 (regla de elección, determinista)**: Las filas de una misma petición que resuelven al mismo `matchId` se ordenan por estos criterios, en orden, y se procesa solo la primera, exactamente como hoy:
  1. La fila que hoy daría una observación gana a la que daría un `skipped`, y esta gana a una `SCHEDULED`.
  2. Cualquier fila gana a una **fila sin directo**: `live`, sin `minute`, sin `halfTime` y con `liveProvider` ausente o "rfef".
  3. Un estado de cierre (`finished`, `suspended`, `postponed`) gana a `live`.
  4. `codActa` no null gana a null.
  5. Gana el `lastSeenAt` más reciente.
  6. Gana la primera en el orden del export.

  Hay un caso Vitest por cada criterio, con filas derivadas del fixture. Para 1–5, también con la permutación de las filas.
- **CA-4 (estados distintos)**: Una A `FINISHED` 0-4 con una B `live` 0-0 sin minuto da `finished` 0-4. Una A `live` 0-4 min 88 (espn) con una B `FINISHED` 0-4 (rfef) da `finished` 0-4. Una B `SCHEDULED` con una A `live` da la observación de A.
- **CA-5 (lecturas, SPEC-093 CA-3)**: `readings` lleva **un** par por `matchId` y petición, con `readAt` = `lastSeenAt` de la fila elegida, incluido cuando la elegida es `SCHEDULED` o `skipped`. En el fixture del caso: una lectura, con el `lastSeenAt` de A.
- **CA-6 (sin regresión)**: Con todos los fixtures de `fixtures/export/` existentes, `observations`, `unresolved` y `skipped` son iguales a los de `main`, y `readings` cubre los mismos `matchId`, uno por cada uno. Los pares de `export-local-2026-11-01.json` (SCHEDULED + fila con estado, según su README) que resuelven contra el calendario del test dan un aviso por par, y no aparece ni se pierde ninguna observación. Si un fixture existente tuviera dos filas con observación del mismo partido, se para y se anota en el ledger.
- **CA-7 (fronteras y gates)**: `fetch` y el crudo no cambian: la captura guarda el cuerpo entero, con todas las filas. `explorer.ts` solo importa de `src/model` y de su carpeta (test de arquitectura de SPEC-031 CA-8, en verde). No se tocan `src/model`, `src/decide` ni `src/ingest`. `npm run gates` en verde. Versión `patch` (ADR-028, fix).

## Entidades y reglas afectadas
ADR-023 §5 (mapeo fila → observación; esta spec añade «una por partido y export»), RN-01, RN-03 (ADR-011), RN-11, D-9, D-4 (una fuente, una carpeta), ADR-003 (contrato `SourceAdapter`, sin cambios). SPEC-038, SPEC-049 (canónicos en la identidad), SPEC-069 (`liveProvider` abierto), SPEC-070, SPEC-093 CA-3 (se afina: un par por partido, ya no por fila), SPEC-086 CA-1 (precedente de descartar), SPEC-078.

## Fuera de alcance
- El arreglo de explorer (`dedupeExportRows`, PR #10 de `marcadorgal-explorer`, rama `fix/acta-sin-cod-acta`).
- Corregir el final del partido en prod con una Decision `operator`. Se hará aparte, si hace falta.
- Duplicados entre peticiones (dos fechas) del mismo partido: no observados.
- Recuperar los tuits saltados (`not_watched`) y la Alert de RN-03 entre observaciones de una misma fuente.

## Notas para el gate humano
**Decidido en el gate (2026-12-02, Alberto Fojo):** H-1, H-2, H-3, H-4 y H-6 aceptadas tal cual; H-5 cambia (ver abajo).
- **H-1 Elegir una, no descartar ambas** (propuesta aceptada). Descartar, como hace SPEC-086 CA-1, deja a la `rfef` callada en el partido. En Primera, sin API-Football (plan gratuito), es la única fuente: la Decision se congela hasta RN-05 o el cierre forzoso, y se pierden los goles y sus tuits. SPEC-086 descarta porque detrás no hay motor. Aquí RN-01 y RN-03 siguen actuando sobre la observación elegida.
- **H-2 Criterio 3 (cierre antes que directo).** Riesgo residual: si B dijera `FINISHED` con un marcador malo mientras A sigue en directo, ganaría B. La alternativa, proveedor ≠ rfef antes que cierre, haría que un acta atascada en `live` impidiera cerrar con el final oficial de la RFEF, que en Primera sí da el final (Valencia–Osasuna, fixture del 2026-11-29). Recomendado: como está.
- **H-3 Criterios 4–5 en vez de solo «el más reciente».** `lastSeenAt` cambia en cada ciclo: como primer desempate, reintroduce el vaivén. `codActa` es estable entre ticks.
- **H-4 `console.warn` en `src/sources`.** Es el primer log de un adaptador, y también sale al re-parsear un crudo. La alternativa es un `SkippedReason` nuevo (`duplicate_row`) en `src/model`, que toca el contrato y que el tick ya contaría. Recomendado: el warn, como se aceptó.
- **H-5 Fixture construido** (decidido: sin goles). No hay captura del export de esas horas. La fila A va sin `goals`: los CA solo comprueban estado, marcador, minuto, `observedAt` y la fila elegida, así que no se lee prod ni se inventan goles. Los instantes se eligen dentro de la ventana.
- **H-6 Sin ADR.** No cambia el contrato, ni las fronteras, ni dónde vive el estado. Afina el mapeo de ADR-023 §5 y SPEC-093 CA-3, donde queda anotado «afinado por SPEC-112».
