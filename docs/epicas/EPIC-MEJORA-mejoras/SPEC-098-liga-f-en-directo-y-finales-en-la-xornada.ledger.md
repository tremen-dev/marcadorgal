---
id: SPEC-098
tipo: ledger
epica: EPIC-MEJORA
---
# Ledger — SPEC-098 Liga F en directo y finales en la xornada

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-098-liga-f-en-directo`. Explorer: rama `feat/liga-f-scores` (commits `18529ab` y `53b140f`), [PR #6](https://github.com/tremen-dev/marcadorgal-explorer/pull/6) sin fusionar: fusionarlo despliega en producción.

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
Explorer: `X:` = repo `marcadorgal-explorer` y `XT` = `X:test/scores-feed.test.ts`. marcador.gal: `T98` = `src/lib/explorer-xornada.spec098.test.ts`.

| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| E-1 | `X:src/api/server.ts` (`/api/export/scores`), `X:src/scores/score-feed.ts` (`buildScoresFeedBody`, `mergeReadings`), `X:src/scores/types.ts` | XT «E-1 …» (3 casos: 401/400/200 vacío; 8 filas J12 con `externalId` y `round` 12, sin claves de la fuente; lectura sin partido no servida y contada) | XT 37/37 en `53b140f`; `buildApiServer`+`inject` contra Postgres 16 desechable (`PgScoreStore`): 3+4+1 filas J12 idénticas a `InMemoryScoreStore`; BD caída → 503 | ✅ |
| E-2 | `X:src/scores/types.ts` (`ScoreSource.readDay`), `X:src/scores/marca-score-source.ts` (`MarcaScoreSource`), `X:src/scores/pg-score-store.ts` | XT «E-2 …» (fuente falsa sin tocar el export; la petición nunca llama a la fuente) | XT E-2 leído y en verde; el feed con `PgScoreStore` sirve solo lo guardado | ✅ |
| E-3 | `X:src/scores/marca-score-source.ts` (`saveRaw` antes de interpretar, `marcaScoreStatus`, `interpretMarcaEvent`); crudo en `explorer.score_raw_readings` (`X:src/db/index.ts`) | XT «E-3 …» (J12: 8 FINISHED Badalona 2-1 Depor … Espanyol 2-0 Valencia, con goles; crudo idéntico; sin crudo guardado no se interpreta; 204 = 0 eventos; mapeo 0/100/6/7/31/aplazado/suspendido/otro, 10 casos; estado desconocido descartado y contado). Fixtures `X:test/fixtures/scores/` | XT E-3 en verde; en Postgres, el crudo de 22-nov guardado byte a byte igual al de MARCA; 204 y fallo de red guardados con `status_code`/`error` | ✅ |
| E-4 | `X:src/scores/score-feed.ts` (`mergeReadings`, `ScorePoller.tick`) | XT «E-4 …» (red, timeout, 500, 403, no JSON y `status≠success` no mueven filas ni `lastSeenAt`; 204 y `data: []` no borran; FINISHED no vuelve a LIVE ni a SCHEDULED) | XT E-4 en verde; mutación propia (guarda de FINISHED desactivada) → falla «una fila FINISHED no vuelve a LIVE ni a SCHEDULED»; restaurado | ✅ |
| E-5 | `X:src/scores/score-feed.ts` (`datesDue`, `ScorePoller`), `X:src/scores/pg-score-store.ts` (`claimRead` atómico), `X:src/api/server.ts` (cron), `X:api/index.ts` | XT «E-5 …» (el cron llama al lector; reloj falso de 07:00Z a 15:00Z: K−240 (la del día), luego de K−10 a K+140 cada 2 min con terminal en K+110; tope K+180; una por día de Madrid; sin hora confirmada no hay ventana) | XT E-5 en verde; `claimRead` en Postgres: 60 s/119 s no, 120 s sí, 8 concurrentes → exactamente 1 (fila existente y nueva); cron `* * * * *` en `vercel.json` | ✅ |
| E-6 | `X:src/scores/marca-score-source.ts` (`marcaScoreGoals`), `X:src/scores/score-feed.ts` (`buildScoresFeedBody`), `X:src/config/runtime-config.ts` (`scoresFeedMinuteEnabled`, `scoresFeedGoalsEnabled`, encendidos) | XT «E-6 …» (goles solo si suman; minuto solo en directo; sin minuto, sin clave; `PATCH /api/config` quita minuto, añadido, descanso y goles sin tocar marcador ni estado) | XT E-6 en verde; en Postgres, `PATCH`→`update({scoresFeedMinuteEnabled:false})` persiste y `init()` lo relee con goles intacto; columnas `DEFAULT true` | ✅ |
| CA-1 | `src/lib/explorer-client.ts` (`getScores`, `ScoresResponse`), `src/lib/explorer-xornada.ts` (`WomenExplorer.scores`, `clientExplorer`), `src/lib/xornada-board.ts` (`oncePerDay`, `renderExplorer`); fixtures `src/lib/fixtures/scores-liga-f-2026-11-2{1,2,3}.json` | T98 «CA-1 client» (4 casos, incluido el plazo único); `src/lib/xornada-board.test.ts` «the explorer of the render asks every request with …» (con `getScores`) | T98 CA-1 en verde; fixtures regenerados con `npx tsx src/scripts/scores-fixtures.ts` (explorer `53b140f`): idénticos salvo `exportedAt` | ✅ |
| CA-2 | `src/lib/explorer-xornada.ts` (`SCORE_FEED_COMPETITIONS`, `feedDates`/`feedByDate`) | T98 «CA-2 …» (J12 a 2026-11-22T20:00Z: 7 finished y Espanyol–Valencia scheduled; una fila Liga F del export, ignorada; G1 contra el export, nunca el feed) | T98 CA-2 en verde; leído: `source = feedByDate` solo para `liga-f`; sonda: fila G1 en el feed ignorada, fila Liga F de otra competición no empareja | ✅ |
| CA-3 | `src/lib/explorer-xornada.ts` (`viewOf` sin cambios sobre filas del feed) | T98 «CA-3 live» (con minuto, en descanso, sin minuto y ventana 130/140) | T98 CA-3 en verde | ✅ |
| CA-4 | `src/lib/explorer-xornada.ts` (`viewOf`) | T98 «CA-4 …» (FINISHED/POSTPONED/SUSPENDED a K+200; sin fila o SCHEDULED: scheduled a K+9, fuera a K+11) | T98 CA-4 en verde | ✅ |
| CA-5 | `src/lib/explorer-xornada.ts` (`unreadFeedView`, `console.error` con la fecha) | T98 «CA-5 …» (rechaza / sin `matches`: scheduled a K−60; scheduled `sen_sinal` a K+200 y a 23:59 de Madrid; fuera a las 00:00; G1 finished) | T98 CA-5 en verde; mutación propia (`if (unread) continue`) → fallan los 2 casos de CA-5; restaurado | ✅ |
| CA-6 | `src/lib/explorer-xornada.ts` (`FEED_STALE_MS`, `stale`) | T98 «CA-6 freshness» (6 min: `sen_sinal` y `rowAge` 6 sin minuto; 5:59: confirmado; finished nunca) | T98 CA-6 en verde; mutación propia (sin `stale`) → falla el caso de 6 min; restaurado | ✅ |
| CA-7 | `src/lib/explorer-xornada.ts` (`sanitizeGoals` sobre `goals` del feed) | T98 «CA-7 …» (Barcelona 6-0 Athletic, del fixture real: 6 cuadrados y la propia puerta de Gurtubay en `home`; `Goleador Local` fuera; sin goles, barras) | T98 CA-7 en verde (fixture real Barcelona 6-0, `squareGoals`) | ✅ |
| CA-8 | Ayudantes de test con `scores`: `src/lib/explorer-xornada{,.spec086,.spec088,.spec091,.spec097}.test.ts`, `src/lib/xornada-board.test.ts`. Texto afinado: SPEC-086 CA-1 («never live nor finished»). SPEC-086 CA-7 pasa sin cambios. `package.json` 0.14.0 | Worktree LF `D:/src/tremen-dev/wt-spec098` @ `536bec2`: `npm run typecheck` sin errores; `npm run lint` «Checked 513 files … No fixes applied.»; `npm test` «Test Files 188 passed (188) · Tests 4924 passed \| 3 skipped (4927)». Árbol principal @ `536bec2`: `npm run build` «✓ Compiled successfully … ✓ Generating static pages (9/9)» | Worktree LF `wt-ver098` @ `571bd90`: typecheck sin errores; lint «Checked 513 files … No fixes applied.»; test «188 passed · 4924 passed \| 3 skipped». Árbol principal: build «✓ Compiled successfully … (9/9)»; `playwright test` «483 passed, 1 skipped (3.3m)». Explorer: «31 passed · 343 passed», `tsc` 0 | ✅ |
| CA-9 | — (campo, J13: 8–9 dic) | pendiente | campo (J13, 8–9 dic): pendiente por diseño | ⚠️ |

### Evidencia de explorer (E-n)
- `npx vitest run test/scores-feed.test.ts` (en `18529ab`): «Tests 37 passed (37)».
- `npx vitest run` (suite completa, en `18529ab`): «Test Files 31 passed (31) · Tests 343 passed (343)». Base `origin/main` `322adb7`: 30 ficheros y 306 tests verdes.
- `npx tsc --noEmit -p .`: sin errores. `api/index.ts`, que queda fuera de `include`: `npx tsc --noEmit --skipLibCheck --module NodeNext --moduleResolution NodeNext --target ES2022 --strict --esModuleInterop api/index.ts`, sin errores.
- Mutación de control: con `SCORE_READ_GAP_MS` a 1 min y la anti-regresión de FINISHED desactivada, fallan 3 casos de E-4/E-5. Restaurado.
- Fixtures de CA-1: `npx tsx src/scripts/scores-fixtures.ts <dir>` (explorer `53b140f`, 2026-11-29). Lanza `buildApiServer` + `inject`, sin red, con el crudo de MARCA de `_qa/SPEC-098/`. Salida: «2026-11-21 200 3 filas · 2026-11-22 200 4 filas · 2026-11-23 200 1 filas, 0 sin emparejar». Volver a ejecutarlo da `matches` idénticas. `lastSeenAt` es el `timestamp` de la respuesta cruda de MARCA (2026-11-29T10:55Z).

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN con salvedades — 2026-11-29 (sdd-verificador; marcador.gal `571bd90`, explorer `53b140f`).** E-1..E-6 y CA-1..CA-8 ✅ con evidencia propia. CA-9 ⚠️ de campo por diseño (J13, 8–9 dic). `PgScoreStore` y `ensureDatabaseSchema` probados contra Postgres 16 desechable (Docker, `localhost:55432`, ya parado; nunca producción): esquema idempotente (x2), 3 tablas y 2 columnas `DEFAULT true`, `claimRead` atómico, `terminal_at` con COALESCE, crudo deduplicado por `body_ref_id`, extremo a extremo igual a `InMemoryScoreStore`. La spec queda en `en-revision` (no se transiciona a `hecho`) hasta CA-9, como SPEC-096/097. El PR #6 de explorer sigue sin fusionar.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-098/. Informe HTML opcional: _qa/SPEC-098/informe.html -->
n-a: sin cambios en `src/components` ni en la UI; el cambio es de selección de datos (`src/lib/explorer-xornada.ts`). La evidencia visual de Liga F en directo es la de CA-9 (campo).

## Salvedades / follow-ups
- **F-SPEC-098-1** (explorer, antes de fusionar el PR #6): `PgScoreStore` y el DDL nuevo (`score_rows`, `score_raw_readings`, `score_read_state` y dos columnas en `system_config`) no se han probado contra un Postgres real. No había Docker y la única base remota es producción.
- **F-SPEC-098-2** (EPIC-MEJORA): un Liga F sin hora confirmada (`timeConfirmed:false`) no abre ventana en la cadencia de explorer. Solo recibe la lectura diaria, así que no se vería en directo.
- **F-SPEC-098-3** (CA-9): la separación entre lecturas es estricta (≥ 120 s). Con el desfase del cron de Vercel, la cadencia real será de 2 o 3 min.
- **F-SPEC-098-4** (CA-9): interpretación de E-6. El interruptor de minuto quita también el descanso (`halfTime`) y el añadido, porque CA-9 habla de «minuto o descanso». Si el titular quiere uno aparte para el descanso, es una spec nueva.
- **F-SPEC-098-5** (explorer): las lecturas sin emparejar, descartadas y regresivas se cuentan en el log del runtime y en la respuesta de `/api/cron/tick` (`scores`). No se persisten.
- **F-SPEC-098-6** (explorer): el lector usa `calendarExportService.getCalendar('liga-f')`, con caché de 1 h por instancia. En frío, recorre la API de eventos de MARCA (como ya hace el export de calendario). Sin calendario, esa vuelta no lee.
- **F-SPEC-098-1, verificador**: probado en Postgres 16 desechable (ver veredicto). Queda sin probar contra la base de producción, que no se toca.
- **F-SPEC-098-7** (marcador.gal, preexistente): una entrada `null` en `matches` del feed (o del export) lanza dentro de `womenMatches` y se pierde todo el femenino de esa petición, G1 incluido (sonda del verificador). No pinta ningún estado (D-9 se cumple), pero contradice el espíritu de SPEC-086 CA-5 («una fila mala se descarta sola»). Destino: EPIC-MEJORA.
- **F-SPEC-098-8** (marcador.gal): una fila Liga F mala del feed (estado desconocido, `FINISHED` sin marcador, marcador en texto) hace desaparecer el partido, no lo marca `sen_sinal`. Conservador; fuera de CA.
- **F-SPEC-098-9** (explorer): «interrumpido» se lee como `SUSPENDED` (igual que el masculino con MARCA) y abre `terminal_at`; si el partido se reanuda, la ventana se cierra a terminal+30. Anotar en CA-9 si ocurre.
- **Nota del verificador**: `playwright test` regenera `_qa/SPEC-082/*.png` (ya modificados y ajenos a esta spec); siguen como cambios sin commitear.

## Cómo retomar (handoff)
- **Hecho**: E-1..E-6 en explorer (`feat/liga-f-scores`, PR #6, sin fusionar ni desplegar). CA-1..CA-8 en marcador.gal (`536bec2` y este ledger). Typecheck, lint y test verdes en el worktree LF.
- **Falta**: la verificación (sdd-verificador) y el veredicto. En explorer, revisar F-SPEC-098-1 y fusionar el PR #6, que despliega (lo decide el titular). Después, CA-9 en campo (J13, 8–9 dic): guardar el crudo (`explorer.score_raw_readings`) y el feed. Si el minuto o el descanso no cuadran, `PATCH /api/config {"scoresFeedMinuteEnabled": false}`.
- **Sin explorer desplegado**, `scores(D)` responde 404, que cuenta como fallo del feed (CA-5): Liga F sale `scheduled` y, pasado K+10, `sen_sinal` hasta el final del día. Hoy, en cambio, desaparece a K+10. Conviene desplegar explorer antes o a la vez que marcador.gal.
