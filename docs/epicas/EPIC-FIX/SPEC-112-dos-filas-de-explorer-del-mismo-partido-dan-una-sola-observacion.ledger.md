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
| CA-1 | `src/sources/rfef/explorer.ts` (`chooseRows`, `rankOf`, `parseRequest`); fixture `src/sources/rfef/fixtures/export/export-2026-12-02-real-sociedad-real-madrid-duplicada.json` + README | `src/sources/rfef/explorer.spec112.test.ts` › «SPEC-112 the fixture» (2) y «CA-1 one observation, the good one» (4: fixture, orden inverso, `lastSeenAt` intercambiados en ambos órdenes, ningún 0-0) | | 🚧 |
| CA-2 | | | | ❌ |
| CA-3 | | | | ❌ |
| CA-4 | | | | ❌ |
| CA-5 | | | | ❌ |
| CA-6 | | | | ❌ |
| CA-7 | | | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-112/. Informe HTML opcional: _qa/SPEC-112/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-112-1, F-SPEC-112-2… con destino (spec futura o EPIC-MEJORA). -->

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
