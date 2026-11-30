---
id: SPEC-104
tipo: spec
epica: EPIC-005
estado: aprobada
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado: autorización de SPEC-105"}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
---
# SPEC-104 — Alertas del motor visibles y cerrables en el panel

## Problema
El motor abre `regression`, `conflict`, `forced_finish` y `silence`, y la ingesta abre `unresolved_team` (`AlertKind`). Pero nadie las ve fuera de SQL, y `regression`, `conflict` y `forced_finish` solo las puede cerrar el operador (ADR-009 §4). Con SPEC-100 el operador abre más (`conflict` cuando le contradice la fuente). El alcance de EPIC-005 pide estas alertas visibles en el panel.

## Usuarios / roles afectados
Operadores (el titular y las cuentas invitadas). El público nunca ve una alerta (`dominio.md`, Alert).

## Criterios de aceptación
Vitest y `test:db`; Playwright a 360 px en gl y es con la API interceptada.
- **CA-1 (lista)**: `GET /api/operador/alertas`, con `authorizeOperator` (SPEC-105 CA-2), devuelve las alertas abiertas (`resolved_at` nulo), las más recientes primero: id, clase, partido (equipos y competición, o el alias sin resolver), `opened_at` y un resumen de `details`. Un caso por clase.
- **CA-2 (pintado)**: `/operador` muestra arriba el número de alertas abiertas y su lista con el componente «Alerta do panel do operador» de `docs/diseno/`. Cada clase se nombra con un texto de `src/i18n/` (gl/es), no solo con el color. La pantalla de un partido (SPEC-103) pinta encima sus alertas abiertas.
- **CA-3 (cerrar)**: `POST /api/operador/alertas/:id/resolver` pone `resolved_at = now()` y añade a `details` `resolvedBy` (el actor) y `resolvedAt`. Una alerta ya cerrada no cambia y se responde 200 (idempotente). Sin autorización, lo mismo que SPEC-105 CA-2. Cualquier operador activo puede cerrar. `silence` también se puede cerrar a mano, pero el motor la sigue cerrando solo (N-3). `test:db`.
- **CA-4 (sin mezcla)**: Cerrar una alerta no escribe ninguna Observation ni ninguna Decision (`test:db`: los recuentos de las dos tablas no cambian).
- **CA-5 (gates)**: `npm run gates` y `npm run e2e` en verde. Versión `minor`.

## Entidades y reglas afectadas
Alert y Operador (`dominio.md`); RN-03, RN-04, RN-05 y RN-10; ADR-009 §4, ADR-041 §3; SPEC-100, SPEC-101 y SPEC-103.

## Fuera de alcance
Avisos push o por correo al operador. Los issues de GitHub de los workflows (ADR-032). Resolver `unresolved_team` editando alias desde el panel.

## Notas para el gate humano
1. Cerrar una alerta es un `update` en `alerts`, que es tabla operativa y no log (RN-07 cubre Observations y Decisions). Quién la cerró queda en `details`.
