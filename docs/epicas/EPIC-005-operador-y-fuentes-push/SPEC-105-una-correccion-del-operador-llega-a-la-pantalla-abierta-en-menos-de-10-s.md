---
id: SPEC-105
tipo: spec
epica: EPIC-005
estado: borrador
aprobada-por:
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
---
# SPEC-105 — Una corrección del operador llega a la pantalla abierta en menos de 10 s

## Problema
El criterio 1 de EPIC-005 pide que el público vea una corrección del operador en < 10 s, en una pantalla ya abierta. Con el sondeo a 30 s ±20 % y la CDN a `s-maxage=10`, el peor caso ronda los 46 s (ADR-036, opción A). ADR-041 §6 propone empujar solo las Decisions del operador por el trigger `board_delta`, que hoy está deshabilitado (SPEC-024), y mantener el sondeo.

## Usuarios / roles afectados
Público con la pantalla abierta y operador (mide).

## Criterios de aceptación
`test:db`, Vitest y Playwright contra Supabase local con Realtime (`e2e:db`); medición de campo en el ledger.
- **CA-1 (solo lo del operador)**: Una migración cambia `private.board_delta()` para llamar a `send_board_delta` solo si `new.rule = 'operator'`, y habilita el trigger. `test:db`: insertar una Decision `RN-01` no deja ningún mensaje en `realtime.messages`; una `operator` deja uno, en `board:<season>`.
- **CA-2 (cliente híbrido)**: Con `NEXT_PUBLIC_REALTIME=on` y el canal `SUBSCRIBED`, el cliente **sigue sondeando** `/api/board` cada `POLL_MS` (C′ de ADR-036), en vez de pasar a reconciliar cada 5 min. `applyDelta` conserva los goles pintados de la fila (precondición de ADR-036). Un caso Vitest por cada uno.
- **CA-3 (solo Production)**: La variable se documenta en `.env.example` como solo de Production. Sin la variable, nada abre un socket (test de que la lectura de la variable lo impide).
- **CA-4 (local < 10 s)**: En `e2e:db`, con la portada abierta y suscrita, un gesto del operador a la API cambia el marcador pintado en < 10 s. Se mide entre la respuesta de la API y el cambio en el DOM, y la cifra va al ledger.
- **CA-5 (ráfaga antes de encender)**: En un proyecto Free de **otra organización** (nunca la de producción; ADR-036 P-5), con R conexiones simuladas, una Decision `operator` se reparte sin `tenant_events` ni desconexiones. El ledger anota el R máximo probado y si el reparto cuenta para el límite de 100/s. Sin este CA en verde, no se enciende en producción.
- **CA-6 (campo, criterio 1)**: En una jornada real, cada corrección del operador tiene en el ledger `tappedAt` (móvil), `decided_at` (base) y el instante en que la pinta una pantalla abierta en otro dispositivo (grabación con reloj visible). Todas deben ir de `tappedAt` a pintado en < 10 s. Si alguna no llega, se anota cuál de los tres tramos falló.
- **CA-7 (marcha atrás y gates)**: El ledger documenta la marcha atrás (ADR-036: deshabilitar el trigger por migración y quitar la variable). `npm run gates` y `npm run e2e` en verde. Versión `minor`.

## Entidades y reglas afectadas
Board, Decision y Frescura (`dominio.md`); D-9 y RN-11; ADR-002 §6-§7, ADR-014 §5-§7, ADR-016, ADR-024, ADR-036 y ADR-041 §5-§6; SPEC-024.

## Fuera de alcance
El empuje de todas las Decisions (ADR-036, modo SPEC-024). Pasar a Pro. Los goleadores en el delta, que llegan con el siguiente sondeo (ADR-040 §5).

## Notas para el gate humano
1. **Bloqueada por H-2 de ADR-041** y por ADR-036 (borrador: P-1, P-5 y P-7). Si no apruebas el empuje, el criterio 1 no se puede cumplir con sondeo: hay que reformularlo con sdd-producto, y esta spec se cierra sin implementar.
2. El alta cerrada en Auth, requisito de ADR-036 para encender, ya la exige SPEC-101.
