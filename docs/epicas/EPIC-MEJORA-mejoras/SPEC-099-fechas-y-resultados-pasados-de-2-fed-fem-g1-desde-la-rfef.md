---
id: SPEC-099
tipo: spec
epica: EPIC-MEJORA
estado: en-revision
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-29, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-29, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-11-29, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-29, por: sdd-implementador}
---
# SPEC-099 — Fechas y resultados pasados de 2ª Fed. Fem. G1 desde la RFEF

## Problema
En `/calendario|competicion/segunda-federacion-fem-g1` las J1–J9 (63 partidos, todos jugados: 126 PJ en la clasificación del 17-11) salen «Data por confirmar» y sin resultado. Explorer solo pide la página `NFG_CmpJornada` de jornadas **futuras** (`refreshDueJornada`, hoy..+10 días), solo sirve las de −7..+10 días (`getJornadaSlots`) y `parseRfefJornadaSchedulePage` tira el marcador que `JornadaParser` ya desofusca. Además el contrato de calendario no tiene campo de resultado y `CalendarView` no pinta ninguno.

## Usuarios / roles afectados
Público de las páginas de competición y calendario de G1 (gl y es). Titular (operación de explorer).

## Criterios de aceptación
«Página de jornada» = `NFG_CmpJornada` de G1 guardada en `explorer.rfef_group_pages` (`jornada:33836147:<N>`). «Último día» de una jornada = el más tardío de sus días (real si se conoce, si no el nominal). «Lectura de cierre» = página pedida en o después del día siguiente (Madrid) a su último día. «Partido cerrado» = fila con `wid2_resultado_cerrada` y los dos goles legibles (sin anomalía de desofuscación). «Jornada congelada» = con lectura de cierre cuyos 7 partidos del calendario están cerrados. **E-n**: en explorer (vitest de su repo con fixtures, sin red; commit y salida al ledger). **CA-n**: en marcador.gal (Vitest, explorer inyectado, reloj = `nowIso`).
- **E-1 (crudo y parser)**: se captura una J9 real con `capture-rfef-fixtures.ts jornada-2fedfem-g1 --jornada 9` (fecha y comando al ledger). Con ella, la página da 7 filas con día, hora y `result {home, away}`; con la J10 de `rfef_jornada_2fedfem_g1_j10_20261117.html` (previa), 7 filas sin `result`. Fila en juego, programada o con anomalía → sin `result` (anomalía con log); nunca un 0-0 por defecto.
- **E-2 (contrato de calendario)**: `ImportedCalendarMatch` gana `homeScore?`/`awayScore?` (enteros ≥ 0, los dos o ninguno), solo desde partidos cerrados de una lectura de cierre; ese partido lleva el día y la hora de esa página y `dateConfirmed: true`. Un partido no cerrado en una lectura de cierre no aporta nada: queda como hoy (nominal o día del panel). Aplazado según el panel: sigue mandando el panel.
- **E-3 (todas las pasadas)**: el export lee las páginas guardadas de toda jornada con fecha nominal ≤ hoy + 10 días, no solo las de los últimos 7. Con J1–J9 guardadas y reloj `2027-03-01`, siguen saliendo con fecha y resultado.
- **E-4 (congelada)**: una jornada congelada no se vuelve a pedir nunca, ni el planificador ni el comando (E-6). Test con fetcher espía: 0 llamadas.
- **E-5 (cierre automático, J10+)**: en el hueco femenino (`refreshDueJornada`, misma cola, pacing y cooldowns, ≤ 1 página por hueco, solo sin partidos femeninos en ventana), una jornada cuyo último día D cumple hoy−7 ≤ D ≤ hoy−1 y sin lectura de cierre se pide una vez; con lectura de cierre ya no se pide más, congelada o no. Las de D < hoy−7 nunca se piden solas. La lectura de jornadas futuras no cambia; el masculino y `femLivePollIntervalSec` no cambian. Reloj falso: la J11 (D = 06-12) se pide en el primer hueco del 07-12 y no el 08-12; la J9, nunca.
- **E-6 (recuperación de una vez)**: comando `src/scripts/recover-rfef-jornadas.ts <competición> --jornadas 1-10`: sin `--go` no toca la red y lista jornadas y peticiones previstas; con `--go` usa `RfefHttpClient` tal cual (sesiones, pacing, cooldowns, proxies, `RFEF_JORNADA_METHOD`), salta congeladas y jornadas con D ≥ hoy, para en seco al primer error o cooldown sin reintentar, y escribe por jornada «N: cerrados x/7». No toca `explorer.matches`, webhooks ni `system_config`. Es también la vía para releer a mano una jornada no congelada (nota 2).
- **E-6b (masculino primero)**: con `--go` y sin `--force`, el comando se niega (código ≠ 0, 0 peticiones) si, según lo que explorer ya tiene guardado y sin red, hay algún partido de competición masculina con kickoff en [now − 3 h, now + 30 min]; si no puede saberlo (base caída), también se niega. Con `--force` corre igual y lo anota en su salida. Test con reloj y almacén falsos: partido masculino a K+60 → se niega y el fetcher espía tiene 0 llamadas; con `--force` → pide; sin partidos en ventana → pide.
- **E-7 (D-9 y crudo)**: cada respuesta se guarda cruda (url, sha256, instante) antes de parsear; la página que sirve el export solo se sustituye por una con la jornada pedida y ≥ 1 fila legible. Un fallo (red, 0 bytes, cooldown, estructura) no borra ni cambia lo servido y cuenta como «sin lectura de cierre».
- **CA-1 (cliente)**: `OfficialCalendarResponse.matches[]` declara `homeScore?`/`awayScore?`; un par incompleto o no entero se ignora (sin resultado, sin error). Fixture: export real de calendario de G1 tras la recuperación, guardado tal cual (comando y fecha al ledger).
- **CA-2 (página)**: un partido con resultado pinta su día y hora (o día + `competitions.tbdTime`), el marcador «2–1» y `status.finished` («Rematado»/«Finalizado») como texto, en `/calendario` y en la vista previa de `/competicion`, gl y es. Sin resultado, igual que SPEC-091 CA-7.
- **CA-3 (verdad cruzada)**: con el fixture de CA-1, los 70 partidos de J1–J10 tienen resultado y `dateConfirmed: true`. (a) La tabla reconstruida con J1–J9 (Pts, PJ, G-E-P, GF-GC por equipo) coincide fila a fila con `standings-segunda-federacion-fem-g1-2026-27-2026-11-17T1220Z.json` (tomada entre J9 y J10). (b) Junto al fixture de CA-1 se guarda tal cual el export de clasificación del mismo momento; si su suma de PJ es 140 (J1–J10 completas, antes de la J11 del 06-12), la tabla de J1–J10 coincide con ella fila a fila; si no es 140, (b) no se evalúa, se anota y J10 solo se comprueba con (a) más sus 7 cerrados. Si algo no cuadra, PARA y se devuelve: ningún resultado se corrige a mano.
- **CA-4 (sin regresión)**: `liga-f` y los calendarios sin resultado dan la misma vista; la xornada no lee `homeScore` del calendario; tests de SPEC-086/088/089/091/097/098 verdes; `npm run gates` verde.
- **CA-5 (campo)**: tras `--go` en producción, capturas gl y es de J1–J10 en `_qa/SPEC-099/`; en el ledger, salida del comando y recuento de peticiones de los logs de explorer. Y el 07-12, la J11 con resultados sin intervención.

