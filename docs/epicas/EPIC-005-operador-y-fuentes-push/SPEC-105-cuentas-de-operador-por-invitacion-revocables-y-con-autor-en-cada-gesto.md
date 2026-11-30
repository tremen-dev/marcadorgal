---
id: SPEC-105
tipo: spec
epica: EPIC-005
estado: borrador
aprobada-por:
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "reescrita: era «llega en < 10 s» (Realtime), descartado por el titular (H-2 = no); el número pasa a las cuentas de operador y la medida de < 60 s va a SPEC-103 CA-9"}
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto, nota: "revisado: RGPD (solo id de Auth en el registro), revocación sin efecto retroactivo y excepción de maqueta del titular"}
---
# SPEC-105 — Cuentas de operador por invitación, revocables y con autor en cada gesto

## Problema
Por decisión del titular (2026-11-30), colaborador = operador. Habrá varias cuentas con prioridad máxima, cada una invitada por el titular. El titular tiene que poder invitarlas y revocarlas sin SQL, y una cuenta revocada no debe poder meter ningún gesto más. El público tiene que saber qué se guarda. Lo piden los criterios 4 y 5 de EPIC-005 y lo decide ADR-041 §1.

## Usuarios / roles afectados
El titular (dueño: invita y revoca), los operadores invitados y el público, que lee `privacidade`.

## Criterios de aceptación
Vitest sin red (Auth de administración como doble), `test:db` y Playwright a 360 px en gl y es con la API interceptada.
- **CA-1 (registro de altas)**: Una migración crea `operator_grants`, append-only por trigger como `observations`. Columnas: `id`, `user_id uuid`, `action` (`invite` o `revoke`), `at timestamptz default now()` y `by_user_id`. **Sin email** (RGPD, ADR-041 §1): un test de esquema comprueba que ninguna columna de `operator_grants`, `observations`, `goal_observations` ni `ingest_attempts.details` guarda el email, y que el crudo de un gesto no lleva cabecera `Authorization`. RLS activo sin políticas. `test:db`: un `update` y un `delete` fallan.
- **CA-2 (quién opera)**: `authorizeOperator(bearer)` en `src/ingest/` sigue esta tabla:

  | Caso | Respuesta |
  |---|---|
  | Sin `OPERATOR_OWNER_ID` | 404 |
  | Sin bearer, o bearer que `/auth/v1/user` rechaza | 401 |
  | Usuario que no es el dueño y cuyo último evento no es `invite` | 403 |
  | El dueño, o cuyo último evento es `invite` | `{ actor }` |

  Un caso por fila. SPEC-101, SPEC-102 y SPEC-104 la usan en todas sus rutas.
- **CA-3 (invitar)**: `POST /api/operador/cuentas` con `{email}`, solo para el dueño (cualquier otro recibe 403), hace dos cosas: llama a la invitación de la API de administración de Auth con `fetch` y la clave de servicio, e inserta `invite` con el `user_id` que devuelve. Invitar a un email ya activo no duplica la fila y responde 200. `test:db` sobre Supabase local con el alta abierta cerrada en `supabase/config.toml`, para comprobar que la invitación funciona igual.
- **CA-4 (revocar corta ya)**: `POST /api/operador/cuentas/:userId/revocar`, solo para el dueño, inserta `revoke`. Dado un token todavía válido de esa cuenta, su siguiente gesto en SPEC-101 recibe 403 y no escribe nada (`test:db`). El dueño no se puede revocar a sí mismo (422). Los gestos anteriores de esa cuenta siguen publicados y atribuidos a su id: revocar no es retroactivo (ADR-041). Test: tras revocar, la Decision vigente sostenida por un gesto de esa cuenta no cambia.
- **CA-5 (panel de cuentas)**: `/operador/contas` (es: `/es/operador/cuentas`) solo se muestra al dueño. Lista las cuentas con su email, que se lee de la API de administración de Auth y nunca se copia a la base, estado (activa o revocada, dicho en texto) y la fecha del último evento, y tiene los botones «Convidar» y «Revogar». Revocar pide confirmación. Textos vía `src/i18n/`, tokens, sin shorthand `font:`.
- **CA-6 (aviso)**: Toda pantalla de `/operador` muestra, fija y en texto: gl «Todo o que fas queda rexistrado coa túa conta» (es: «Todo lo que haces queda registrado con tu cuenta»).
- **CA-7 (privacidade)**: `/privacidade` y su página en castellano ganan una sección para los operadores. Explica tres cosas. El email de un operador solo está en Supabase Auth y desaparece al borrar la cuenta. Cada gesto queda para siempre atribuido al id de la cuenta, sin email. El crudo dura 30 días (ADR-007). Revocar una cuenta no retira sus gestos ya publicados. Dice también que el público sigue sin cuenta ni cookies. Test de que la sección existe en gl y es. **El texto final lo aprueba el titular (D-7)** antes del merge, y queda anotado en el ledger.
- **CA-8 (gates)**: `npm run gates` y `npm run e2e` en verde. Versión `minor`.

## Entidades y reglas afectadas
Operador (`dominio.md`); D-2, D-6 y D-8; ADR-001, ADR-007, ADR-014 §7 y ADR-041 §1-§2; SPEC-101, SPEC-102, SPEC-103 y SPEC-104.

## Fuera de alcance
- Niveles de confianza o alcance por equipo (EPIC-010, bloqueada).
- Ocultar o retirar los gestos de una cuenta revocada: siguen publicados y, si hace falta, se corrigen con otro gesto (titular, 2026-11-30).
- Borrar cuentas desde el panel: se hace en Supabase Auth.
- Más de un dueño.

## Notas para el gate humano
1. **El número 105 se reutiliza a propósito**: era la spec de Realtime (< 10 s), que se descartó con H-2 = no antes de aprobarse nada. La medida de < 60 s del criterio 1 pasa a SPEC-103 CA-9.
2. **Lo que hace el titular en Supabase:** cerrar el alta abierta, permitir la redirección `https://marcador.gal/operador` y poner `OPERATOR_OWNER_ID` en Vercel Production. Se anota en el ledger con captura.
3. Que la invitación funcione con el alta cerrada es un supuesto: lo comprueba CA-3 antes de nada.
4. El texto de `privacidade` lo aprueba el titular (D-7: lo legal es suyo) en CA-7.
5. **Sin maqueta en `docs/diseno/` (excepción aprobada por escrito por Alberto Fojo, titular, 2026-11-30):** es una pantalla interna, no pública, y se monta con los tokens y componentes existentes. El verificador comprueba D-8: ningún estado solo con color, objetivos ≥ 44 px, sin hex sueltos y sin shorthand `font:`. No es una excepción de ADR-005: el sistema de diseño se aplica entero, solo falta la maqueta.
