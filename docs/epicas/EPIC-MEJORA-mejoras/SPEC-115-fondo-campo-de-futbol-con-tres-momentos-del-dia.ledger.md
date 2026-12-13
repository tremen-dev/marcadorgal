---
id: SPEC-115
tipo: ledger
epica: EPIC-MEJORA
---
# Ledger — SPEC-115 Fondo «campo de fútbol» con tres momentos del día

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-115-fondo-campo` (la plantilla decía `ft/SPEC-115-fondo-campo-tres-momentos`; la rama real es la corta)

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/design/tokens.ts` (`MOMENT_NAMES`, `MOMENTS`, `DAY_LEAGUE_COLORS`), `src/design/css.ts` (bloques `[data-momento]`), `src/design/tokens.css` (generado) | `src/design/moments.test.ts` (claves, variables, valores del anexo, `brandFlag`, sin `--panel`, `COLORS` intacto, bloques de `tokens.css`); `src/design/css.test.ts` (`:root` + 3 bloques) | Vitest LF 205/205 files; leído `tokens.css`: 3 bloques tras `:root`, valores = anexo | ✅ |
| CA-2 | valores del anexo sin desviación | `src/design/contrast.test.ts` (3 × 39 pares ≥ 4,5:1; ligas de día ≥ 3:1; las dos de hoy < 3:1 de día) | Vitest verde (117 pares + ligas); tests no vacíos (fórmula WCAG contrastada) | ✅ |
| CA-3 | `docs/diseno/_tokens.css` (3 bloques; `:root` intacto), `docs/diseno/HERENCIA.md` (entrada 2026-12-12) | `src/design/parity.test.ts` › SPEC-115 CA-3 (`_tokens.css`↔`MOMENTS` y ↔`tokens.css` en ambos sentidos; `tokens.css` solo añade los 2 puntos de liga de día; entrada de HERENCIA) | Vitest verde; diff de `_tokens.css` solo añade bloques, `:root` intacto; HERENCIA con entrada | ✅ |
| CA-4 | `src/design/moment.ts` (`autoMoment`, `momentFor`, `parseThemeChoice`) | `src/design/moment.test.ts` › CA-4 (tabla claro/oscuro, nunca `dia` en oscuro, sin `Date`/`matchMedia`/imports de valor); `src/arch/moment-boundary.test.ts` (decide, model, sources, ingest no la importan) | Vitest verde; código puro leído; arch test recorre los 4 dirs (`files.length > 0`) | ✅ |
| CA-5 | `src/design/moment-script.ts` (`MOMENT_SCRIPT`), `src/components/layout/MomentScript.tsx`, `src/app/(gl)/layout.tsx` y `(es)/es/layout.tsx` (`data-momento="noite"`, `suppressHydrationWarning`, `<head>`), `src/app/globals.css` (`color-scheme`), `ThemeSwitch.tsx` (`theme-color`) | `moment.test.ts` › CA-5 (≤ 1 KB; igual a `autoMoment` en los 1440 minutos × claro/oscuro; storage roto → auto); `src/app/campo.test.ts` › CA-5; `e2e/fondo-campo.spec.ts` › CA-5 (script en línea sin src/async/defer/type en `/` y `/es`; 10:00/17:30/22:00 → `dia`/`seran`/`noite` al insertar `<body>` y sin cambio después; oscuro a las 10:00 → `noite`, nunca `dia`; `color-scheme`; `theme-color`; sin JS → `noite`) | e2e verde (7 casos); flujo propio: sistema oscuro 10:00 → `seen=["noite"]`, nunca `dia`; claro 10:00 → `dia` al llegar `<body>`; sin JS → `noite`; theme-color `#f8fafb` de día; sin CSP que bloquee el inline | ✅ |
| CA-6 | `src/components/layout/ThemeSwitch.tsx`, `Footer.tsx`, `Footer.module.css` (`.theme`, `.themeOption`), `src/i18n/gl.ts`/`es.ts` (`footer.tema.*`) | `src/components/layout/ThemeSwitch.test.ts`; `e2e/fondo-campo.spec.ts` › CA-6 (grupo con nombre gl/es, 3 botones ≥ 44 × 44, `aria-pressed`, marca por peso y subrayado, oculto sin JS; 10:00 Noite + recarga; 22:00 Día con sistema claro y oscuro; Automático vuelve; manual nunca `seran`; storage ausente/que lanza/valor raro → auto sin errores de consola) | e2e verde (11 casos); flujo propio 360 px: aria-pressed auto→Día, Día con sistema oscuro a las 22:00, recarga conserva, Enter con teclado en Noite, `/es` conserva y rotula Día/Noche/Automático «Apariencia»; oculto sin JS | ✅ |
| CA-7 | `ThemeSwitch.tsx` (temporizador al minuto siguiente, `matchMedia` `change`, `visibilitychange`; sin efectos en manual) | `e2e/fondo-campo.spec.ts` › CA-7 (16:59:30 + 90 s → `seran`; `emulateMedia` oscuro/claro → `noite`/`dia`; manual inmóvil); `src/app/campo.test.ts` › CA-7/CA-9 (sin `transition`/`animation` en `html`, `body`, `body::before` ni superficies) | e2e verde (3 casos) en run completo y relanzado; Vitest de CSS sin `transition`/`animation` | ✅ |
| CA-8 | `src/app/globals.css` (`body::before` fijo, `z-index: -1`; 8 franjas de 12,5vw; desde 1024 px luz + punto + círculo 24vmin + línea + 16 franjas de 6,25vw) | `src/app/campo.test.ts` › CA-8 (capas exactas, sin `url()`); `e2e/fondo-campo.spec.ts` › CA-8 (capas computadas por momento y anchura; píxeles: franjas de 90 px, cal en la línea y el círculo, 8 franjas de 45 px a 360; recursos de `/` = main); `e2e/primera-pintura.spec.ts` | e2e verde (capas + píxeles + recursos = main); `primera-pintura` corrido con Chrome instalado (shim de `channel`): `/demo/xornada` y `/es/demo/xornada` filas al FCP, TTFB ≥ 300, suma = FCP; `/` «sin dato en el HTML» | ✅ |
| CA-9 | `Xornada.module.css` (`.bar`, `.controls`, `.competition`, `.freshness`/`.empty`/`.legend`/`.unavailable`), `Footer.module.css`, `CompetitionPage.module.css` (`.page` sin fondo, `.block`), `DirectosView.module.css`, `LegalPage.module.css`; `data-surface` en `XornadaHeader`, `XornadaBody`, `CompetitionSection`, `Footer`, `CompetitionNav`, `CompetitionHeader`, `competition-page.tsx`, `DirectosView`, `LegalPage` | `e2e/fondo-campo.spec.ts` › CA-9 (`/`, `/es`, `/demo/xornada`, competición en el puerto del explorer simulado, `/directos`, `/aviso-legal` × 360/1440 × 3 momentos: tipos de superficie esperados, todas en `--bg-elev`, ningún texto sin ancestro opaco bajo `<body>`); `campo.test.ts` (las superficies pintan `--bg-elev`) | e2e verde (6 casos); barrido propio 3 momentos × 360/1024/1440 × 16 rutas (incl. clasificación, calendario, `/es/competicion`, legales, `/xornada/…`) + diálogo de ligas: 0 textos sin ancestro opaco | ✅ |
| CA-10 | `src/lib/legal/content.ts` (viñeta de aspecto tras la de ligas; `lastUpdated` 12-12-2026 gl/es) | `src/lib/legal/content.test.ts` › SPEC-115 CA-10 | Vitest verde; diff de `content.ts` leído (gl/es + `lastUpdated`) | ✅ |
| CA-11 | `e2e/momento.ts` (`wearMoment`, `WORN_COLORS`); e2e de colores leen `MOMENTS.noite`; `package.json` 0.16.5 → 0.17.0 | ver «Evidencia de gates»; `git diff main -- public/` vacío; icon/og/social/identity/manifest/metadata sin cambios | typecheck/lint/vitest 0 en worktree LF; build 0; e2e completo 542/545, los 3 fallos clasificados (ver abajo); `public/` sin diff; versión 0.16.5→0.17.0; diffs de e2e solo cambian literales de color por `WORN_COLORS` | ✅ |

