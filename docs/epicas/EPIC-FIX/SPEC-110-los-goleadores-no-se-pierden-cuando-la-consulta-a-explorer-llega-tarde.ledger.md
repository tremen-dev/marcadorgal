---
id: SPEC-110
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-110 Los goleadores no se pierden cuando la consulta a explorer llega tarde

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-110-goleadores-explorer-tarde` (marcador.gal). Explorer (E-1): rama y PR en `marcadorgal-explorer`, por anotar.
- Gate humano (titular, 2026-12-02): H-1 umbral de CA-6 < 1 %, aceptado. H-2 `EXPLORER_LAST_GOOD_DATES` = 8 y `EXPLORER_LATE_FILL_MS` = 8000, aceptados. H-3 persistir los goleadores al ingerir, para más adelante, con su propio ADR y spec; aquí va la opción de la spec (última buena en memoria + relleno tardío + CA-5). H-4 sin ADR, aceptado.

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/lib/explorer-enrichment.ts` (`enrichMatchesWithGoals`: `console.warn` por fecha con `motivo`, `ms`, `respaldo`); `src/lib/deadline.ts` (`DeadlineError`) | `src/lib/explorer-enrichment.spec110.test.ts` «CA-1» (8 casos: timeout/ninguno, error red/HTTP/cuerpo inválido, timeout y error con ultima-buena, acaba bien sin línea, una línea por fecha fallida) | | ❌ |
| CA-2 | `src/lib/explorer-enrichment.ts` (`LastGoodDays`, `EXPLORER_LAST_GOOD_DATES` = 8); `src/lib/xornada-board.ts` (`renderLastGood`, dep `lastGood`); `src/app/xornada-home.tsx`, `src/app/api/board/route.ts`. Fixture `src/lib/fixtures/export-2026-11-30-2026-11-30T2156Z.json` + `src/lib/fixtures/README.md` (ver F-SPEC-110-1) | `src/lib/explorer-enrichment.spec110.test.ts` «CA-2» (5 casos: el fixture trae los 4 goles; buena y luego timeout → Isfan 22'/67', Marin 75', Olmedo 89', `squareGoals` sin `unknown`; sin buena previa → 4 `unknown`; reemplazo y fallos no guardados; LRU de 8) | | ❌ |
| CA-3 | `src/lib/explorer-enrichment.ts` (`EXPLORER_LATE_FILL_MS` = 8000, `lateFill`, opción `after`); `src/lib/xornada-board.ts` (`renderExplorer().dayMatches` aborta a 8000; deps `after`); `after` de `next/server` en `src/app/xornada-home.tsx` y `src/app/api/board/route.ts` | `src/lib/xornada-board.spec110.test.ts` «CA-3» (respuesta a 2,5 s: resuelve en ≤ 2,2 s sin goles, la espera va a `after`, línea `tardia=ok ms=2500`, segunda lectura caída con goles; > 8000 no se guarda; un error no va a `after`; el cliente del render aborta el día a 8000; `/`, `/es` y `/api/board` pasan `renderLastGood` y `after`). `src/lib/xornada-board.test.ts` SPEC-085 CA-3 ajustado (F-SPEC-110-3) | | ❌ |
| CA-4 | Sin código propio: la última buena vive solo en `enrichMatchesWithGoals`; las femeninas siguen en `fetchWomenXornadaMatches` y `oncePerDay` | `src/lib/xornada-board.spec110.test.ts` «CA-4» (explorer caído tras lectura buena: hombres con goles, sin femeninas; una petición por fecha y lectura si responde, falla o llega tarde; fila con goles de `match_goals` no consulta explorer) | | ❌ |
| CA-5 | `src/xornada/live.ts` (`applyBoard` → `keepPaintedGoals`) | `src/xornada/live.test.ts` «SPEC-110 CA-5» (6 casos: sin goals o lista vacía y mismo marcador conserva; marcador mayor conserva; fila con goles manda; marcador baja manda; sin marcador manda) | | ❌ |
| E-1 | | | | ❌ |
| CA-6 | Pendiente: evidencia de campo en la primera jornada completa (viernes a lunes) tras desplegar E-1 y esta spec | — (medición en prod, no Vitest) | | ❌ |
| CA-7 | `package.json`/`package-lock.json` 0.16.1 → 0.16.2 (`npm version patch --no-git-tag-version`, d44dbd5). Sin cambios en `src/sources`, `src/decide`, `src/ingest` | Gates: ver «Cómo retomar» | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-110/. Informe HTML opcional: _qa/SPEC-110/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-110-1, F-SPEC-110-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-110-1 (CA-2, fixture).** No existe ningún crudo del bucket `raw` posterior a 2026-11-30T22:27:49Z con `?date=2026-11-30`: `rfef/2026-11-30/` acaba en `21-56-06.411Z` y no hay `rfef/2026-12-01/` (listado de Storage, GET de solo lectura, 2026-12-02). El fixture es ese último crudo, tal cual (sha256 `54179a68…75e08399`). Sus 4 goles coinciden campo a campo con las 4 filas de `explorer.match_goals` `acta:70695079` (`created_at` 22:27:49.641Z; `SELECT` en transacción `read only` sobre prod). La fila trae `codActa: null`; el emparejamiento no lo usa. Destino: aceptar o pedir otro crudo al verificador.
- **F-SPEC-110-2 (alcance).** `/xornada/[fecha]` (`src/app/xornada-week.tsx`) no recibe `lastGood` ni `after`: escribe la línea de CA-1 (`respaldo=ninguno`) pero no tiene red. La spec nombra portada, `/es` y `/api/board`. Destino: EPIC-MEJORA si se quiere.
- **F-SPEC-110-3 (test de SPEC-085 CA-3).** `src/lib/xornada-board.test.ts` esperaba que `renderExplorer().dayMatches` abortase a `EXPLORER_ENRICHMENT_TIMEOUT_MS`. CA-3 lo cambia a `EXPLORER_LATE_FILL_MS`; el calendario y el feed siguen a 2000. El plazo del render no cambia (los tests de SPEC-085 CA-3 siguen verdes).
- **F-SPEC-110-4 (nivel de log).** La línea `tardia=ok` va por `console.info`, no por `console.warn`, para que CA-1 siga siendo «exactamente una línea `console.warn` por fecha». Un fallo tardío no deja línea (CA-1 ya dejó la suya).
- **F-SPEC-110-5 (femenino).** El export del día es la misma petición para hombres y mujeres (`oncePerDay`); su socket vive ahora hasta 8 s. Las mujeres siguen cortando en su propio plazo (`fetchWomenXornadaMatches`) y nunca usan la última buena.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho (marcador.gal, rama `ft/SPEC-110-goleadores-explorer-tarde`, 2026-12-02): CA-1..CA-5 con sus tests; versión 0.16.2 (CA-7). Commits `dcbdde9` (CA-1), `b9cfbb8` (CA-2), `68929c7` (CA-3), `b561aba` (CA-4), `82f32c0` (CA-5), `d44dbd5` (versión), `7cfeb7c` (lint). Sin push ni PR.
- Gates (Windows; typecheck/lint/test en worktree LF de `7cfeb7c`/`d44dbd5`, build y e2e en el árbol principal):

| Gate | Comando | Salida |
|---|---|---|
| typecheck | `npx tsc --noEmit` | rc 0, sin errores |
| lint | `npx biome check .` | `Checked 525 files`, sin errores |
| test | `npx vitest run` | `194 passed` ficheros; `5006 passed, 3 skipped` |
| build | `npm run build` | compila; `/` y `/es` siguen `ƒ` (dinámicas) |
| e2e | `npx playwright test` (Chromium local) | `494 passed, 1 skipped` (7.1 min) |
| fronteras | `git diff --stat 79836f2 HEAD -- src/sources src/decide src/ingest` | vacío |

- Falta: E-1 (repo `marcadorgal-explorer`, otro agente; anotar PR y commit aquí). CA-6, evidencia de campo posterior: primera jornada completa (viernes a lunes) tras desplegar E-1 y esta spec; `vercel logs` de explorer (`[export] matches … ms= frio=`) y de marcadorgal (`[explorer-enrichment] … motivo=timeout`, reparto por `respaldo`; `tardia=ok`).
- Para el verificador: F-SPEC-110-1 (fixture anterior a 22:27:49Z porque no hay otro) y F-SPEC-110-3 (test de SPEC-085 ajustado).
