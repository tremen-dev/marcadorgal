---
id: SPEC-101
tipo: spec
epica: EPIC-005
estado: borrador
aprobada-por:
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
---
# SPEC-101 — Fuente push operator: una cuenta y cada gesto con crudo antes de la Observation

## Problema
Hoy el operador corrige con SQL. No existe una ruta que escriba una Observation `operator` con su crudo y su autor, y no existe Auth. Lo deciden ADR-041 §1-§2 y D-5. Los criterios 2, 3 y 4 de EPIC-005 dependen de esta spec.

## Usuarios / roles afectados
Operador (la cuenta del titular). Público: no cambia nada y sigue sin cuenta.

## Criterios de aceptación
Vitest sin red (la Auth y el raw store son dobles inyectados) y `test:db` contra Supabase local.
- **CA-1 (adaptador)**: `src/sources/operator/` exporta un `SourceAdapter` con `kind: "push"` y un `ingest(payload)` puro. Valida `OperatorGesture`, un esquema zod de `src/model`: `requestId` (uuid), `matchId`, `tappedAt` (Instant), `expected` y `state` (estado, marcador o `null`, descanso), y `goal`/`retractGoalId` opcionales (SPEC-102). Un payload inválido da error sin observaciones. Si `state` es igual a `expected`, no sale ninguna Observation. Lleva fixtures en su carpeta, y el test de arquitectura sigue en verde (solo importa `src/model`).
- **CA-2 (una cuenta)**: `POST /api/operador/gesto` responde 404 sin `OPERATOR_USER_ID`. Responde 401 sin bearer o si `/auth/v1/user` lo rechaza, y 403 si el `id` no es `OPERATOR_USER_ID`. En los tres casos no hay intento, ni crudo, ni observación. La Auth se consulta con `fetch`, sin `supabase-js` en el servidor.
- **CA-3 (orden y crudo)**: Un gesto válido abre un `ingest_attempt` con `source_id='operator'` y `details` = `{actor, gesture, requestId, tappedAt}`; el actor es el id de Auth, nunca el email. El crudo se guarda antes de `ingest`: el log del raw store en memoria lo prueba. La Observation lleva `source_id='operator'`, el `raw_ref` del intento y `observed_at` = instante de recepción (reloj del servidor, D-9). `afterInsert` escribe la Decision `rule: operator` en la misma transacción. El intento se cierra `ok` con 1 observación. `test:db`.
- **CA-4 (sin crudo no hay nada)**: Si falla el `put` del crudo, el intento se cierra con error, la ruta responde 503 y no se inserta ninguna observación.
- **CA-5 (dato visto)**: Dado un `expected` con estado o marcador distinto del vigente (el minuto no cuenta), entonces la ruta responde 409 con lo vigente, el intento se cierra con error `stale` y no hay observación.
- **CA-6 (sin duplicados)**: El mismo `requestId` dos veces da la misma respuesta y una sola observación. Lo garantiza un índice único parcial sobre `ingest_attempts (source_id, (details->>'requestId'))` para `operator`. `test:db`.
- **CA-7 (Preview y entorno)**: `.env.example` documenta `OPERATOR_USER_ID` (solo Production). `DATABASE_URL` lo usan el tick y esta ruta (precisión de ADR-014 §4). La ruta corre en Node y en dub1 (ADR-037).
- **CA-8 (intervenciones contadas)**: `informe:jornada` saca una sección con los gestos `ok` del operador de la jornada (número, partido e instante), separada de las fuentes (ADR-034, consecuencias). Test con plan en memoria.
- **CA-9 (gates)**: `npm run gates` en verde. Versión `minor`.

## Entidades y reglas afectadas
Source, SourceAdapter, Raw capture, Observation y Operador (`dominio.md`); D-4, D-5, D-6 y D-9; RN-07 y RN-09; ADR-003, ADR-007, ADR-008, ADR-009 §1, ADR-014 §4, ADR-019, ADR-034 y ADR-041 §1-§2.

## Fuera de alcance
La pantalla y el login (SPEC-103). Los goles observados (SPEC-102). Los colaboradores y el webhook genérico (EPIC-010 y la épica). La lectura del crudo desde el panel.

## Notas para el gate humano
1. **Pasos del titular en Supabase:** cerrar el alta de usuarios, crear su usuario, permitir la URL de redirección `https://marcador.gal/operador` y poner `OPERATOR_USER_ID` en Vercel Production. Se anotan en el ledger con captura.
2. El gesto lleva estado absoluto, `expected` y `requestId`: así un reintento con mala cobertura no suma dos goles.
3. Depende de SPEC-100: sin ella, la corrección caduca a los 5 min.
