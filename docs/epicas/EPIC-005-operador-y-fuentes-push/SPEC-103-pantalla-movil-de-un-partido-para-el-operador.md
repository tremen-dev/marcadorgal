---
id: SPEC-103
tipo: spec
epica: EPIC-005
estado: borrador
aprobada-por:
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
---
# SPEC-103 — Pantalla móvil de un partido para el operador

## Problema
Con SPEC-101 y SPEC-102 el operador puede escribir, pero no tiene desde dónde: ni login, ni lista de partidos, ni botones. Esta es la pieza 3 de EPIC-005: corregir desde el móvil sin SQL (criterios 1 y 2) y deshacer un error (riesgo de monotonía; ADR-041 §4).

## Usuarios / roles afectados
Operador, en el móvil y durante la jornada. El público no ve esta pantalla.

## Criterios de aceptación
Vitest (`renderToStaticMarkup` y funciones puras) y Playwright a 360 y 1440 px en gl y es, con la API del operador interceptada (`page.route`).
- **CA-1 (entrada)**: `/operador` y `/es/operador` llevan `noindex`. Sin sesión, piden el email y llaman a `signInWithOtp` con `shouldCreateUser: false` y la redirección a la misma ruta. Sin `OPERATOR_USER_ID`, responden 404 (ADR-041 §1). Tras entrar, el contexto de Playwright no tiene ninguna cookie de marcador.gal. Ninguna ruta pública carga el cliente de Auth (test sobre los imports de `src/app/(gl)` y `(es)` fuera de `operador`).
- **CA-2 (lista)**: `GET /api/operador/partidos`, autenticado como SPEC-101, devuelve los partidos con kickoff de hoy en Europe/Madrid, más los `live` de ayer: estado, marcador, minuto, cualificador, dueños y número de alertas abiertas. La pantalla los agrupa por competición, con los `live` primero.
- **CA-3 (botones)**: La pantalla de un partido muestra el marcador con dígitos tabulares y estos botones: «+1» y «−1» por equipo, «En xogo» (desde `scheduled`), «Descanso»/«Reanudar» y «Final». Cada botón mide ≥ 44 × 44 px, tiene un texto que dice qué hace y no depende del color. Todos los textos salen de `src/i18n/` (gl/es), los colores de los tokens, y no hay shorthand `font:`. «−1» no aparece en un lado con 0.
- **CA-4 (gesto)**: Cada pulsación calcula el estado absoluto sobre lo vigente y lo manda con `expected`, un `requestId` nuevo y `tappedAt` (función pura con un caso por botón). Si la red falla, reintenta con el mismo `requestId`. Ante un 409, pinta lo vigente y avisa con texto de que el dato había cambiado. Mientras no hay respuesta, el botón queda deshabilitado y se dice en texto.
- **CA-5 (deshacer)**: Tras un gesto `ok`, aparece «Desfacer» (es: «Deshacer») con lo que se deshará, por ejemplo «+1 Celta». Manda el estado anterior como gesto nuevo, con `expected` = el estado posterior, y retira el gol de ese gesto si lo tuvo. Solo se deshace el último gesto propio. Tras deshacer, o tras otro gesto, el botón desaparece.
- **CA-6 (goleador opcional)**: Tras un «+1», un formulario opcional pide jugador, minuto (relleno con el vigente), penalti y propia puerta. Al guardarlo se manda un gesto solo con gol (SPEC-102 CA-6). Cerrarlo sin guardar no manda nada.
- **CA-7 (dueños a la vista)**: Si un lado o el estado son del operador, la pantalla lo dice en texto: gl «Fixado por ti ata que a fonte coincida» (es: «Fijado por ti hasta que la fuente coincida»).
- **CA-8 (gates)**: `npm run gates` y `npm run e2e` en verde. Versión `minor`.

## Entidades y reglas afectadas
Operador, Match, Decision, Estado de partido y Cualificador (`dominio.md`); D-2, D-5, D-8 y D-9; ADR-005, ADR-014 §7 y ADR-041 §1, §4; SPEC-100, SPEC-101 y SPEC-102.

## Fuera de alcance
Lista y cierre de alertas (SPEC-104). Aplazado y suspendido desde la pantalla: son raros y se pueden añadir con un gesto más. Editar el calendario. Leer el crudo.

## Notas para el gate humano
1. **«−1» y «En xogo» no están en el desglose de la épica**, pero hacen falta: sin «−1» no se corrige un 2-1 fantasma, y sin «En xogo» no se abre un partido que la fuente no da. Si sobran, se quitan antes de aprobar.
2. **Sin maqueta en `docs/diseno/`** para esta pantalla (D-8). Usa tokens, componentes y la alerta «Alerta do panel do operador» del sistema de diseño. Si quieres maqueta, se pide antes de implementar.
3. Textos gl/es propuestos en CA-5 y CA-7; los demás los fija la implementación vía i18n y los revisas en las capturas del ledger.
