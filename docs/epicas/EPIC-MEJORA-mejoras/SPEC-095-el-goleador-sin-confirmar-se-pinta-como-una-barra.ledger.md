---
id: SPEC-095
tipo: ledger
epica: EPIC-MEJORA
---
# Ledger — SPEC-095 El goleador sin confirmar se pinta como una barra

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-095-goleador-sin-confirmar`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/components/goals/TeamGoals.tsx` (barra `goal-unknown-bar` en `goal-player`), `TeamGoals.module.css` (`.unknownBar`) | `src/components/xornada/goals.test.ts` «SPEC-094 CA-3 / SPEC-095 CA-1, CA-2 … the bar…», «SPEC-095 CA-1, CA-4 … draws a fixed 48 x 6 pill…»; `e2e/xornada-goleadores.spec.ts` «SPEC-095 CA-1: a line without author measures as a one-line scorer's» (Compostela 2–0, 360/1440, gl/es) | Vitest verde (CSS: 6 decl., sin hex ni `font:`); Playwright CA-1 verde 4/4 (gl/es × 360/1440). Medido (Chromium, `/demo/xornada` y `/es`, 360/1440): barra 48×6 en todas, `rgb(113,111,108)` (`--fg-dim`) sobre `rgb(34,31,26)` (`--bg-step`, fondo de la fila desplegada) = **3,28:1** (≥ 3:1 WCAG 1.4.11 en reposo; en el valle del latido, opacidad 0,45, ~1,6:1, transitorio). Capturas `_qa/SPEC-095/compostela-*.png` | ✅ |
| CA-2 | `TeamGoals.tsx` (span `srOnly` con `xornada.goalUnknownScorer`), `TeamGoals.module.css` (`.srOnly`), `src/i18n/gl.ts`, `src/i18n/es.ts` (fuera `goalUnknown`) | `src/components/xornada/goals.test.ts` «… the bar, its words in gl and es and no kind» (textContent gl/es, sin clave `goalUnknown`); `e2e/xornada-goleadores.spec.ts` «SPEC-094 CA-6: every unfolded row's goal-lines…» (texto por idioma) | Vitest verde; Playwright SPEC-094 CA-6 verde. Medido: `textContent` de `goal-player` = «goleador sen confirmar» (gl) / «goleador por confirmar» (es); barra `aria-hidden`; `goalUnknown` sin usos salvo la aserción de su ausencia | ✅ |
| CA-3 | `TeamGoals.tsx` (prop `live`, `data-pulse`, `style` = el de la píldora), `src/components/xornada/MatchRow.tsx` (`live={row.status === "live"}`); `DirectosView.tsx` sin cambio | `src/components/xornada/goals.test.ts` «SPEC-095 CA-3, CA-5 which bar pulses»: live+reciente+última; otras `unknown` del lado; `finished` en ventana; ventana caducada (MatchRow y TeamGoals); `/directos` sin `live` | Vitest: 6 casos (live+reciente+última, otras del lado, finished en ventana, ventana caducada ×2, `/directos`), verdes y no vacíos. Medido: Barco última `data-pulse=true` con `animation-iteration-count` 240; primera, Sevilla y Compostela `false` / 1 | ✅ |
| CA-4 | `TeamGoals.module.css` (`.unknownBar[data-pulse="true"]`, `@keyframes unknown-scorer-pulse`, `prefers-reduced-motion`) | `src/components/xornada/goals.test.ts` «pulses only with data-pulse, by opacity, and never with reduced motion»; `e2e/xornada-goleadores.spec.ts` «SPEC-095 CA-4: with reduced motion Barco's last bar keeps data-pulse and does not animate» (360/1440, gl/es) | Vitest CSS verde; Playwright CA-4 verde 4/4. Medido con reduced motion: Barco última `data-pulse=true`, `animation-name: none` (gl/es, 360/1440) | ✅ |
| CA-5 | `TeamGoals.tsx` (un único objeto `pulse` para barra y píldora) | `src/components/xornada/goals.test.ts` «CA-5: the pill after the bar, with the very same inline style» | Vitest CA-5 verde (`style` de barra = `style` de píldora; píldora tras la barra). Captura `_qa/SPEC-095/barco-gl-360.png`: barra + «GOL» | ✅ |
| CA-6 | Expectativas cambiadas: `src/components/xornada/goals.test.ts` (l.~134, ~484-489), `e2e/xornada-goleadores.spec.ts` (l.~293: texto `goalUnknownScorer` y barra en vez de `FG_MUTED`). 4.ª entrada de `RECENT_GOALS` en `src/xornada/demo.ts` (Barco–Montañeros, away, 1 min); SPEC-041: `e2e/xornada-gol-reciente.spec.ts` (2 → 3 en `[data-recent-goal]` y `recent-goal-tag`, `sides(BARCO)` = `[false, true]`), `src/xornada/demo.test.ts` (4 instantes, 3 marcados, `[1, 1, 1, 6]`) | `e2e/xornada-goleadores.spec.ts` «SPEC-095 CA-6: Sevilla 2–1 Getafe, three fixed bars» (`animation-name` `none`, 360/1440, gl/es); «SPEC-095 CA-6: CD Barco 0–2 Montañeros, only the last away bar pulses» (360/1440, gl/es; `animation-name` por regex `/unknown-scorer-pulse/`: CSS Modules le pone prefijo, como en SPEC-041); `e2e/xornada-gol-reciente.spec.ts` «nothing truncated nor outside its row from 360 to 1920 px» en verde con la píldora de Barco | Diff de `demo.ts`: solo la 4.ª entrada; las expectativas cambiadas son las declaradas. Playwright CA-6 Barco y Sevilla verdes 4/4 cada uno; `xornada-gol-reciente` verde. Medido: Barco `TeamGoals-module__…__unknown-scorer-pulse` en la última, `none` en la primera; Sevilla 3 barras `none` | ✅ |
| CA-7 | `package.json`/`package-lock.json` 0.12.1 → 0.13.0 (`npm version minor`) | typecheck + lint (worktree LF) + test (4875 ok) + build; `npm run e2e`: 469 passed, 1 skipped (5.6 min). Tras la enmienda (F-SPEC-095-1): typecheck ok, lint (worktree LF) «Checked 510 files… No fixes applied», test 186 ficheros / 4875 passed, 3 skipped, build ok; `npm run e2e`: 477 passed, 1 skipped (4.2 min) | Verificador: `npm run typecheck` ok; lint en worktree LF «Checked 510 files… No fixes applied»; `npm run test` 186 ficheros, 4875 passed / 3 skipped; build «Compiled successfully»; `npx playwright test` **477 passed, 1 skipped (4.1m)**, exit 0 (`_qa/SPEC-082` sin cambios tras la corrida). Versión 0.12.1 → 0.13.0 (minor) | ✅ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN — 2026-11-28 (sdd-verificador).** CA-1..CA-7 ✅ con test no vacío y ejecución real (Chromium local, sin Docker). Gates y e2e en verde. Contraste de `--fg-dim` medido: 3,28:1 sobre `--bg-step` (fondo real de la fila desplegada), en el borde bajo de la estimación de la spec y por encima de 3:1. Sin findings.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-095/. Informe HTML opcional: _qa/SPEC-095/informe.html -->
| CA | Captura |
|---|---|
| CA-1, CA-2 | `_qa/SPEC-095/compostela-{gl,es}-{360,1440}.png` (nombre + barra, minuto en su columna) |
| CA-3, CA-5, CA-6 | `_qa/SPEC-095/barco-{gl,es}-{360,1440}.png` (dos barras, la última con «GOL») |
| CA-6 | `_qa/SPEC-095/sevilla-{gl,es}-{360,1440}.png` (tres barras fijas) |

