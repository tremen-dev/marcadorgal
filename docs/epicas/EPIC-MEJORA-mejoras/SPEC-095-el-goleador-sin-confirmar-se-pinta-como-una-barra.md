---
id: SPEC-095
tipo: spec
epica: EPIC-MEJORA
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-28, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-28, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-11-28, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-28, por: sdd-implementador}
  - {estado: en-progreso, fecha: 2026-11-28, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-28, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-11-28, por: sdd-verificador}
---
# SPEC-095 — El goleador sin confirmar se pinta como una barra

## Problema
Sucesora de SPEC-094 CA-3. La línea `unknown` de `squareGoals` (`src/xornada/scorers.ts`) se pinta en `TeamGoals` (`src/components/goals/TeamGoals.tsx`) con el texto `xornada.goalUnknown` («gol»). Un 2–1 sin autores lee «gol / gol / gol»: parece relleno y no dice que falta el dato. Enfoque aprobado por el titular (2026-11-28): una barra neutra en el sitio del nombre, que late solo mientras el autor puede estar llegando.

## Usuarios / roles afectados
Público (xornada, competición, `/directos`, gl/es), también con lector de pantalla.

## Criterios de aceptación
Vitest sin red (`renderToStaticMarkup` y lectura del CSS); Playwright solo sobre `/demo/xornada` y `/es/demo/xornada`, a 360 y 1440 px.
- **CA-1 (forma)**: Una línea `unknown` sigue siendo `goal-line` con `data-unknown="true"`, `goal-minute` vacío y sin `goal-kind`. Su `goal-player` contiene una barra `data-testid="goal-unknown-bar"` con `aria-hidden="true"` y ningún texto visible. La barra: `display: inline-block`, `width: 48px` fijo (igual en todas las líneas, para no simular nombres), `height: 6px`, `border-radius: var(--radius-pill)`, `background: var(--fg-dim)`, `vertical-align: middle`; sin token nuevo, sin hex, sin `font:`. Playwright: el alto de una línea `unknown` es igual al de una línea con goleador de una sola línea, y el `x` y el ancho de su `goal-minute` coinciden con los de esa línea.
- **CA-2 (texto accesible)**: Junto a la barra, un texto visualmente oculto (patrón `srOnly` de `Xornada.module.css`) con `xornada.goalUnknownScorer`: gl «goleador sen confirmar», es «goleador por confirmar». La clave `xornada.goalUnknown` desaparece de `gl.ts` y `es.ts` (sin usos). Dado gl o es, entonces el `textContent` de `goal-player` es el de su idioma. La línea se distingue por forma y texto, no por color (ADR-005).
- **CA-3 (latido en directo)**: `TeamGoals` recibe `live?: boolean`; `MatchRow` pasa `row.status === "live"`, `DirectosView` no lo pasa. La barra lleva `data-pulse="true"` si y solo si `live`, el lado tiene marca reciente vigente (`recent` con `isRecent`, la ventana de SPEC-068 CA-4 / SPEC-041: `RECENT_GOAL_MINUTES`) y es la última línea del lado; entonces su `style` inline lleva `animation-iteration-count` = `pulseIterations(until, now)`, el mismo valor que la píldora. Las demás `unknown` del lado, las de un partido no `live` (también `finished` dentro de la ventana), las de `/directos` y las de ventana caducada llevan `data-pulse="false"` y ninguna animación. Un caso Vitest por cada uno.
- **CA-4 (cómo late)**: El CSS de `.unknownBar[data-pulse="true"]` declara `animation-name: unknown-scorer-pulse`, `animation-duration: 1s`, `animation-timing-function: ease-in-out`; el `@keyframes` solo anima `opacity` (0 % y 100 % a 1, 50 % a 0.45), sin `transform` ni `background-position`. Con `prefers-reduced-motion: reduce`, `animation-name: none`. Playwright con reduced motion (gl/es): en CD Barco 0–2 Montañeros (la fila de CA-6), la última barra visitante sigue con `data-pulse="true"` y tiene `animation-name` `none`.
- **CA-5 (convive con la píldora)**: Si la última línea es `unknown` y lleva la marca reciente, la píldora «GOL» (`recent-scorer-badge`) se pinta tras la barra como hoy y ambas laten en fase: misma duración (1 s), mismo `animation-iteration-count` inline y mismo montaje, así que paran juntas sin JavaScript. Vitest: en ese caso los dos `style` inline coinciden.
- **CA-6 (demo y expectativas que cambian)** *(enmendado 2026-11-28, F-SPEC-095-1)*: `RECENT_GOALS` (`src/xornada/demo.ts`) gana una 4.ª entrada: `["tercera-rfef-g1-2026-27-j5-cd-barco-atletico-coruna-montaneros", "away", 1]` (CD Barco 0–2 Montañeros, `live`, sin lista de goles: 0 goleadores de 2). Ni `LIVE`, ni `BOTH`, ni `OLD`, ni Sevilla cambian. Playwright gl/es, 360/1440: en esa fila, de las dos barras visitantes la última tiene `data-pulse="true"` y `animation-name` `unknown-scorer-pulse`, y la primera `none`; en Sevilla 2–1 Getafe (sin goleadores), las tres barras tienen `animation-name` `none`. **Expectativas que cambian**: (1) `src/components/xornada/goals.test.ts` (~l.134 y ~l.484-489) y `e2e/xornada-goleadores.spec.ts` (~l.293) dejan de esperar el texto `goalUnknown` y el color `FG_MUTED` del nombre: esperan la barra y el texto `goalUnknownScorer`. (2) SPEC-041, por la 4.ª marca: `e2e/xornada-gol-reciente.spec.ts` sube de 2 a 3 los `toHaveCount` de `[data-recent-goal]` (~l.61, ~173, ~199, ~223) y de `recent-goal-tag` (~l.85, ~203) y añade `sides(BARCO)` = `[false, true]`; `sides(LIVE)`, `sides(FINISHED)` y `sides(OLD)` (`[false, false]`) no cambian. `src/xornada/demo.test.ts` pasa de 3 a 4 instantes (~l.133-139, título incluido), de 2 a 3 marcados (~l.154, con `["live", "away"]` en el `arrayContaining` de ~l.148) y de `[1, 1, 6]` a `[1, 1, 1, 6]` (~l.160); los comentarios de SPEC-041 CA-6 de `demo.ts` y `demo.test.ts` nombran la 4.ª. El resto de e2e pasa sin tocar sus expectativas.
- **CA-7 (gates)**: `npm run gates` y `npm run e2e` en verde; sin hex sueltos ni shorthand `font:`. Versión `minor` (ADR-028, feat).

