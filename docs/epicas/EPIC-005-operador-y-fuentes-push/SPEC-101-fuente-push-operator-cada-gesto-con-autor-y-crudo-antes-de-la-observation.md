---
id: SPEC-101
tipo: spec
epica: EPIC-005
estado: aprobada
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado: varios operadores (autorización por SPEC-105) y actor_id en la Observation"}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
---
# SPEC-101 — Fuente push operator: cada gesto con autor y crudo antes de la Observation

## Problema
Hoy el operador corrige con SQL. No hay ninguna ruta que escriba una Observation `operator` con su crudo y su autor. Lo decide ADR-041 §2, sobre D-5 y D-6. Los criterios 2 y 3 de EPIC-005 dependen de esta spec, y el 5 en lo que toca al autor inmutable.

## Usuarios / roles afectados
Los operadores: el titular y las cuentas que invita (SPEC-105). Para el público no cambia nada.

## Criterios de aceptación
Vitest sin red, con la Auth, la autorización y el raw store como dobles inyectados, y `test:db` contra Supabase local.
- **CA-1 (adaptador)**: `src/sources/operator/` exporta un `SourceAdapter` con `kind: "push"` y un `ingest(payload)` puro. `ingest` valida `OperatorGesture`, un esquema zod de `src/model` con estos campos:
  - `requestId` (uuid), `matchId` y `tappedAt` (Instant).
  - `expected` y `state`: estado, marcador o `null`, y descanso.
  - `goal` y `retractGoalId`, opcionales (SPEC-102).

  Un payload inválido da error y ninguna observación. Si `state` es igual a `expected`, tampoco sale ninguna Observation. Lleva fixtures en su carpeta y el test de arquitectura sigue en verde.
- **CA-2 (quién entra)**: `POST /api/operador/gesto` usa `authorizeOperator` de SPEC-105 y responde 404, 401 o 403 según sus casos. En los tres casos no se crea intento, ni crudo, ni observación.
- **CA-3 (autor inmutable)**: Una migración aditiva añade `observations.actor_id uuid`, nulo para las fuentes que no son personas y para las filas anteriores. `Observation` gana `actorId`, que es opcional y el motor no lee. Una observación `operator` sin `actor_id` se rechaza por `check`. `test:db`.
- **CA-4 (orden y crudo)**: Un gesto válido sigue este orden:
  1. Abre un `ingest_attempt` con `source_id = 'operator'` y `details = {actor, gesture, requestId, tappedAt}`. El actor es el id de Auth, nunca el email.
  2. Guarda el crudo antes de `ingest`; el log del raw store en memoria lo prueba.
  3. Inserta la Observation con el `raw_ref` del intento, `actor_id` y `observed_at` = instante de recepción en el reloj del servidor (D-9).
  4. `afterInsert` escribe la Decision `rule: operator` en la misma transacción.
  5. El intento se cierra `ok`.

  `test:db`.
- **CA-5 (sin crudo no hay nada)**: Si falla el `put` del crudo, el intento se cierra con error, la ruta responde 503 y no se inserta ninguna observación.
- **CA-6 (dato visto)**: Si `expected` no coincide con el estado o el marcador vigentes (el minuto no cuenta), la ruta responde 409 con lo vigente, el intento se cierra con `stale` y no hay observación. Caso `test:db` con dos actores: el segundo gesto, hecho sobre lo que había antes del primero, recibe 409 (ADR-041 §3g).
- **CA-7 (sin duplicados)**: El mismo `requestId` dos veces da la misma respuesta y una sola observación, gracias a un índice único parcial sobre `ingest_attempts (source_id, (details->>'requestId'))`. `test:db`.
- **CA-8 (entorno e informe)**: La ruta corre en Node y en dub1 (ADR-037). `DATABASE_URL` la usan el tick y las rutas del operador (precisa ADR-014 §4). `informe:jornada` saca una sección con los gestos `ok` de la jornada (número, partido, instante y actor), separada de las fuentes. Test con plan en memoria.
- **CA-9 (gates)**: `npm run gates` en verde. Versión `minor`.

## Entidades y reglas afectadas
Source, SourceAdapter, Raw capture, Observation y Operador (`dominio.md`); D-4, D-5, D-6 y D-9; RN-07 y RN-09; ADR-003, ADR-007, ADR-008, ADR-009 §1, ADR-014 §4, ADR-019, ADR-034 y ADR-041 §2-§3.

## Fuera de alcance
- Invitar, revocar y la página `privacidade`: SPEC-105.
- La pantalla: SPEC-103.
- Los goles observados: SPEC-102.
- El webhook genérico.
- Leer el crudo desde el panel.

## Notas para el gate humano
1. Depende de SPEC-100, porque sin ella la corrección caduca a los 5 min, y de SPEC-105, que da la autorización.
2. El gesto lleva estado absoluto, `expected` y `requestId`. Así un reintento con mala cobertura no suma dos goles y un operador no pisa a ciegas a otro.
