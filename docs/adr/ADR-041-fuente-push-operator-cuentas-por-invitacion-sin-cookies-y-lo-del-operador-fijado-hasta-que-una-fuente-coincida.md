---
id: ADR-041
tipo: adr
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado con las decisiones del titular: varias cuentas (colaborador = operador)}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado: RGPD (solo id de Auth en el registro)}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# ADR-041: Fuente push operator: cuentas por invitación sin cookies y lo del operador fijado hasta que una fuente coincida

- Deciders: sdd-arquitecto propone (2026-11-30) por la pieza 2 y los riesgos de EPIC-005. **Alberto Fojo (titular) decide el 2026-11-30, antes de aprobar:** colaborador = operador (varias cuentas por invitación, revocables, todas con prioridad 100); H-1 = sí (§3e); H-2 = no (sin Realtime, y el criterio 1 pasa a < 60 s); H-3 = sí (§4). Falta la aprobación del ADR.
- Specs relacionadas: SPEC-100 (§3), SPEC-101 (§2), SPEC-103 (§4, §5), SPEC-104 (alertas de §3b), SPEC-105 (§1). **Precisa** ADR-014 §4 (`DATABASE_URL` también en las rutas del operador) y ADR-009 §2 (una Decision por traspaso). **Enmienda** RN-01, RN-02 y RN-03 (§3), y el no-negociable del cierre (§3e). No toca ADR-036.

## Contexto
D-5, ADR-002 §3 y ADR-009 ya dicen que el operador es una fuente más, que escribe en `observations`, y que el motor decide en el mismo request. Quedan tres huecos. (1) **Auth.** ADR-015 trata el login de Postgres de la web, no Supabase Auth. ADR-014 §7 deja la pantalla pública sin Auth y ADR-014 §4 reserva `DATABASE_URL` al tick. (2) **El motor olvida al operador.** `decide` (`src/decide/engine.ts`) solo mira observaciones de menos de 5 min (RN-01). Pasados 5 min, la fuente vuelve a ganar: el 2-1 fantasma reaparece (RN-03 solo impide bajar), y tanto el cierre como el cierre forzoso pisan la corrección (ADR-010 §1). En Tercera, la rfef da `live` con el marcador congelado desde el descanso (spike de EPIC-010, E2). Mientras la observación del operador está fresca, el minuto no avanza. (3) **Deshacer**, el riesgo de monotonía de la épica.

## Decisión
1. **Cuentas por invitación, sin cookies.** Supabase Auth (ADR-001) con enlace mágico y el alta abierta cerrada. Solo entra quien invita el titular. `OPERATOR_OWNER_ID` (solo en Production) es la cuenta del titular: siempre opera y es la única que invita y revoca, desde el panel y sin SQL. La invitación usa la API de administración de Auth (`fetch` con la clave de servicio). Las altas y bajas quedan en `operator_grants`, una tabla append-only: id de usuario de Auth, `invite` o `revoke`, instante y quién lo hizo (otro id). **RGPD (titular, 2026-11-30):** ningún registro inmutable guarda el email. El email vive solo en Supabase Auth; el panel lo lee de ahí, y si se borra la cuenta desaparece con ella. Los gestos quedan atribuidos a un id sin email. El crudo no guarda cabeceras ni el token, que lleva el email en sus claims. Una cuenta opera si es la del titular o si su último evento es `invite`. `supabase-js` solo vive en el cliente de `/operador`, con la sesión en el almacenamiento de esa ruta y sin cookie. El servidor valida cada petición con `fetch` a `/auth/v1/user` (sin `supabase-js` en el servidor, como ADR-007 §4) y consulta `operator_grants` cada vez, así que **una revocación corta en el siguiente gesto**, aunque el token siga vivo. Sin `OPERATOR_OWNER_ID` (Preview comparte la base de producción), las rutas del operador responden 404. `noindex`.
2. **Un gesto, un intento, un crudo, un autor.** `POST /api/operador/gesto`, en este orden:
   a. Autenticar y autorizar. Si falla, 401 o 403 y no se guarda nada.
   b. Abrir un `ingest_attempt` `operator`. Su `details` lleva el actor, el gesto, `requestId` y `tappedAt`.
   c. Guardar el crudo. Sin crudo no se parsea (ADR-007).
   d. Pasar el gesto por el `ingest` puro de `src/sources/operator/`, que solo importa de `src/model` (D-4).
   e. Abrir una transacción que comprueba `expected` (estado y marcador vigentes que vio el móvil, sin el minuto). Si no coinciden, 409 `stale`. Si coinciden, inserta la Observation y los goles observados (ADR-040) **con `actor_id`**, que es una columna aditiva de las dos tablas append-only, y ejecuta `afterInsert` (ADR-009 §1, ADR-019).

   El autor queda así en un registro inmutable (D-6) como id de Auth, nunca como email. El gesto lleva estado absoluto y un `requestId` único. La fuente nunca escribe una Decision. `operator` sigue fuera del registro de fuentes, con prioridad 100 (N-4).
