---
id: SPEC-097
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-097 Un partido aplazado no retiene a una competición femenina en una xornada pasada

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-097-aplazado-no-retiene-jornada`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/lib/fixtures/calendar-liga-f-2026-27-2026-11-29T0945Z.json` (tal cual, sha256 `584adfce…75ef0e`); `biome.json` la ignora | `src/lib/explorer-xornada.spec097.test.ts` › CA-1 (4 casos) | fixture 47039 B, sha256 `584adfce…0f75ef0e` coincide; script propio: 240 partidos, 30 jornadas×8, J1 29–30/8, J13 8–9/12, J14 12–13/12, J10 7/11–16/12 (Tenerife–Alavés `2026-12-16T19:00:00Z`), J15 10/1/2027 `timeConfirmed:false` 00:00Z; en `src/lib/fixtures/`, no `data/` | ✅ |
| CA-2 | `src/lib/explorer-xornada.ts` (`findActiveRounds`, `selectXornadaMatches`, `findActiveRound` sobre 𝒜) | `src/lib/explorer-xornada.spec097.test.ts` › CA-2 T1..T7; `explorer-xornada.test.ts` › findActiveRound (sin cambios) | diff revisado contra las definiciones; T1..T7 verdes; `explorer-xornada.test.ts` sin cambios; sondas propias en bordes de medianoche Madrid (24/11 22:59Z→12, 23:01Z→13; 10/12 23:00Z→14; 14/12 23:00Z→15 con T–A; 17/12→15 sin T–A) coherentes con 𝒜/W | ✅ |
| CA-3 | `src/lib/explorer-xornada.ts` (`activeSpans`) | `src/lib/explorer-xornada.spec097.test.ts` › CA-3 (i), (ii) | casos (i) y (ii) inline verdes, incl. fin de temporada 11/12 | ✅ |
| CA-4 | `src/lib/explorer-xornada.ts` (`roundSpans`, ventana) | `src/lib/explorer-xornada.spec097.test.ts` › CA-4 (a)..(e) cada hora 25/8–31/12 (3096 h) contra un oráculo propio; único descolgado = Tenerife–Alavés | 3096 h contra oráculo del test (definiciones reescritas aparte), (a)..(e) verdes | ✅ |
| CA-5 | `src/lib/explorer-xornada.ts` (`dayNumber` = día Madrid del kickoff nominal) | `src/lib/explorer-xornada.spec097.test.ts` › CA-5 (día nominal, jornada mixta, propiedad 15/12–11/1) | días nominales 20/12 y 27/12, jornada mixta con descolgado 17/1 y propiedad 15/12–11/1 verdes; reglas SPEC-088/091 intactas (sus tests sin tocar) | ✅ |
| CA-6 | `src/lib/explorer-xornada.ts` (`womenMatches` usa `selectXornadaMatches`) | `src/lib/explorer-xornada.spec097.test.ts` › CA-6 (T1/T6 sin 16/12 ni en `xornadaDays`; días pedidos; T7 `scheduled` J10; fila LIVE 16/12 → `live`) | `fetchWomenXornadaMatches` con `WomenExplorer` inyectado: T1/T6 sin 16/12 ni en `xornadaDays`; días pedidos = selección ∪ hoy; T7 `scheduled` round 10; fila LIVE → `live` | ✅ |
| CA-7 | sin cambios en tests de SPEC-086/088/091 | `npm test`: 187 ficheros, 4898 ✓, 3 skipped (worktree LF) | `git diff origin/main --stat`: solo se añade `explorer-xornada.spec097.test.ts`, ningún test existente tocado; `vitest run` 187 ficheros, 4898 ✓, 3 skipped (worktree y Docker Linux) | ✅ |
| CA-8 | `package.json` 0.13.1 (`npm version patch`) | typecheck ✓, lint ✓ (511 ficheros), test ✓ en worktree; `git diff origin/main --stat -- src/sources src/decide src/ingest src/calendar src/board src/components supabase` vacío. `build`, `e2e`, `e2e:db` pendientes (Turbopack rechaza la junction de node_modules del worktree) | Docker `playwright:v1.63.0-noble` sobre `git archive` de `24c0916`: `npm ci`, typecheck ✓, lint ✓ (511), test ✓, `next build` ✓. Sin deps nuevas ni migración; diff de rutas protegidas vacío; versión 0.13.1. `npx playwright test` (e2e) 477 ✓, 1 skipped, 0 fallos (7,6 min); **`e2e:db` no ejecutado** (Supabase local de otro proyecto ocupa 54321/54322). 2026-11-29, sdd-verificador, sobre `main` `71fb136` (v0.14.0, incluye SPEC-097 + SPEC-098), Windows, Supabase local (`npx supabase start`): `npm run e2e:db` → **50 passed, 9 failed, 1 skipped** (5,7 min) + teardown «supabase db reset --local failed». Los 9 son F-SPEC-072-4: `xornada-realtime.db.spec.ts` ×7 (`spawnSync("supabase")` → `ENOENT` en Windows, comprobado con `node -e`; `LOCAL_ANON_KEY` vacío) y `xornada-nav.db.spec.ts:104` gl/es (timeout en `competition-head:visible` nth(1), l. 138). Contraprueba en `ecf86e3` (merge de SPEC-097, worktree temporal con `npm ci`): `npx playwright test --config playwright.db.config.ts e2e/xornada-nav.db.spec.ts e2e/xornada-realtime.db.spec.ts` → **14 passed, 9 failed**, los mismos 9 con el mismo error. `git diff ecf86e3 71fb136` no toca `e2e/`, `src/app/` ni `src/components/`. Sin regresión; reset a mano `npx supabase db reset --local` (exit 0) y `npx supabase stop`. Salvedad: «`e2e:db` en verde» no se cumple al pie de la letra por el ruido de entorno F-SPEC-072-4. Salvedad F-SPEC-072-4 aceptada por el titular, 2026-11-30 | ✅ |
| CA-9 | — (campo, tras despliegue) | — | campo tras desplegar, según la spec: residual 29–30/11, 10/12, 11/12, 15–16/12 | ⚠️ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN con salvedades — 2026-11-29 (sdd-verificador, commit `24c0916`).** CA-1..CA-7 ✅ con evidencia propia. CA-8 ⚠️: `gates` completos y `e2e` (477 ✓) verdes en Docker Linux; `e2e:db` sin evidencia (la Supabase local de otro proyecto ocupa los puertos 54321/54322 y no se ha parado). CA-9 ⚠️ de campo por diseño. La spec queda en `en-revision` (no se transiciona a `hecho`) hasta que el titular acepte el residual de `e2e:db` y de CA-9 (o se ejecute `e2e:db`). Choque conocido de versión con SPEC-096 (ambas 0.13.1): resolver al mergear.

