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
| CA-1 | `src/lib/league-preferences.ts` (`hiddenCompetitionsStore`, `setHiddenCompetitions`); `LeaguesPreferencesDialog.tsx`, `FiltersToggle.tsx`, `XornadaFilters.tsx` (leen el store); fuera `data-user-hidden`, `reapplyStoredVisibleCompetitions`, `applyVisibleCompetitionsToDom`, `LEAGUES_PREFERENCE_EVENT` | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-1 the store» (7) y «CA-1 one source (source)» (fuente: sin `localStorage` en `src/components/xornada/`, sin `useState` con la preferencia, nombres viejos fuera de `src`) | Vitest verde (LF); grep: `src/components/xornada/` sin `localStorage` ni `readHiddenCompetitions`, únicos `useState` son `open` y `filter`; `data-user-hidden`/`reapply*` fuera de `src`; tests del store no vacíos (notifica 1 vez a cada suscriptor, referencia estable, server = ninguna) | ✅ |
| CA-2 | `src/lib/league-preferences.ts` (`readHiddenCompetitions`, `HIDDEN_LEAGUES_KEY`, migración en `readStorage`) | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-2 readHiddenCompetitions» (17 filas + liga añadida tras migrar sale visible); «v1 is migrated on the first read» | Vitest verde: tabla de 17 filas + liga añadida tras migrar sale visible + migración v1→v2 con v1 borrada; e2e CA-3 lo confirma en navegador (v1 `null`, v2 escrita) | ✅ |
| CA-3 | `src/lib/league-preferences.ts` (`lastVisibleCompetition`, `toggleHidden`, `hiddenForPreset`); `LeaguesPreferencesDialog.tsx` | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-3 at least one real league» (4); e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-3 a v1 with one known league and an unknown id» (sin correr, ver salvedades) | Vitest verde; e2e gl/es verde; captura `CA-3-gl-390-ultima-liga.png`: `liga-f` checked + disabled, «Debes manter polo menos unha liga visible» | ✅ |
| CA-4 | `src/lib/hidden-leagues-script.ts`, `src/components/layout/HiddenLeaguesScript.tsx`, `src/app/(gl)/layout.tsx`, `src/app/(es)/es/layout.tsx`, `src/app/globals.css` (8 reglas) | `src/lib/league-preferences.spec116.test.ts` › «CA-4 inline script» (paridad con la tabla de CA-2, sin escrituras, ES5 ≤ 1 KB, render, layouts) y «CA-4 CSS rules» (9); `src/app/campo.test.ts` (regex del head); e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-4 a hidden league is never painted…» gl/es (sin correr) | e2e gl/es verde (scripts retenidos 3 s, rAF sin fotograma visible, sin avisos de hidratación); script propio con `/_next/static/**` retenido: antes de hidratar `html[data-hidden-competitions]=segunda-division`, insignia 0, `segunda-division` fuera de las visibles (gl y es); capturas `CA-4-{gl,es}-390-*`; HTML servido lleva el script inline en `<head>` | ✅ |
| CA-5 | `src/app/globals.css` (la regla oculta la sección al insertarse) + store en `<html>` | e2e `e2e/ligas-en-vivo.spec.ts` › «SPEC-116 CA-5 the league entering live is hidden when it is inserted» gl/es (sin correr) | e2e `ligas-en-vivo` › SPEC-116 CA-5 gl/es verde (`MutationObserver` lee `checkVisibility()` falso al insertar; conteos = carga en frío) | ✅ |
| CA-6 | `src/lib/league-preferences.ts` (`onStorage`: clave v2 o `key === null`) | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-6 another tab»; e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-6 two tabs» (sin correr) | Vitest verde (clave propia o `null`, otras no); e2e verde; script propio: B tras ocultar en A → visibles sin `segunda-division`, interruptor apagado, «Filtros: 1 activo»; captura `CA-6-gl-390-pestana-B.png` | ✅ |
| CA-7 | `src/lib/league-preferences.ts` (`writeStorage` con try, cambio en memoria, `<html>` y aviso a suscriptores) | `src/lib/league-preferences.spec116.test.ts` › «SPEC-116 CA-7 storage blocked or full» (setItem lanza / acceso lanza); e2e `e2e/ligas-sin-parpadeo.spec.ts` › «CA-7 storage blocked or full» gl/es (sin correr) | Vitest verde (`setItem` lanza / acceso lanza); e2e gl/es verde (bloqueado y lleno, `pageerror` vacío); script propio con storage bloqueado: insignia 1, `pageerror` `[]`; captura `CA-7-gl-390-storage-bloqueado.png`. Sección en vivo posterior: cubierta por el mecanismo de CA-5 (regla CSS sobre `<html>`) + `apply` lee el snapshot | ✅ |
| CA-8 | `e2e/ligas-en-vivo.spec.ts` (aserciones de `data-user-hidden` → `<html>`); `e2e/xornada-bloques.spec.ts` (CA-5 por el panel, ver salvedades) | e2e `ligas-preferencias`, `cabecera-movil`, `ligas-en-vivo`, `xornada-bloques` sin cambios de fondo (sin correr); sin avisos de hidratación: en `e2e/ligas-sin-parpadeo.spec.ts` CA-4 | `--workers=1` sobre `ligas-sin-parpadeo`, `ligas-en-vivo`, `ligas-preferencias`, `cabecera-movil`, `xornada-bloques` → «107 passed (4.5m)»; `ligas-preferencias` › CA-5 sin JS verde; diff de e2e ajenos leído: solo aserciones de `data-user-hidden` → `<html>` y el evento eliminado → panel | ✅ |
| CA-9 | `package.json`/`package-lock.json` 0.17.2; sin i18n, deps ni migración | LF worktree @0ae06db: `npx biome check .` → «Checked 552 files… No fixes applied.»; `npx tsc --noEmit` → exit 0; `npx vitest run --maxWorkers=2` → «Test Files 206 passed (206) · Tests 5535 passed | 3 skipped»; árbol principal: `npm run build` → OK (1m10s); `git diff origin/main --stat -- src/sources src/decide src/ingest src/board supabase` → vacío; e2e sin correr | LF @4a842b9: biome «Checked 552 files… No fixes applied.», tsc sin salida, Vitest «206 passed · 5535 passed \| 3 skipped»; e2e completo 542 passed / 2 failed de entorno (ver veredicto); diff de fronteras vacío; sin hex ni `font:` añadidos; sin cambios en `src/i18n`, deps ni migraciones; versión 0.17.1 → 0.17.2 | ✅ |
| CA-10 | — (campo, tras desplegar) | — pendiente de producción | Campo 2026-12-14 20:49:54Z–20:50:39Z, `https://marcador.gal/` (0.17.2, script en `<head>`), 390 px, CDP Slow 3G, v2 = `["segunda-division"]`: `/` 828 fotogramas con la sección, 0 visibles; `/es` 820, 0 visibles; antes de hidratar `<html data-hidden-competitions="segunda-division">`, insignia 0; `pageerror` y avisos de hidratación vacíos. Repetido 20:48:52Z: 826/0 y 831/0. Detalle en «Campo CA-10» | ✅ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN — 2026-12-14 (sdd-verificador, `4a842b9`).** CA-1…CA-9 ✅. CA-10 ⚠️ de campo, pendiente tras desplegar y no bloqueante (convención SPEC-107/110/113). Sin findings bloqueantes.

