---
id: SPEC-109
tipo: spec
epica: EPIC-MEJORA
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-11-30, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-30, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-11-30, por: sdd-verificador}
---
# SPEC-109 — Enlaces a las redes de marcador.gal en el pie

## Problema
marcador.gal tiene cuenta en X (@marcadorgal, donde salen los goles vía Buffer, EPIC-007) y en Instagram (@marcador.gal), pero la web no las enlaza: quien llega a la xornada no sabe que existen. Decisión del titular (2026-11-30): enlaces sobrios en el pie de SPEC-058, sin embeber nada de terceros.

## Usuarios / roles afectados
Público, en todas las páginas que pintan `Footer` (layouts `(gl)` y `(es)/es`: xornada, competición, `/directos`, legales, demo), también con teclado y lector de pantalla.

## Criterios de aceptación
Vitest sin red (`renderToStaticMarkup` de `Footer`, lectura de fuentes y CSS); Playwright sobre `/` y `/es` (y una página legal), a 360 y 1440 px.
- **CA-1 (fuente única)**: Dado `src/lib/social-profiles.ts`, entonces exporta `SOCIAL_PROFILES` `as const` con `x: { url: "https://x.com/marcadorgal", handle: "@marcadorgal" }` e `instagram: { url: "https://www.instagram.com/marcador.gal", handle: "@marcador.gal" }`. Vitest recorre `src/` (sin `*.test.*`): las cadenas `x.com/marcadorgal` e `instagram.com/marcador.gal` aparecen solo en ese fichero.
- **CA-2 (marcado)**: Dado `Footer` en gl o es, cuando se renderiza, entonces contiene un grupo `data-testid="footer-social"` con exactamente dos `<a>`, en este orden X e Instagram, `data-testid="social-x"` / `"social-instagram"`, `href` de `SOCIAL_PROFILES`, `target="_blank"` y `rel="me noopener"`. Cada enlace lleva un `<svg>` inline propio con `aria-hidden="true"`, `focusable="false"`, `fill`/`stroke` en `currentColor` y sin `<image>`, `<use href>` externo ni `xlink`. Ninguna dependencia nueva en `package.json`.
- **CA-3 (i18n y nombre accesible)**: Claves `footer.social.x` y `footer.social.instagram` en `gl.ts` y `es.ts`: gl «Séguenos en X» / «Séguenos en Instagram»; es «Síguenos en X» / «Síguenos en Instagram». Vitest: el `aria-label` de cada enlace es el de su idioma. Playwright (gl y es): `getByRole("link", { name })` resuelve cada enlace dentro de `app-footer`.
- **CA-4 (diseño)**: Dado `Footer.module.css`, entonces los enlaces sociales usan solo tokens (`--fg-muted` en reposo, `--fg` en hover, espaciados `--space-*`), sin hex, sin shorthand `font:`; el icono mide 20 px y cada enlace es un objetivo de `--touch-target` (44 × 44 px, ADR-005). El foco de teclado usa el anillo global de `:focus-visible` (`--marca`) sin recorte. Los enlaces se distinguen por forma del icono y nombre accesible, nunca por color. Playwright gl/es a 360 y 1440: ambos visibles, caja ≥ 44 × 44 px, sin desbordamiento horizontal del documento (`scrollWidth ≤ clientWidth`), y al llegar con Tab el enlace enfocado tiene `outline-style: solid` y `outline-color` igual a `COLORS.brand.value` (`--marca`).
- **CA-5 (cero terceros)**: Dado `/`, `/es` y `/aviso-legal`, cuando se cargan hasta `networkidle`, entonces ninguna petición va a hosts que terminen en `x.com`, `twitter.com`, `twimg.com`, `instagram.com`, `cdninstagram.com`, `facebook.com` o `fbcdn.net`, y el DOM no tiene `<script>`, `<iframe>`, `<img>` ni `<link>` con esos hosts. Vitest: en el HTML de `Footer` esos hosts solo aparecen en los dos `href`.
- **CA-6 (sin JS cliente nuevo)**: El componente de enlaces sociales es Server Component: su fichero no tiene `"use client"` ni hooks, y ningún módulo con `"use client"` lo importa (Vitest sobre fuentes). `Footer` sigue sin `"use client"`.
- **CA-7 (registro de diseño)**: `docs/diseno/HERENCIA.md` gana una entrada fechada «SPEC-109, solo en código, sin artboard» que fija forma, tokens y posición (grupo en la fila superior del pie, justo antes de `gl·es`).
- **CA-8 (`twitter:site`)**: `homeMetadata(locale)` (`src/app/xornada-home.tsx`, usada por `/`, `/es` y `/xornada/[fecha]`) y `siteMetadata(locale)` (`src/app/metadata.ts`, layouts gl y es, de donde heredan legales, competición, `/directos` y demo, que no declaran `twitter`) llevan `twitter.site` = `SOCIAL_PROFILES.x.handle`. Vitest en `metadata.test.ts`, gl y es: `homeMetadata(l).twitter` es el objeto de hoy más `site: "@marcadorgal"` (único cambio en sus `toEqual`) y `siteMetadata(l).twitter` es `{ site: "@marcadorgal" }`. Sin `twitter:creator`.
- **CA-9 (gates)**: `npm run gates` y `npm run e2e` en verde; las expectativas de `Footer.test.ts` y `e2e/cabecera-movil.spec.ts` no cambian, y las de `metadata.test.ts` solo ganan lo de CA-8. Versión `minor` (ADR-028, feat).

## Entidades y reglas afectadas
D-8 y ADR-005 (tokens, 44 px, foco visible, nada solo por color), ADR-029 (`--marca`), SPEC-058 (pie), SPEC-082 CA-2 (`gl·es` en el pie, sin cambio), SPEC-085/SPEC-026 (carga: nada de terceros), SPEC-050 (metadata), ADR-028. `src/sources`, `src/ingest`, `src/decide`, `src/social` y el modelo no se tocan.

## Fuera de alcance
- Feed, botón «seguir» o cualquier embed de X/Instagram (decisión del titular).
- Línea «Os goles, ao momento en X» (decisión del titular): los tweets de gol se pueden apagar (EPIC-007) y la línea mentiría.
- `twitter:creator` y metadatos de Instagram/Open Graph nuevos.
- Iconos en la imagen OG o en `src/design/social.ts`.

## Notas para el gate humano
1. **`target="_blank"` (decisión).** Es la convención del pie para destinos externos (lockup de tremen.dev, SPEC-058) y no saca al lector del marcador en directo.
2. **`rel="me noopener"`, sin `noreferrer`.** Tal como pediste: son cuentas propias y el referer no filtra nada; el `noopener` cubre el riesgo de `target="_blank"`.
3. **Solo icono, sin texto visible (decidido por el titular).** El nombre lo da `aria-label`.
4. **Glifos propios.** Las guías de marca de X y Meta piden su logo sin alterar; un glifo monocromo fiel es aceptable, pero el implementador no debe «reinterpretarlo».
5. **Número.** SPEC-107 y SPEC-108 existen en la rama `docs/SPEC-107-108` sin mergear; por eso esta es la 109.
6. **`twitter:site` en dos sitios.** Next fusiona la metadata en superficie: el `twitter` de una página sustituye entero al del layout, así que `homeMetadata` lo repite (desde la constante) y el resto de páginas lo heredan de `siteMetadata`.