## Salvedades / follow-ups
<!-- IDs F-SPEC-095-1, F-SPEC-095-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-095-1 (CERRADO 2026-11-28, sdd-implementador: 4.ª entrada y los dos Playwright hechos; ver CA-4/CA-6) (bloqueante de CA-6 y del Playwright de CA-4; destino: arquitecto/titular).** CA-6 pide una fila `live` con gol reciente y menos goleadores que goles «sin tocar LIVE ni BOTH» y con «el resto de e2e sin tocar sus expectativas». No cabe: toda fila con gol reciente marca su marcador (`[data-recent-goal]`) y `e2e/xornada-gol-reciente.spec.ts` fija `toHaveCount(2)` (l.~61, ~173, ~199, ~223), `sides(OLD) = [false, false]` y 2 `recent-goal-tag`; `src/xornada/demo.test.ts` fija 3 instantes, 2 marcados y `[1, 1, 6]`. La candidata natural es Compostela 2–0 Ourense CF (live, 1 goleador de 2), que es justo `OLD` (gol de hace 6 min, sin marca). Opciones: (a) añadir un 4.º `RECENT_GOALS` a otra fila live y subir esos conteos a 3; (b) bajar `OLD` a 1 min y mover el caso «caducado» a otra fila. Ambas tocan expectativas de SPEC-041; requieren enmienda de la spec.
  - **Resuelto (2026-11-28, sdd-arquitecto; opción (a), decisión del orquestador con el titular informado).** CA-6 y CA-4 enmendados en la spec: 4.ª entrada de `RECENT_GOALS` = `["tercera-rfef-g1-2026-27-j5-cd-barco-atletico-coruna-montaneros", "away", 1]` (CD Barco 0–2 Montañeros, live, 0 goleadores de 2). CA-6 declara como expectativas que cambian: `e2e/xornada-gol-reciente.spec.ts` 2 → 3 en `[data-recent-goal]` (~l.61, ~173, ~199, ~223) y `recent-goal-tag` (~l.85, ~203), más `sides(BARCO)` = `[false, true]`; `src/xornada/demo.test.ts` 3 → 4 instantes (~l.133-139), 2 → 3 marcados (~l.148, ~154), `[1, 1, 6]` → `[1, 1, 1, 6]` (~l.160). Playwright pendientes: barra que late en Barco (CA-6) y `none` con reduced motion (CA-4). Estado de la spec sin cambio.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho: CA-1..CA-7 implementados con sus tests; F-SPEC-095-1 cerrado (enmienda aplicada).
- Falta: verificación (sdd-verificador). `npm run e2e` reescribe `_qa/SPEC-082/*.png`: restaurarlas con `git checkout`.
- Lint fiable en worktree LF (`git -c core.autocrlf=false worktree add`): el árbol Windows da ruido CRLF.
