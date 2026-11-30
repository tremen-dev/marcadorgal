---
id: SPEC-106
tipo: spec
epica: EPIC-FIX
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-11-30, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-30, por: sdd-implementador}
  - {estado: en-progreso, fecha: 2026-11-30, por: sdd-verificador}
  - {estado: en-revision, fecha: 2026-11-30, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-11-30, por: sdd-verificador}
---
# SPEC-106 — Tercera con fecha y hora reales antes de la jornada y recuperación de los partidos perdidos

## Problema
El calendario declarado de Tercera RFEF G1 lleva el kickoff de relleno, domingo a las 17:00Z, hasta que el bot lo corrige después de jugarse (ADR-031). El motor mide la ventana y el directo contra ese kickoff (ADR-023 §5). La rfef dio `live` desde el inicio en 9 de 9 partidos en J10–J12. El motor lo vio en 0, 1, 0 y 0 de 9 en J10–J13: los partidos de mañana se quedan fuera de ventana y en los de tarde se pierden 50–80 min por `ambiguous_state`. Spike `docs/investigaciones/2026-11-30-rfef-en-partidos-sin-directo.md`, E3.

Con el día equivocado se pierde el partido entero. Seis partidos tienen el final en explorer pero no tienen Decision `finished`:

| Partido | Final | Se jugó | Estaba declarado |
|---|---|---|---|
| J12 `sarriana-silva` | 1-1 | 11-21 | 11-22 |
| J13 `pontevedra-b-celtiga` | 3-0 | 11-28 | 11-29 |
| J13 `somozas-alondras` | 4-3 | 11-28 | 11-29 |
| J13 `silva-celta-c` | 0-1 | 11-28 | 11-29 |
| J13 `lalin-boiro` | 0-1 | 11-28 | 11-29 |
| J13 `arenteiro-viveiro` | 3-0 | 11-29 a las 11:00Z | 11-29 a las 17:00Z |

En `arenteiro-viveiro` el motor guardó 739 observaciones `finished` idénticas, pero todas con más de 5 min (RN-01), así que nunca decidió. En `sarriana-silva` la corrección de ADR-031 llegó a las 16:01Z del 11-24, un minuto después de cerrarse su horizonte de 72 h (ADR-025). Explorer sí anuncia la fecha y la hora el miércoles anterior: lo hizo en 36 de 36 partidos de J10–J13 (ADR-042, Contexto).

## Usuarios / roles afectados
El público, que ve Tercera sin directo o con el día mal. El titular, que hoy corrige a mano.

## Criterios de aceptación
Los CA-1..CA-4 son tests Vitest sin red. Usan fixtures del repo: los crudos reales del bucket `raw` del export de 2026-11-28 (10:50Z) y de 2026-11-29 (10:50Z), con las filas J13 en `SCHEDULED`. El proveedor falso es el de `src/calendar/cli.test.ts`.
- **CA-1 (hora anunciada).** Dado el fichero declarado de J13, los dos crudos como `rowsByDay` y `now` = 2026-11-28T05:00Z, cuando se calculan las correcciones anunciadas de `tercera-rfef-g1`, entonces salen exactamente 9:
  - 11-28: `pontevedra-b-celtiga`→15:00Z, `somozas-alondras`→16:00Z, `silva-celta-c`→17:00Z, `lalin-boiro`→19:00Z.
  - 11-29: `arenteiro-viveiro`→11:00Z, `antela-montaneros`→15:30Z, `portonovo-villalbes`→16:00Z, `sarriana-atletico-arteixo`→16:00Z, `barco-estradense`→16:15Z.
- **CA-2 (nunca inventa).** Sobre el mismo fixture, un caso por cada supuesto. No se corrige el partido, y en los tres primeros casos se lista, cuando:
  - no hay fila;
  - dos filas lo emparejan;
  - `horaTexto` está vacío, no tiene forma `HH:MM` o es `00:00`;
  - la fila está `POSTPONED` o `SUSPENDED`;
  - su kickoff es pasado (eso es de ADR-031);
  - su kickoff cae en `now + 8 días` o más tarde;
  - es de `primera-division` (o de cualquier otra con importador).
