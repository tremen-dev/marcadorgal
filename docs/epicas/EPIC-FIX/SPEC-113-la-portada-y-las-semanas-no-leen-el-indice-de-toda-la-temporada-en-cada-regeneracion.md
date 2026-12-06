---
id: SPEC-113
tipo: spec
epica: EPIC-FIX
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-12-06, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-12-06, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-12-06, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-12-06, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-12-06, por: sdd-verificador}
---
# SPEC-113 — La portada y las semanas no leen el índice de toda la temporada en cada regeneración

## Problema
2026-12-06: Supabase (plan Free, 5 GB/mes de egress) avisa de cuota excedida, con 6,15 GB. «Egress per day» marca 350-500 MB/día, casi todo de Database, desde el 28-nov (150-200 MB/día a mediados de noviembre). Si sigue así, Supabase puede restringir el proyecto, y la única Supabase remota es prod (ADR-036). El aviso dice «Projects will be restricted from 06 Jan, 2027 if your organization remains over quota»; el titular no pasa a Pro, así que el objetivo es bajar de unos 165 MB/día, y los follow-ups (`fetch_types` de postgres.js, explorer) van detrás de esta spec. En `pg_stat_statements`, la consulta que más filas devuelve es `select match_id, competition_id, season, round, kickoff, status from web.xornada where season = $1`: 13.692 llamadas, 25,1 M filas, 1.834 por llamada. Es `reader.index(season)` (`src/board/reader.ts`), que se llama desde `readCurrentXornada`, `readHome` y `readWeekPage` en cada regeneración de `/`, `/es`, `/api/board` y `xornada/[fecha]` (10 s por región). Trae la temporada entera (5 competiciones, 1.834 partidos y 186 jornadas en 2026-27) solo para elegir qué partidos se pintan.

**Por qué una ventana de `kickoff` no basta.** La selección necesita la **mediana de kickoff de cada jornada** de la temporada y nada más del resto de partidos: `currentRound` elige la jornada por esa mediana, `roundWeeks`, `weekXornada`, `seasonWeeks`, `homeWeek` y las flechas la usan para la semana de cada jornada, y `weekPage` la usa para el 404. Con una ventana cambia lo que se pinta: un aplazado de la J10 jugado en abril mueve la mediana de la J10, la flecha › de la última semana antes de Navidad salta a enero, y una semana sin partidos en la ventana daría 404. Para que el resultado sea **idéntico**, la lectura pasa a ser un **resumen por jornada** (186 filas) más las filas de los partidos elegidos.

## Usuarios / roles afectados
Público (`/`, `/es`, `/api/board`, `/xornada/[fecha]`, `/es/xornada/[fecha]`) y titular (cuota de Supabase).

## Criterios de aceptación
- **CA-1 (resumen por jornada)**: `XornadaReader.index(season)` se sustituye por `rounds(season)`, que devuelve `{ competitionId, season, round, medianKickoffMs }[]`, una fila por jornada. Es una sola consulta SELECT agregada sobre `web.xornada` (`group by competition_id, season, round`), con la mediana calculada en SQL con la regla de `median` (media de los dos centrales si son pares) y en milisegundos exactos. `test:db` (`reader.db.test.ts`, como web_reader): con una temporada de fixture que tiene jornadas pares, impares, un aplazado lejano y kickoffs repetidos, `medianKickoffMs` es igual a `median()` de JS sobre las mismas filas, jornada a jornada.
- **CA-2 (filas acotadas)**: la segunda lectura trae solo las filas que se pintan. En la portada: `season = $1` y (jornada elegida por competición, o `status = 'live'`, o kickoff dentro del día civil de Madrid de `now`, con los límites calculados en JS puro). En la semana: las jornadas de esa semana. `test:db`: el conjunto de `match_id` coincide con `currentXornada`/`weekXornada` sobre el índice completo del mismo fixture, y ninguna consulta de `src/board/` lee la temporada fila a fila (`grep` en el ledger).
- **CA-3 (equivalencia pura)**: las funciones puras (`currentRound`, `currentXornada`, `weeks.ts`, `weekPage`) aceptan el resumen por jornada y no necesitan el índice por partido, y siguen sin reloj ni red. Tabla Vitest: el índice real de 2026-27 del repo, más un aplazado de la J10 movido a abril, un `live` de otra jornada, el caso de SPEC-111 y una temporada vacía, con `now` repartidos por la temporada (inicio, 2026-12-02 19:00Z, Navidad, semana mixta de SPEC-092, última jornada y después del final). Para cada `now` y cada semana, el camino nuevo da los mismos ids, `homeWeeks`, `homeWeek`, `homeArrows`, `weekArrows` y la misma decisión de `weekPage` (307/404/page) que el camino actual con el índice completo. Los tests existentes (SPEC-020, 027, 092, 111) siguen en verde, adaptados solo en la firma.
- **CA-4 (contrato y gates)**: `/api/board` y las páginas devuelven el mismo cuerpo, y `Cache-Control`, ETag y `revalidate` no cambian. Las consultas por regeneración siguen siendo dos. web_reader sigue con solo SELECT sobre `web.xornada`: no hay grant nuevo ni migración (H-2). No se tocan `src/decide`, `src/sources`, `src/ingest` ni el motor. `npm run gates`, `npm run e2e` y `xornada.db.spec.ts` en verde. Versión `patch` (ADR-028).
- **CA-5 (campo, pg_stat_statements)**: justo después de desplegar en prod se ejecuta `select pg_stat_statements_reset()` y ≥ 24 h después se lee `pg_stat_statements` (comando y salida al ledger, sin restar lecturas). La consulta antigua no aparece; la de `rounds` da ≤ 200 filas por llamada y la de filas elegidas ≤ 150 por llamada.
- **CA-6 (campo, egress)**: en el panel «Egress per day», la media de Database de los 7 días completos después del despliegue es ≤ 250 MB/día y al menos un 30 % más baja que la de los 7 días anteriores. Captura en el ledger (H-3).