**Campo — 2026-12-14 (sdd-verificador, producción 0.17.2).** CA-10 ✅: 0 fotogramas con la liga oculta visible en `/` y `/es` (ver «Campo CA-10»). CA-1…CA-10 ✅.

### Evidencia de gates (verificador)
- Worktree LF `D:/src/tremen-dev/wt-116v` (`4a842b9`): `npx biome check .` → «Checked 552 files in 3s. No fixes applied.» (0); `npx tsc --noEmit` → sin salida; `npx vitest run --maxWorkers=2` → «Test Files 206 passed (206) · Tests 5535 passed | 3 skipped (5538)».
- Árbol principal, config temporal sin commitear (puerto principal 3110; 3101-3104 sin cambios; incluye `npm run build`):
  - `--workers=1` `ligas-sin-parpadeo ligas-en-vivo ligas-preferencias cabecera-movil xornada-bloques` → «107 passed (4.5m)».
  - Suite completa `--workers=2` → «542 passed, 10 skipped, 2 failed (8.5m)». Los dos son de entorno: `analytics.spec.ts` CA-5 tiene `BASELINE = "http://localhost:3100"` fijo y ese puerto lo ocupa otro proyecto del host (`curl :3100/` → `{"message":"Route GET:/ not found"…}`); comparación a mano de `<script>` no async de `/` entre 3110 (development) y 3104 (production) → idénticas, 0 `_vercel/insights`. `primera-pintura.spec.ts` (`filasAlFcp`) falla bajo 2 workers y pasa solo: `--workers=1 e2e/primera-pintura.spec.ts` → «1 passed».
