| CA-7 | Campo, J14 (5–6 dic): pendiente | — | | ❌ || CA-6 | Campo, J14 (5–6 dic): pendiente | — | | ❌ || CA-5 | Sin código: `npm run historico:sync -- --desde 2026-11-21 --hasta 2026-11-29 --dry-run` (lo lanza el titular). Línea base de producción (SELECT en transacción `read only`, 2026-11-30): los 6 sin Decision; `kickoff` aún el declarado salvo `sarriana-silva` (11-21T16:00Z). Ver F-SPEC-106-1 | — (campo) | | ❌ || CA-4 | `tools/calendario-sync.mjs` (`announcedOf`, misma caché de días que ADR-031; `data/` del cwd si existe); `src/calendar/cli.fake-provider.mjs` (`FAKE_NOW`, `FAKE_EXPORT_STATUS`, `data/` del cwd) | `src/calendar/cli.test.ts` › «SPEC-106 CA-4 …» (9 líneas URGENTE + `auto=si` + `urgentes=9` + código 0; 503 en 11-29 → Tercera sin correcciones, código 0, las otras cuatro idénticas) | | ❌ || CA-3 | `src/calendar/sync.ts` (`announcedKickoffs` en `SyncInput`) | `src/calendar/announced-kickoffs.test.ts` › «SPEC-106 CA-3 idempotent» | | ❌ || CA-2 | `src/calendar/announced-kickoffs.ts` (`unresolved`: `sin-fila`, `ambiguo`, `sin-hora`) | `src/calendar/announced-kickoffs.test.ts` › «SPEC-106 CA-2 it never invents» (sin fila, dos filas, `horaTexto` vacío/ausente/`20h`/`00:00`, `POSTPONED`, `SUSPENDED`, pasado, `now + 8 d`, primera/segunda/primera-rfef/segunda-rfef) | | ❌ || CA-1 | `src/calendar/announced-kickoffs.ts` (`announcedKickoffs`, `announcedKickoffDays`); `src/lib/explorer-client.ts` (`fechaIso`); fixtures `src/calendar/fixtures/tercera-rfef-g1-2026-27-2026-11-28.json`, `src/sources/rfef/fixtures/export/export-2026-11-2{8,9}-…T1050Z.json` | `src/calendar/announced-kickoffs.test.ts` › «SPEC-106 CA-1 …» (2 casos) | | ❌ |---
id: SPEC-106
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-106 Tercera con fecha y hora reales antes de la jornada y recuperación de los partidos perdidos

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-106-tercera-con-fecha-y-hora-reales-antes-de-la-jornada-y-recuperacion-de-los-partidos-perdidos`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | | | | ❌ |
| CA-2 | | | | ❌ |
| CA-3 | | | | ❌ |
| CA-4 | | | | ❌ |
| CA-5 | | | | ❌ |
| CA-6 | | | | ❌ |
| CA-7 | | | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-106/. Informe HTML opcional: _qa/SPEC-106/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-106-1, F-SPEC-106-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-106-1 (CA-5, bloqueo de entorno).** El dry-run no se pudo completar desde la sesión del implementador: con el `RFEF_EXPLORER_TOKEN` de `.env.local` explorer responde `401` (`2026-11-21: [explorer] respuesta 401 (2026-11-18)`, ejecución abortada sin escribir nada; se corrió dentro de una transacción `read only`). Usar el token de explorer que el titular use en local para `rfef:recuperar`. Destino: el titular, antes de CA-5.
- **F-SPEC-106-2 (CA-5, `matches.kickoff` real).** El kickoff real de J13 lo trae ADR-031 en el bot del martes 12-01 (o un `calendario:sync` + `calendario:load` a mano). Comprobar el `SELECT` de CA-5 después de esa carga.
- **F-SPEC-106-3 (desviación menor, CA-4).** Con un día del export caído, Tercera se queda sin **ninguna** corrección anunciada, no solo los partidos de ese día: es lo que dice ADR-042 §3 («esa competición se queda sin correcciones anunciadas»). El test lo exige así.
- **F-SPEC-106-4 (test, CA-4).** Para que el test no dependa de lo que el bot escriba en `data/`, `tools/calendario-sync.mjs` y el fake leen el `data/` del cwd cuando existe (igual que el importador declarado, `src/sources/rfef/calendar.ts`). En el workflow el cwd es la raíz del repo: sin cambio de comportamiento. El reloj se fija en el preload del fake (`FAKE_NOW`): los tests de SPEC-071 no fijaban reloj.
- **F-SPEC-106-5 (ledger).** La rama real es `ft/SPEC-106-tercera-fecha-y-hora-reales`, no la del Resumen.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
- Hecho (rama `ft/SPEC-106-tercera-fecha-y-hora-reales`, sin push): CA-1..CA-4 con tests; versión 0.15.2 (`patch`). Gates en worktree LF: `tsc` limpio, `biome check .` 518 ficheros sin errores, `vitest run` 190 ficheros / 4953 tests verdes; `next build` verde en el árbol principal.
- Falta: CA-5 (el titular: dry-run con token válido, revisar, aplicar; evidencia = salida del dry-run + `SELECT` de los 6), CA-6 y CA-7 (campo, J14).
- Para el verificador: `npx vitest run src/calendar/announced-kickoffs.test.ts src/calendar/cli.test.ts`.
