---
id: SPEC-099
tipo: ledger
epica: EPIC-MEJORA
---
# Ledger — SPEC-099 Fechas y resultados pasados de 2ª Fed. Fem. G1 desde la RFEF

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-099-g1-jornadas-pasadas` (marcador.gal) · `feat/g1-jornadas-pasadas` (explorer, PR tremen-dev/marcadorgal-explorer#7, sin fusionar)

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| E-1 | explorer `src/scraper/parsers/rfef-group-pages.ts` (`result`, `closedResult`) · f30092a | explorer `test/g1-jornadas-pasadas.test.ts` (4: cerrados con `result` en la captura real `cmp_jornada_utf8.html`; J10 real sin `result`; en juego; anomalía con log). **Captura J9 pendiente** (F-SPEC-099-2) | | ❌ |
| E-2 | explorer `src/export/export-calendar.ts` (`homeScore`/`awayScore`, prioridad en `loadRealSlots`), `src/export/rfef-real-schedule.ts` (`result`), `src/export/rfef-group-data.ts` (`getJornadaSlots`) · f30092a | explorer `test/g1-jornadas-cierre.test.ts` › «E-2: contrato…» (6) y «E-2 por HTTP» (`buildApiServer` + `app.inject`) | | ❌ |
| E-3 | explorer `rfef-group-data.ts` (`roundsUpTo`, sin lookback) · f30092a | explorer `test/g1-jornadas-cierre.test.ts` › «E-3: … reloj 2027-03-01, los 63 partidos…» | | ❌ |
| E-4 | explorer `rfef-group-data.ts` (`getJornadaStatus().frozen`, `refreshDueJornada`), `src/scripts/recover-rfef-jornadas.ts` · f30092a, 5281770 | explorer `test/g1-jornadas-cierre.test.ts` › «E-4…: 0 llamadas para J9»; `test/recover-rfef-jornadas.test.ts` › «pide las no congeladas… (J9 congelada: 0 llamadas)» | | ❌ |
| E-5 | explorer `rfef-group-data.ts` (`refreshDueJornada`: cierre antes que futuras, `RFEF_JORNADA_CLOSING_WINDOW_DAYS`) · f30092a | explorer `test/g1-jornadas-cierre.test.ts` › «E-5» (3: J11 el 07-12 y no el 08-12, J9 nunca; bordes hoy−7/hoy−8; reintento al día siguiente); `test/rfef-real-schedule.test.ts` (hueco femenino, adaptado) | | ❌ |
| E-6 | explorer `src/scripts/recover-rfef-jornadas.ts` (`npm run recover:jornadas`) · 5281770 | explorer `test/recover-rfef-jornadas.test.ts` › «E-6: argumentos», «sin --go no toca la red», «con --go» (5: plan, relectura, error, página inválida, cooldown). **`--go` en prod: no ejecutado** (CA-5) | | ❌ |
| E-6b | explorer `recover-rfef-jornadas.ts` (`maleMatchesInWindow`, `readMaleMatches` sobre `explorer.matches`) · 5281770 | explorer `test/recover-rfef-jornadas.test.ts` › «E-6b» (5: K+60 se niega con 0 llamadas; `--force` pide y lo anota; sin ventana pide; base caída se niega; bordes) | | ❌ |
| E-7 | explorer `rfef-group-data.ts` (`fetchJornadaPage`, `rfefRawJornadaKey`) · f30092a | explorer `test/g1-jornadas-cierre.test.ts` › «E-7» (5: válida; estructura, otra jornada, 0 bytes; red/cooldown) | | ❌ |
| CA-1 | `src/lib/calendar-result.ts`, `src/lib/explorer-client.ts` (tipo + reexport), `src/lib/competition-data.ts` · 01a335f | `src/lib/competition-data.spec099.test.ts` › «CA-1» (2). **Fixture real tras la recuperación pendiente** (tras CA-5) | | ❌ |
| CA-2 | `src/components/competition/CalendarView.tsx`, `CalendarView.module.css` (`.score` tabular, `.finishedBadge`) · 01a335f | `src/lib/competition-data.spec099.test.ts` › «CA-2» (5: `/calendario` y `/competicion`, gl y es; marcador como texto) | | ❌ |
| CA-3 | — (test de verdad cruzada; sin código de producto) | `src/lib/competition-data.spec099.test.ts` › «CA-3» (helper verde; los 3 de verdad cruzada **skipped** hasta que esté el fixture de CA-1) | | ❌ |
| CA-4 | — (sin cambio en la xornada) | `src/lib/competition-data.spec099.test.ts` › «CA-4» (2: sin resultado igual; xornada igual con/sin `homeScore`); suite completa verde (ver handoff) | | ❌ |
| CA-5 | — (campo) | — pendiente: `--go` en producción tras desplegar explorer #7; capturas gl/es; J11 el 07-12 | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-099/. Informe HTML opcional: _qa/SPEC-099/informe.html -->

## Salvedades / follow-ups
<!-- IDs F-SPEC-099-1, F-SPEC-099-2… con destino (spec futura o EPIC-MEJORA). -->
- **F-SPEC-099-1** — Resultados de G1 en semanas pasadas de la xornada (SPEC-072) y en `/directos`. Destino: spec posterior de EPIC-MEJORA (decisión del titular, 2026-11-29).
- **F-SPEC-099-2** — E-1: captura real de la J9 (y clasificación del mismo momento) **no hecha**. A las 13:43Z del 29-11, el export de explorer tenía masculino en juego y programado hasta las 21:00 locales (Primera, Segunda, 1ª/3ª RFEF…). No se pidió nada a la RFEF ni se bajaron variables. Comandos pendientes, fuera de ventana masculina: `npx tsx src/scripts/capture-rfef-fixtures.ts jornada-2fedfem-g1 --jornada 9` y `clasificacion-2fedfem-g1`. Después, un test con ese fixture (7 filas con `result`). Destino: esta spec, antes de cerrar.
- **F-SPEC-099-3** — Interpretación de E-5 + E-7: una lectura de cierre con respuesta inválida (crudo guardado, página no servida) no se repite el mismo día y se reintenta al siguiente mientras D siga en la ventana (≤ 7 intentos). Un fallo sin respuesta (red, cooldown) se reintenta en el hueco siguiente, como en la lectura de futuras. A validar por el verificador o el titular.
- **F-SPEC-099-4** — E-7 se aplica también a la lectura de jornadas futuras: una respuesta inválida ya no sustituye la página servida, y la cadencia «una por día» cuenta desde la última respuesta (crudo). Se ajustó `test/rfef-real-schedule.test.ts` de explorer (parser falso con filas y J9 con lectura de cierre).
- **F-SPEC-099-5** — Si explorer se despliega el 29-11, la J10 (D = 22-11 = hoy − 7) entra aún en la ventana automática y se pide sola una vez. Es inocuo (la J10 está en la recuperación), pero desplegar ese día contradice la nota 3.
- **F-SPEC-099-6** — E-6b es conservador. También cuentan un masculino `LIVE_PROVISIONAL` con cualquier kickoff y uno de hoy sin hora legible. «Femenino» es un id canónico femenino o un nombre con «femen»; todo lo demás cuenta como masculino.
- **F-SPEC-099-7** — El comando crea un `RfefHttpClient` nuevo, igual que `capture-rfef-fixtures.ts`: no hereda el cooldown ni las sesiones que el planificador guarda en `explorer.runtime_state`. Mejora posible: negarse si el cooldown guardado sigue vivo. Destino: EPIC-MEJORA (opcional).
- **F-SPEC-099-8** — CA-2: un partido con resultado no lleva la insignia «Horario confirmado», sino el marcador y «Rematado»/«Finalizado». La spec no lo dice.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
**Hecho (2026-11-29, sdd-implementador).**
- **Explorer:** rama `feat/g1-jornadas-pasadas` (f30092a, 5281770). PR #7 abierto y **sin fusionar** (fusionar despliega). `npx vitest run` da 34 ficheros y 376 tests en verde; `npm run build` (tsc), en verde.
- **marcador.gal:** 01a335f, versión 0.15.0. Gates en worktree LF:
  - `npm run typecheck`: limpio.
  - `npm run lint`: «Checked 515 files… No fixes applied».
  - `npm run test`: 189 ficheros, 4934 passed y 6 skipped (3 son los de CA-3, a la espera del fixture).
  - `npm run build`: en verde en el árbol principal.

**Falta, por orden.**
1. Captura E-1 (F-SPEC-099-2), fuera de ventana masculina.
2. Revisión y fusión de explorer #7 por el titular (despliegue).
3. `npx tsx src/scripts/recover-rfef-jornadas.ts segunda-federacion-fem-g1 --jornadas 1-10`: primero sin `--go` (plan), después con `--go` fuera de ventana masculina (CA-5). Al ledger, la salida y el recuento de peticiones de `explorer.operational_logs`.
4. Guardar tal cual, en `src/sources/rfef/fixtures/export/`, el export de calendario y el de clasificación del mismo momento con el mismo sello (`calendar-…-<sello>.json`, `standings-…-<sello>.json`). Los tests de CA-3 entran solos; si no cuadran, PARAR.
5. Capturas gl/es de J1–J10 en `_qa/SPEC-099/`, y la J11 el 07-12.
