---
id: SPEC-111
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-111 Los partidos de otra jornada que se juegan hoy salen en la portada bajo su propia jornada

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-111-otra-jornada-hoy`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/board/current.ts` (`currentXornada`: + kickoff de hoy, fecha civil Madrid); fixture `src/board/fixtures/primera-2026-12-02.ts` | `src/board/current.test.ts` «SPEC-111 CA-1 …» (17:00/19:00/22:30Z, 23:30Z, postponed/suspended, mañana, bordes 01T23:30Z/02T23:30Z, pureza) + casos SPEC-020 CA-5 en verde | Worktree LF: `vitest run` 196/196 ficheros, 5036 ok; los 9 casos «SPEC-111 CA-1» y los 9 de SPEC-020 CA-5 en verde. Fixture cotejado con `data/calendario/2026-27/primera-division.json` (J14, J15, J23 idénticas). Mutaciones: sin la regla de hoy → 6 casos CA-1 + `readHome` CA-8 en rojo; fecha UTC en vez de Madrid → 3 casos (23:30Z y bordes) en rojo. `e2e:db` el 2026-12-02 real: portada con J15 + RSO–RMA + BAR–ATM (`verif-real-*`) | ✅ |
| CA-2 | `src/board/current.ts` (regla `live` de SPEC-020 H-2, sin cambios) | `src/board/current.test.ts` «SPEC-111 CA-2 …» (sigue `live`, sale `finished`) | Los 2 casos «SPEC-111 CA-2» en verde; la regla `live` no cambia (el diff de `current.ts` solo añade `madridDay(e.kickoff) === today`) | ✅ |
| CA-3 | `src/xornada/view.ts` (`XornadaBlock`, `blocks`, `blocksOf`) | `src/xornada/view.test.ts` «SPEC-111 CA-3 …» ([15,23], [15,10,23], una ronda) | 3 casos «SPEC-111 CA-3» en verde; mutación (bloques por número sin el principal primero) → el caso [15,10,23] en rojo | ✅ |
| CA-4 | `src/components/xornada/CompetitionSection.tsx` (`round-block-head` h3 + `data-round-block`), `Xornada.module.css` (`.roundBlockHead`) | `src/components/xornada/round-blocks.test.ts` (gl/es, orden, sin color ni «adelantado», un bloque = DOM de hoy); `e2e/xornada-bloques.spec.ts` CA-4/CA-7 | `round-blocks.test.ts` 4/4; `xornada-bloques.spec.ts` CA-4 gl/es a 1440 y 360 en verde; caso real sobre Supabase local: `competition-round` «xornada 15»/«jornada 15», un `round-block-head` «xornada 23»/«jornada 23» con RSO–RMA y BAR–ATM y 10 filas antes. CSS con tokens (`--bg-subtle`, `--line`, `--fg-dim`, `--mono`), longhands, sin hex; sin claves i18n nuevas. Repintado: `XornadaLive` → `buildXornada` → `CompetitionSection`, y `REPAINT_EVENT` reaplica filtros | ✅ |
| CA-5 | `src/xornada/filter.ts` (`roundBlockShown`), `src/components/xornada/XornadaFilters.tsx` | `src/xornada/filter.test.ts` «SPEC-111 CA-5»; `e2e/xornada-bloques.spec.ts` (día, estado, ligas, y vuelta) | `filter.test.ts` 7 casos en verde; e2e día/estado/ligas gl/es en verde; caso real: `#d=2026-12-05` oculta la cabecera y `#d=2026-12-02` la devuelve | ✅ |
| CA-6 | sin cambios en `src/board/weeks.ts` (la regla de hoy no toca `chosenRounds`) | `src/board/weeks-other-round.test.ts` (homeWeeks/homeWeek/homeArrows = febrero; weekXornada 2027-02-06) | 3 casos «SPEC-111 CA-6» en verde (homeWeeks `["2026-12-05"]`, homeWeek y homeArrows gl/es iguales a febrero; semana 2027-02-06 con los 10 de la J23) | ✅ |
| CA-7 | `src/xornada/demo.ts` (+ Barcelona–Atlético J12, sáb 3); `e2e/xornada-lectura.spec.ts` ajustado (lista por jornada, h3 solo de bloque) | `e2e/xornada-bloques.spec.ts` (gl/es); `npm run e2e`: 490 ok + 16 de xornada-lectura que fallaban por el h3, corregidos y re-corridos (39/39 lectura+bloques); capturas `_qa/SPEC-111/bloques-*.png`. `xornada.db.spec.ts` no corrido (F-SPEC-111-1) | `npm run e2e` (árbol principal, con build): 505 ok, 1 skip, exit 0; `xornada-bloques` 11/11. `npm run e2e:db` (Supabase local, `db reset` previo): `xornada.db.spec.ts` 7 ok + 1 skip (capturas); F-SPEC-111-1 cerrado. Fallos ajenos: realtime ×7 + teardown (F-SPEC-072-4) y `xornada-nav.db` CA-4 con JS ×2, que fallan igual en `main` 4c63d83 (F-SPEC-111-4) | ✅ |
| CA-8 | sin cambios de forma en `src/board/http.ts`/`/api/board`; `package.json` 0.16.3 | `src/board/http.test.ts` «SPEC-111 CA-8», `src/board/week-read.test.ts` «SPEC-111 CA-8»; `git diff main --stat -- src/decide src/sources src/ingest` vacío; typecheck 0, test 196/196 ficheros (5036 ok), build ok; lint: 99 errores de CRLF del árbol, de los ficheros tocados solo `package.json` en la copia CRLF (blob commiteado formateado, `biome format` por stdin idéntico) | Worktree LF: `tsc` exit 0, `biome check .` exit 0 (529 ficheros), vitest 5036 ok; build ok dentro de `npm run e2e`. `git diff main...HEAD -- src/decide src/sources src/ingest src/board/http.ts src/app` vacío; `http.test.ts` CA-8 en verde; `xornada.db` CA-7 (/api/board: selección, caché, ETag, 304) en verde. Versión 0.16.2 → 0.16.3 (patch) en `package.json` y `package-lock.json` | ✅ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN — 2026-12-02, sdd-verificador.** CA-1..CA-8 ✅. Gates en worktree LF (typecheck, lint, 5036 tests) y `npm run e2e` (505 ok, con build) en verde; `xornada.db.spec.ts` en verde sobre la Supabase local el mismo día del caso real, con la portada mostrando la J15 y el bloque «xornada 23». Los tests tienen dientes: tres mutaciones (sin la regla de hoy, fecha UTC, orden de bloques) los ponen en rojo. Los únicos fallos de `e2e:db` (realtime, teardown y `xornada-nav.db` CA-4 con JS) son F-SPEC-072-4 o se reproducen en `main` (F-SPEC-111-4).

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-111/. Informe HTML opcional: _qa/SPEC-111/informe.html -->
| CA | Captura (`_qa/SPEC-111/`) | Qué se ve |
|---|---|---|
| CA-4, CA-7 | `bloques-gl-1440.png`, `bloques-es-1440.png` | Demo: Primera «xornada 8» en el summary; «xornada 12» / «jornada 12» sobre Barcelona–Atlético |
| CA-4 | `bloques-gl-360.png`, `bloques-es-360.png` | Demo en móvil: la cabecera del bloque visible (ver F-SPEC-111-2) |
| CA-5, CA-7 | `bloques-gl-dia-sen-partido.png`, `bloques-es-dia-sen-partido.png` | `#d=2026-10-04`: tarjeta de Primera sin la cabecera |
| CA-1, CA-4 | `verif-real-gl-1440.png`, `verif-real-es-1440.png` | Verificador, portada real del 2026-12-02 sobre Supabase local: Primera «xornada 15» (10 filas) + «xornada 23» con RSO–RMA y BAR–ATM (MÉR 2 DEC); título «11 out – 7 dec» |
| CA-4 | `verif-real-gl-360.png`, `verif-real-es-360.png` | Lo mismo a 360 px |
| CA-5 | `verif-real-gl-dia-5.png`, `verif-real-es-dia-5.png` | `#d=2026-12-05`: Primera sin la cabecera de la J23 |

