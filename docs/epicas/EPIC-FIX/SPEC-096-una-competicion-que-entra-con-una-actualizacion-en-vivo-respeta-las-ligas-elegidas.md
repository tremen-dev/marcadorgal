---
id: SPEC-096
tipo: spec
epica: EPIC-FIX
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-29, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-29, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-11-29, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-29, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-12-14, por: sdd-verificador}
---
# SPEC-096 — Una competición que entra con una actualización en vivo respeta las ligas elegidas

## Problema
2026-11-29, `/` en producción: el titular tiene `liga-f` desactivada en «⚙ Ligas» (SPEC-057, guardado en `localStorage`, `LEAGUES_PREFERENCES_KEY`). Tras una autoactualización aparece la sección de Liga F (Tenerife–Alavés). Causa: `applyVisibleCompetitionsToDom` (`src/lib/league-preferences.ts`) marca `data-user-hidden` solo en las `section[data-competition]` que existen al montar o al cambiar la preferencia (`XornadaFilters.tsx:185`, `LeaguesPreferencesDialog.tsx:29`). Tras cada tablero nuevo, `XornadaLive` dispara `REPAINT_EVENT` y `XornadaFilters` hace `fromHash` → `apply()`, que **lee** `data-user-hidden` (`XornadaFilters.tsx:63`) pero no vuelve a aplicar la preferencia. Una sección que React monta nueva (competición sin filas en el snapshot servido) nace sin la marca y se ve. Afecta a cualquier competición; en la práctica, a las femeninas, que entran y salen del tablero.

## Usuarios / roles afectados
Público de `/` y `/es` con JS y una preferencia de ligas guardada.

## Criterios de aceptación
«Preferencia» = `getStoredVisibleCompetitions()`; `null` (sin guardar, JSON malo o storage bloqueado) = todas visibles, como hoy.
- **CA-1 Reaplicar en cada repintado.** En cada `REPAINT_EVENT` (y en `hashchange`), `XornadaFilters` aplica la preferencia a las secciones de `root` **antes** de decidir `section.hidden`, conteos por competición, contadores de filtro y estado vacío. Con preferencia `null` no toca `data-user-hidden` (no destapa lo que un `LEAGUES_PREFERENCE_EVENT` acaba de fijar sin guardar). Test unitario sobre el root falso de `league-preferences.test.ts` o una función pura extraída: sección montada sin marca + preferencia sin su id → tras el repintado, `data-user-hidden="true"`.
- **CA-2 e2e: sección que entra en vivo (gl y es).** Playwright sobre `/` y `/es` con `liga-f` fuera de la preferencia guardada y un snapshot servido sin filas de `liga-f`; la siguiente lectura de `/api/board` (interceptada con `page.route`, sin red real) trae un partido de `liga-f`. Tras el repintado: la `section[data-competition="liga-f"]` existe en el DOM, no es visible (`checkVisibility()` falso) y lleva `data-user-hidden="true"`; las demás siguen como estaban.
- **CA-3 Estado vacío y conteos (SPEC-083 CA-4).** Mismo montaje, con la preferencia reducida a `liga-f` y el snapshot sin ella: al entrar la sección en vivo deja de verse `xornada-empty` y la sección se ve. Al revés: si la única liga elegida sale del tablero en vivo, se ve `xornada-empty` con `xornada.leaguesEmpty`. Los contadores de filtro (`[data-count]`) y de cabecera (`[data-competition-count]`) dan, tras el repintado, el mismo número que daría una carga en frío de ese mismo tablero con esa preferencia (la regla de conteo de hoy no cambia; solo deja de depender de cuándo entró la sección).
- **CA-4 Sin regresión.** `e2e/ligas-preferencias.spec.ts` (SPEC-057, SPEC-083: preset, recarga, sin JS, storage bloqueado) en verde sin cambiar sus aserciones. Una sección ya marcada que React re-renderiza sigue oculta tras el repintado.
- **CA-5 Gates.** `npm run gates` y `e2e` en verde. Sin dependencias nuevas ni migración. `git diff origin/main --stat -- src/sources src/decide src/ingest src/board src/lib/explorer-xornada.ts supabase` vacío. Versión `patch` (ADR-028): 0.13.0 → 0.13.1, o la siguiente libre.
- **CA-6 Campo.** Tras el despliegue, en un navegador con `liga-f` desactivada, una autoactualización en la que entra una competición femenina no la muestra: captura o `checkVisibility()` en consola con la hora, anotado en el ledger. Sin ventana antes del cierre, residual con fecha.

## Entidades y reglas afectadas
`Competition` (`dominio.md`). SPEC-057 (preferencias), SPEC-083 CA-4 (estado vacío por ligas), SPEC-024 CA-5 (`REPAINT_EVENT`), SPEC-082 CA-5 (`FILTER_STATE_EVENT`), ADR-028.

## Fuera de alcance
Ocultar desde el servidor (la preferencia vive solo en el navegador, sin cookies: FOUNDATION). Diseño del panel. `/xornada/[fecha]`, que no repinta en vivo. Qué partidos trae el tablero (SPEC-097).

## Notas para el gate humano
- **H-1 Dónde se reaplica. Recomendado: en `XornadaFilters`, dentro del mismo `set`** que decide visibilidad, para que el orden sea fijo (preferencia → filas → secciones → vacío). Alternativa rechazada: que `LeaguesPreferencesDialog` escuche también `REPAINT_EVENT`: dos oyentes del mismo evento sin orden garantizado, el bug de orden que SPEC-083 CA-4 ya tuvo que cerrar.
- **N-1** No hay jsdom en el repo: el test del DOM real es el e2e (CA-2); CA-1 queda como test de la función pura o del root falso existente.
