---
id: SPEC-115
tipo: spec
epica: EPIC-MEJORA
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-12-12, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-12-12, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-12-12, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-12-12, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-12-12, por: sdd-verificador}
---
# SPEC-115 — Fondo «campo de fútbol» con tres momentos del día

## Problema
La web es solo oscura sobre negro (D-8). El titular decidió el 2026-12-12 (ADR-045) un fondo «campo» con tres momentos según la hora del navegador (día, serán, noite) y una elección manual (día / noite / automático). Prototipo aprobado sobrescribiendo variables CSS en marcador.gal real; valores de partida en el anexo.

## Usuarios / roles afectados
Público en todas las páginas de los layouts `(gl)` y `(es)/es` (xornada, competición, `/directos`, legales, demo), con ratón, teclado y lector de pantalla, de 360 a 1440 px.

## Criterios de aceptación
Vitest sin red; Playwright con `timezoneId: "Europe/Madrid"` y `page.clock` fijado antes de navegar. «Momento» = `dia` | `seran` | `noite`.
- **CA-1 (tokens por momento)**: Dado `src/design/tokens.ts`, entonces exporta `MOMENTS` con `dia`, `seran` y `noite`, cada uno con las mismas claves: los colores de interfaz de `COLORS`, `ELEVATION` y los del campo (`--campo-franja-1`, `--campo-franja-2`, `--campo-cal`, `--campo-luz`), con los valores del anexo (si CA-2 obligara a mover alguno, la desviación va al ledger con su contraste). Un token `brandFlag` (`--marca-bandera`, `#0099CC`) igual en los tres pinta el bloque del wordmark. `tokens.css` generado emite un bloque `[data-momento="<m>"]` por momento. Ningún token de color se llama `--panel` (ya es `MEASURE.panel`). `COLORS` no cambia.
- **CA-2 (contraste)**: Vitest por momento: `--fg`, `--fg-muted`, `--fg-dim`, `--marca`, `--marca-deep`, `--directo`, `--amber`, `--alerta` y `--victoria` ≥ 4,5:1 sobre `--bg`, `--bg-subtle`, `--bg-elev` y `--bg-live`; `--fg` y `--fg-muted` también sobre `--bg-step`; `--marca-ink` sobre `--marca` ≥ 4,5:1. En `dia`, cada `LEAGUE_COLORS` ≥ 3:1 sobre `--bg-elev`, con variante de día solo para `primera-rfef-g1` (`#0EA573`) y `segunda-rfef-g1` (`#C98209`); en `seran`/`noite`, los de hoy.
- **CA-3 (paridad y `docs/diseno/`)**: `_tokens.css` gana los tres bloques `[data-momento]` con `--marca-bandera` y el campo; `:root` no cambia. `parity.test.ts` compara cada bloque en ambos sentidos con `MOMENTS` y con `tokens.css`. `HERENCIA.md` gana una entrada fechada «SPEC-115, ADR-045» con momentos, horario, campo y superficies.
- **CA-4 (regla horaria pura)**: Una función pura (sin reloj, sin `Date`, sin `matchMedia` dentro) recibe hora y minuto locales y `prefersDark` (booleano) y devuelve el momento de «automático». Tabla con `prefersDark=false`: 07:59→`noite`, 08:00→`dia`, 16:59→`dia`, 17:00→`seran`, 18:59→`seran`, 19:00→`noite`, 00:00→`noite`. Con `prefersDark=true`, las mismas horas salvo que 08:00 y 16:59→`noite`: nunca `dia`. El test de arquitectura comprueba que `src/decide`, `src/model`, `src/sources` e `src/ingest` no la importan.
- **CA-5 (sin destello)**: Cada layout lleva en `<head>` un `<script>` en línea, síncrono (sin `src`, `async`, `defer` ni `type="module"`), de ≤ 1 KB, que fija `data-momento` y `data-tema` en `<html>`. El script aplica la regla de CA-4 con `matchMedia('(prefers-color-scheme: dark)')`. Playwright a las 10:00, 17:30 y 22:00 en automático: un init script con `MutationObserver` lee `data-momento` cuando se inserta `<body>` y vale `dia`, `seran`, `noite`; con `colorScheme: 'dark'` a las 10:00 vale `noite` ya en ese instante (sin pasar por `dia`); `color-scheme` computado es `light` en `dia` y `dark` en los otros; `meta[name=theme-color]` vale el `--bg-elev` del momento. Sin JS (`javaScriptEnabled: false`): se pinta `noite`.
- **CA-6 (elección manual)**: El pie lleva un grupo `data-testid="footer-tema"` con tres botones Día / Noite / Automático (i18n `footer.tema.*`; es: Día / Noche / Automático; nombre del grupo traducido), `aria-pressed` en el activo, marca del activo que no sea solo color, objetivo ≥ 44 × 44 px, visible solo con JS. Elegir guarda `marcador.tema` ∈ {`dia`, `noite`, `auto`} en `localStorage` y aplica al momento sin recargar. Playwright: a las 10:00 Noite → `noite` y sobrevive a recargar; a las 22:00 Día → `dia`, también con el sistema en oscuro (lo manual manda sobre `prefers-color-scheme`); Automático vuelve a la regla de CA-4. Manual nunca da `seran`. `localStorage` ausente, que lanza o con valor desconocido → `auto`, sin errores en consola.
- **CA-7 (automático en vivo, sin animación)**: En automático, con la página abierta a las 16:59:30, al avanzar `page.clock` 90 s `data-momento` pasa a `seran` sin recargar. Con la página abierta a las 10:00 en `dia`, `page.emulateMedia({ colorScheme: 'dark' })` la pasa a `noite` sin recargar, y volver a `light` la devuelve a `dia`. En manual, ni el reloj ni el sistema la cambian. El cambio es instantáneo: ninguna regla de `html`, `body`, el campo o las superficies tiene `transition` ni `animation` sobre colores o fondo (Vitest sobre el CSS), así que `prefers-reduced-motion` no necesita caso propio.
- **CA-8 (campo)**: Desde `MEASURE.breakpointDesktop`: 16 franjas verticales (`repeating-linear-gradient(90deg, franja-1 0 6.25vw, franja-2 6.25vw 12.5vw)`), línea de medio campo de 2 px centrada, círculo central de radio 24vmin y trazo 2 px en (50 %, 50vh) y punto de 4 px, en `--campo-cal`, más `--campo-luz` en `seran`/`noite`. Por debajo: solo franjas, 8 de 12,5vw, sin línea, círculo ni punto. Fijo al viewport (`background-attachment: fixed` o capa `position: fixed`). Sin `url()` y sin peticiones nuevas al cargar `/` (Playwright compara la lista de recursos con `main`); `e2e/primera-pintura.spec.ts` en verde. Capturas 360/1024/1440 × 3 momentos en `_qa/SPEC-115/`.
- **CA-9 (superficies sólidas, nada de texto sobre el campo)**: Playwright en `/`, `/es`, una competición, `/directos` y `/aviso-legal`, a 360 y 1440, por momento: cabecera, barra de filtros, cada columna/bloque de competición y pie tienen `background-color` opaco igual al `--bg-elev` del momento; todo nodo de texto visible tiene un ancestro por debajo de `<body>` con fondo opaco.
- **CA-10 (cookies)**: La sección 3 de la política de cookies (gl y es) lista la preferencia de aspecto junto a la de ligas, y `lastUpdated` cambia.
- **CA-11 (sin daños)**: `icon`, `og`, `social`, `identity`, `manifest` y `metadata` (salvo `theme-color` en el navegador) sin cambios de expectativa, y `git diff main -- public/` vacío. Los e2e que comparan colores literales leen `MOMENTS` del momento fijado; ninguna otra expectativa cambia. Sin hex sueltos ni shorthand `font:` bajo `src/`; ningún estado solo por color. `npm run gates` y `npm run e2e` en verde; versión `minor` (ADR-028).

