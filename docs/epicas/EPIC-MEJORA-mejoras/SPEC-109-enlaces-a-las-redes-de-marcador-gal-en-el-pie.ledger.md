---
id: SPEC-109
tipo: ledger
epica: EPIC-MEJORA
---
# Ledger — SPEC-109 Enlaces a las redes de marcador.gal en el pie

## Resumen
- Fase: <!-- refleja el estado de la spec; la fuente de verdad es el frontmatter de la spec -->
- Rama: `ft/SPEC-109-enlaces-redes-pie`

## Matriz de criterios de aceptación
<!-- Escritores: sdd-implementador rellena Implementado y Test; sdd-verificador rellena Verif. y Estado. Nunca al revés. -->
<!-- Estados por CA: ✅ cerrado · ⚠️ parcial/con salvedad · 🚧 en curso · ❌ sin empezar · n-a -->
<!-- Un CA está ✅ solo cuando Implementado + Test + Verif. aplicables están en verde. Una salvedad se marca ⚠️, nunca ✅. -->
| CA | Implementado (fichero) | Test (fichero/caso) | Verif. | Estado |
|---|---|---|---|---|
| CA-1 | `src/lib/social-profiles.ts` | `src/components/layout/SocialLinks.test.ts` › CA-1 (objeto exacto, `as const`, ninguna otra fuente de `src/` deletrea las URL) | | ❌ |
| CA-2 | `src/components/layout/SocialLinks.tsx`, `Footer.tsx` | `SocialLinks.test.ts` › CA-2 (gl/es: 2 `<a>` X→Instagram, href/target/rel, `<svg>` aria-hidden/focusable/currentColor, sin `<image>`/`<use>`/xlink; sin dependencia; antes de `gl·es`); `e2e/redes-pie.spec.ts` › CA-2/3/4 | | ❌ |
| CA-3 | `src/i18n/gl.ts`, `src/i18n/es.ts` (`footer.social.*`) | `SocialLinks.test.ts` › CA-3 (claves y `aria-label` por idioma); `e2e/redes-pie.spec.ts` › `getByRole("link", { name })` en `app-footer`, `/`, `/es`, `/aviso-legal`, `/es/aviso-legal` | | ❌ |
| CA-4 | `src/components/layout/Footer.module.css` (`.topEnd`, `.social`, `.socialLink`, `.socialIcon`) | `SocialLinks.test.ts` › CA-4 (tokens, 44 px, icono 20 px, sin hex/`font:`/recorte); `e2e/redes-pie.spec.ts` › CA-2/3/4 a 360 y 1440 (visible, caja ≥ 44, icono 20, `--fg-muted`, sin scroll horizontal, Tab → `outline` sólido en `COLORS.brand`); capturas `_qa/SPEC-109/ca4-*.png` | | ❌ |
| CA-5 | `SocialLinks.tsx` (solo `<a>` + `<svg>` inline) | `SocialLinks.test.ts` › CA-5 (hosts solo en los dos `href`, sin script/iframe/img/link); `e2e/redes-pie.spec.ts` › CA-5 `/`, `/es`, `/aviso-legal` hasta `networkidle` | | ❌ |
| CA-6 | `SocialLinks.tsx` (Server Component) | `SocialLinks.test.ts` › CA-6 (sin `"use client"` ni hooks; ningún módulo cliente lo importa; `Footer` sin `"use client"`) | | ❌ |
| CA-7 | `docs/diseno/HERENCIA.md` (entrada 2026-11-30) | `SocialLinks.test.ts` › CA-7 (entrada fechada, tokens, 20 px, fila superior, antes de `gl·es`) | | ❌ |
| CA-8 | `src/app/metadata.ts`, `src/app/xornada-home.tsx` | `src/app/metadata.test.ts` › homeMetadata gl/es (`twitter` de hoy + `site`), SPEC-109 CA-8 `siteMetadata` gl/es = `{ site: "@marcadorgal" }` | | ❌ |
| CA-9 | `package.json`/`package-lock.json` 0.15.2 → 0.16.0 | ver «Evidencia de gates» abajo | | ❌ |

### Evidencia de gates (implementador, 2026-11-30)
- `npm run gates` en el árbol principal (Windows, `core.autocrlf=true`): lint falla por CRLF en 6 ficheros ajenos (`biome.json`, `package.json`, `playwright.config.ts`, `src/xornada/scorers*.ts`, `src/xornada/view.ts`), ruido conocido del checkout. Medido en worktree LF (`git -c core.autocrlf=false worktree add --detach D:/src/tremen-dev/wt-109 HEAD`, en `2e1ad76`): `npm run typecheck && npm run lint && npm run test` → exit 0; Biome «Checked 522 files… No fixes applied»; Vitest «191 passed (191) files, 4971 passed | 3 skipped».
- `npm run build` (árbol principal) → exit 0.
- `npm run e2e` (Playwright local, árbol principal) → 493 passed, 1 skipped, 1 failed: `xornada-provisional.spec.ts:217` «/es/demo/xornada … label at 390px without JS» por `Test timeout of 30000ms` en `context.close()`. Relanzada sola: `npx playwright test e2e/xornada-provisional.spec.ts` → 33 passed. Sin relación con el pie.
- `npx playwright test e2e/redes-pie.spec.ts` → 11 passed.
- `e2e:db` y `test:db` no aplican: SPEC-109 no toca base de datos.
- `Footer.test.ts` y `e2e/cabecera-movil.spec.ts` sin cambios (`git diff main --stat` no los lista); `metadata.test.ts` solo gana `site` en los dos `toEqual` de `homeMetadata` y el bloque CA-8.

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-109/. Informe HTML opcional: _qa/SPEC-109/informe.html -->
| CA | Captura |
|---|---|
| CA-4 | `_qa/SPEC-109/ca4-gl-360.png`, `ca4-gl-1440.png`, `ca4-es-360.png`, `ca4-es-1440.png` (implementador, `e2e/redes-pie.spec.ts`) |

## Salvedades / follow-ups
<!-- IDs F-SPEC-109-1, F-SPEC-109-2… con destino (spec futura o EPIC-MEJORA). -->
- F-SPEC-109-1 (EPIC-MEJORA): `homeMetadata("es")` no tenía `toEqual` de `twitter`; para cubrir CA-8 en es se añadió uno completo (lo de hoy + `site`) en el test existente de es, además del bloque nuevo de `siteMetadata`.
- F-SPEC-109-2 (EPIC-MEJORA): «Ninguna dependencia nueva» se comprueba en Vitest por nombre (`icon|social|twitter|instagram`); la prueba fuerte es `git diff main -- package.json`, que solo cambia `version`.
- F-SPEC-109-3 (EPIC-MEJORA): el grupo social y `gl·es` van envueltos en `.topEnd` para que la fila superior de escritorio (`space-between`) siga en tres bloques; en móvil comparten línea. Decisión de maquetación no fijada por la spec, registrada en HERENCIA.
- F-SPEC-109-4: `xornada-provisional.spec.ts:217` dio timeout una vez en la suite completa en Windows (pasa sola); posible flaky bajo carga.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
Implementados CA-1…CA-9 en `ft/SPEC-109-enlaces-redes-pie` (sin push). Falta: verificación (sdd-verificador) y PR. Las capturas de foco están en `_qa/SPEC-109/ca4-{gl,es}-{360,1440}.png`. Para lint/test fiables en Windows, usar un worktree LF (ver memoria del entorno) y quitar la junction de `node_modules` antes de borrarlo.
