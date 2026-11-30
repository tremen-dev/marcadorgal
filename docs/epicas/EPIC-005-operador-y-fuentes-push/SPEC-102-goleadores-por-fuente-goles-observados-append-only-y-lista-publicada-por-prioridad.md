---
id: SPEC-102
tipo: spec
epica: EPIC-005
estado: aprobada
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado: actor_id (ADR-040 §6)}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
---
# SPEC-102 — Goleadores por fuente: goles observados append-only y lista publicada por prioridad

## Problema
Un goleador puesto por el operador no tiene dónde vivir. En `match_goals` lo borraría `historico:sync` y además cortaría el enriquecimiento de explorer. Ningún gol guarda hoy su fuente ni su crudo (criterio 3 de EPIC-005). Lo decide ADR-040.

## Usuarios / roles afectados
Operador (añade o retira un goleador), público (ve la lista compuesta, cuadrada con el marcador) y titular (traza).

## Criterios de aceptación
Vitest sin red (funciones puras) y `test:db` contra Supabase local.
- **CA-1 (tabla)**: Una migración crea `goal_observations` con las columnas de ADR-040 §1, sus `check` y un índice `(match_id, observed_at)`. Lleva un trigger que rechaza `update` y `delete`, como el de `observations`, y RLS activo sin políticas. `test:db`: un `update` y un `delete` fallan, y un `retracts` que apunta a otro partido u otra fuente se rechaza, y una fila `operator` sin `actor_id` también.
- **CA-2 (explorer en su carril)**: `match_goals` gana `source_id text not null default 'rfef'` y `raw_ref text` (nulo). `historico:sync` escribe el `raw_ref` de su intento. Dado un gol observado del operador en un partido, cuando `historico:sync` reescribe ese partido, entonces el gol del operador sigue vigente. `test:db`.
- **CA-3 (composición pura)**: `composeGoals` (`src/xornada/`) recibe por lado las listas ordenadas por prioridad y `N`, y devuelve como mucho N goles según ADR-040 §3. Un caso por regla: (a) el operador corrige el autor de un gol de explorer al mismo minuto y sale el del operador; (b) igual, a 1′ de distancia; (c) a 2′ salen los dos si caben en N; (d) el operador da 1 de 2 goles y explorer completa el otro; (e) con más goles que N, gana la fuente de más peso aunque tenga un minuto más alto; (f) una fuente < 50 solo rellena huecos que explorer no cubre; (g) un gol sin minuto de la fuente de menos peso solo entra si sobra sitio. El resultado pasa por `squareGoals` sin cambiarla.
- **CA-4 (vista)**: `web.xornada` gana `pushed_goals`: un json con los goles observados vigentes (sin los retirados ni las retiradas), cada uno con `source_id`. El inventario de privilegios de `web_reader` (ADR-015 §3) sigue en verde. El JSON de `/api/board` no contiene ninguna clave `source`/`sourceId` (test sobre `PublicMatch`).
- **CA-5 (lectura)**: `readXornadaBoard` compone `pushed_goals` con los goles de explorer (los de `match_goals`, o los del enriquecimiento si no hay ninguno guardado), con las prioridades del registro y `operator` = 100. Dado un partido `live` con un gol del operador y sin `match_goals`, entonces el enriquecimiento sigue consultando explorer para ese partido. Test con dobles de lector y de explorer.
- **CA-6 (gesto con gol)**: Un `OperatorGesture` (SPEC-101) con `goal` inserta un gol observado en la transacción del gesto, con su mismo `raw_ref` y `observed_at`. Un gesto solo con gol (`state` = `expected`) inserta el gol y ninguna Observation. `retractGoalId` inserta la retirada. Retirar un gol de otra fuente, de otro partido o ya retirado responde 422 y no escribe nada. `test:db`.
- **CA-7 (dominio y gates)**: `dominio.md` gana el término «Gol observado». `npm run gates` en verde y `npm run e2e` sin cambiar ninguna expectativa de SPEC-094 ni de SPEC-095. Versión `minor`.

## Entidades y reglas afectadas
Match, Decision, Raw capture y Operador (`dominio.md`); D-6 y RN-07, ampliados a goles humanos; RN-09; ADR-014 §3-§4, ADR-015 §3, ADR-034 §5, ADR-040 y ADR-041 §2; SPEC-060, SPEC-094 (CA-1, CA-5) y SPEC-095.

## Fuera de alcance
Guardar en el tick los goles de explorer en directo (ADR-040, alternativas). Alertar de que el autor no coincide. Una fuente de menos peso que la federación (EPIC-010, bloqueada). Ocultar los goles de una cuenta revocada (se retiran con otro gesto).

## Notas para el gate humano
1. Depende de ADR-040 (H-1, H-2) y de SPEC-101 (la ruta y el intento).
2. CA-3 (c) y (e) son las consecuencias visibles de la tolerancia de 1′ y de «gana el peso, no el minuto».
