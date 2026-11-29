---
id: SPEC-096
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-096 Una competición que entra con una actualización en vivo respeta las ligas elegidas

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-096-filtro-ligas-en-repintado`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/lib/league-preferences.ts` (`reapplyStoredVisibleCompetitions`); `src/components/xornada/XornadaFilters.tsx` (`set` la llama antes de `apply`) | `src/lib/league-preferences.test.ts` › «SPEC-096 CA-1 reapplyStoredVisibleCompetitions» (4 casos: marca sección nueva, mantiene marcada, `null`/JSON malo/`[]` no toca, storage bloqueado no toca) + «XornadaFilters reapplies the preference in set, before apply» | vitest (worktree LF, 4f45374): 4880 passed, 3 skipped, 0 failed; los 5 casos SPEC-096 incluidos. Leído el diff: `reapplyStoredVisibleCompetitions(root)` es la 1ª línea de `set`, antes de `apply`; `REPAINT_EVENT`, `hashchange` y montaje pasan por `fromHash`→`set`. `LEAGUES_PREFERENCE_EVENT` solo se emite tras guardar (`saveStoredVisibleCompetitions`), así que la reaplicación no pisa una lista no guardada | ✅ |
| CA-2 | ídem CA-1 | `e2e/ligas-en-vivo.spec.ts` › «CA-2 a league that enters live, out of the preference, stays hidden» (gl y es). Falla con el `XornadaFilters.tsx` de main (2 failed: `data-user-hidden` ausente) | `npx playwright test` (árbol principal, build de 4f45374): 483 passed, 1 skipped, exit 0; `ligas-en-vivo.spec.ts` CA-2 gl y es en verde. Repetido a 390 px con capturas: secciones visibles `["primera-division","segunda-division"]`, `liga-f` con `data-user-hidden="true"` (gl y es) | ✅ |
| CA-3 | ídem CA-1 | `e2e/ligas-en-vivo.spec.ts` › «CA-3 … entering live clears the empty state», «CA-3 … leaving live shows the leagues' empty state» (gl y es) + conteos `[data-count]`/`[data-competition-count]` comparados con carga en frío del mismo tablero (también en el caso CA-2) | Mismo run: los 4 casos CA-3 (gl/es, entra/sale) en verde; conteos de filtro y cabecera iguales a carga en frío (también en el caso CA-2, que sí discrimina; ver F-SPEC-096-1). Capturas: vacío desaparece al entrar; `xornada.leaguesEmpty` al salir | ✅ |
| CA-4 | ídem CA-1 | `e2e/ligas-preferencias.spec.ts` sin cambios (16 passed); sección ya marcada re-renderizada (versión nueva de `f1`) sigue oculta: tramo final del caso CA-2 + caso unitario «keeps an already marked section hidden» | Mismo run: `ligas-preferencias.spec.ts` 16 casos en verde; `git diff main...HEAD -- e2e/ligas-preferencias.spec.ts` vacío. Tramo CA-4 del caso CA-2 (versión 2 de `f1`) en verde | ✅ |
| CA-5 | `package.json`/`package-lock.json` 0.13.0 → 0.13.1 | Local Windows: `tsc --noEmit` exit 0; `npx playwright test` 483 passed, 1 skipped (5.7 min); `vitest run` 4879 passed, 1 failed (`api/ingest/tick/route.test.ts`, corrido en paralelo al e2e; aislado: 6 passed); biome de los ficheros tocados limpio salvo `package.json` en el árbol CRLF (el blob LF de HEAD formatea idéntico). `git diff origin/main --stat -- src/sources src/decide src/ingest src/board src/lib/explorer-xornada.ts supabase` vacío. Sin dependencias ni migración. `npm run gates` completo en LF/CI: pendiente | Worktree LF (4f45374): `tsc --noEmit` exit 0; `biome check .` 511 ficheros sin cambios; `vitest run` 4880 passed/0 failed; `next build` OK dentro del webServer del e2e (exit 0). `git diff origin/main --stat -- src/sources src/decide src/ingest src/board src/lib/explorer-xornada.ts supabase` vacío; origin/main en 0.13.0 y ancestro de HEAD → 0.13.1 libre; diff de package*.json solo la versión | ✅ |
| CA-6 | n-a (campo) | Pendiente de despliegue | No verificable antes del merge (requiere despliegue y una competición femenina entrando en vivo). Pendiente de campo | ⚠️ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN para merge — 2026-11-29, sdd-verificador, commit 4f45374.** CA-1..CA-5 ✅ con gates completos (typecheck, lint y vitest en worktree LF; build + e2e 483/1 skip en el árbol principal). CA-6 ⚠️ pendiente de campo: la spec queda en `en-revision` hasta anotarla tras el despliegue o residualizarla con fecha; no se transiciona a `hecho`.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-096/. Informe HTML opcional: _qa/SPEC-096/informe.html -->
| CA | Captura (390×844, reloj fijado, `/api/board` interceptado) |
|---|---|
| CA-2 | `_qa/SPEC-096/ca2-gl-liga-f-entra-oculta-390.png`, `ca2-es-liga-f-entra-oculta-390.png` |
| CA-3 | `_qa/SPEC-096/ca3-{gl,es}-liga-f-entra-sin-vacio-390.png`, `ca3-{gl,es}-liga-f-sale-vacio-390.png` |

## Salvedades / follow-ups
<!-- IDs F-SPEC-096-1, F-SPEC-096-2… con destino (spec futura o EPIC-MEJORA). -->
- F-SPEC-096-1 (nota, sin destino): los dos casos CA-3 pasan también con el código de main: al pasar de «no disponible» al primer tablero la portada remonta y `LeaguesPreferencesTrigger` vuelve a aplicar la preferencia en su efecto de montaje. El caso discriminante es CA-2 (sección nueva en un repintado posterior). `LeaguesPreferencesTrigger` sigue aplicando la preferencia al montar y en `LEAGUES_PREFERENCE_EVENT`; no se ha tocado (H-1: un solo punto de reaplicación en repintado).
- F-SPEC-096-2 (verificador, destino: este ledger tras desplegar): CA-6 de campo pendiente; si no hay ventana antes del cierre, residual con fecha.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho en `ft/SPEC-096-filtro-ligas-en-repintado` (sin push): CA-1..CA-5 implementados con test; versión 0.13.1.
- Falta: verificación (sdd-verificador), `npm run gates` en LF (CI o worktree LF/Docker), PR, y CA-6 en campo tras el despliegue (con `liga-f` desactivada, esperar a que entre una competición femenina y anotar `checkVisibility()` con la hora).
