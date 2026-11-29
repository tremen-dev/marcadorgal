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
| CA-1 | `src/lib/fixtures/calendar-liga-f-2026-27-2026-11-29T0945Z.json` (tal cual, sha256 `584adfce…75ef0e`); `biome.json` la ignora | `src/lib/explorer-xornada.spec097.test.ts` › CA-1 (4 casos) | | ❌ |
| CA-2 | `src/lib/explorer-xornada.ts` (`findActiveRounds`, `selectXornadaMatches`, `findActiveRound` sobre 𝒜) | `src/lib/explorer-xornada.spec097.test.ts` › CA-2 T1..T7; `explorer-xornada.test.ts` › findActiveRound (sin cambios) | | ❌ |
| CA-3 | `src/lib/explorer-xornada.ts` (`activeSpans`) | `src/lib/explorer-xornada.spec097.test.ts` › CA-3 (i), (ii) | | ❌ |
| CA-4 | `src/lib/explorer-xornada.ts` (`roundSpans`, ventana) | `src/lib/explorer-xornada.spec097.test.ts` › CA-4 (a)..(e) cada hora 25/8–31/12 (3096 h) contra un oráculo propio; único descolgado = Tenerife–Alavés | | ❌ |
| CA-5 | `src/lib/explorer-xornada.ts` (`dayNumber` = día Madrid del kickoff nominal) | `src/lib/explorer-xornada.spec097.test.ts` › CA-5 (día nominal, jornada mixta, propiedad 15/12–11/1) | | ❌ |
| CA-6 | `src/lib/explorer-xornada.ts` (`womenMatches` usa `selectXornadaMatches`) | `src/lib/explorer-xornada.spec097.test.ts` › CA-6 (T1/T6 sin 16/12 ni en `xornadaDays`; días pedidos; T7 `scheduled` J10; fila LIVE 16/12 → `live`) | | ❌ |
| CA-7 | sin cambios en tests de SPEC-086/088/091 | `npm test`: 187 ficheros, 4898 ✓, 3 skipped (worktree LF) | | ❌ |
| CA-8 | `package.json` 0.13.1 (`npm version patch`) | typecheck ✓, lint ✓ (511 ficheros), test ✓ en worktree; `git diff origin/main --stat -- src/sources src/decide src/ingest src/calendar src/board src/components supabase` vacío. `build`, `e2e`, `e2e:db` pendientes (Turbopack rechaza la junction de node_modules del worktree) | | ❌ |
| CA-9 | — (campo, tras despliegue) | — | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-097/. Informe HTML opcional: _qa/SPEC-097/informe.html -->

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
