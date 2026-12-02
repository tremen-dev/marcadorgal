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
| CA-1 | `src/board/current.ts` (`currentXornada`: + kickoff de hoy, fecha civil Madrid); fixture `src/board/fixtures/primera-2026-12-02.ts` | `src/board/current.test.ts` «SPEC-111 CA-1 …» (17:00/19:00/22:30Z, 23:30Z, postponed/suspended, mañana, bordes 01T23:30Z/02T23:30Z, pureza) + casos SPEC-020 CA-5 en verde | | ❌ |
| CA-2 | `src/board/current.ts` (regla `live` de SPEC-020 H-2, sin cambios) | `src/board/current.test.ts` «SPEC-111 CA-2 …» (sigue `live`, sale `finished`) | | ❌ |
| CA-3 | `src/xornada/view.ts` (`XornadaBlock`, `blocks`, `blocksOf`) | `src/xornada/view.test.ts` «SPEC-111 CA-3 …» ([15,23], [15,10,23], una ronda) | | ❌ |
| CA-4 | `src/components/xornada/CompetitionSection.tsx` (`round-block-head` h3 + `data-round-block`), `Xornada.module.css` (`.roundBlockHead`) | `src/components/xornada/round-blocks.test.ts` (gl/es, orden, sin color ni «adelantado», un bloque = DOM de hoy); `e2e/xornada-bloques.spec.ts` CA-4/CA-7 | | ❌ |
| CA-5 | `src/xornada/filter.ts` (`roundBlockShown`), `src/components/xornada/XornadaFilters.tsx` | `src/xornada/filter.test.ts` «SPEC-111 CA-5»; `e2e/xornada-bloques.spec.ts` (día, estado, ligas, y vuelta) | | ❌ |
| CA-6 | sin cambios en `src/board/weeks.ts` (la regla de hoy no toca `chosenRounds`) | `src/board/weeks-other-round.test.ts` (homeWeeks/homeWeek/homeArrows = febrero; weekXornada 2027-02-06) | | ❌ |
| CA-7 | `src/xornada/demo.ts` (+ Barcelona–Atlético J12, sáb 3); `e2e/xornada-lectura.spec.ts` ajustado (lista por jornada, h3 solo de bloque) | `e2e/xornada-bloques.spec.ts` (gl/es); `npm run e2e`: 490 ok + 16 de xornada-lectura que fallaban por el h3, corregidos y re-corridos (39/39 lectura+bloques); capturas `_qa/SPEC-111/bloques-*.png`. `xornada.db.spec.ts` no corrido (F-SPEC-111-1) | | ❌ |
| CA-8 | sin cambios de forma en `src/board/http.ts`/`/api/board`; `package.json` 0.16.3 | `src/board/http.test.ts` «SPEC-111 CA-8», `src/board/week-read.test.ts` «SPEC-111 CA-8»; `git diff main --stat -- src/decide src/sources src/ingest` vacío; typecheck 0, test 196/196 ficheros (5036 ok), build ok; lint: 99 errores de CRLF del árbol, de los ficheros tocados solo `package.json` en la copia CRLF (blob commiteado formateado, `biome format` por stdin idéntico) | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-111/. Informe HTML opcional: _qa/SPEC-111/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-111-1, F-SPEC-111-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-111-1** `npm run e2e:db` (`xornada.db.spec.ts`) no corrido en esta sesión: necesita la Supabase local en Docker. Calcula lo esperado con `currentXornada`, así que no debería cambiar; queda para el verificador. Destino: esta spec.
- **F-SPEC-111-2** En móvil la jornada del `summary` (`.round`) no se ve (solo escritorio, SPEC-023 CA-5), pero `round-block-head` sí: en 360 px se lee «xornada 12» sin «xornada 8» encima (captura `bloques-*-360.png`). La spec no pide ocultarla en móvil. Destino: EPIC-MEJORA / diseño (D-8).
- **F-SPEC-111-3** `npm run e2e` con `QA_CAPTURE_DIR` hace que otras suites escriban sus capturas en la misma carpeta y sobrescribe `_qa/SPEC-082` y `_qa/SPEC-109`; se restauraron y se dejaron solo las `bloques-*`. Destino: EPIC-MEJORA (herramientas de QA).

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
Implementados CA-1..CA-8 en `ft/SPEC-111-otra-jornada-hoy` (sin push). Selección en `src/board/current.ts`, bloques en `src/xornada/view.ts`, pintura en `CompetitionSection.tsx`, filtros en `XornadaFilters.tsx`/`filter.ts`, demo con un partido de la J12 en Primera. Falta: verificación (incluido `npm run e2e:db`, F-SPEC-111-1) y PR.
