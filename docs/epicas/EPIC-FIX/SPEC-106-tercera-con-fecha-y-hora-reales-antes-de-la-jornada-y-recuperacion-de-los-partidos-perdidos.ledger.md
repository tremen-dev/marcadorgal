---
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
| CA-1 | `src/calendar/announced-kickoffs.ts` (`announcedKickoffs`, `announcedKickoffDays`); `src/lib/explorer-client.ts` (`fechaIso`); fixtures `src/calendar/fixtures/tercera-rfef-g1-2026-27-2026-11-28.json`, `src/sources/rfef/fixtures/export/export-2026-11-2{8,9}-…T1050Z.json` | `src/calendar/announced-kickoffs.test.ts` › «SPEC-106 CA-1 …» (2 casos) | Worktree LF `d446d05`: `npx vitest run src/calendar/announced-kickoffs.test.ts src/calendar/cli.test.ts` → 2 ficheros, 31 tests verdes; los 2 casos CA-1 verdes. Fixtures: export 11-28 sha256 `ebce7cdd…6f03d0a7`, 11-29 `65b2fd30…f7337f57c` (README corregido en `62f9d96`: coincide); declarado = `b0498b3:data/calendario/2026-27/tercera-rfef-g1.json` byte a byte | ✅ |
| CA-2 | `src/calendar/announced-kickoffs.ts` (`unresolved`: `sin-fila`, `ambiguo`, `sin-hora`) | `src/calendar/announced-kickoffs.test.ts` › «SPEC-106 CA-2 it never invents» (sin fila, dos filas, `horaTexto` vacío/ausente/`20h`/`00:00`, `POSTPONED`, `SUSPENDED`, pasado, `now + 8 d`, primera/segunda/primera-rfef/segunda-rfef) | 11 casos CA-2 verdes (sin fila, dos filas, `horaTexto` ``/ausente/`20h`/`00:00`, `POSTPONED`, `SUSPENDED`, pasado, `now + 8 d`, cuatro competiciones con importador); aserciones exactas sobre `corrections` y `unresolved` | ✅ |
| CA-3 | `src/calendar/sync.ts` (`announcedKickoffs` en `SyncInput`) | `src/calendar/announced-kickoffs.test.ts` › «SPEC-106 CA-3 idempotent» | Caso CA-3 verde: 9 → 0 reprogramaciones, JSON idéntico, 0 líneas `~+?!` | ✅ |
| CA-4 | `tools/calendario-sync.mjs` (`announcedOf`, misma caché de días que ADR-031; `data/` del cwd si existe); `src/calendar/cli.fake-provider.mjs` (`FAKE_NOW`, `FAKE_EXPORT_STATUS`, `data/` del cwd) | `src/calendar/cli.test.ts` › «SPEC-106 CA-4 …» (9 líneas URGENTE + `auto=si` + `urgentes=9` + código 0; 503 en 11-29 → Tercera sin correcciones, código 0, las otras cuatro idénticas) | 2 casos CA-4 verdes. Repetido a mano (cwd temporal con `data/`, fake, `FAKE_NOW=2026-11-28T05:00:00Z`): limpio → 9 líneas `~ … URGENTE`, `urgentes=9`, `auto=si`, `exit=0`; `{"2026-11-29":503}` → Tercera 0 reprogramaciones, `exit=0`, las otras cuatro con diff vacío idéntico | ✅ |
| CA-5 | Sin código. Dry-run y aplicación lanzados por el titular el 2026-11-30 con la `ADMIN_API_KEY` de explorer como token (resuelve F-SPEC-106-1): 94 emparejados (4 en otro día de la ventana ±3), 0 sin FINISHED, 0 sin emparejar, 0 ambiguos; cambios = los 5 de Tercera `scheduled`→final (J12 sarriana–silva 1-1; J13 pontevedra-b–celtiga 3-0, lalin–boiro 0-1, silva–celta-c 0-1, somozas–alondras 4-3), goleadores de 35 partidos de 1.ª/2.ª y racing–real-sociedad 2-1→3-2 (señalado antes de aplicar; el titular aplicó el dry-run completo). `SELECT` en transacción `read only` sobre `board` tras aplicar: los 5 de Tercera `finished` con ese marcador; racing–real-sociedad `finished` 3-2 con 5 goles | — | Salida completa del dry-run y de la aplicación en la sesión del titular; `SELECT` 2026-11-30 | ✅ |
| CA-6 | Campo, J14 (5–6 dic): pendiente | — | Campo, J14 (5–6 dic) | ⚠️ pendiente de campo |
| CA-7 | Campo, J14 (5–6 dic): pendiente | — | Campo, J14 (5–6 dic) | ⚠️ pendiente de campo |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**RED — 2026-11-30.** El código cumple CA-1..CA-4. Lo comprobado: `tsc --noEmit` exit 0, `biome check .` con 518 ficheros y 0 errores, y `vitest run` con 190 ficheros y 4953 tests verdes (3 skipped), todo en el worktree LF de `d446d05`; `next build` exit 0 en el árbol principal. El ledger no es válido:
- **F-SPEC-106-6 (bloqueante, ledger).** La línea 1 del fichero (`d446d05`) tiene las siete filas del implementador pegadas sin saltos de línea y en orden inverso (CA-7…CA-1), delante del `---` del frontmatter. Por eso `node core/scripts/valida.mjs` da `sin frontmatter o sin 'id'`, y las columnas Implementado y Test de la matriz están vacías. El implementador tiene que restaurar el frontmatter en la línea 1 y pasar su texto a las columnas Implementado y Test de cada fila, sin tocar Verif. ni Estado. Con eso CA-1..CA-4 pasan a ✅ sin volver a verificar el código.
- CA-5, CA-6 y CA-7 son ⚠️ por diseño de la spec: CA-5 es del titular y CA-6 y CA-7 son de campo. No impiden GREEN, como pasó con SPEC-098 CA-9.

**GREEN — 2026-11-30 (2.ª ronda, `62f9d96`).** F-SPEC-106-6 corregido: frontmatter en la línea 1, columnas Implementado y Test rellenas, `valida.mjs` → `[valida] OK`. Errata de sha256 del README corregida: `sha256sum` de los dos exports = `ebce7cdd…6f03d0a7` y `65b2fd30…f7337f57c`, igual que el README. `git diff d446d05 62f9d96` toca solo el ledger, el historial de la spec y esa línea del README: el código no cambió. Aun así se repitió en un worktree LF de `62f9d96`: `tsc --noEmit` exit 0; `biome check .` 518 ficheros, exit 0; `vitest run` 190 ficheros, 4953 verdes y 3 skipped, exit 0 (los 16 casos SPEC-106 verdes); `next build` exit 0 en el árbol principal. Versión 0.15.1 → 0.15.2 (`patch`). CA-5 (titular) y CA-6/CA-7 (campo, J14) quedan ⚠️ por diseño de la spec y no impiden GREEN; su evidencia se añade al ledger cuando exista.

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
- Falta: CA-6 y CA-7 (campo, J14). CA-5 ✅ el 2026-11-30. Nota: el `kickoff` de los 4 de J13 jugados el sábado 11-28 sigue en 11-29 (historico:sync no lo corrige; F-SPEC-106-2 queda para el bot del 12-01).
- Para el verificador: `npx vitest run src/calendar/announced-kickoffs.test.ts src/calendar/cli.test.ts`.