## Entidades y reglas afectadas
D-2, D-8, D-9 (FOUNDATION); ADR-039 (femenino desde explorer); SPEC-070 (identidad), SPEC-089 CA-6, SPEC-091 CA-3/CA-7. Toca en marcador.gal `src/lib/explorer-client.ts`, `CalendarView`, tests. ADR-028: `minor`.

## Fuera de alcance
- Resultados de G1 en semanas pasadas de la xornada (SPEC-072) y en `/directos`: follow-up F-SPEC-099-1, spec posterior de EPIC-MEJORA (decisión del titular, 2026-11-29). Goleadores de G1.
- Otros grupos (Tercera G1, 1ª Fed. Fem.); `explorer.matches` y el backfill de explorer.
- Relecturas automáticas de una jornada no congelada (nota 2).

## Notas para el gate humano (decisiones del titular, 2026-11-29)
1. **Épica: EPIC-MEJORA**, no FIX ni MANT. FIX pide daño demostrado y «Data por confirmar» es verdad (D-9 intacta); MANT pide un modo de fallo de algo que ya existe, y el resultado en el calendario nunca existió. Es capacidad pequeña con contrato de explorer, como SPEC-098.
2. **Una sola lectura de cierre** — *decidido*: un partido no cerrado (aplazado, acta tardía) queda como hoy; sin segunda lectura automática; se relanza E-6 a mano para esa jornada.
3. **J10** — *decidido*: entra en la recuperación (`--jornadas 1-10`); su día siguiente (23-11) queda fuera de la ventana de E-5. Verdad cruzada en CA-3 (a)/(b).
4. **Coste RFEF (una vez)**: E-1 = 1 página + 1 handshake (3 saltos, hasta 5) ≈ 4; E-6 = 10 páginas + 2 sesiones (tope 8 peticiones/sesión) × 3–5 saltos ≈ 16–20. Total ≈ 20–24, a 3,5 s de pacing y ~20 s por salto: unos 3–5 min. Recurrente: +1 página por jornada (J11–J26: 16 en la temporada) dentro del hueco femenino, sin sesiones extra.
5. **Sin ADR** — *decidido*: dos campos opcionales en el contrato de calendario, como `dateConfirmed` (SPEC-091 nota 3). Alcance: solo calendario y vista previa de competición. Textos: sin claves nuevas (`status.finished`).
6. **E-5 corre**: el titular leyó `/api/config` de producción el 2026-11-29: `fem-galicia` `enabled:true`, `femLivePollIntervalSec` 300 (`runFemaleSlotIfDue` sale antes si no hay target femenino encendido).
7. **Masculino primero** — *decidido*: E-6b; el comando se niega con masculino en ventana salvo `--force`.