### Evidencia de gates (implementador, 2026-12-12)
- Worktree LF (`git -c core.autocrlf=false worktree add --detach D:/src/tremen-dev/wt-115`, en `c09ac92`): `npm run typecheck` → 0; `npm run lint` → «Checked 548 files… No fixes applied» (0); `npx vitest run` → «205 passed (205)», «5458 passed | 3 skipped».
- `npm run build` (árbol principal, env del primer webServer del e2e) → 0.
- `npm run e2e` (árbol principal, Chrome instalado, servidor por defecto en 3110: ver F-SPEC-115-5) → 523 passed, 10 skipped, 12 failed. Clasificación: `digits.spec` ×2 (los `<button>` de aspecto sin `tabular-nums`) **arreglado en `c09ac92`**; `primera-pintura.spec` (el script lanza el Chromium de Playwright, no descargado aquí) y `analytics.spec` CA-5 (fija el puerto 3100, que ocupa Docker): entorno; `xornada-lectura` ×3 y `xornada-provisional` ×5 sin JS por `Test timeout` en `context.close()` (flaky conocido, F-SPEC-109-4). Relanzados tras el arreglo: `digits`, `xornada-lectura`, `xornada-provisional`, `fondo-campo`, `home`, `identidade-celeste` → 131 passed, 1 failed (`xornada-provisional.spec.ts:204` sin JS, mismo `context.close()`); `xornada-provisional` solo → 33 passed.
- `e2e/fondo-campo.spec.ts` solo → 39 passed (9 de captura con `QA_CAPTURE_DIR`).
- Recursos de `/` en main (`2d8ddc0`, build + start locales): documento, 7 woff2, 2 css, 11 js; la rama, lo mismo (fijado en el test).
- `git diff main -- public/` vacío. Versión 0.16.5 → 0.17.0.

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN — 2026-12-12 (sdd-verificador, `24d08ea`).** CA-1…CA-11 ✅. Sin findings bloqueantes.