- `git diff origin/main --stat -- src/sources src/decide src/ingest src/board supabase` → vacío; `git diff origin/main -- src | grep '^+' | grep -E '#[0-9a-fA-F]{3,8}\b|font:'` → 0; sin cambios en `src/i18n`; `package.json` solo `0.17.1` → `0.17.2`.

### Campo CA-10 (verificador, 2026-12-14)
**CA-10 ✅.** Producción tras el merge de #206 (`df04168`, 2026-12-14T20:44:51Z): `curl -s https://marcador.gal/` lleva `0.17.2` y `data-hidden-competitions` en `<head>`; la portada tiene 7 secciones (`liga-f`, `primera-division`, `primera-rfef-g1`, `segunda-division`, `segunda-federacion-fem-g1`, `segunda-rfef-g1`, `tercera-rfef-g1`); oculta `segunda-division`.
- Script temporal fuera del repo (`ca10.cjs`, Playwright 1.63 del repo, Chromium local, sin Docker): contexto nuevo 390×844 móvil; CDP `Network.setCacheDisabled` + `Network.emulateNetworkConditions` {latency 2000, down/up 51200 B/s} (Slow 3G de DevTools); `addInitScript` siembra `marcadorgal:preferences:hidden-leagues:v2 = ["segunda-division"]` antes de navegar y muestrea por `requestAnimationFrame` `{present, checkVisibility()}` de `section[data-competition="segunda-division"]` (como CA-4); `goto` con `commit`; antes de hidratar (sección en DOM y hojas cargadas): estado + captura; hidratada = `filters-badge` con «1»; espera 2 s; fotogramas.
- `node ca10.cjs segunda-division D:/src/tremen-dev/marcadorgal/_qa/SPEC-116` → exit 0, `start UTC 2026-12-14T20:49:54.200Z` … `end UTC 2026-12-14T20:50:39.673Z`:
  - `/`: antes (4617 ms) `htmlAttr "segunda-division"`, `badge 0`, `hiddenVisible false`, `headHasScript true`, visibles las otras 6; hidratada a 16580 ms; `frames {"total":828,"present":828,"visible":0}`; después `v2 ["segunda-division"]`, `hiddenVisible false`; `pageerror []`, `hydrationWarnings []`.
  - `/es`: antes (4787 ms) igual; hidratada a 16646 ms; `frames {"total":820,"present":820,"visible":0}`; después igual; `pageerror []`, `hydrationWarnings []`.
- Primera pasada, sin capturas a página completa (`start UTC 2026-12-14T20:48:52.939Z`): `/` 826/826/0 (hidratada 16550 ms), `/es` 831/831/0 (16526 ms), exit 0.
- Capturas a página completa: `CA-10-{gl,es}-390-3g-antes-de-hidratar.png`, `CA-10-{gl,es}-390-3g-hidratada.png`.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-116/. Informe HTML opcional: _qa/SPEC-116/informe.html -->
| CA | Captura (`_qa/SPEC-116/`, 390 px, build local) |
|---|---|
| CA-4 | `CA-4-gl-390-antes-de-hidratar.png`, `CA-4-gl-390-hidratada.png`, `CA-4-es-390-antes-de-hidratar.png`, `CA-4-es-390-hidratada.png` (v2 = `["segunda-division"]`, JS retenido 3 s: sin Segunda antes ni después) |
| CA-3 | `CA-3-gl-390-ultima-liga.png` (v1 `["liga-f","foo"]`: Liga F encendida y deshabilitada, aviso «polo menos unha») |
| CA-6 | `CA-6-gl-390-pestana-B.png` (pestaña B tras ocultar Segunda en A) |
| CA-7 | `CA-7-gl-390-storage-bloqueado.png` (`SecurityError` al tocar `localStorage`: insignia 1, sin Segunda) |
| CA-10 | `CA-10-{gl,es}-390-3g-antes-de-hidratar.png`, `CA-10-{gl,es}-390-3g-hidratada.png` (producción, Slow 3G, página completa, v2 = `["segunda-division"]`: sin Segunda antes ni después de hidratar) |