**Actualización 2026-11-29 (sdd-verificador, `main` `71fb136`).** `e2e:db` ejecutado: 50 ✓ / 9 ✗ / 1 skipped; los 9 fallos son el ruido conocido F-SPEC-072-4 (entorno Windows) y fallan igual en `ecf86e3` (merge de SPEC-097). CA-8 ✅: salvedad F-SPEC-072-4 aceptada por el titular, 2026-11-30 (mismo criterio que SPEC-072 y SPEC-092). GREEN con salvedades: CA-1..CA-8 ✅, solo queda CA-9 ⚠️ de campo; la spec sigue en `en-revision` por CA-9.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-097/. Informe HTML opcional: _qa/SPEC-097/informe.html -->
n-a: el cambio es de selección de datos (`src/lib/explorer-xornada.ts`), sin cambios de UI ni de `src/components`; la evidencia es de tests y sondas puras.

## Salvedades / follow-ups
<!-- IDs F-SPEC-097-1, F-SPEC-097-2… con destino (spec futura o EPIC-MEJORA). -->
- **Captura CA-1** (2026-11-29T09:45:11Z, solo lectura): `curl -H "Authorization: Bearer <ADMIN_API_KEY de explorer>" "https://marcadorgal-explorer.vercel.app/api/export/calendar?competition=liga-f&season=2026-27"` → `200`, 47039 bytes, `exportedAt` `2026-11-29T09:45:26Z`, 240 partidos, 30 jornadas. J1 29–30/8, J13 8–9/12, J14 12–13/12, Tenerife–Alavés J10 `2026-12-16T19:00:00Z`, J15 primera `timeConfirmed:false` el 10/1/2027. Clave tomada con `vercel env pull` a un fichero temporal fuera del repo, ya borrado.
- **F-SPEC-097-1** `toMadridDate` cuesta ~27 µs por llamada (Intl `formatToParts`); `roundSpans` se memoiza por objeto calendario (WeakMap) para que la propiedad de CA-4 corra en ~4,5 s. Destino: EPIC-MEJORA si se quiere abaratar `toMadridDate`.
- **F-SPEC-097-2** Una jornada sin núcleo (p. ej. dos partidos a más de 6 días entre sí) no tiene tramo y nunca es activa: sus partidos salen solo como descolgados. Fuera de CA; sin caso en los calendarios actuales.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho (rama `ft/SPEC-097-aplazado-no-retiene-jornada`, worktree `wt-097`): CA-1..CA-7 con tests; versión 0.13.1. Sin push ni PR.
- Falta: `npm run build`, `e2e` y `e2e:db` en un árbol con `node_modules` real (o Docker Linux), y CA-9 de campo tras desplegar (29–30/11, 10/12, 11/12, 15–16/12).
- Choque esperado de versión con SPEC-096 (también 0.13.1): resolver al mergear con la siguiente libre.
