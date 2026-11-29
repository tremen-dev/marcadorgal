---
id: SPEC-097
tipo: spec
epica: EPIC-FIX
estado: en-revision
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-11-29, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-29, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-11-29, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-11-29, por: sdd-implementador}
---
# SPEC-097 — Un partido aplazado no retiene a una competición femenina en una xornada pasada

## Problema
2026-11-29, `/` en producción: Liga F muestra solo Tenerife–Alavés (J10, aplazado al 2026-12-16 20:00 Madrid; los otros 7 de J10 se jugaron del 7 al 9/11) y la xornada se estira a «27 nov – 16 dec». Causa: `findActiveRound` (`src/lib/explorer-xornada.ts:170`) elige para cada competición de `WOMEN_COMPETITIONS` la **primera** jornada con algún kickoff ≥ now − 1 día; un solo aplazado futuro la retiene. Sin arreglo, el 8/12 (J13) y el 12–13/12 (J14) la portada seguirá en J10 y no mostrará esas jornadas.

## Usuarios / roles afectados
Público de `/`, `/es` y `/api/board` que sigue Liga F o 2ª Fed. Fem. G1.

## Criterios de aceptación
Definiciones (puras, en `explorer-xornada.ts`; días = `toMadridDate`; `hoy` = día de `now`). **Día** d(m) = día del kickoff (el nominal si la precisión es `date` o `round`, `kickoff-precision.ts`). **Día mediano** med(R) = día de la mediana de kickoffs de R (`median`, `src/calendar/current-round.ts`). **Núcleo** de R = sus partidos con |d(m) − med(R)| ≤ 3 días (H-1); el resto son **descolgados**. **Tramo** [a_R, b_R] = primer y último día del núcleo. R está **en curso** si a_R ≤ hoy ≤ b_R + 1 (H-2: visible hasta el fin del día siguiente a su último día). **Jornadas activas** 𝒜 = las en curso; si no hay ninguna, la de menor a_R con a_R > hoy (empate: menor número); si tampoco, la de mayor b_R (fin de temporada). **Ventana** W = [min(hoy, mín a_R de 𝒜), máx(hoy, máx b_R de 𝒜)]. **Selección** = núcleos de 𝒜 ∪ descolgados de cualquier jornada con d(m) ∈ W. Así, la jornada terminada sigue el día siguiente y la próxima entra el primer día de su núcleo; si ambos caen el mismo día, salen las dos.
- **CA-1 Fixture congelado.** Lectura de solo lectura del calendario de `liga-f` en explorer en producción (con explorer#4 ya mergeado), guardada tal cual bajo `src/lib/fixtures/` (comando, fecha y `exportedAt` en el ledger; nunca `data/`, SPEC-078). Debe traer fechas reales J1–J14 (J1 29–30/8 … J13 8–9/12, J14 12–13/12), Tenerife–Alavés de J10 el `2026-12-16T19:00:00Z` y J15+ con `timeConfirmed:false` a 00:00Z, la primera con día nominal posterior al 16/12. Si no cuadra, PARA y lo devuelve.
- **CA-2 Jornadas activas y ventana.** Función pura nueva `findActiveRounds(calendar, nowIso): number[]` (= 𝒜, ascendente) y `selectXornadaMatches(calendar, nowIso)` (= la selección); `findActiveRound` conserva firma y devuelve el menor de 𝒜, y sus dos tests actuales siguen verdes sin cambios. Tabla sobre CA-1: T1 `2026-11-29T12:00Z` → 𝒜 = {13}, Tenerife–Alavés fuera. T2 `2026-12-08T18:00Z` → {13}. T3 `2026-12-10T10:00Z` (día siguiente de J13) → {13}. T4 `2026-12-11T10:00Z` → {14} (hoy sin jornada en curso: la próxima). T5 `2026-12-13T20:00Z` → {14}. T6 `2026-12-14T10:00Z` → {14}, Tenerife–Alavés fuera. T7 `2026-12-15T10:00Z` → {15}, Tenerife–Alavés dentro con `round: 10`.
- **CA-3 Convivencia (calendarios inline).** (i) X con núcleo sáb 5/12–dom 6/12 e Y con núcleo lun 7/12–mar 8/12: el 4/12 → 𝒜 = {X}; el 7/12 → {X, Y}; el 8/12 → {Y}. (ii) X con núcleo 5–6/12 e Y con núcleo mié 9/12: el 7/12 → {X}; el 8/12 → {Y} (X ya no está en curso; Y es la próxima); el 10/12 → {Y}; el 11/12 → 𝒜 = {Y} si no hay más jornadas (fin de temporada).
- **CA-4 Propiedad.** Para cada `now` cada hora entre 2026-08-25T00:00Z y 2026-12-31T23:00Z sobre CA-1: (a) 𝒜 no es vacío y la selección tampoco; (b) toda R en 𝒜 cumple b_R + 1 ≥ hoy (nunca una jornada terminada antes de ayer); (c) toda R en curso está en 𝒜, y si no hay ninguna, 𝒜 es una sola con a_R > hoy; (d) todo partido seleccionado tiene d(m) ∈ W; (e) un descolgado sale si y solo si d(m) ∈ W.
- **CA-5 Precisión `date` y `round`.** Calendario inline: una jornada todo `dateConfirmed:false` con nominal `2026-12-20T00:00:00Z` y otra `timeConfirmed:false` a 00:00Z: su día es el nominal en Madrid (20/12) y siguen CA-2..CA-4; en una jornada con mezcla de horas exactas y 00:00Z cada partido usa su d(m). Las reglas de SPEC-088 CA-2/CA-3 y SPEC-091 CA-5 (cuándo sale, «xornada N», emparejado contra hoy) se aplican después de la selección, sin cambios.
- **CA-6 Xornada servida.** `fetchWomenXornadaMatches` con `WomenExplorer` inyectado (SPEC-085 CA-2), el calendario de CA-1 y export sin filas: en T1 y T6 ningún `PublicMatch` de `liga-f` tiene kickoff el 16/12 y `xornadaDays` del tablero no incluye `2026-12-16`; en T7 sale Tenerife–Alavés `scheduled`. Con una fila `LIVE` de ese partido el 16/12 a las 19:30Z, sale `live`. `dayMatches` se pide solo para los días de la selección (y hoy).
- **CA-7 Sin regresión.** Tests de SPEC-086, SPEC-088 y SPEC-091 (incluido el fixture de G1 y el ETag estable de SPEC-086 CA-7) en verde sin cambiar aserciones. Partidos masculinos intactos.
- **CA-8 Gates.** `npm run gates`, `e2e` y `e2e:db` en verde. Sin dependencias nuevas ni migración. `git diff origin/main --stat -- src/sources src/decide src/ingest src/calendar src/board src/components supabase` vacío. Versión `patch` (ADR-028), la siguiente libre.
- **CA-9 Campo.** Tras el despliegue: `curl https://marcador.gal/api/board` el 2026-11-29/30 (sin Tenerife–Alavés), el 10/12 (J13 aún), el 11/12 (J14) y el 15–16/12 (aplazado dentro), anotados en el ledger con 𝒜 y W calculados. Lo que no llegue antes del cierre, residual con fecha.

## Entidades y reglas afectadas
Xornada, Competition (`dominio.md`); estado `postponed` no se toca (el aplazado es un cambio de fecha del calendario). SPEC-020 H-1 (mediana, aquí en días de Madrid), SPEC-086, SPEC-088 CA-2/CA-3, SPEC-091 CA-3/CA-5, SPEC-085 CA-2/CA-4, ADR-028.

## Fuera de alcance
- **Pendiente para después (decisión del titular):** recuperar fechas y resultados pasados de 2ª Fed. Fem. G1 (J1–J9, hoy «Data por confirmar» sin resultado) leyendo jornadas pasadas de la RFEF desde explorer. Implica más peticiones a la RFEF y decidir su cadencia (RN-08, D-7): spec propia.
- Cambios en explorer (PR tremen-dev/marcadorgal-explorer#4). `currentRound`/`currentXornada` masculinos. Páginas `/competicion|calendario/<id>`. Diseño del rango de fechas.

## Notas para el gate humano (gate del titular 2026-11-29)
- **H-1 Umbral del núcleo: 3 días** — *decidido*. Una jornada vie–lun cabe; un partido movido de domingo a miércoles sigue en su jornada; uno movido a otra semana es descolgado.
- **H-2 Una jornada sigue visible hasta el fin del día siguiente a su último día de núcleo (Madrid)** — *decidido*: ni al acabar su último día ni 24 h tras el último kickoff. Si ese día siguiente empieza el núcleo de la próxima, salen las dos (CA-3).
- **H-3** Liga F no tiene filas en el export (fem-nacional apagado): sus partidos jugados desaparecen 10 min tras el kickoff (SPEC-088 CA-2), así que en el día siguiente la sección puede verse vacía o no salir. No se cambia aquí.
- **N-1** Alternativa rechazada: reutilizar `currentRound` tal cual (mediana más cercana): pasada la mitad del intervalo seguiría en la jornada anterior y, sin filas de Liga F, la portada femenina quedaría vacía días enteros.