3. **Lo que pone el operador lo cambia el operador** (motor puro):
   a. Cada Decision anota el dueño del estado en `status_source_id`, una columna aditiva como las de los lados en SPEC-014.
   b. Otra fuente no cambia un lado o un estado cuyo dueño sea `operator`, aunque su observación tenga más de 5 min. Si propone un valor menor, se abre `regression`, como hoy. Si propone uno mayor u otro estado, se abre `conflict`. La ganadora aporta lo demás (minuto, añadido, descanso).
   c. **Traspaso:** si una fuente propone el mismo valor, el lado o el estado pasa a ella. Se escribe una Decision `RN-01` aunque la tupla no cambie, citando las dos observaciones. Así el partido vuelve solo a lo automático (ADR-011).
   d. Una fuente puede llevar el `live` del operador a `finished`, nunca a `scheduled`. RN-02 y RN-05 siguen valiendo, pero el cierre forzoso no pisa un lado del operador con el marcador fresco de la fuente.
   e. **Al cierre, los lados del operador se mantienen** (H-1 = sí). Enmienda del no-negociable, que se escribe en `FOUNDATION.md` al aprobarse: «Al terminar el partido, manda la observación ganadora, salvo en lo que fijó el operador y ninguna fuente ha alcanzado (ADR-041)».
   f. Mientras la observación del operador está fresca y en `live`, el minuto, el añadido y el descanso salen de la fuente fresca de menos peso que también esté en `live`; si no hay ninguna, del operador.
   g. **Dos operadores son la misma fuente.** No hay conflicto RN-04 entre ellos: gana el último gesto (RN-01 a igual prioridad), pero solo sobre lo que ese gesto vio. Un gesto hecho sobre un estado que otro operador ya ha cambiado recibe 409 por `expected` y la pantalla le enseña lo vigente. Así nadie pisa a ciegas a otro.
4. **Deshacer es otro gesto.** Solo se deshace el último gesto propio, mandando como gesto nuevo el estado anterior y retirando su gol (ADR-040 §1). No se borra nada. Si otro operador ya ha cambiado el estado, el deshacer da 409. Los goles del operador salen `confirmado` y se tuitean (ADR-030), y deshacer uno tuitea `goal_annulled` (H-3 = sí).
5. **< 60 s con la consulta periódica (H-2 = no).** Sin Realtime: el sondeo a 30 s ±20 % más la CDN a 10 s dan un peor caso de ~46 s en una pantalla ya abierta. Se mide con los tres relojes (D-9): `tappedAt` del móvil, `decided_at` de la base (ADR-016) y el instante en que lo pinta el navegador.

## Consecuencias
### Positivas
Una corrección aguanta hasta que la fuente la alcanza, y después el partido vuelve solo a lo automático. No hay cookies ni dependencias de servidor nuevas. Un gesto, su autor, su crudo, su Observation y su Decision quedan enlazados. Revocar no exige tocar la base a mano.
### Negativas / follow-ups
- Un gol falso de un operador invitado sale `confirmado` y se tuitea; lo contienen la revocación, el autor y el deshacer.
- **Revocar no es retroactivo (titular, 2026-11-30):** los gestos de una cuenta revocada siguen publicados y atribuidos a su id. Si alguno está mal, se corrige con otro gesto. Borrar la cuenta en Auth tampoco los quita: se quedan con un id que ya no tiene email.
- Un partido que la fuente no alcanza nunca queda en manos de los operadores hasta el final, con `conflict` abierta.
- Hay una tabla, tres columnas y una consulta de autorización por gesto más.
- Al aprobarse este ADR, se enmiendan RN-01, RN-02 y RN-03 en `reglas.md` y el no-negociable de `FOUNDATION.md`, y se añade «Operador» como «persona con cuenta invitada» en `dominio.md`.

## Alternativas consideradas
- **La ventana de 5 min tal cual:** la corrección caduca. Rechazada.
- **No traspasar nunca, o un botón de «soltar»:** obliga a vigilar el partido hasta el final, o un olvido lo deja congelado (ADR-011).
- **La lista de operadores en una variable de entorno:** cada alta o baja sería un redespliegue, y el criterio 5 pide gestionarlas sin tocar nada a mano.
- **Revocar solo baneando en Auth:** el token sigue valiendo hasta que caduca. Por eso se consulta `operator_grants` en cada gesto.
- **Gana siempre el último gesto, sin `expected`:** un operador pisaría sin saberlo lo que acaba de poner otro.
- **Cookie con `@supabase/ssr`, contraseña o token fijo:** añaden una dependencia y una cookie, o dejan una credencial que no caduca.
- **Realtime solo para lo del operador:** el titular lo descartó (H-2) y ADR-036 sigue apagado.

<!-- REGLA: un ADR aceptado es INMUTABLE. Para cambiar la decisión, escribe otro ADR que lo supersede (estado del viejo -> bloqueada + nota "superseded por ADR-NNN"). -->