## Salvedades / follow-ups
<!-- IDs F-SPEC-116-1, F-SPEC-116-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-116-1 e2e sin correr en local (implementador).** Ningún e2e de la spec se ha ejecutado: el puerto 3100 del `playwright.config.ts` lo ocupa un servicio de Docker del host (`com.docker.backend.exe`), falta el `chrome-headless-shell-1243` de Playwright y la ejecución con puerto alternativo la paró Claude Code por falta de memoria. Destino: verificador (CI o host con memoria).
- **F-SPEC-116-2 Ninguna oculta = sin clave v2.** `setHiddenCompetitions([])` borra la v2 en vez de escribir `[]` (mismo significado). Así, una v1 escrita después (rollback, o la siembra de `cabecera-movil.spec.ts` tras «Todas») vuelve a migrarse y ese test no cambia.
- **F-SPEC-116-3 CA-4 e2e retiene `/_next/static/**` salvo las `.css`.** Las hojas bloquean la primera pintura, no la hidratación; retenerlas daría `checkVisibility()` sin estilos antes de pintar.
- **F-SPEC-116-4 Tests ajenos tocados.** `src/app/campo.test.ts` (SPEC-115: el head admite `<HiddenLeaguesScript />` tras `<MomentScript />`) y `e2e/xornada-bloques.spec.ts` (SPEC-111 CA-5 cambiaba ligas con el evento eliminado; ahora por el panel). Los tests de `league-preferences.test.ts` sobre `get/save/apply/reapply` se retiran: los sustituye el store.
- **F-SPEC-116-5 H-3.** Residualizar CA-6 de SPEC-096 hacia CA-5/CA-10 de esta spec queda para orquestador/verificador (no edito ledgers ajenos).
- **F-SPEC-116-6 (verificador) F-SPEC-116-1 cerrado.** e2e corridos en el host (ver veredicto). Pendiente para el orquestador: anotar en el ledger de SPEC-096 el residual de su CA-6 hacia CA-5/CA-10 de esta spec (H-3); el verificador de SPEC-116 no toca ledgers ajenos.
- **F-SPEC-116-7 (verificador, no bloqueante) Migración con cuota llena.** En `readStorage`, si `setItem` de la v2 lanza durante la migración, `writeStorage` lo traga y luego se borra la v1: la preferencia vale en memoria esa visita y se pierde en la siguiente. Ningún CA lo exige (CA-7 habla de cambios). Destino: EPIC-MEJORA (borrar v1 solo si la v2 quedó escrita).
- **F-SPEC-116-8 (verificador, no bloqueante) `e2e/analytics.spec.ts` fija el puerto 3100** en `BASELINE` en vez de importarlo de `playwright.config.ts`: en un host con 3100 ocupado falla aunque la app esté bien. Deuda previa, no de esta spec. Destino: EPIC-MEJORA.
- **CA-10 (campo).** Cerrado 2026-12-14 (verificador): ver «Campo CA-10».
- **F-SPEC-116-6 cerrado 2026-12-14 (verificador).** Residual de CA-6 de SPEC-096 anotado en su ledger (H-3) hacia CA-5 (e2e `ligas-en-vivo` › SPEC-116 CA-5 gl/es verde) y CA-10 (campo, arriba).
- **F-SPEC-116-9 (verificador, no bloqueante) `primera-pintura.spec.ts` rojo en el push a main.** Run `ci` 49388491028 (merge de #206): «1 failed · 10 skipped · 543 passed», `e2e/primera-pintura.spec.ts:68` `expect(p.filasAlFcp).toBe(true)` → `false`. El mismo test pasó en el CI del PR (run 49340410958, e2e pass) y en el host falló con 2 workers y pasó solo (F-SPEC-116-1/veredicto): inestable bajo carga, no atribuido a esta spec. Destino: orquestador (relanzar el job y, si repite, spec en EPIC-FIX sobre `filasAlFcp`).

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho: CA-1..CA-9 implementados con unit en verde; e2e escritos (`e2e/ligas-sin-parpadeo.spec.ts`, CA-5 en `e2e/ligas-en-vivo.spec.ts`). Versión 0.17.2.
- Falta: correr `npx playwright test e2e/ligas-sin-parpadeo.spec.ts e2e/ligas-en-vivo.spec.ts e2e/ligas-preferencias.spec.ts e2e/cabecera-movil.spec.ts e2e/xornada-bloques.spec.ts` (F-SPEC-116-1) y la suite e2e entera; CA-10 tras desplegar.
- 2026-12-14 (verificador): e2e corridos (veredicto) y CA-10 cerrado en producción. Nada pendiente de esta spec; queda F-SPEC-116-9 (CI de main) para el orquestador.
