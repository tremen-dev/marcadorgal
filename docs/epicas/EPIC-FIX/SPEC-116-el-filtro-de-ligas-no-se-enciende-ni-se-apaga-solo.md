---
id: SPEC-116
tipo: spec
epica: EPIC-FIX
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-12-13, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-12-13, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-12-13, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-12-13, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-12-14, por: sdd-verificador}
---
# SPEC-116 — El filtro de ligas no se enciende ni se apaga solo

## Problema
El titular: «a veces se activan y desactivan ligas». Cuatro causas en el código de SPEC-057/096:
1. **Flash en carga.** El servidor pinta todas las ligas; `data-user-hidden` llega tras hidratar y correr los efectos (`LeaguesPreferencesDialog.tsx`, `XornadaFilters.tsx`). En móvil la liga oculta se ve 0,5–3 s.
2. **Dos fuentes de verdad.** El DOM sigue a `localStorage` (`reapplyStoredVisibleCompetitions` en cada `set`); diálogo y `FiltersToggle` siguen a su `useState`, sin oyente de `storage`. Con dos pestañas, B oculta sola lo que A ocultó, pero su panel sigue viejo; si en B se toca otra liga se guarda la lista vieja y la de A reaparece.
3. **Secciones montadas en vivo** nacen sin marca hasta el `REPAINT_EVENT`, que sale en un `useEffect` tras pintar (`XornadaLive.tsx`).
4. **Storage bloqueado o lleno.** En `saveStoredVisibleCompetitions` el evento va tras `setItem` dentro del `try`: si lanza, ni filtros, ni insignia, ni vacío se enteran.
Latentes: se guardan las **visibles**, así que una liga nueva sale oculta a quien ya eligió; y los ids desconocidos cuentan para «al menos una».

## Usuarios / roles afectados
Público de `/`, `/es`, semanas y demo, con JS y preferencia de ligas.

