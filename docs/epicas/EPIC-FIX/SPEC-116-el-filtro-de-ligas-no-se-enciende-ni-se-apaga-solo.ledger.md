---
id: SPEC-116
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-116 El filtro de ligas no se enciende ni se apaga solo

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-116-filtro-ligas`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/lib/league-preferences.ts` (`hiddenCompetitionsStore`, `setHiddenCompetitions`); `LeaguesPreferencesDialog.tsx`, `FiltersToggle.tsx`, `XornadaFilters.tsx` (leen el store); fuera `data-user-hidden`, `reapplyStoredVisibleCompetitions`, `applyVisibleCompetitionsToDom`, `LEAGUES_PREFERENCE_EVENT` | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-1 the store» (7) y «CA-1 one source (source)» (fuente: sin `localStorage` en `src/components/xornada/`, sin `useState` con la preferencia, nombres viejos fuera de `src`) | | ❌ |
| CA-2 | `src/lib/league-preferences.ts` (`readHiddenCompetitions`, `HIDDEN_LEAGUES_KEY`, migración en `readStorage`) | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-2 readHiddenCompetitions» (17 filas + liga añadida tras migrar sale visible); «v1 is migrated on the first read» | | ❌ |
| CA-3 | `src/lib/league-preferences.ts` (`lastVisibleCompetition`, `toggleHidden`, `hiddenForPreset`); `LeaguesPreferencesDialog.tsx` | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-3 at least one real league» (4); e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-3 a v1 with one known league and an unknown id» (sin correr, ver salvedades) | | ❌ |
| CA-4 | `src/lib/hidden-leagues-script.ts`, `src/components/layout/HiddenLeaguesScript.tsx`, `src/app/(gl)/layout.tsx`, `src/app/(es)/es/layout.tsx`, `src/app/globals.css` (8 reglas) | `src/lib/league-preferences.spec116.test.ts` › «CA-4 inline script» (paridad con la tabla de CA-2, sin escrituras, ES5 ≤ 1 KB, render, layouts) y «CA-4 CSS rules» (9); `src/app/campo.test.ts` (regex del head); e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-4 a hidden league is never painted…» gl/es (sin correr) | | ❌ |
| CA-5 | `src/app/globals.css` (la regla oculta la sección al insertarse) + store en `<html>` | e2e `e2e/ligas-en-vivo.spec.ts` › «SPEC-116 CA-5 the league entering live is hidden when it is inserted» gl/es (sin correr) | | ❌ |
| CA-6 | `src/lib/league-preferences.ts` (`onStorage`: clave v2 o `key === null`) | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-6 another tab»; e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-6 two tabs» (sin correr) | | ❌ |
| CA-7 | `src/lib/league-preferences.ts` (`writeStorage` con try, cambio en memoria, `<html>` y aviso a suscriptores) | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-7 storage blocked or full» (setItem lanza / acceso lanza); e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-7 storage blocked or full» gl/es (sin correr) | | ❌ |
| CA-8 | `e2e/ligas-en-vivo.spec.ts` (aserciones de `data-user-hidden` → `<html>`); `e2e/xornada-bloques.spec.ts` (CA-5 por el panel, ver salvedades) | e2e `ligas-preferencias`, `cabecera-movil`, `ligas-en-vivo`, `xornada-bloques` sin cambios de fondo (sin correr); sin avisos de hidratación: en `e2e/ligas-sin-parpadeo.spec.ts` CA-4 | | ❌ |
| CA-9 | `package.json`/`package-lock.json` 0.17.2; sin i18n, deps ni migración | LF worktree @0ae06db: `npx biome check .` → «Checked 552 files… No fixes applied.»; `npx tsc --noEmit` → exit 0; `npx vitest run --maxWorkers=2` → «Test Files 206 passed (206) · Tests 5535 passed | 3 skipped»; árbol principal: `npm run build` → OK (1m10s); `git diff origin/main --stat -- src/sources src/decide src/ingest src/board supabase` → vacío; e2e sin correr | | ❌ |
| CA-10 | — (campo, tras desplegar) | — pendiente de producción | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-116/. Informe HTML opcional: _qa/SPEC-116/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-116-1, F-SPEC-116-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-116-1 e2e sin correr en local (implementador).** Ningún e2e de la spec se ha ejecutado: el puerto 3100 del `playwright.config.ts` lo ocupa un servicio de Docker del host (`com.docker.backend.exe`), falta el `chrome-headless-shell-1243` de Playwright y la ejecución con puerto alternativo la paró Claude Code por falta de memoria. Destino: verificador (CI o host con memoria).
- **F-SPEC-116-2 Ninguna oculta = sin clave v2.** `setHiddenCompetitions([])` borra la v2 en vez de escribir `[]` (mismo significado). Así, una v1 escrita después (rollback, o la siembra de `cabecera-movil.spec.ts` tras «Todas») vuelve a migrarse y ese test no cambia.
- **F-SPEC-116-3 CA-4 e2e retiene `/_next/static/**` salvo las `.css`.** Las hojas bloquean la primera pintura, no la hidratación; retenerlas daría `checkVisibility()` sin estilos antes de pintar.
- **F-SPEC-116-4 Tests ajenos tocados.** `src/app/campo.test.ts` (SPEC-115: el head admite `<HiddenLeaguesScript />` tras `<MomentScript />`) y `e2e/xornada-bloques.spec.ts` (SPEC-111 CA-5 cambiaba ligas con el evento eliminado; ahora por el panel). Los tests de `league-preferences.test.ts` sobre `get/save/apply/reapply` se retiran: los sustituye el store.
- **F-SPEC-116-5 H-3.** Residualizar CA-6 de SPEC-096 hacia CA-5/CA-10 de esta spec queda para orquestador/verificador (no edito ledgers ajenos).

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho: CA-1..CA-9 implementados con unit en verde; e2e escritos (`e2e/ligas-sin-parpadeo.spec.ts`, CA-5 en `e2e/ligas-en-vivo.spec.ts`). Versión 0.17.2.
- Falta: correr `npx playwright test e2e/ligas-sin-parpadeo.spec.ts e2e/ligas-en-vivo.spec.ts e2e/ligas-preferencias.spec.ts e2e/cabecera-movil.spec.ts e2e/xornada-bloques.spec.ts` (F-SPEC-116-1) y la suite e2e entera; CA-10 tras desplegar.