## Entidades y reglas afectadas
ADR-045 (decisión), D-8, ADR-005, ADR-029, ADR-035 (lema en `--fg` 72 %), D-9 (el reloj del navegador solo da aspecto), SPEC-057 (patrón `localStorage`), SPEC-058/SPEC-082 (pie), SPEC-085/SPEC-026 (carga), ADR-028. `src/decide`, `src/model`, `src/sources`, `src/ingest` y `src/social` no se tocan.

## Fuera de alcance
Clima (lluvia, niebla…); repintar iconos, `og.png`, assets de redes y `manifest` (ADR-045 §8); redibujar los artboards de `docs/diseno/`; `media/` (fuera de sdd); tuits de gol (son texto).

## Notas para el gate humano
1. **Contraste corregido (aceptado por el titular, 2026-12-12).** El prototipo se midió solo contra `--bg`; sobre `--bg-elev`/`--bg-live` no llegaban `--fg-dim` (serán 4,03, noite 4,12) ni `--marca-deep` (día `#0099CC` 3,31; `#3A93BA` 4,03 en serán y 4,42 sobre `--bg-live` en noite). Valores fijados en el anexo. De día `--marca-deep` `#00749B` queda muy cerca de `--marca` `#006A8E`.
2. **Logotipo en `#0099CC` siempre** con `--marca-bandera` (confirmado por el titular).
3. **Automático respeta el oscuro del sistema** (decisión del titular): con `prefers-color-scheme: dark` nunca sale `dia`; en sus horas, `noite` (ADR-045 §4).
4. **El control va en el pie** junto a `gl·es`, con «Noite» en gl (confirmado por el titular).
5. **Móvil sin probar**: 8 franjas y sin círculo es propuesta; mira las capturas de CA-8.
6. **Sin JS = `noite`** y sin control.
7. **Número**: ADR-045 y SPEC-115 (SPEC-114 existe sin commitear en EPIC-FIX).