### Evidencia de gates (verificador)
- Worktree LF `D:/src/tremen-dev/wt-115v` (`24d08ea`): `npm run typecheck` → 0; `npm run lint` → «Checked 548 files in 1100ms. No fixes applied» (0); `npx vitest run` → «Test Files 205 passed (205) · Tests 5458 passed | 3 skipped (5461)».
- `npx playwright test` completo (árbol principal, config local sin commitear: puerto 3110 y `channel: "chrome"`; incluye `npm run build`) → «542 passed (10.1m)», 3 failed:
  - `analytics.spec.ts:111` CA-5: `BASELINE` fijo a `localhost:3100` (lo ocupa otro proceso y devuelve 404 → `before.tags = []`). Comprobado a mano con el mismo build en 3120 (development) y 3124 (production): los dos sirven el mismo único `<script src=… noModule>` bloqueante. Entorno.
  - `primera-pintura.spec.ts:28`: `chromium.launch()` sin el Chromium de Playwright 1.63 instalado. Corrido el script con Chrome instalado: todas las aserciones del spec se cumplen (ver CA-8). Entorno.
  - `xornada-controls.spec.ts:121` (sin JS, `Test timeout`): relanzado `xornada-controls` + `fondo-campo` + `digits` + `home` + `identidade-celeste` → «109 passed, 9 skipped». Flaky conocido de los casos sin JS.