## Entidades y reglas afectadas
Xornada y jornada (`dominio.md`), `XornadaIndexEntry` (deja de leerse en `src/board/`), `PublicMatch` (no cambia). Mantiene SPEC-020 CA-4/CA-5/H-2, SPEC-027, SPEC-092 CA-1/CA-2 y SPEC-111 CA-1/CA-2. ADR-014 §4 (web_reader solo lee `web.xornada`, se cumple), §5 y §6, y ADR-036.

## Fuera de alcance (follow-ups, una spec cada uno si el panel lo pide)
- **Explorer**: `select "id","match_key","cod_acta",…` sobre las tablas rfef, a 742/22/70 filas por llamada. Es el servicio externo, sin sdd.
- **postgres.js**: las consultas de `pg_type` al abrir cada conexión (379 filas por llamada). Valorar `fetch_types: false` o pools más duraderos.
- **`SELECT name FROM pg_timezone_names`**: 1.196 filas por llamada, de origen desconocido. Primero hay que identificar al cliente.
- **Ventana de observations del motor** (`src/ingest/engine.ts` ~l.320): 74.891 llamadas a 66 filas.
- **`boardBetween` del tick** (`src/ingest/db.ts` ~l.249): 364.142 llamadas a 4 filas.
- **Coste de CPU de la vista** (laterales de decisions, goals y observations por fila al agregar): no es egress.

## Notas para el gate humano
**Decidido en el gate (2026-12-06, Alberto Fojo):** H-1 se acepta el resumen por jornada; H-2 sin migración, sin índice y sin ADR; H-3 vale el umbral de CA-6; CA-5 se mide desde `pg_stat_statements_reset()` tras el despliegue.
- **H-1 Resumen por jornada en vez de ventana (recomendado).** La ventana de `kickoff` que pedía el encargo no conserva lo que se pinta (ver Problema). Rechazadas: (a) ventana con margen de ±N semanas y caída a la temporada entera cuando no alcanza, que tiene bordes frágiles (Navidad, aplazados) y dos caminos que probar; (b) cachear el índice con un TTL largo (`"use cache"`), que retrasa los `live` y los cambios de horario hasta ese TTL. El resumen baja de 1.834 a 186 filas (unas 10 veces menos) sin cambiar el resultado.
- **H-2 Sin migración ni índice.** El egress son bytes que salen, no filas que se recorren. Un índice por `kickoff` solo ahorraría CPU, y `matches_competition_round_idx` ya existe. Agregar sobre `web.xornada` es SELECT, así que ADR-014 §4 no cambia. Propuesta: **sin ADR**. Solo cambia la forma interna del lector, no el contrato público.
- **H-3 Objetivo de CA-6.** 5 GB/mes son unos 165 MB/día. Esta spec sola no llega a eso: el resto lo aportan los follow-ups. Hay que confirmar el umbral de 250 MB/día o fijar otro.
