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
| CA-1 | `src/lib/social-profiles.ts` | `src/components/layout/SocialLinks.test.ts` › CA-1 (objeto exacto, `as const`, ninguna otra fuente de `src/` deletrea las URL) | Vitest SocialLinks.test.ts verde (28/28 en layout+metadata); diff: URLs solo en social-profiles.ts | ✅ |
| CA-2 | `src/components/layout/SocialLinks.tsx`, `Footer.tsx` | `SocialLinks.test.ts` › CA-2 (gl/es: 2 `<a>` X→Instagram, href/target/rel, `<svg>` aria-hidden/focusable/currentColor, sin `<image>`/`<use>`/xlink; sin dependencia; antes de `gl·es`); `e2e/redes-pie.spec.ts` › CA-2/3/4 | Vitest gl/es verde; Chrome real 360/1440 en /, /es, /aviso-legal: 2 `<a>` X→IG, href/target/rel `me noopener`; `git diff main -- package.json` solo `version` | ✅ |
| CA-3 | `src/i18n/gl.ts`, `src/i18n/es.ts` (`footer.social.*`) | `SocialLinks.test.ts` › CA-3 (claves y `aria-label` por idioma); `e2e/redes-pie.spec.ts` › `getByRole("link", { name })` en `app-footer`, `/`, `/es`, `/aviso-legal`, `/es/aviso-legal` | Vitest verde; Chrome real: `aria-label` «Séguenos…» (gl, legal) / «Síguenos…» (es); e2e redes-pie 11/11 | ✅ |
| CA-4 | `src/components/layout/Footer.module.css` (`.topEnd`, `.social`, `.socialLink`, `.socialIcon`) | `SocialLinks.test.ts` › CA-4 (tokens, 44 px, icono 20 px, sin hex/`font:`/recorte); `e2e/redes-pie.spec.ts` › CA-2/3/4 a 360 y 1440 (visible, caja ≥ 44, icono 20, `--fg-muted`, sin scroll horizontal, Tab → `outline` sólido en `COLORS.brand`); capturas `_qa/SPEC-109/ca4-*.png` | Chrome real: 44×44, svg 20, reposo rgb(167,165,160)=`--fg-muted`, hover rgb(245,241,234)=`--fg`, Tab cookies→ola→X→IG→gl→es con outline solid rgb(0,153,204)=`--marca` 3px sin recorte, sin scroll horizontal; capturas verif-* | ✅ |
| CA-5 | `SocialLinks.tsx` (solo `<a>` + `<svg>` inline) | `SocialLinks.test.ts` › CA-5 (hosts solo en los dos `href`, sin script/iframe/img/link); `e2e/redes-pie.spec.ts` › CA-5 `/`, `/es`, `/aviso-legal` hasta `networkidle` | e2e redes-pie CA-5 (/, /es, /aviso-legal) verde; Vitest hosts solo en los 2 href | ✅ |
| CA-6 | `SocialLinks.tsx` (Server Component) | `SocialLinks.test.ts` › CA-6 (sin `"use client"` ni hooks; ningún módulo cliente lo importa; `Footer` sin `"use client"`) | Lectura: SocialLinks.tsx sin `use client` ni hooks; Footer.tsx sin `use client`; Vitest CA-6 verde | ✅ |
| CA-7 | `docs/diseno/HERENCIA.md` (entrada 2026-11-30) | `SocialLinks.test.ts` › CA-7 (entrada fechada, tokens, 20 px, fila superior, antes de `gl·es`) | Lectura de HERENCIA.md (entrada 2026-11-30: forma, tokens, 20 px, fila superior, antes de `gl·es`); Vitest CA-7 verde | ✅ |
| CA-8 | `src/app/metadata.ts`, `src/app/xornada-home.tsx` | `src/app/metadata.test.ts` › homeMetadata gl/es (`twitter` de hoy + `site`), SPEC-109 CA-8 `siteMetadata` gl/es = `{ site: "@marcadorgal" }` | Vitest metadata.test.ts verde; HTML de `next start`: `twitter:site=@marcadorgal` en /, /es, /aviso-legal, /es/aviso-legal; sin `twitter:creator` | ✅ |
| CA-9 | `package.json`/`package-lock.json` 0.15.2 → 0.16.0 | ver «Evidencia de gates» abajo | typecheck/lint/test exit 0 (worktree LF); build exit 0; e2e 493 passed, 1 failed ajeno (flaky, ver veredicto); Footer.test.ts y cabecera-movil sin diff; 0.15.2→0.16.0 | ⚠️ |

