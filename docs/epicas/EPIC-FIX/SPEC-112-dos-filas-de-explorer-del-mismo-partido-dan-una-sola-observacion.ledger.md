---
id: SPEC-112
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-112 Dos filas de explorer del mismo partido dan una sola observación

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-112-filas-duplicadas-explorer`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/sources/rfef/explorer.ts` (`chooseRows`, `rankOf`, `parseRequest`); fixture `src/sources/rfef/fixtures/export/export-2026-12-02-real-sociedad-real-madrid-duplicada.json` + README | `src/sources/rfef/explorer.spec112.test.ts` › «SPEC-112 the fixture» (2) y «CA-1 one observation, the good one» (4: fixture, orden inverso, `lastSeenAt` intercambiados en ambos órdenes, ningún 0-0) | | ❌ |
| CA-2 | `src/sources/rfef/explorer.ts` (`duplicateRowsLine`, `console.warn` en `chooseRows`) | `explorer.spec112.test.ts` › «CA-2 a one-line warning» (4: línea exacta del fixture; posiciones y `elegida`; una por partido y petición, `filas=3`; partido único sin aviso) y «CA-6» (avisos = pares resueltos en cada fixture; ninguno en los desplegados) | | ❌ |
| CA-3 | `src/sources/rfef/explorer.ts` (`rankOf`: seis claves en orden; `isWithoutLive`, `CLOSING`; `chooseRows`) | `explorer.spec112.test.ts` › «CA-3 the rule of choice» (1a, 1b, 2 ×3, 3 ×3 estados de cierre, 4, 5, 6); 1–5 con las dos permutaciones (`bothOrders`). Mutación: neutralizar cada clave 1–5 rompe su caso (ver handoff) | | ❌ |
| CA-4 | `src/sources/rfef/explorer.ts` (misma regla) | `explorer.spec112.test.ts` › «CA-4 different states» (3 casos, ambos órdenes) | | ❌ |
| CA-5 | `src/sources/rfef/explorer.ts` (`parseRequest`: lectura solo de la fila elegida) | `explorer.spec112.test.ts` › «CA-5 readings» (4: fixture en ambos órdenes, elegida `SCHEDULED`, elegida `skipped` frente a `SCHEDULED` más reciente, una por petición) | | ❌ |
| CA-6 | `src/sources/rfef/explorer.ts` (sin cambio para filas únicas) | `explorer.spec112.test.ts` › «CA-6 no regression» (`it.each` sobre los 16 `export-*.json` existentes contra la concatenación fila a fila, que es lo que da `main`; + pares de `export-local-2026-11-01.json`). Cotejo directo contra `main` en el handoff | | ❌ |
| CA-7 | `fetch` sin cambios; solo `src/sources/rfef/explorer.ts` y fixtures; `package.json`/`package-lock.json` 0.16.2 → 0.16.3 (`npm version patch`) | `explorer.spec112.test.ts` › «CA-7» (la captura guarda el cuerpo entero con las dos filas; imports de `explorer.ts`); `src/arch/rfef-boundary.test.ts` en verde; `git diff --stat main -- src/model src/decide src/ingest` vacío; `npm run gates` exit 0 (195 ficheros, 5055 tests + 3 skipped; build OK) | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-112/. Informe HTML opcional: _qa/SPEC-112/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-112-1, F-SPEC-112-2… con destino (spec futura o EPIC-MEJORA). -->
- F-SPEC-112-1: la posición `i` del aviso (CA-2) es el índice base 0 en `matches` del export; la spec no fijaba la base. Destino: verificador/titular, si prefiere base 1 es un cambio de una línea.
- F-SPEC-112-2: el aviso también sale al re-parsear capturas antiguas sin deduplicar: `export-local-2026-11-01.json` da 21 (pares SCHEDULED + fila con estado) y `export-local-2026-11-02.json` 4 (pares de SCHEDULED). En Vitest salen como ruido en stderr de `explorer.test.ts` y de quien parsee esos fixtures. Aceptado por H-4; sin destino.
- F-SPEC-112-3: ADR-023 §5 aún no lleva la nota «afinado por SPEC-112» (SPEC-093 sí cita SPEC-112). Documento de verdad: sdd-arquitecto.
- F-SPEC-112-4: el título del caso «over a whole real export: one reading per resolved row» de `explorer.test.ts` (SPEC-093 CA-3) queda desfasado (ahora es una por partido); su aserción (`>=`) sigue valiendo. No se tocó.
- F-SPEC-112-5: SPEC-111 corre en paralelo y también sube `patch` desde 0.16.2: quien mergee segundo tendrá que volver a subir la versión (job `version`, ADR-028).

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
Implementación completa (CA-1..CA-7) en la rama `ft/SPEC-112-filas-duplicadas-explorer`, worktree `D:src	remen-devwt-112`, sin push. Spec en `en-revision`; falta la verificación.
- Cambio: `createRfefExplorer.parseRequest` resuelve todas las filas primero, agrupa por `matchId` (`chooseRows`), ordena con `rankOf` (seis claves de CA-3) y lee solo la elegida, en su posición del export; un `console.warn` por grupo de más de una fila.
- Evidencia: `npx vitest run src/sources/rfef/explorer.spec112.test.ts` → 48 tests en verde. `npm run gates` → exit 0.
- Mutación (CA-3): poner a 0 cada clave 1–5 de `rankOf` rompe 3/5/3/2/1 casos, entre ellos el de su criterio.
- Cotejo directo contra `main` (CA-6), con `git show main:src/sources/rfef/explorer.ts` en un test temporal ya borrado, calendario congelado: `observations`, `unresolved` y `skipped` iguales en los 16 `export-*.json`; `readings` mismos `matchId`, uno cada uno. Lecturas main→rama: local 11-01 49→28 (21 avisos), local 11-02 8→4 (4 avisos), el resto igual y sin avisos. Ningún fixture existente tiene dos filas con observación del mismo partido.