## Criterios de aceptación
«Conocidas» = `KNOWN_COMPETITIONS`. Ocultas = subconjunto de conocidas.
- **CA-1 Una sola fuente.** Dado `src/lib/league-preferences.ts`, entonces expone un store de módulo para `useSyncExternalStore` (`subscribe`, `getSnapshot` de referencia estable, `getServerSnapshot` = ninguna oculta) y una única escritura `setHiddenCompetitions`. Diálogo, `FiltersToggle` y `XornadaFilters` leen solo de él: ningún `useState` copia la preferencia y ningún componente de `src/components/xornada/` llama a `localStorage` ni a la lectura del storage (test de fuente). `data-user-hidden` y `reapplyStoredVisibleCompetitions` desaparecen. Unit: un cambio notifica una vez a cada suscriptor.
- **CA-2 Formato v2 y migración.** Dado el storage, cuando se lee, entonces manda `marcadorgal:preferences:hidden-leagues:v2` (lista de ocultas); sin v2, la v1 se convierte (ocultas = conocidas − v1), se escribe v2 y se borra v1. Ids desconocidos se descartan; JSON malo, no-array, v1 sin ninguna conocida o v2 que oculte todas las conocidas = ninguna oculta. Unit de tabla con esos casos y con una liga añadida a las conocidas tras migrar: sale visible.
- **CA-3 Al menos una liga real.** Dado el panel, cuando queda una sola conocida visible, entonces su interruptor está deshabilitado y se ve `competitions.atLeastOne`; los ids desconocidos no cuentan. Unit de la función que decide; e2e con v1 = `["liga-f","foo"]`: el de `liga-f` deshabilitado.
- **CA-4 Sin flash al cargar.** Dado un script en línea y síncrono en `<head>` (patrón `MomentScript`, ADR-045 §5) que lee v2 o v1 convertida **sin escribir** y fija `data-hidden-competitions="id id"` en `<html>`, y una regla CSS estática por liga conocida, acotada a `[data-xornada]`, que oculta `section[data-competition="id"]` con `~=`: unit de paridad script ↔ función pura sobre la tabla de CA-2 (como `moment.test.ts`) y de reglas CSS ↔ conocidas. e2e en `/demo/xornada` y `/es/demo/xornada` a 390 px con una liga oculta y `/_next/static/**` retenido 3 s: antes de hidratar la sección está en el DOM con `checkVisibility()` falso; un muestreo por `requestAnimationFrame` desde `addInitScript` hasta 2 s tras hidratar no la ve visible en ningún fotograma.
- **CA-5 Lo que entra en vivo nace oculto.** Dado el montaje de `e2e/ligas-en-vivo.spec.ts` (SPEC-096 CA-2), cuando entra `liga-f`, entonces un `MutationObserver` lee `checkVisibility()` falso en el mismo callback de inserción. Conteos y vacío como SPEC-096 CA-3.
- **CA-6 Varias pestañas.** Dadas dos páginas del mismo contexto en `/demo/xornada` a 390 px, cuando A oculta X, entonces en B, sin recargar ni repintar (≤ 2 s), X no se ve, el botón se llama «Filtros: 1 activo» y el interruptor de X está apagado. Cuando después B oculta Y, en A y B quedan ocultas X e Y y la v2 es `[X,Y]`. `Todas` en A deja B sin ocultas ni insignia. Unit: el store notifica con `storage` de su clave o `key === null`, no con otras.
- **CA-7 Storage bloqueado o lleno.** Dado `setItem` que lanza (cuota) o acceso que lanza (`SecurityError`), cuando se cambia una liga, entonces el cambio vale en memoria: notifica, cambia `<html>`, se recalculan secciones, conteos y vacío, cambia la insignia, y una sección que entra en vivo después lo respeta. Unit con `setItem` que lanza; e2e: ocultar → insignia 1; reactivar → vuelve sin cambio de tablero; `pageerror` vacío.
- **CA-8 Sin regresión.** `ligas-preferencias.spec.ts`, `cabecera-movil.spec.ts` y `ligas-en-vivo.spec.ts` en verde; solo cambian las aserciones de `data-user-hidden`, por la de `<html>`. Sin JS se ven todas (SPEC-057 CA-5). La v1 sembrada en los tests vale por la migración. Sin avisos de hidratación en consola.
- **CA-9 Casa y gates.** Sin texto visible nuevo (si lo hubiera, i18n con paridad); sin hex ni `font:` bajo `src/`; `npm run gates` y e2e en verde; sin dependencias ni migración; `git diff origin/main --stat -- src/sources src/decide src/ingest src/board supabase` vacío; versión `patch` 0.17.1 → 0.17.2 o la siguiente libre (ADR-028).
- **CA-10 Campo.** Tras desplegar, Playwright contra `https://marcador.gal/` a 390 px con 3G lenta y una liga oculta: 0 fotogramas con ella visible (muestreo de CA-4). Hora y salida en el ledger.

## Entidades y reglas afectadas
`Competition` (`dominio.md`). Enmienda SPEC-057 CA-4 (clave v1 → v2) y SPEC-082 CA-5 (la cuenta lee el store). **SPEC-096: sustituye el mecanismo de su CA-1** (la reaplicación en `set`) y **conserva CA-2..CA-4 como regresión**; SPEC-096 no se reabre. SPEC-083 CA-4, SPEC-023, ADR-045 §5, ADR-028.

## Fuera de alcance
Ocultar desde el servidor (sin cookies, FOUNDATION). Fotograma de filas nuevas con `#f=` (filtro de estado, mismo `useEffect`): follow-up si se observa. Diseño del panel. Insignia en la primera pintura (sale al hidratar, como hoy, sin desplazar nada). Sincronizar entre dispositivos.

## Notas para el gate humano
**Decidido en el gate (2026-12-13, Alberto Fojo):** H-1 sí, ligas nuevas visibles para todos, sin ADR; H-2 sí, se borra la v1 al migrar; H-3 sí, el CA-6 de SPEC-096 se residualiza hacia CA-5/CA-10 de esta spec.
- **H-1 Ligas nuevas visibles.** Guardar ocultas hace que una liga nueva salga visible también a quien ya eligió (p. ej. `Feminino` verá una masculina nueva). Recomendado. Alternativa: seguir con visibles (salen ocultas, el bug latente). Sin ADR; si el titular quiere fijarlo como regla, ADR-046 corto.
- **H-2 Borrar v1 al migrar.** Recomendado (una fuente). Coste: un rollback muestra todas las ligas a quien ya migró.
- **H-3 Cierre de SPEC-096.** Su CA-6 de campo sigue valiendo con cualquier mecanismo. Recomendado: residualizarlo con fecha hacia CA-5/CA-10 de esta spec en vez de esperar una competición femenina en vivo.