## Anexo: valores (prototipo del 2026-12-12 con las correcciones de contraste aceptadas)
«=» es el valor de hoy en `COLORS`/`ELEVATION`. `--marca-bandera` `#0099CC` en los tres. Ligas de día: `primera-rfef-g1` `#0EA573`, `segunda-rfef-g1` `#C98209`; el resto y las de serán/noite, `=`.
```
          bg      bg-subtle bg-elev bg-step line    line-row line-strong bg-live
dia       #E9EFF2 #EEF3F5   #F8FAFB #DCE4E8 #CDD7DC #DFE6EA  #A9B8BF     #FCEEE3
seran     #1B2532 #1D2836   #212D3B #2A3746 #334253 #283444  #435467     #33291F
noite     #0D1B26 #0F1E2A   #13242F #1A2E3B #223947 #182A36  #2F4A5B     #2A2420
          fg      fg-muted fg-dim  marca   marca-deep marca-ink directo amber   alerta  victoria
dia       #0E1A22 #46565F  #5F6E77 #006A8E #00749B*   #FFFFFF   #B54500 #7F5600 #B82B22 #1A7449
seran     #F0F2F5 #AAB4C0  #8994A1* #33B5E3 #4A9CC0*   =         #FF7A1A =       #FF7268 =
noite     #EEF3F6 #9DB0BC  #7A8F9D* #2BB0E0 #3E95BB*   #00151F   #FF7A1A =       #FF6E63 =
dia       velo rgba(14,26,34,.45) · sombra-dialogo 0 16px 40px rgba(14,26,34,.25) (serán y noite: =)
campo     franja-1 franja-2 cal                      luz
dia       #E3EBE7  #D9E4DE  rgba(255,255,255,.75)    none
seran     #1E2A36  #212F3B  rgba(255,255,255,.07)    radial-gradient(120% 60% at 50% -20%, rgba(150,170,220,.18), transparent 60%)
noite     #0C1A24  #10212C  rgba(255,255,255,.06)    radial-gradient(40% 45% at 8% -8%, rgba(210,230,245,.13), transparent 70%), ídem at 92% -8%
```
\* Corregido sobre el prototipo para cumplir CA-2 (sobre `--bg`, `--bg-subtle`, `--bg-elev` y `--bg-live`: `--marca-deep` día 4,56/4,73/5,05/4,65, serán 5,02/4,83/4,53/4,61, noite 5,18/5,02/4,71/4,54; `--fg-dim` serán 5,02/4,84/4,53/4,61, noite 5,19/5,04/4,73/4,55). Prototipo: `--fg-dim` serán `#7F8B99`, noite `#6E8594`; `--marca-deep` día `#0099CC`, serán y noite `#3A93BA`.
