---
id: ADR-041
tipo: adr
estado: borrador
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
---
# ADR-041: Fuente push operator: una cuenta sin cookies, lo del operador fijado hasta que una fuente coincida y empuje solo de lo del operador

- Deciders: sdd-arquitecto propone (2026-11-30) por la pieza 2 y los riesgos de EPIC-005. Pendiente de Alberto Fojo (titular).
- Specs relacionadas: SPEC-100 (§3), SPEC-101 (§1, §2), SPEC-103 (§4), SPEC-104 (alertas de §3b), SPEC-105 (§5, §6). **Precisa** ADR-014 §4 (`DATABASE_URL` también en la ruta del operador), ADR-009 §2 (una Decision por traspaso) y ADR-036 (modo «solo operador»). **Enmienda** RN-01 y RN-03 (§3), y el no-negociable del cierre solo si H-1 = sí.

## Contexto
D-5, ADR-002 §3 y ADR-009 ya fijan que el operador es una fuente más, que escribe `observations` y que el motor decide en el mismo request. Falta decidir cuatro cosas. (1) **Auth.** ADR-015 trata el login de Postgres de la web (`web_reader`), no Supabase Auth. ADR-014 §7 deja la pantalla pública sin Auth, y ADR-014 §4 deja `DATABASE_URL` solo al tick. (2) **El motor olvida al operador.** `decide` (`src/decide/engine.ts`) solo mira observaciones de < 5 min (RN-01). Pasados 5 min, la fuente vuelve a ganar: el 2-1 fantasma reaparece, porque RN-03 solo impide bajar; un `live` puesto a mano vuelve a `scheduled` si la rfef sigue diciendo `scheduled` (transición permitida); y en esos 5 min el minuto se queda congelado en el del operador. Además, el cierre de la fuente pisa la corrección (ADR-010 §1). (3) **Deshacer**, el riesgo de monotonía de la épica. (4) **< 10 s**: con sondeo a 30 s ±20 % y CDN a 10 s, una pantalla abierta tarda hasta ~46 s (ADR-036, opción A).

## Decisión
1. **Una cuenta, sin cookies.** Supabase Auth (ADR-001) con enlace mágico y el alta de usuarios cerrada; el titular crea su usuario a mano. `supabase-js` solo en el cliente de `/operador` (y `/es/operador`), con la sesión en el almacenamiento de esa ruta, sin cookie. La pantalla pública sigue sin Auth. Cada escritura lleva `Authorization: Bearer <access_token>`. El servidor la valida con `fetch` a `/auth/v1/user` (sin `supabase-js` en el servidor, como ADR-007 §4) y exige `id = OPERATOR_USER_ID`, variable que solo existe en Production. Sin ella (Preview comparte la base de producción), las rutas del operador responden 404 y no escriben. `noindex`.
2. **Un gesto, un intento, un crudo.** `POST /api/operador/gesto`, en este orden. (a) Autenticar: si falla, 401 y no se guarda nada. (b) Abrir un `ingest_attempt` `operator` con `details` = actor (id de Auth, nunca el email), gesto, `requestId` y `tappedAt` (reloj del móvil). (c) Guardar el crudo (cuerpo, actor y recepción; ADR-007: sin crudo no se parsea). (d) `ingest` puro de `src/sources/operator/`, que solo importa `src/model` (D-4). (e) Una transacción que comprueba `expected` y luego inserta la Observation y los goles observados (ADR-040) y ejecuta `afterInsert` (ADR-009 §1, cerrojo de ADR-019). `expected` es el estado y el marcador vigentes que vio el móvil, sin el minuto; si no coinciden, 409 y el intento se cierra con `stale`. El gesto lleva **estado absoluto** (la pantalla calcula +1 sobre lo vigente), y `requestId` es único por fuente: un reintento no duplica un gol. La fuente nunca escribe una Decision. `operator` sigue fuera del registro, con prioridad 100 (N-4).
3. **Lo que pone el operador lo cambia el operador** (motor puro):
   a. Cada Decision anota también el dueño del estado (`status_source_id`, aditiva, como SPEC-014 con los lados).
   b. Otra fuente no cambia un lado del marcador ni un estado cuyo dueño sea `operator`, ni hacia arriba ni hacia abajo, aunque su observación tenga más de 5 min. Se publica lo de la ganadora con lo del operador encima. Si la ganadora propone un valor más bajo, se abre `regression`, como hoy (RN-03). Si propone uno más alto u otro estado, se abre `conflict` con los dos. Las dos alertas las cierra el operador.
   c. **Traspaso:** cuando una fuente propone el mismo valor, el lado o el estado pasa a ser suyo. Se escribe una Decision `RN-01` aunque la tupla no cambie, y cita las dos observaciones. El partido vuelve solo al modo automático: nadie vigila al 100 % (ADR-011).
   d. Una fuente puede llevar a `finished` el `live` del operador, y entonces el estado pasa a ella; a `scheduled`, nunca. El cierre forzoso (RN-02) y RN-05 siguen valiendo, pero el cierre forzoso no pisa un lado del operador con el marcador fresco de la fuente (en Tercera, congelado desde el descanso: spike de EPIC-010, E2).
   e. Al cierre, los lados del operador se mantienen (H-1).
   f. Con la observación del operador fresca y en `live`, el minuto, el añadido y el descanso salen de la fuente fresca de menos peso si también está `live`, y si no, del operador. Así el minuto no se congela.
