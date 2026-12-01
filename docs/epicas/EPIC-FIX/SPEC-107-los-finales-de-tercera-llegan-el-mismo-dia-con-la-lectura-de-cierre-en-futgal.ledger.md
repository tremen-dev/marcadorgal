---
id: SPEC-107
tipo: ledger
epica: EPIC-FIX
---
# Ledger — SPEC-107 Los finales de Tercera llegan el mismo día con la lectura de cierre en futgal

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-107-finales-tercera-futgal` (marcador.gal). Explorer: `feat/tercera-cierre-futgal` en `marcadorgal-explorer`, desde `main` ae63d9d, sin push ni merge.

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| E-1 | explorer `src/scraper/parsers/jornada-parser.ts` (opción `finishedRequiresLegibleScore`); `src/scripts/capture-rfef-fixtures.ts` (job `jornada-3rfef-g1`); captura real `test/fixtures/futgal_jornada_3rfef_g1_j13_20261201.html` (a50d301) | explorer `test/tercera-cierre-futgal.test.ts` (3 casos: 9 filas FINISHED; anomalía en memoria no sale FINISHED; sin la opción no cambia); `test/capture-rfef-fixtures.test.ts` («jornada-3rfef-g1 pide NFG_CmpJornada…») | | ❌ |
| E-2 | explorer `src/sync/tercera-closing-read.ts` (`terceraJornadaToClose`, `isClosingReadDue`); `src/sync/scheduler.ts` (`runTerceraClosingReadIfDue`, `lastTerceraClosingReadAtMs` en `runtime_state`) (8afd3e0) | explorer `test/tercera-cierre-tick.test.ts` › «E-2 cuándo se pide…» (5 casos: +104/+105/+540/+541, estados finales, otro día/grupo; cooldown de la RFEF y 1 petición cada 5 min; deja de pedir) | | ❌ |
| E-3 | explorer `src/sync/tercera-closing-read.ts` (`runTerceraClosingRead`, `isLegibleFinal`) (8afd3e0) | explorer `test/tercera-cierre-tick.test.ts` › «E-3 qué se aplica» (4 casos: crudo antes de `processBatch` y 2 `MATCH_FINISHED`; export HTTP con `lastSeenAt` = lectura; en juego/ilegible no cambia nada; página vacía) | | ❌ |
| E-4 | explorer `src/backfill/backfill.ts` (`parseBackfillArgs`, «Cierres (MATCH_FINISHED)» en el informe); `src/scripts/backfill.ts` (147a8eb). **Ejecución en producción: pendiente del titular, y hoy se pararía (F-SPEC-107-1)** | explorer `test/backfill-tercera-j13.test.ts` (argumentos del titular; `--dry-run` sobre la captura real y el estado del 11-29 18:22Z: exactamente 2 `MATCH_FINISHED`, 3 sin cambios, 4 fuera de rango, nada escrito) | | ❌ |
| CA-1 | `src/sources/rfef/fixtures/export/export-2026-11-29-2026-11-29T1822Z.json`, `export-2026-11-29-2026-11-30T0305Z.json` (crudos reales del bucket `raw`) y su README. Sin cambios de producto (3868a15) | `src/ingest/tercera-cierre.spec107.test.ts` (4 casos: lo que dicen los cuerpos; +120 → `finished · provisional · RN-02`; FINISHED → `finished · confirmado · RN-12` 1-2; FINISHED antes de +120 → `finished · confirmado · RN-01`). Salvedad F-SPEC-107-2 | | ❌ |
| CA-2 | — (campo, del titular) | `SELECT` de «Cómo retomar». Estado a 2026-12-01 00:3xZ en F-SPEC-107-1 | | ❌ |
| CA-3 | — (campo, J14 del 5-6 dic) | `SELECT`s de «Cómo retomar» | | ❌ |

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-107/. Informe HTML opcional: _qa/SPEC-107/informe.html -->

## Salvedades / follow-ups
- **F-SPEC-107-1 (para el titular, antes de E-4).** La premisa de E-4/CA-2 ya no se cumple. `SELECT` de solo lectura (2026-12-01): explorer cerró los dos partidos con el descubrimiento nocturno del **2026-11-30 03:00:50Z** (`match_events` `MATCH_FINISHED`: `antela` 0-0 → 0-1, `barco` 1-0 → 1-2). En marcador.gal la Decision vigente ya es `finished · confirmado · RN-12`: `antela-montaneros` v4 0-1 (03:00:50.786Z) y `barco-estradense` v5 1-2 (03:00:50.902Z), sin observación `operator`. Los marcadores coinciden con el acta de futgal (captura de E-1). Hoy el `--dry-run` de E-4 listaría **0** `MATCH_FINISHED` (las 5 filas del 11-29 «sin cambios»). Por la regla de E-4 («si lista otra cosa, se para»), no hay que correrlo en real. CA-2 se cumple, pero por el descubrimiento y no por E-4.
- **F-SPEC-107-2 (CA-1).** La fila `FINISHED` del fixture no es «posterior a E-4»: E-4 no se ha corrido. Es el export real del 11-30 03:05Z, cuyo `FINISHED` escribió el descubrimiento (panel de la RFEF). El contrato del export no distingue el origen y el marcador (1-2) es el del acta en futgal. Si el verificador exige un export escrito por la lectura de futgal, se completa con el primer cierre real de ADR-043 (J14): un crudo `raw/rfef/2026-12-0[56]/…` con un `FINISHED` de Tercera cuyo `lastSeenAt` coincida con un `raw_readings` `tercera_cierre`.
- **F-SPEC-107-3 (explorer, fuera de los CA).** El cliente de futgal del planificador no guarda su sesión en `runtime_state`. Cada instancia nueva de Vercel abre sesión en futgal.es (~20 s por salto, `handshakeTimeoutMs` 45 s), igual que ya pasa con el calendario de Tercera. Destino: EPIC-MEJORA, si CA-3 enseña latencias o fallos por el handshake.
- **F-SPEC-107-4 (explorer).** La lectura de cierre reindexa la fila compuesta del panel a `acta:<CodActa>` y deja los nombres de futgal en mayúsculas (`C.D. BARCO`), como ya hacía el back-fill de J1–J12. marcador.gal los resuelve igual: el alias normaliza y la fila conserva sus ids canónicos. No se probó con un export real escrito así. Se ve en la J14.

## Cómo retomar (handoff)
Hecho: E-1, E-2, E-3 y la herramienta de E-4 en explorer, en la rama `feat/tercera-cierre-futgal` (a50d301, 8afd3e0, 147a8eb). Tiene 393 tests en verde (`npx vitest run`) y `tsc` limpio. **Sin push ni merge: fusionar a `main` despliega a producción y lo decide el titular.** En marcador.gal, CA-1 en `ft/SPEC-107-finales-tercera-futgal` (3868a15 y siguientes), versión 0.16.1.

Falta (titular):
1. **Desplegar explorer** antes del 5 dic (merge de `feat/tercera-cierre-futgal`). Sin eso, CA-3 no mide.
2. **E-4: leer F-SPEC-107-1 primero.** Si aun así se quiere correr, desde `marcadorgal-explorer`, con la `DATABASE_URL` de producción y fuera de ventana de partidos, el seco primero:
   `npm run backfill -- --desde 2026-11-29 --hasta 2026-11-29 --jornadas 13 --solo futgal --dry-run`
   Mira «Cierres (MATCH_FINISHED): N» al final del informe (`logs/backfill/informe-seco-*.txt`). Solo si N = 2 y son `ANTELA F.C.` y `C.D. BARCO`, quita `--dry-run`. Hoy saldrá N = 0, así que se para.
3. **CA-2:** vale el `SELECT` de solo lectura de abajo, y se puede correr ya. Hoy da v4/v5 `finished · confirmado · RN-12`, 0-1 y 1-2, `obs_operator = false`.
   ```sql
   select m.id, d.version, d.status, d.home_score, d.away_score, d.qualifier, d.rule, d.decided_at,
          exists(select 1 from public.observations o where o.match_id = m.id and o.source_id = 'operator') as obs_operator
   from public.matches m
   join lateral (select * from public.decisions x where x.match_id = m.id order by x.version desc limit 1) d on true
   where m.id in ('tercera-rfef-g1-2026-27-j13-antela-montaneros', 'tercera-rfef-g1-2026-27-j13-barco-estradense');
   ```
4. **CA-3 en la J14 (5 y 6 dic).** Al día siguiente, todo en solo lectura:
   ```sql
   -- (a) primera Decision finished·confirmado por partido
   select m.id, min(d.decided_at) filter (where d.status = 'finished' and d.qualifier = 'confirmado') as confirmado_at
   from public.matches m join public.decisions d on d.match_id = m.id
   where m.competition_id = 'tercera-rfef-g1' and m.round = 14 group by m.id order by m.id;
   -- (b) kickoff real = fecha_partido + hora_texto (Europe/Madrid) de la fila FINISHED de explorer
   select match_key, cod_acta, fecha_partido, hora_texto, estado, goles_local, goles_visitante, last_seen_at,
          ((fecha_partido::text || ' ' || hora_texto)::timestamp at time zone 'Europe/Madrid') as kickoff_real
   from explorer.matches where cod_grupo = '26991073' and jornada = '14' order by fecha_partido, hora_texto;
   -- (c) peticiones a futgal del día y huecos (≥ 15 min seguidos sin crudo con partidos esperando = fallo de futgal)
   select (captured_at at time zone 'Europe/Madrid')::date as dia, count(*), min(captured_at), max(captured_at)
   from explorer.raw_readings where cycle_type = 'tercera_cierre'
     and captured_at >= '2026-12-04T23:00:00Z' and captured_at < '2026-12-06T23:00:00Z' group by 1 order by 1;
   select captured_at, status_code, bytes, match_count,
          captured_at - lag(captured_at) over (order by captured_at) as hueco
   from explorer.raw_readings where cycle_type = 'tercera_cierre'
     and captured_at >= '2026-12-04T23:00:00Z' and captured_at < '2026-12-06T23:00:00Z' order by captured_at;
   ```
   Cumple si `confirmado_at − kickoff_real ≤ 180 min` en ≥ 8 de 9, sin contar aplazados ni suspendidos. Un hueco ≥ 15 min en (c), entre el primer kickoff + 105 y el último + 180, mientras quedaba algún partido sin final, mueve la medición a la J15. Mira también `TERCERA_CLOSING_READ_ERROR` en los logs de Vercel.
