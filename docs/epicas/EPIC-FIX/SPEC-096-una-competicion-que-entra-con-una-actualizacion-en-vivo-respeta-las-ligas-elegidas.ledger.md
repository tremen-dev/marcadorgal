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
| CA-6 | n-a (campo) | Pendiente de despliegue | No verificable antes del merge (requiere despliegue y una competición femenina entrando en vivo). **Residual con fecha 2026-12-14** (la propia CA-6 lo prevé; decidido por el titular, Alberto Fojo, en H-3 del gate de SPEC-116, 2026-12-13): sin observar en campo una entrada femenina en vivo; se cubre con SPEC-116 CA-5 (e2e `ligas-en-vivo.spec.ts` › «SPEC-116 CA-5…» gl/es verde: la sección que entra nace con `checkVisibility()` falso) y CA-10 (campo en producción 0.17.2, 2026-12-14 20:49:54Z, `/` y `/es`: 0 fotogramas visibles de la liga oculta). Ver «Residual CA-6» | ⚠️ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN para merge — 2026-11-29, sdd-verificador, commit 4f45374.** CA-1..CA-5 ✅ con gates completos (typecheck, lint y vitest en worktree LF; build + e2e 483/1 skip en el árbol principal). CA-6 ⚠️ pendiente de campo: la spec queda en `en-revision` hasta anotarla tras el despliegue o residualizarla con fecha; no se transiciona a `hecho`.

**GREEN de cierre — 2026-12-14, sdd-verificador (main `df04168`).** CA-1..CA-5 ✅ (evidencia de 4f45374, arriba). CA-6 ⚠️ residualizada con fecha, salvedad aceptada por el titular (H-3 de SPEC-116). Se transiciona a `hecho`.

### Residual CA-6 (verificador, 2026-12-14)
- Decisión: SPEC-116 «Notas para el gate humano», «Decidido en el gate (2026-12-13, Alberto Fojo): … H-3 sí, el CA-6 de SPEC-096 se residualiza hacia CA-5/CA-10 de esta spec».
- Mecanismo: SPEC-116 sustituye el de CA-1 (`reapplyStoredVisibleCompetitions` en `set`, retirado con sus tests unitarios) por `<html data-hidden-competitions>` + una regla CSS por liga conocida, y conserva CA-2..CA-4 como regresión. SPEC-096 no se reabre; la promesa de CA-1 (sección nueva oculta en el repintado) la sostienen hoy SPEC-116 CA-1/CA-5.
- Regresión de CA-2..CA-4 con el mecanismo nuevo: `e2e/ligas-en-vivo.spec.ts` (casos «SPEC-096 …» CA-2, CA-3 ×2, tramo CA-4, gl/es) y `ligas-preferencias.spec.ts` en verde en el verificador de SPEC-116 (`--workers=1` «107 passed (4.5m)» @4a842b9), en el CI del PR #206 (run 49340410958, e2e pass) y en el push a main (run 49388491028: «543 passed · 10 skipped · 1 failed», el fallo es `primera-pintura.spec.ts`, ajeno; los 10 skip son de capturas). `git diff --stat 4a842b9 df04168 -- src e2e package.json` → vacío.
- Campo: SPEC-116 CA-10 en producción 0.17.2 (ledger de SPEC-116, «Campo CA-10»). La entrada en vivo de una femenina sigue sin observarse en campo: eso es el residual.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-096/. Informe HTML opcional: _qa/SPEC-096/informe.html -->
| CA | Captura (390×844, reloj fijado, `/api/board` interceptado) |
|---|---|
| CA-2 | `_qa/SPEC-096/ca2-gl-liga-f-entra-oculta-390.png`, `ca2-es-liga-f-entra-oculta-390.png` |
| CA-3 | `_qa/SPEC-096/ca3-{gl,es}-liga-f-entra-sin-vacio-390.png`, `ca3-{gl,es}-liga-f-sale-vacio-390.png` |

## Salvedades / follow-ups
<!-- IDs F-SPEC-096-1, F-SPEC-096-2… con destino (spec futura o EPIC-MEJORA). -->
- F-SPEC-096-1 (nota, sin destino): los dos casos CA-3 pasan también con el código de main: al pasar de «no disponible» al primer tablero la portada remonta y `LeaguesPreferencesTrigger` vuelve a aplicar la preferencia en su efecto de montaje. El caso discriminante es CA-2 (sección nueva en un repintado posterior). `LeaguesPreferencesTrigger` sigue aplicando la preferencia al montar y en `LEAGUES_PREFERENCE_EVENT`; no se ha tocado (H-1: un solo punto de reaplicación en repintado).
- F-SPEC-096-2 (verificador, destino: este ledger tras desplegar): CA-6 de campo pendiente; si no hay ventana antes del cierre, residual con fecha. **Cerrado 2026-12-14:** residual con fecha hacia SPEC-116 CA-5/CA-10 (H-3), ver «Residual CA-6».

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho en `ft/SPEC-096-filtro-ligas-en-repintado` (sin push): CA-1..CA-5 implementados con test; versión 0.13.1.
- Falta: verificación (sdd-verificador), `npm run gates` en LF (CI o worktree LF/Docker), PR, y CA-6 en campo tras el despliegue (con `liga-f` desactivada, esperar a que entre una competición femenina y anotar `checkVisibility()` con la hora).
- 2026-12-14 (verificador): CA-6 residualizada (H-3 de SPEC-116); spec en `hecho`. Nada pendiente.
