---
id: SPEC-108
tipo: spec
epica: EPIC-MEJORA
estado: aprobada
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
---
# SPEC-108 — Hora por confirmar en los partidos de Tercera sin hora anunciada

## Problema
Mientras explorer no anuncia un partido de Tercera RFEF G1, su kickoff es el de relleno del calendario declarado, normalmente domingo a las 17:00Z (ADR-042, Contexto). Con SPEC-106, el bot lo corrige desde el miércoles anterior. Hasta entonces, la web pinta «18:00» como si fuera una hora real (ADR-042, follow-up: «sin marca de por confirmar»). Hoy no se puede distinguir por el valor: 17:00Z también es una hora real (`silva-celta-c`, J13). Falta un dato, y lo decide ADR-044.

## Usuarios / roles afectados
El público de la xornada, `/calendario` y `/competicion`.

## Criterios de aceptación
Los CA-1..CA-5 son Vitest sin red, con los fixtures y el proveedor falso de SPEC-106 (CA-1..CA-4). CA-3 corre en `test:db`.
- **CA-1 (el bot marca).** Dado el fichero declarado de J13–J14, los dos crudos de SPEC-106 y `now` = 2026-11-28T05:00Z, cuando corre `calendario:sync -- 2026-27 --dry-run`, entonces:
  - los 9 partidos de J13 corregidos en SPEC-106 CA-1 salen sin `timeConfirmed`;
  - todo partido futuro de `tercera-rfef-g1` sin fila única válida (los supuestos de SPEC-106 CA-2) o fuera de `[now, now + 8 días)` sale con `timeConfirmed: false`;
  - ningún partido de las otras cuatro competiciones lleva el campo.
- **CA-2 (idempotente y D-9).** Al recalcular sobre el fichero de CA-1 salen 0 líneas de diff. Si un día del export responde 503, el campo de los partidos de ese día no cambia.
- **CA-3 (carga).** Dado un fichero con un partido `timeConfirmed: false` y otro sin el campo, cuando corre `calendario:load`, entonces `matches.time_confirmed` queda `false` y `true`, en ese orden. Un partido con `timeConfirmed: true` explícito se rechaza: ausente significa `true`.
- **CA-4 (xornada).** Un partido `scheduled` de Tercera con `time_confirmed = false` llega a `PublicMatch` con `kickoffPrecision: "date"`. `MatchRow` pinta su línea de fecha y `xornada.timeTbd` («Hora por confirmar» en gl y en es, SPEC-091 CA-6), y nunca la hora de relleno. Con `live`, `finished`, `postponed` o `suspended`, o sin la marca, sale como hoy.
- **CA-5 (calendario y competición).** En `/calendario` y `/competicion`, ese partido del calendario local lleva el texto `competitions.tbdTime` («Horario por confirmar») y no su hora. Sin marca, sale como hoy, sin insignia (SPEC-089 CA-3).
- **CA-6 (D-8, Playwright).** En 360 y 1440 px, en gl y en es, la marca se lee como texto y no depende solo del color. No hay hex nuevos fuera de `src/design/tokens.ts` ni shorthand `font:`. Las cifras de los partidos sin marca siguen tabulares. Capturas en `_qa/SPEC-108/`.
- **CA-7 (campo).** El lunes o martes antes de J14, ningún partido de Tercera J14 enseña hora en la xornada de producción. Después del bot del miércoles, los que explorer anuncia enseñan su hora y no llevan la marca (SPEC-106 CA-6). Evidencia: `GET /api/board` y capturas.
- **CA-8 (primer PR a mano, ADR-044 §3).** Dado el fichero de Tercera sin ningún `timeConfirmed`, cuando corre `calendario:sync -- 2026-27 --dry-run` (proveedor falso de SPEC-106 CA-4), entonces sale el diff de marcas con `auto=no` y código 0. Dado el fichero ya con alguna marca, un cambio solo de marcas sale con `auto=si`. En producción, el ledger anota el número del primer PR y quién lo fusionó: debe ser el titular, no el bot.

## Entidades y reglas afectadas
ADR-044 (decisión), ADR-042 y SPEC-106 (de ahí sale la hora anunciada), ADR-031, SPEC-091 CA-6 (`kickoffPrecision`, `xornada.timeTbd`), SPEC-089 CA-3, ADR-014 §3 (campo opcional de `PublicMatch`), D-3, D-8, D-9. **Calendario declarado** en `dominio.md`. Toca `src/calendar/`, `src/board/`, `src/components/`, una migración en `supabase/` y `data/calendario/**` (lo escribe el bot): versión `minor` (ADR-028).

## Fuera de alcance
- La fecha de relleno. Un partido declarado el domingo que se juega el sábado sigue en el domingo hasta que se anuncia (`kickoffPrecision: "round"` no se usa aquí).
- Las otras cuatro competiciones: su importador ya trae `timeConfirmed`.
- El femenino, que ya marca desde explorer (SPEC-091).

## Notas para el gate humano
1. **Depende de SPEC-106.** Va en una rama sobre SPEC-106 fusionada. Sin la hora anunciada, la marca saldría en todos los partidos futuros.
2. **Diseño.** `docs/diseno/` no tiene maqueta de «Hora por confirmar». Esta spec reutiliza tal cual el texto y la posición de SPEC-091 CA-6 y la insignia de `CalendarView`: no hay elemento visual nuevo. Si quieres un icono, otro color o otra posición, **queda bloqueada** hasta que haya maqueta (D-8).
3. **Primera ejecución.** El primer bot marca de golpe los ~180 partidos (de 189 por jugar) futuros de Tercera no anunciados. *Decidido (titular, 2026-11-30):* ese primer PR lo revisa y lo fusiona el titular a mano. Los siguientes se fusionan solos (ADR-044 §3, CA-8).