### Evidencia de gates (implementador, 2026-11-30)
- `npm run gates` en el árbol principal (Windows, `core.autocrlf=true`): lint falla por CRLF en 6 ficheros ajenos (`biome.json`, `package.json`, `playwright.config.ts`, `src/xornada/scorers*.ts`, `src/xornada/view.ts`), ruido conocido del checkout. Medido en worktree LF (`git -c core.autocrlf=false worktree add --detach D:/src/tremen-dev/wt-109 HEAD`, en `2e1ad76`): `npm run typecheck && npm run lint && npm run test` → exit 0; Biome «Checked 522 files… No fixes applied»; Vitest «191 passed (191) files, 4971 passed | 3 skipped».
- `npm run build` (árbol principal) → exit 0.
- `npm run e2e` (Playwright local, árbol principal) → 493 passed, 1 skipped, 1 failed: `xornada-provisional.spec.ts:217` «/es/demo/xornada … label at 390px without JS» por `Test timeout of 30000ms` en `context.close()`. Relanzada sola: `npx playwright test e2e/xornada-provisional.spec.ts` → 33 passed. Sin relación con el pie.
- `npx playwright test e2e/redes-pie.spec.ts` → 11 passed.
- `e2e:db` y `test:db` no aplican: SPEC-109 no toca base de datos.
- `Footer.test.ts` y `e2e/cabecera-movil.spec.ts` sin cambios (`git diff main --stat` no los lista); `metadata.test.ts` solo gana `site` en los dos `toEqual` de `homeMetadata` y el bloque CA-8.

## Veredicto del verificador
<!-- GREEN/RED + fecha + resumen. Lo escribe SOLO sdd-verificador. -->
**GREEN — 2026-11-30 (sdd-verificador, HEAD `d6cb4ac`).** CA-1…CA-8 ✅; CA-9 ⚠️ (flaky ajeno, aceptado).
- Worktree LF (`git -c core.autocrlf=false worktree add --detach`): `npm run typecheck` → 0; `npm run lint` → «Checked 522 files… No fixes applied» (0); `npx vitest run` → «191 passed (191)», «4971 passed | 3 skipped».
- Árbol principal: `npm run e2e` (incluye `next build`) → 493 passed, 1 skipped, 1 failed: `xornada-provisional.spec.ts:276` «SPEC-034 CA-3 mark at 390px without JS» (otro caso sin JS del mismo fichero que en el run del implementador, `:217`). Relanzado: `npx playwright test e2e/xornada-provisional.spec.ts e2e/redes-pie.spec.ts e2e/cabecera-movil.spec.ts` → 109 passed. No toca el pie; flaky de carga en Windows (F-SPEC-109-4).
- Flujo real (`next start`, Chrome, script Playwright propio) en `/`, `/es`, `/aviso-legal` a 360 y 1440: medidas y foco de CA-4 confirmados; `twitter:site` en el HTML servido (CA-8).
- `e2e:db`/`test:db` no aplican (sin BD).

## Evidencia visual
<!-- Tabla CA → captura en _qa/SPEC-109/. Informe HTML opcional: _qa/SPEC-109/informe.html -->
| CA | Captura |
|---|---|
| CA-4 | `_qa/SPEC-109/ca4-gl-360.png`, `ca4-gl-1440.png`, `ca4-es-360.png`, `ca4-es-1440.png` (implementador, `e2e/redes-pie.spec.ts`) |
| CA-2/3/4 | `_qa/SPEC-109/verif-{gl,es,legal}-{360,1440}-foco-x.png` (verificador, `next start` + Chrome, foco en X por teclado) |

## Salvedades / follow-ups
<!-- IDs F-SPEC-109-1, F-SPEC-109-2… con destino (spec futura o EPIC-MEJORA). -->
- F-SPEC-109-1 (EPIC-MEJORA): `homeMetadata("es")` no tenía `toEqual` de `twitter`; para cubrir CA-8 en es se añadió uno completo (lo de hoy + `site`) en el test existente de es, además del bloque nuevo de `siteMetadata`.
- F-SPEC-109-2 (EPIC-MEJORA): «Ninguna dependencia nueva» se comprueba en Vitest por nombre (`icon|social|twitter|instagram`); la prueba fuerte es `git diff main -- package.json`, que solo cambia `version`.
- F-SPEC-109-3 (EPIC-MEJORA): el grupo social y `gl·es` van envueltos en `.topEnd` para que la fila superior de escritorio (`space-between`) siga en tres bloques; en móvil comparten línea. Decisión de maquetación no fijada por la spec, registrada en HERENCIA.
- F-SPEC-109-4: `xornada-provisional.spec.ts:217` dio timeout una vez en la suite completa en Windows (pasa sola); posible flaky bajo carga.

## Cómo retomar (handoff)
<!-- Estado real del trabajo para la siguiente sesión: qué está hecho, qué falta, dónde seguir. -->
Implementados CA-1…CA-9 en `ft/SPEC-109-enlaces-redes-pie` (sin push). Falta: verificación (sdd-verificador) y PR. Las capturas de foco están en `_qa/SPEC-109/ca4-{gl,es}-{360,1440}.png`. Para lint/test fiables en Windows, usar un worktree LF (ver memoria del entorno) y quitar la junction de `node_modules` antes de borrarlo.
