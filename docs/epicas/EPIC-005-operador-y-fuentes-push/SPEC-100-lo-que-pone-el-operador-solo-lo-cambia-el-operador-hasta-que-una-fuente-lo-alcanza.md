---
id: SPEC-100
tipo: spec
epica: EPIC-005
estado: aprobada
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado: H-1 = sí}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
---
# SPEC-100 — Lo que pone el operador solo lo cambia el operador hasta que una fuente lo alcanza

## Problema
`decide` (`src/decide/engine.ts`) solo mira observaciones de < 5 min (RN-01). Una corrección del operador caduca a los 5 min y la fuente vuelve a ganar. Un 2-1 fantasma corregido a 1-1 reaparece, porque RN-03 solo impide bajar. Al cierre forzoso de RN-02 manda el marcador fresco de la rfef, que en Tercera se queda congelado desde el descanso (spike de EPIC-010, E2). Y mientras la observación del operador está fresca, el minuto no avanza. Lo decide ADR-041 §3. SPEC-101 a SPEC-105 se apoyan en esta.

## Usuarios / roles afectados
Operador (sus correcciones aguantan), público (no ve volver el error) y motor.

## Criterios de aceptación
Vitest sin red en `src/decide/` (instantes con `shiftInstant`) y `test:db` para la columna. «Del operador» = su dueño es `operator`.
- **CA-1 (dueño del estado)**: Hay una migración aditiva `decisions.status_source_id text`, nula en las filas anteriores. `Decision` gana `statusBy` (`SourceId` nulo, por defecto `null`) e `insertDecision` lo escribe. El motor lo rellena como `scoredBy` (ADR-011 §2): si el estado cambia, el dueño es la ganadora; si no cambia, se conserva. En RN-02 y RN-05 queda `null`. `test:db`: una Decision insertada se lee con su `statusBy`.
- **CA-2 (no sube)**: Dado `live 1-1` con el lado local del operador y su observación de hace 10 min, cuando la rfef fresca da `live 2-1` al minuto 60, entonces se publica `1-1` al minuto 60 con `rule: operator`. `observationIds` = [la del operador, la de la rfef]: la primera id de una Decision sostenida por el operador es siempre la suya. Se abre `conflict` con `{operator, source, sourceId}`.
- **CA-3 (no baja)**: Igual que CA-2, pero con la rfef en `live 0-1`: se publica `1-1` y se abre `regression`, como hoy (RN-03).
- **CA-4 (estado)**: Dado `live` del operador, cuando la rfef fresca da `scheduled`, entonces sigue `live` y se abre `conflict`. Lo mismo con `postponed`. Con `finished`, se publica `finished`, `statusBy` pasa a `rfef` y los lados siguen CA-6. Un caso por estado.
- **CA-5 (traspaso)**: Dado `live 1-0` con el lado local del operador y la rfef en `0-0`, cuando la rfef da `1-0`, entonces se escribe una Decision con la misma tupla, `rule: RN-01`, `scoredBy.home = rfef` y las dos ids, aunque la tupla no cambie (precisa ADR-009 §2). Después, un `2-0` de la rfef se publica por RN-01 sin alerta. Un `statusBy = operator` se traspasa igual cuando la rfef da el mismo estado.
- **CA-6 (cierre, ADR-041 §3e)**: Dado `live 1-1` con el lado local del operador, cuando la rfef da `finished 2-1`, entonces se publica `finished 1-1`: el local, del operador; el visitante, de la rfef. Se abre `conflict`.
- **CA-7 (el reloj no se congela)**: Dado un `live 1-0` fresco del operador al minuto 30, con la rfef fresca en `live 0-0` al minuto 33 y sin descanso, entonces se publica `1-0`, minuto 33, sin descanso, `rule: operator`, con las ids [operador, rfef]. Sin ninguna fuente `live` fresca, salen el minuto y el descanso del operador.
- **CA-8 (cierre forzoso y silencio)**: Dado `live 1-0` con el lado local del operador y la rfef fresca en `live 0-0`, cuando se llega a kickoff + 120, entonces RN-02 publica `finished 1-0 · provisional` y abre `forced_finish`: un lado del operador no lo pisa el marcador fresco. RN-05 se dispara como hoy y conserva los dueños.
- **CA-9 (dos operadores, ADR-041 §3g)**: Dadas dos observaciones `operator` de dos actores distintos, la más reciente gana (RN-01 a igual prioridad), el dueño sigue siendo `operator` y no se abre `conflict` entre ellas. El motor no lee `actor_id`.
- **CA-10 (lo de siempre sigue igual)**: Los tests del motor sin operador pasan sin cambiar lo que esperan. Los que esperaban que el operador caducase a los 5 min se listan en el ledger y cambian. `replay:jornada` sobre un fixture sin operador da las mismas Decisions. La valla de pureza (`src/arch/decide-purity.test.ts`) sigue en verde.
- **CA-11 (gates)**: `npm run gates` en verde. Versión `minor` (feat, ADR-028).

## Entidades y reglas afectadas
Decision, Observation y Operador (`dominio.md`); RN-01, RN-02, RN-03, RN-05, RN-06 y RN-07; D-5 y D-6; ADR-009 §2-§4, ADR-010 §1, ADR-011, ADR-019 y ADR-041 §3.

## Fuera de alcance
Escribir observaciones del operador (SPEC-101). La pantalla (SPEC-103). Cerrar las alertas (SPEC-104). Una fuente < 50 (EPIC-010, bloqueada): esta spec solo da propiedad fuerte a `operator`, que hoy incluye a los colaboradores invitados.

## Notas para el gate humano
1. **Depende de ADR-041** (borrador). CA-6 y CA-8 aplican su H-1, que el titular contestó «sí» el 2026-11-30: un lado del operador sobrevive al cierre (criterio 6 de la épica).
2. Al aprobar ADR-041, sdd-arquitecto enmienda RN-01, RN-02 y RN-03 en `reglas.md` y el no-negociable del cierre en `FOUNDATION.md`, con el texto de ADR-041 §3e.
3. En Tercera, la rfef da `live 0-0` congelado todo el partido (spike, E2). Con un operador que suma, `regression` queda abierta hasta el final. Es una sola alerta por partido, porque se deduplica por clase.
4. Si la fuente no alcanza nunca al operador, el partido queda en sus manos hasta el final.