## Entidades y reglas afectadas
D-8 (`docs/diseno/` sin maqueta de esta línea: la spec fija la forma), ADR-005 (nada solo por color), ADR-028, SPEC-094 (CA-3 se sustituye por CA-1/CA-2 de esta), SPEC-068 CA-4 y SPEC-041/056 (ventana y `pulseIterations`, sin cambio). `squareGoals`, `src/decide` y el modelo no se tocan.

## Fuera de alcance
- Línea con minuto y sin autor: `squareGoals` no la produce y `ScorerLine` `unknown` no lleva minuto. Si un día existe, la forma ya vale (minuto en su columna + barra); no se prueba.
- Latido en `/directos`: no tiene `homeScoredAt`/`awayScoredAt` ni píldora (SPEC-068 CA-7); barra fija.
- Realtime (`applyDelta`), apagado (ADR-036).
- Anunciar la llegada del autor por lector de pantalla (`aria-live`).

## Notas para el gate humano
1. **Finished: barra, no «—» (decisión).** La misma forma en todos los estados evita que la línea cambie al pitido final; «–» ya significa «sin marcador» en la fila; sin animación, la barra fija no se lee como «cargando» y el texto accesible dice «sen confirmar». Si prefieres «—» en `finished`, se cambia CA-1/CA-3 antes de aprobar.
2. **Píldora y barra laten juntas (decisión).** Durante la ventana, la última línea del lado marcado lleva siempre la píldora (SPEC-094 CA-2), así que «solo late la píldora» dejaría el latido de la barra sin un solo caso en la xornada. En fase son un único latido; desfasadas competirían.
3. **Solo late la última barra.** `homeScoredAt` habla del último gol; las `unknown` anteriores son goles viejos sin autor y van fijas.
4. **Token `--fg-dim`, sin token nuevo.** Más tenue que el nombre (`--fg-muted`), así que no se confunde con texto, y aun así visible sobre `--bg`, `--bg-live` y `--bg-step`. `--line-strong` se descartó: casi desaparece sobre `--bg-step` (tarjeta de `/directos`).
5. **Ancho fijo de 48px.** Un ancho variable inventaría longitudes de nombre.
6. **Enmienda de CA-6/CA-4 (F-SPEC-095-1, opción a, titular informado).** La fila que late es Barco–Montañeros, no Compostela (`OLD`): la barra pide una 4.ª marca reciente y eso sube conteos de SPEC-041, ahora declarados.