## Salvedades / follow-ups
<!-- IDs F-SPEC-111-1, F-SPEC-111-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-111-1** `npm run e2e:db` (`xornada.db.spec.ts`) no corrido en esta sesión: necesita la Supabase local en Docker. Calcula lo esperado con `currentXornada`, así que no debería cambiar; queda para el verificador. Destino: esta spec. **Cerrado por el verificador (2026-12-02):** `xornada.db.spec.ts` 7 ok + 1 skip.
- **F-SPEC-111-2** En móvil la jornada del `summary` (`.round`) no se ve (solo escritorio, SPEC-023 CA-5), pero `round-block-head` sí: en 360 px se lee «xornada 12» sin «xornada 8» encima (captura `bloques-*-360.png`). La spec no pide ocultarla en móvil. Destino: EPIC-MEJORA / diseño (D-8).
- **F-SPEC-111-3** `npm run e2e` con `QA_CAPTURE_DIR` hace que otras suites escriban sus capturas en la misma carpeta y sobrescribe `_qa/SPEC-082` y `_qa/SPEC-109`; se restauraron y se dejaron solo las `bloques-*`. Destino: EPIC-MEJORA (herramientas de QA). El verificador lo vio también sin `QA_CAPTURE_DIR`: `npm run e2e` reescribe `_qa/SPEC-082` y `_qa/SPEC-109` (restaurados con `git checkout`).
- **F-SPEC-111-4** `e2e/xornada-nav.db.spec.ts` CA-4 con JS (gl/es) depende de la fecha: el 2026-12-02 el primer día con un `finished` sembrado (28 nov) solo tiene Terceira y `heads.nth(1)` agota los 30 s. Falla igual en `main` 4c63d83. Destino: EPIC-MEJORA (estabilidad de e2e:db).

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
Implementados CA-1..CA-8 en `ft/SPEC-111-otra-jornada-hoy` (sin push). Selección en `src/board/current.ts`, bloques en `src/xornada/view.ts`, pintura en `CompetitionSection.tsx`, filtros en `XornadaFilters.tsx`/`filter.ts`, demo con un partido de la J12 en Primera. Falta: verificación (incluido `npm run e2e:db`, F-SPEC-111-1) y PR.
