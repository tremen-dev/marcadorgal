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
| CA-1 | `src/sources/rfef/explorer.ts` (`chooseRows`, `rankOf`, `parseRequest`); fixture `src/sources/rfef/fixtures/export/export-2026-12-02-real-sociedad-real-madrid-duplicada.json` + README | `src/sources/rfef/explorer.spec112.test.ts` › «SPEC-112 the fixture» (2) y «CA-1 one observation, the good one» (4: fixture, orden inverso, `lastSeenAt` intercambiados en ambos órdenes, ningún 0-0) | Fixture leído: 2 filas como fija la spec (A espn 0-4 min 88 sin `goals`; B rfef 0-0 min null, `lastSeenAt` posterior). Casos revisados no vacíos; `npx vitest run src/sources/rfef/explorer.spec112.test.ts` → 48/48. Cotejo propio: `main` da 2 obs (una 0-0) y la rama 1 | ✅ |
| CA-2 | `src/sources/rfef/explorer.ts` (`duplicateRowsLine`, `console.warn` en `chooseRows`) | `explorer.spec112.test.ts` › «CA-2 a one-line warning» (4: línea exacta del fixture; posiciones y `elegida`; una por partido y petición, `filas=3`; partido único sin aviso) y «CA-6» (avisos = pares resueltos en cada fixture; ninguno en los desplegados) | Formato de `duplicateRowsLine` = plantilla de la spec; test compara la línea exacta. `i` base 0 (posición en `matches`), aceptado. Cotejo propio: 0 avisos en los 13 exports desplegados, 21 en local 11-01, 4 en local 11-02, 1 en el fixture nuevo | ✅ |
| CA-3 | `src/sources/rfef/explorer.ts` (`rankOf`: seis claves en orden; `isWithoutLive`, `CLOSING`; `chooseRows`) | `explorer.spec112.test.ts` › «CA-3 the rule of choice» (1a, 1b, 2 ×3, 3 ×3 estados de cierre, 4, 5, 6); 1–5 con las dos permutaciones (`bothOrders`). Mutación: neutralizar cada clave 1–5 rompe su caso (ver handoff) | `rankOf` revisado: 6 claves en el orden de la spec. Cada caso enfrenta al ganador con un perdedor que ganaría por todos los criterios posteriores, en ambos órdenes: anular la clave k rompe su caso (revisado caso a caso) | ✅ |
| CA-4 | `src/sources/rfef/explorer.ts` (misma regla) | `explorer.spec112.test.ts` › «CA-4 different states» (3 casos, ambos órdenes) | 3 casos con los resultados exactos de la spec, ambos órdenes; en verde | ✅ |
| CA-5 | `src/sources/rfef/explorer.ts` (`parseRequest`: lectura solo de la fila elegida) | `explorer.spec112.test.ts` › «CA-5 readings» (4: fixture en ambos órdenes, elegida `SCHEDULED`, elegida `skipped` frente a `SCHEDULED` más reciente, una por petición) | Lectura solo de la fila elegida (`chosen.get(id) !== i` → `continue` antes de `readings`). 4 casos en verde, incluidos elegida `SCHEDULED` y `skipped` | ✅ |
| CA-6 | `src/sources/rfef/explorer.ts` (sin cambio para filas únicas) | `explorer.spec112.test.ts` › «CA-6 no regression» (`it.each` sobre los 16 `export-*.json` existentes contra la concatenación fila a fila, que es lo que da `main`; + pares de `export-local-2026-11-01.json`). Cotejo directo contra `main` en el handoff | Cotejo independiente contra el `explorer.ts` de `main` (copia temporal, borrada), 16 exports existentes × 2 calendarios (fixtures congelados y `data/`): `observations`, `unresolved`, `skipped`, `requestErrors` idénticos; `readings` mismos `matchId`, uno cada uno (local 11-01 49→28, local 11-02 8→4). Ningún par con dos observaciones | ✅ |
| CA-7 | `fetch` sin cambios; solo `src/sources/rfef/explorer.ts` y fixtures; `package.json`/`package-lock.json` 0.16.2 → 0.16.3 (`npm version patch`) | `explorer.spec112.test.ts` › «CA-7» (la captura guarda el cuerpo entero con las dos filas; imports de `explorer.ts`); `src/arch/rfef-boundary.test.ts` en verde; `git diff --stat main -- src/model src/decide src/ingest` vacío; `npm run gates` exit 0 (195 ficheros, 5055 tests + 3 skipped; build OK) | `git diff --stat main...HEAD -- src/model src/decide src/ingest` vacío; `fetch` sin diff; imports solo model/adapter/state; `rfef-boundary.test.ts` verde; versión 0.16.2→0.16.3. `npm run gates` → EXIT=0 (526 ficheros biome, 195 ficheros/5055 tests + 3 skipped, build OK) | ✅ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN — 2026-12-02, sdd-verificador.** CA-1..CA-7 ✅. Gates: `npm run gates` EXIT=0 en la rama (`cd2e255`). Una ejecución intermedia dio timeout del `beforeAll` en `src/social/social-informe.test.ts` (import de un script bajo carga; la rama no toca `src/social` ni `tools`): en solitario 25/25 y en la repetición de los gates completos, verde. Cotejo directo contra `main` hecho por el verificador (CA-6): la única diferencia en los 17 exports es el fixture nuevo, que en `main` da dos observaciones (una 0-0) y en la rama una (0-4, min 88). Sin UI: no aplica Playwright.

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-112/. Informe HTML opcional: _qa/SPEC-112/informe.html -->
n-a: cambio sin interfaz (adaptador `src/sources/rfef`). Evidencia por comando en la matriz.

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
