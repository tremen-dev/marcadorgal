---
id: SPEC-107
tipo: spec
epica: EPIC-FIX
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-12-01, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-12-01, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-12-01, por: sdd-verificador}
---
# SPEC-107 — Los finales de Tercera llegan el mismo día con la lectura de cierre en futgal

## Problema
En Tercera RFEF G1, el final llega en el día en 4 o 5 de cada 9 partidos (spike `docs/investigaciones/2026-11-30-rfef-en-partidos-sin-directo.md`, E2 y E4). El resto llega con el descubrimiento nocturno de explorer (~03:00Z) o no llega nunca. Causa, en el código de explorer (`main` ae63d9d): Tercera (grupo `26991073`, de la RFGF) solo se lee en el panel en juego de la RFEF. El ciclo `today_groups` excluye los grupos `2699…` (`scheduler.ts`), así que la regla de partidos varados (PR #3) no los relee. La lectura de cierre de SPEC-099 solo existe para `segunda-federacion-fem-g1`: `RFEF_GROUP_SOURCES['tercera-rfef-g1'].pages = ['calendario']`. Además, es del día siguiente y alimenta `/api/export/calendar`, no `/api/export/matches`. Cuando el partido sale del panel antes del `FINISHED`, la fila se queda en `LIVE_PROVISIONAL`. En la J13, `antela-montaneros` tuvo su última lectura a +125 y `barco-estradense` a +127. La RFEF tuvo a explorer en cooldown de 19:01Z a 21:55Z, y el descubrimiento del 11-30 ya leyó la J14. Los dos siguen `finished · provisional · RN-02` (0-0 y 1-0). futgal sí tenía la J13 con marcadores: el `calendario:26991073` guardado a las 22:11Z los trae.

## Usuarios / roles afectados
El público, que ve un final provisional y a veces erróneo. El titular, que lo corrige a mano.

## Criterios de aceptación
**En explorer** (repo propio, sin sdd; Vitest sin red, con `buildApiServer` + `app.inject` y fixtures). Lo decide ADR-043.
- **E-1 (parser).** Dada una captura real de `NFG_CmpJornada` de futgal para la J13 de Tercera G1, cuando la lee `JornadaParser`, entonces da 9 filas. Los partidos con acta cerrada salen `FINISHED` con los dos goles desofuscados. Uno con anomalía de desofuscado no sale `FINISHED`.
- **E-2 (cuándo se pide).** Dado un partido de `tercera-rfef-g1` de hoy (Madrid), sin `FINISHED`/`POSTPONED`/`SUSPENDED`, entre +105 y +540 min de su `horaTexto`, cuando corre el tick, entonces se pide su jornada a futgal, como mucho una vez cada 5 min. Hay 0 peticiones si ningún partido cumple, para otros grupos y antes de +105. Con el cliente de la RFEF en cooldown se pide igual. Nunca va a `marcadores.rfef.es`.
- **E-3 (qué se aplica).** Primero se guarda el crudo (`raw_readings`). Después, solo las filas `FINISHED` con marcador legible pasan por `processBatch`: `explorer.matches` queda `FINISHED`, con evento `MATCH_FINISHED`. El export de partidos da esa fila con `lastSeenAt` = instante de la lectura de futgal. Una fila en juego o programada de futgal no cambia nada.
- **E-4 (recuperación J13).** El titular corre `npm run backfill -- --desde 2026-11-29 --hasta 2026-11-29 --jornadas 13 --solo futgal`, primero con `--dry-run`. El dry-run lista exactamente 2 cambios `MATCH_FINISHED`, los de `antela-montaneros` y `barco-estradense`, y el resto sin cambios. Si lista otra cosa, se para. Sin `--dry-run`, las dos filas quedan `FINISHED` con el marcador del acta.

**En marcador.gal.** No cambia el código de producto. El tick y el barrido de ADR-025 ya llevan un `FINISHED` a `finished` (RN-02, RN-12).
- **CA-1 (contrato, Vitest sin red).** Se usan crudos reales del bucket `raw` (fixtures en `src/sources/rfef/fixtures/export/`): `barco-estradense` en `LIVE_PROVISIONAL` del 11-29 y el export con `FINISHED` posterior a E-4. Con `replay()`, a kickoff + 120 sale `finished · provisional · RN-02`. Al llegar la fila `FINISHED`, sale `finished · confirmado · RN-12` con el marcador de futgal. Un `FINISHED` que llega antes de +120 da `finished · confirmado`.
- **CA-2 (recuperación en producción).** Tras E-4, y antes de que se cierre su horizonte de 72 h (ADR-025; como pronto, 2026-12-02 15:30Z), `antela-montaneros` y `barco-estradense` tienen la Decision vigente `finished · confirmado`, regla `RN-12`, con el marcador de E-4 y sin observación `operator`. Evidencia: un `SELECT` en el ledger. **Si el horizonte se cierra antes de E-4**, E-4 y CA-2 de estos dos partidos quedan como residual en el ledger (⚠️). El titular contrasta los dos marcadores con el acta: si coinciden, se aceptan `provisional`; si no, se corrigen con ADR-034.
- **CA-3 (campo).** En una jornada real de Tercera con ADR-043 en producción, ≥ 8 de 9 partidos tienen una Decision `finished · confirmado` con `decided_at` ≤ kickoff real + 180 min. Kickoff real = `fechaIso` + `horaTexto` de la fila `FINISHED` de explorer (Europe/Madrid). Se descuentan los aplazados y los suspendidos. Si futgal falla ≥ 15 min seguidos entre el primer kickoff + 105 y el último + 180, la medición pasa a la jornada siguiente. Evidencia en el ledger: un `SELECT` por partido y el número de peticiones a futgal del día (`explorer.raw_readings`).

## Entidades y reglas afectadas
ADR-043 (decisión), ADR-023 §2, §4 y §5, ADR-025 (horizonte, barrido), ADR-031 y ADR-042 (kickoff, sin cambios), SPEC-099 (lectura de cierre femenina, sin cambios). RN-01, RN-02, RN-12, D-6, D-9. Producción, solo `SELECT`. CA-1 toca `src/` (tests y fixtures): versión `patch` (ADR-028).

## Fuera de alcance
- El directo de Tercera (marcador congelado al descanso, spike E2): va a EPIC-010.
- Los `LIVE_PROVISIONAL` colgados de otras competiciones (F-SPEC-099-9).
- Las otras cuatro competiciones, el femenino y `/api/export/calendar`.
- Los 6 partidos de SPEC-106 CA-5.

## Notas para el gate humano
1. **ADR-043 es la decisión.** Revisa que explorer pida a futgal el día de partido: es la RFGF, no la RFEF, y hoy ya se pide su calendario cada 12 h.
2. **Captura de E-1.** *Autorizada (titular, 2026-11-30):* una petición real a futgal de la J13, fuera de ventana masculina, para el fixture.
3. **Sin prisa (titular, 2026-11-30).** La spec va en su orden, detrás de SPEC-106. No se adelanta para llegar al horizonte del 2026-12-02 a las 15:30Z. Si no llega, se aplica el residual de CA-2. Fuera de plazo, ADR-034 §3 no escribe nada si el marcador coincide.
4. **Orden con SPEC-106 CA-5.** Primero E-4, después el barrido (≤ 5 min) y por último el `historico:sync` de 11-21..11-29.
5. **Medición.** CA-3 se mide en J14 (5 y 6 de diciembre) si explorer se despliega antes. No mide antes de jugarse lo que hace el directo: eso es de SPEC-106 CA-7.
