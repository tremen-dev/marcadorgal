---
id: ADR-040
tipo: adr
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado con las decisiones del titular: actor_id en la fila}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# ADR-040: Goleadores por fuente: observaciones de gol append-only y lista publicada por prioridad

- Deciders: sdd-arquitecto propone (2026-11-30) por la pieza 1 de EPIC-005 (criterio 3 y riesgo «goleadores mutables»). El titular no objeta H-1 ni H-2 (2026-11-30), que quedan como supuesto aceptado. Falta la aprobación del ADR.
- Specs relacionadas: SPEC-102 (lo implementa), SPEC-101 (la fuente push que escribe), SPEC-103 (pantalla). **Precisa** ADR-034 §5 (`match_goals` gana fuente y crudo) y ADR-014 §4 (una columna más en `web.xornada`, ninguna en `PublicMatch`). SPEC-094 y SPEC-095 no cambian.

## Contexto
Hay dos caminos de goleadores y ninguno sabe su fuente. (1) `match_goals` (SPEC-060, `20261108120000_spec060_match_goals.sql`) solo la escribe `historico:sync`: `delete` + `insert` por partido cuando explorer da `FINISHED` y los goles cuadran (ADR-034 §5, SPEC-094 CA-5), sin fuente ni crudo por fila. (2) En directo no se guarda nada: `enrichMatchesWithGoals` (`src/lib/explorer-enrichment.ts`) lee explorer al pintar y se salta la fila si ya trae goles de `match_goals`. Si el gol del operador fuese a `match_goals`: el enriquecimiento dejaría de leer explorer para ese partido, el siguiente `historico:sync` lo borraría y nadie sabría quién lo puso. El marcador manda en el pintado (`squareGoals`, SPEC-094) y el hueco se pinta como barra (SPEC-095).

## Decisión
1. **Gol observado, append-only.** Tabla nueva `goal_observations`, con trigger que impide `update` y `delete` (como `observations`, RN-07): `id`, `match_id`, `source_id`, `actor_id`, `team` (lado al que sube el gol, también en propia), `player` (no vacío), `minute` (nulo o 0-130), `penalty`, `own_goal`, `observed_at`, `received_at`, `raw_ref` (no nulo, RN-09) y `retracts` (nulo, o el id de otro gol observado del mismo partido y la misma fuente). **Retirar es añadir** una fila con `retracts`. Vigentes de una fuente = sus filas sin `retracts` que ninguna otra fila retira. Solo la escriben las fuentes push (hoy `operator`, mañana `contributor`), en la transacción de su gesto y desde su mismo crudo.
2. **Explorer, en su carril.** `match_goals` sigue siendo la lista de explorer que guarda `historico:sync`, con su regla de reemplazo. Gana `source_id` (`'rfef'`, también en las filas existentes) y `raw_ref` (el crudo del intento; nulo solo en las filas anteriores). Ninguna ingesta de explorer toca `goal_observations`, así que **no puede borrar lo humano**. El enriquecimiento en directo no cambia, y un gol humano no cuenta como «la fila ya trae goles».
3. **Lista publicada por prioridad, lado a lado.** Función pura `composeGoals` en `src/xornada/`. Por lado, con `N` = goles de ese lado en la Decision, recibe las listas vigentes de cada fuente ordenadas por prioridad (`operator` = 100, explorer = la de `rfef`, 50, salga de `match_goals` o del enriquecimiento). Toma la de más peso por minuto, hasta N. Completa con las siguientes y salta un gol si es **el mismo** que uno ya tomado: mismo lado y, si los dos tienen minuto, a 1′ o menos. El resultado va a `squareGoals` tal cual: el marcador manda y los huecos son barras.
4. **Discrepancia.** Si dos fuentes dan el mismo gol con distinto autor, se publica el de la de más peso: el operador sobre explorer, y explorer sobre una fuente < 50. Las dos filas quedan en el log. Sin alerta, como SPEC-094: el cuadre ya está en pantalla. Hoy el colaborador es un operador más (enmienda de EPIC-005 del 2026-11-30). **Puerta abierta a EPIC-010:** si un día existe una fuente < 50, completa donde explorer no da autor y nunca le quita un gol.
5. **Lo público no cambia de forma.** `web.xornada` gana `pushed_goals`: los goles observados vigentes con su `source_id`. Solo la lee el servidor, que compone en `readXornadaBoard`. `PublicMatch.goals` sigue sin fuente (ADR-014 §3), y el goleador humano llega con la siguiente consulta a `/api/board` (sin Realtime, ADR-041 §5).
6. **Quién.** Cada fila humana lleva `actor_id`, el id de Auth del operador (ADR-041 §2). El autor queda así en el registro inmutable y sobrevive a la purga del crudo a los 30 días (ADR-007 §5). El email no va en la fila.

## Consecuencias
### Positivas
Ningún tick ni back-fill pierde el gol del operador. Cada gol humano sabe fuente, instante, crudo y actor. Explorer y `historico:sync` no cambian de conducta. Los colaboradores entran sin otro ADR de datos.
### Negativas / follow-ups
Una tabla, un trigger y una lateral más en la vista. «Mismo gol a ≤ 1′» es una heurística: dos goles del mismo lado en minutos seguidos, de fuentes distintas, cuentan como uno y sale una barra donde había autor. Los goles de explorer en directo siguen sin crudo propio, porque son lectura y no observación (ADR-034 §5). Al aprobarse, se añade «Gol observado» a `dominio.md`.

## Alternativas consideradas
- **El gol humano en `match_goals`, con `source_id`, y un back-fill que solo borra lo suyo:** mezcla una tabla mutable con la traza, y el enriquecimiento dejaría de leer explorer en cuanto hubiese un gol humano. Rechazada.
- **El lado entero lo da la fuente de más peso, sin completar:** para corregir un autor, el operador tendría que reescribir todos los goles de ese lado desde el móvil. Rechazada (H-1).
- **Guardar en el tick los goles de explorer en directo:** cerraría D-6 también para explorer, pero escribe la lista cada 30 s o necesita una identidad de gol que explorer no da (SPEC-094). Queda fuera de la épica.
- **El gol como campo de la Observation:** corregir un autor sin cambiar el marcador obligaría a una Observation sin novedad de estado.

## Preguntas para el titular
- **H-1** (supuesto aceptado sin objeción, 2026-11-30): completar por prioridad (§3), no «el lado entero de la fuente de más peso».
- **H-2** (supuesto aceptado sin objeción, 2026-11-30): tolerancia de 1′ para «mismo gol». Con 0′, basta con que explorer y el operador difieran en un minuto para que el gol salga duplicado (sin medir cuánto pasa).

<!-- REGLA: un ADR aceptado es INMUTABLE. Para cambiar la decisión, escribe otro ADR que lo supersede (estado del viejo -> bloqueada + nota "superseded por ADR-NNN"). -->
