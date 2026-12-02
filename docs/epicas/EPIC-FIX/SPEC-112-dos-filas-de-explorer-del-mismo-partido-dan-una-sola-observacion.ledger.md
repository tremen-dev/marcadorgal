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
| CA-7 | | | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-112/. Informe HTML opcional: _qa/SPEC-112/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-112-1, F-SPEC-112-2… con destino (spec futura o EPIC-MEJORA). -->

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