- Reglas de la casa: sin hex nuevos fuera de `src/design/`; ningún `font:` añadido bajo `src/`; `src/decide|model|sources|ingest` sin cambios; textos vía i18n gl/es; activo del selector marcado por peso, borde y subrayado.

### Observaciones (no bloquean)
- **O-1**: la 404 por defecto de Next (fuera de los layouts `(gl)`/`(es)`) no lleva `data-momento` ni campo: fondo blanco, como en main. Fuera del alcance de CA-9.
- **O-2**: a 360 px el campo apenas asoma (bloques a todo el ancho), ya recogido en F-SPEC-115-1 para el gate humano.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-115/. Informe HTML opcional: _qa/SPEC-115/informe.html -->
| CA | Capturas (`_qa/SPEC-115/`) |
|---|---|
| CA-8 | `campo-<dia\|seran\|noite>-<360\|1024\|1440>.png` (Xornada demo con filas sobre el campo); `ca8-<momento>-<anchura>.png` (`/` sin lector: el campo casi entero) |
| CA-9 | `ca9-<momento>-<360\|1440>-<ruta>.png` (las seis páginas de la prueba) |
| CA-5/CA-6 (verificador) | `verif/sistema-dark-1000-auto.png`, `verif/sistema-light-1000-auto.png`, `verif/pie-selector-dia-360.png`, `verif/pie-selector-noite-360.png`, `verif/pie-dia-pulsado-360.png`, `verif/pie-dia-1440.png`, `verif/sin-js-1440.png` |
| CA-8/CA-9 (verificador) | `verif/<momento>-<360\|1024\|1440>-<base\|expl>_<ruta>.png` (página entera), `verif/dialogo-ligas-<momento>-<360\|1440>.png`; repetición del e2e: `verif/ca8-*`, `verif/ca9-*`, `verif/campo-*` |

## Salvedades / follow-ups
<!-- IDs F-SPEC-115-1, F-SPEC-115-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-115-1** (titular, nota 5 del gate): móvil sin probar en campo real. Por debajo de 1024 px el campo solo asoma entre bloques (las columnas ocupan el ancho); ver `campo-*-360.png`.
- **F-SPEC-115-2** (EPIC-MEJORA): los enlaces del pie y algunos controles (`.navLink`, `.socialLink`, `.backLink`, pastillas de la Xornada) conservan su `transition` de 150–200 ms en `color`/`background-color` para el hover: al cambiar de momento esos textos se funden en ese tiempo. CA-7 solo veta `html`, `body`, el campo y las superficies; si el titular quiere el cambio instantáneo también ahí, es quitar esas transiciones.
- **F-SPEC-115-3**: la página de competición y `/directos` ya no pintan `--bg` sobre todo el ancho (su `.page` cubría el campo); cada sección es ahora una tarjeta `--bg-elev` con borde. Cambio visible fuera de la Xornada.
- **F-SPEC-115-4**: `LegalPage.module.css` usaba `var(--space-64)`, que no existe: el `padding` de escritorio entero se perdía. Al ser ahora una tarjeta, el texto quedaba pegado al borde; pasa a `--space-48`.
- **F-SPEC-115-5** (entorno local): en esta máquina el puerto 3100 lo ocupa Docker; el e2e se corrió con una config local sin commitear que mueve el servidor por defecto a 3110 y usa Chrome instalado (los navegadores de Playwright 1.63 no están descargados). `e2e/analytics.spec.ts` fija `http://localhost:3100` y por eso falla en local; en CI no.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
CA-1…CA-11 implementados con test en `ft/SPEC-115-fondo-campo` (sin push). Spec en `en-revision`. Falta: verificación (sdd-verificador) y el gate humano sobre las capturas de móvil (F-SPEC-115-1) y las salvedades F-2/F-3. Para el e2e en esta máquina: config local con `channel: "chrome"` y el primer webServer en 3110 sobre un `next build` previo; Supabase remota nunca (env de datos vacías).