4. **Deshacer es otro gesto.** La pantalla deshace el último gesto propio mandando, como gesto nuevo, el estado anterior, y retira su gol (ADR-040 §1). No se borra nada. Si la fuente ya coincide, §3c traspasa en el siguiente tick. El gol del operador sale `confirmado` y se publica en redes (ADR-030); deshacerlo publica `goal_annulled` (H-3).
5. **Medida de < 10 s con los tres relojes (D-9):** `tappedAt` (móvil, en el crudo); `received_at` y `decided_at` (base, ADR-016); y la llegada a una pantalla ya abierta (navegador).
6. **Empuje solo de lo del operador.** Precisa ADR-036: `board_delta` emite solo las Decisions con `rule = 'operator'`, y el cliente suscrito sigue sondeando a 30 s (C′). Volumen: ≤ 50 por jornada × (1 + R ≤ 200) ≈ 10.000 mensajes, ~2 % de la cuota mensual. Siguen en pie las precondiciones de ADR-036: alta cerrada (§1), prueba de ráfaga en otra organización (1 + R mensajes en < 1 s frente al límite de 100/s) y que el delta conserve los goleadores pintados.

## Consecuencias
### Positivas
Una corrección aguanta hasta que la fuente la alcanza, y después el partido vuelve solo a lo automático. No hay cookies ni dependencias de servidor. Gesto, actor, crudo, Observation y Decision quedan enlazados (criterio 3), y el replay reproduce el traspaso.
### Negativas / follow-ups
Si la fuente nunca alcanza al operador (un fantasma que explorer no corrige), el operador lleva ese partido hasta el final, con `conflict` abierta. Hay una columna y una consulta más en el motor. La sesión vive en el móvil: si lo pierdes, cierra la sesión desde el panel de Supabase. Sin §6 aprobado, el criterio 1 no se cumple y vuelve a sdd-producto. Al aprobarse, se enmiendan RN-01 y RN-03 en `reglas.md`.

## Alternativas consideradas
- **La ventana de 5 min tal cual:** la corrección caduca y vuelve el error. Rechazada.
- **Operador sin traspaso, o con un botón de «soltar»:** obliga a vigilar el partido hasta el final, o un olvido lo deja congelado. ADR-011 rechazó vigilar al 100 %.
- **Cookie de sesión con `@supabase/ssr`:** añade una dependencia y una cookie en el dominio para un solo usuario.
- **Contraseña o token fijo:** no caduca y se filtra junto con el móvil.
- **Gesto como delta (+1):** un reintento duplica el gol.
- **Sondeo a 5 s:** multiplica por 6 las peticiones a la CDN y sigue con 10 s de caché.

## Preguntas para el titular
- **H-1** ¿Un lado del operador sobrevive al cierre de la fuente (§3e)? Enmienda «al terminar, manda la observación ganadora». Si no, el final de la fuente pisa la corrección y se abre `conflict`. Recomendado: sí.
- **H-2** ¿Empuje solo de las Decisions del operador (§6), aprobando a la vez ADR-036 P-1, P-5 y P-7? Recomendado: sí.
- **H-3** ¿Se tuitean los goles del operador, y su anulación al deshacer? Recomendado: sí, como cualquier `confirmado`.

<!-- REGLA: un ADR aceptado es INMUTABLE. Para cambiar la decisión, escribe otro ADR que lo supersede (estado del viejo -> bloqueada + nota "superseded por ADR-NNN"). -->