- **CA-3 (idempotente).** Dado el fichero ya corregido con las 9 de CA-1, cuando se recalcula, entonces hay 0 correcciones y 0 líneas de diff.
- **CA-4 (bot).** Dado el proveedor falso con esas filas y el reloj fijado como en los tests de SPEC-071, cuando corre `calendario:sync -- 2026-27 --dry-run`, entonces:
  - salen las 9 líneas `~ <id>: <from> -> <to>` con URGENTE, `auto=si` y código 0;
  - si un día del export responde 503, sus partidos se quedan sin corregir, el código sigue siendo 0 y el diff de las otras cuatro competiciones no cambia.
- **CA-5 (recuperación, ADR-034).** El titular corre `historico:sync -- --desde 2026-11-21 --hasta 2026-11-29`, primero con `--dry-run` revisado y después sin él. Entonces, en producción:
  - los 6 partidos del Problema tienen la Decision vigente `finished`, con el marcador de la tabla y `confirmado`;
  - esa Decision sale de una observación `operator` con `raw_ref`;
  - su `matches.kickoff` es el real (ADR-031);
  - ningún otro partido cambia fuera de la lista del dry-run aprobado.

  Evidencia en el ledger: la salida del dry-run y un `SELECT`.
- **CA-6 (campo, antes de la jornada).** En la J14 de Tercera, antes de su primer kickoff, el `matches.kickoff` de producción de cada partido que explorer anuncia con hora es su `fechaIso`+`horaTexto` (Europe/Madrid). La lista de explorer sale del evento `MATCH_DISCOVERED` de `explorer.match_events`. Se exige 9 de 9 de los anunciados, y el PR del bot que lo llevó se fusionó solo.
- **CA-7 (campo, directo).** En esa jornada, ≥ 8 de los 9 partidos tienen una Decision `live` con `decided_at` ≤ `matches.kickoff` + 10 min. Se descuentan los aplazados y los suspendidos. Si explorer tiene una incidencia (intentos `rfef` fallidos ≥ 15 min seguidos entre el primer kickoff y el último kickoff + 20 min), la medición pasa a la jornada siguiente y se anota. Evidencia: el `SELECT` por partido en el ledger.

## Entidades y reglas afectadas
ADR-042 (lo que aquí se ejecuta), ADR-031 (el pasado, sin cambios), ADR-034 (CA-5), ADR-023 §5 y ADR-025 (sin cambios), SPEC-015 H-1, SPEC-070 y SPEC-090 CA-1 (Tercera sigue saliendo del fichero declarado). RN-01, RN-02, D-3, D-9. **Calendario declarado** y **Ventana** de `dominio.md`. Toca `src/` y `tools/`: versión `patch` (ADR-028).

## Fuera de alcance
- `antela-montaneros` (0-0) y `barco-estradense` (1-0) de J13, que siguen `finished · provisional · RN-02`. La causa es otra: explorer los tiene en `LIVE_PROVISIONAL` desde el 11-29 y nunca leyó el `FINISHED`. Para Tercera no hace la lectura de cierre de SPEC-099 (`pages: ['calendario']`). ADR-034 no puede corregirlos sin ese `FINISHED`.
- Las alertas de alias del 11-07 (`montaneros-portonovo`, `antela-silva`). Son `unknown_match` por nombre y terminan a las 15:30Z, el mismo minuto del commit de SPEC-054 (6c7f69a). Desde entonces no ha habido ninguna más de Tercera. Ya está resuelto.
- Que una observación `finished` rancia se reinserte en cada tick (739 en `arenteiro-viveiro`). Este arreglo quita el disparador; el deduplicado va a EPIC-MANT.
- Marcar en la web «hora por confirmar».
- Importar Tercera de `/api/export/calendar`.
- Cambios en explorer.

## Notas para el gate humano
1. **ADR-042 es la decisión.** Revisa el ámbito (solo Tercera), el horizonte de 8 días y que la corrección se fusione sola.
2. **CA-5 lo lanza el titular.** `historico:sync` no filtra por competición: el dry-run puede listar más partidos de esas fechas (por ejemplo, Segunda J13 con explorer caído). Hay que aprobar o recortar esa lista antes de correrlo sin `--dry-run`.
3. **Plazo.** Para medir CA-6 y CA-7 en J14 (5 y 6 de diciembre), esto tiene que estar en producción antes de la ejecución del bot del miércoles 12-02, la primera después de que explorer anuncie la jornada. Como tarde, antes de la del sábado 12-05 a las 05:00Z. Si no llega, se mide en J15.
