---
id: SPEC-113
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-113 La portada y las semanas no leen el índice de toda la temporada en cada regeneración

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-113-indice-de-temporada-egress`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/board/reader.ts` (`rounds`: `percentile_cont(0.5)` sobre `floor(extract(epoch from kickoff)*1000)`, `group by competition_id, season, round`); `src/board/rounds.ts` (`RoundSummary`, `summarizeRounds`, gemelo JS); `src/calendar/current-round.ts` (`closestRound`, misma regla que `currentRound`) | `src/board/reader.db.test.ts` › «SPEC-113 CA-1 reader.rounds as web_reader» (temporada 2030-31 propia: jornadas de 3, 4 y 2 partidos, aplazado a abril, kickoffs repetidos, uno con `.001`; mediana en `.5` ms) y «SPEC-020 CA-4» (resumen de la jornada `t-comp`); `src/board/rounds.test.ts` › «summarizeRounds» | | ❌ |
| CA-2 | `src/board/reader.ts` (`homeMatches`: `season` y (`(competition_id, round) in unnest(...)` o `status = 'live'` o `kickoff` en `[dayStart, dayEnd)`); `roundMatches`: las jornadas de la semana); `src/board/rounds.ts` (`madridDayBounds`, `inHomeSelection`, `inRounds`); `src/board/current.ts` (`currentXornada` → `HomeSelection`) | `reader.db.test.ts` › «SPEC-113 CA-2» (`homeMatches` en 8 `now` y `roundMatches` en cada semana = ids del camino anterior sobre el índice completo leído como owner); `src/board/rounds.test.ts` › «madridDayBounds» (CET, CEST, los dos cambios de hora; propiedad ⇔ fecha de Madrid, oct-2026 → abr-2027) | | ❌ |
| CA-3 | `src/board/current.ts`, `src/board/weeks.ts`, `src/board/week-route.ts` (`weekPage` → `{ rounds, arrows }`), `src/board/week-read.ts`; oráculo congelado `src/board/fixtures/index-path-2026-12-06.ts`; índice real `src/board/fixtures/indice-2026-27.json` (1.834 partidos, 186 jornadas, copia de `data/calendario/2026-27` en e60412b) | `src/board/rounds-equivalence.test.ts` (145 casos: 6 escenarios × 12 `now` × 56 sábados × gl/es); adaptados en la firma: `current.test.ts`, `weeks*.test.ts`, `week-route.test.ts`, `week-read.test.ts`, `src/lib/xornada-board*.test.ts` vía `src/board/fixtures/index-helpers.ts` | | ❌ |
| CA-4 | Sin migración ni grant; sin cambios en `src/decide`, `src/sources`, `src/ingest`, motor; `src/lib/xornada-board.ts` (solo el tipo); `e2e/*.db.spec.ts` adaptados en la firma; `package.json` 0.16.4 → 0.16.5 | `npm run gates` por partes (typecheck, lint en worktree LF, `vitest run` 199/199, `next build`); `npm run e2e` 505 ok; `e2e/xornada.db.spec.ts` 7 ok (CA-6/CA-7: mismo cuerpo, `Cache-Control`, ETag y 304 de `/api/board`); `tools/e2e-db-seed.mjs` adaptado | | ❌ |
| CA-5 | — (campo) | Pendiente de campo: procedimiento en el handoff | | ❌ |
| CA-6 | — (campo) | Pendiente de campo: procedimiento en el handoff | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-113/. Informe HTML opcional: _qa/SPEC-113/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-113-1, F-SPEC-113-2… con destino (spec futura o EPIC-MEJORA). -->
- F-SPEC-113-1 (entorno, no de esta spec): en Windows, `test:db` da 27 fallos en `src/ingest/*.db.test.ts` (engine, replay-jornada, recuperacion-rfef, reconciliacion*, live-observed-only) que salen idénticos con el código de `e60412b` (`git checkout e60412b -- src e2e`, misma base local): 27 failed / 69 passed en `src/ingest`. `src/ingest` no importa nada de lo tocado. Destino: SPEC-047 / entorno.
- F-SPEC-113-2 (entorno): en Windows `playwright.db.config.ts` lanza `supabase status` sin shell, la clave anon local queda vacía y `xornada-realtime.db.spec.ts` sale en «polling» (7 fallos «Expected realtime, Received polling»); el `globalTeardown` (`supabase db reset --local`) falla igual. Los otros 5 specs `.db` adaptados: 45 ok. Destino: SPEC-047.
- F-SPEC-113-3: `fixtures/indice-2026-27.json` es una copia congelada (SPEC-078) del calendario en e60412b; no hay que resincronizarla, la tabla de CA-3 compara dos caminos sobre la misma entrada.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
CA-1..CA-4 implementados en `ft/SPEC-113-indice-de-temporada-egress` (sin push). Spec en `en-revision`. Versión 0.16.5. CA-5 y CA-6 son de campo, tras desplegar.
- Diseño: `XornadaReader` = `rounds(season)` (186 filas en 2026-27) + `homeMatches(selection)` o `roundMatches(season, rounds)`; siguen siendo dos consultas por regeneración. Selección pura en `current.ts`/`weeks.ts`/`week-route.ts` sobre `RoundSummary`; gemelos JS de los WHERE en `rounds.ts` (`inHomeSelection`, `inRounds`).
- Evidencia (Windows, 2026-12-06): `npx tsc --noEmit` → 0 errores. `biome check .` en worktree LF de HEAD → «Checked 536 files… No fixes applied». `npx vitest run` → 199 ficheros, 5237 passed, 3 skipped. `npm run build` → OK. `npm run e2e` → 505 passed, 1 skipped. `npx vitest run src/board/rounds-equivalence.test.ts` → 145 passed (RED antes de `rounds.ts`: fallo de import). `test:db` (`npx supabase start` local, `DATABASE_URL=…127.0.0.1:54322…`): `reader.db.test.ts` 4/4 (SPEC-020 CA-4, SPEC-113 CA-1, CA-2 ×2). `npx playwright test --config playwright.db.config.ts e2e/xornada.db.spec.ts` (tras `supabase db reset --local`) → 7 passed, 1 skipped; exit 1 solo por el teardown (F-SPEC-113-2).
- Grep CA-2: `grep -rn "from web.xornada" src/board --include=*.ts | grep -v .test.ts` → `reader.ts:43` (rounds, `group by`), `:56` (homeMatches), `:71` (roundMatches). `grep -rn "\.index(" src` fuera de tests y fixtures → nada.
- CA-4 fronteras: `git diff e60412b --stat -- src/decide src/sources src/ingest supabase` → vacío.
- **CA-5 (campo)**: justo tras el despliegue en prod, en el SQL editor de Supabase: `select pg_stat_statements_reset();`. ≥ 24 h después: `select calls, rows, rows/calls as por_llamada, left(query, 160) from pg_stat_statements where query ilike '%web.xornada%' order by rows desc;`. Debe faltar `select match_id, competition_id, season, round, kickoff, status from web.xornada where season = $1`; la de `percentile_cont` ≤ 200 filas/llamada; las de `homeMatches`/`roundMatches` (`unnest`) ≤ 150. Comando y salida íntegros al ledger.
- **CA-6 (campo)**: panel Usage → «Egress per day», Database: media de los 7 días completos tras el despliegue ≤ 250 MB/día y ≥ 30 % por debajo de los 7 días anteriores (≈ 350-500 MB/día). Captura en `_qa/SPEC-113/`.
