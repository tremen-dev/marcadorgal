# Spike: qué observa la rfef en los partidos «sin directo» (EPIC-010, pieza 0)

Fecha: 2026-11-30. Solo lectura sobre producción (`SELECT` en una transacción `read only` y crudo del bucket `raw`). Scripts en el scratchpad, fuera del repo. Jornadas J10–J13 de Tercera RFEF G1 y Segunda RFEF G1 (2026-11-07 a 2026-11-29).

**Premisa corregida:** la rfef ya no tiene prioridad 5. Tiene **50** (ADR-026, `src/sources/registry.ts`) y es la única fuente registrada. Así que no existe «una prioridad entre la de la rfef y 50». Se simulan dos variantes: colaborador a **49** (cualquier valor por debajo de 50 da lo mismo, porque son adyacentes) y a **60**.

## Evidencia

**E1. La rfef nunca emite `scheduled`.** Observaciones `rfef` por estado (tabla `observations` unida a `matches`): Segunda: `live` 7547, `finished` 80. Tercera: `live` 2664, `finished` 2231. **`scheduled`: 0.** Va por diseño: `SCHEDULED` no genera observación (ADR-023 §5, `explorer.ts:297`).

**E2. Lo que exporta explorer** (crudo `raw/rfef/<día>/*.json.gz`, muestreado cada 4 min y cada 30 s en los partidos simulados). En **todo** partido de Tercera que explorer lee, la fila pasa a `LIVE_PROVISIONAL 0-0` entre +1 y +6 min. Su `lastSeenAt` se refresca cada ~3 min hasta +105–145 min (46 lecturas distintas en el caso de `antela-sarriana`). El marcador **solo cambia al descanso, y una vez como mucho**; después llega `FINISHED` o nada. Segunda, en cambio, tiene directo progresivo con minuto. En los partidos de estas jornadas, explorer siempre da `liveProvider = rfef`.

| Jornada | Tercera: `live` desde el inicio | Cambios de marcador en `live` | Final en el día (llega a) | Goles vistos en `live` / goles del final | Segunda: `live` progresivo |
|---|---|---|---|---|---|
| J10 | 9/9 | 0 en 5, 1 en 4 | 4/9 (+120..+132) | 2/10 | 9/9; 1 gol perdido |
| J11 | 9/9 | 0 en 4, 1 en 5 | 5/9 (+121..+138) | 3/16 | 9/9; 3 goles perdidos, 1 corregido |
| J12 | 9/9 | 0 en 2, 1 en 7 | 5/9 (+116..+138) | 5/18 | 9/9; 0 perdidos |
| J13 | 5/9 (explorer caído el 11-28) | 0 en 2, 1 en 4 | 4/9 (+118..+142) | 6/11 | **0/9** (caído el 11-28) |

**E3. Lo que vio el motor** (consulta por partido: `count(*) filter (status='live')`, primer `live` y primer `finished` respecto al kickoff). En Tercera, partidos con `live` desde el inicio: J10 **0/9**, J11 **1/9**, J12 **0/9**, J13 **0/9**. El resto se reparte así: tardío desde +20..+81 (2, 3, 4 y 4 partidos por jornada) o ninguno (7, 5, 5 y 5). La rfef sí lo decía. **El motor lo descartó por fallos nuestros:**
- **Kickoff de relleno a 17:00Z** en el calendario hasta la sincronización de después de la jornada. Por ejemplo, `villalbes-barco` (J12) se jugó a las 11:00Z y la sincronización `dddbbd9` del 11-21 lo tenía a las 17:00Z. Los partidos de mañana caen fuera de ventana. En los de tarde se pierden ~50–80 min (`ambiguous_state`).
- **Fecha equivocada.** Cuatro partidos de J13 se jugaron el sábado 11-28 y están declarados el 11-29. `lalin-boiro`, `pontevedra-b-celtiga`, `silva-celta-c` y `somozas-alondras` tienen **0 observaciones y ninguna Decision**.
- **Alias.** El 11-07 hubo 28 alertas `unresolved_team`/`unknown_match` de `montaneros-portonovo` y `antela-silva`, y una más de Segunda.
- **explorer caído** el 11-28 (proxy). Segunda J13 tiene 9 de 9 con una sola observación `finished`, de +322 a +712.

**E4. Finales tardíos o que no llegan** (Tercera, primer `finished` en `observations`). J10: 5 partidos, de +664 a +1545. J11: 4, de +691 a +958. Llegan con la lectura nocturna de explorer (~03:00Z) y el horizonte de 72 h (ADR-025). J12: `sarriana-silva` nunca. J13: `antela-montaneros` (Decision 0-0) y `barco-estradense` (Decision 1-0) siguen `finished · provisional · RN-02`, más los 4 sin Decision de E3.

**E5. Otras fuentes.** API-Football no tiene ninguna observación de Tercera desde el 10-30. En Segunda tiene 379, en 4 partidos, y la última es del 11-08 11:41Z. Desde el 11-08 18:28Z está fuera del registro (SPEC-062), con 5009 intentos fallidos. Ninguna otra fuente contrasta.

**E6. Simulación con `replay()` de `src/decide/`.** Las observaciones `rfef` se rehacen desde el crudo cada 30 s, con el kickoff real. Se evalúa un instante cada 30 s. El colaborador entra «live» en cada gol. Los finales son reales y los minutos de gol son hipotéticos.

| Partido | Solo rfef | Colaborador 49 | Colaborador 60 |
|---|---|---|---|
| T J11 `antela-sarriana` (rfef 0-0 congelado; final 3-2) | 0-0 → +120 `finished 0-0` RN-02 → +136 3-2 RN-12 | **Igual que solo rfef**; `conflict` desde +24 | 1-0 **`confirmado`** a +20; RN-04 congela; +120 **`finished 0-0`** RN-02 |
| T J13 `portonovo-villalbes` (1-0 al descanso; 2-1) | 0-0 → +52 1-0 → +120 1-0 RN-02 → +124 2-1 | Igual; con reenvío, parpadeo 1-0 provisional/confirmado | 1-0 → 2-0 → +120 `finished 1-0` RN-02 |
| T J12 `estradense-arenteiro` (0-1; sin final en el día) | +55 0-1 → +120 `finished 0-1` (real 1-2) | Con reenvío, **1-2 a +105 y vuelve a 0-1 a +116** | 0-1 → 1-2 → +120 `finished 0-1` |
| T J13 `silva-celta-c` (sin rfef) | nada | 1-0 → 1-1 `provisional` → +120 RN-02; sin reenvío, `sen_sinal` a los 15 min | ídem, pero `confirmado` |
| S J10 `marino-rayo-cantabria` (0-0 hasta m89; 0-1) | 0-0 → +120 0-0 RN-02 → +132 0-1 | Con reenvío, 0-1 a +75 y **0-0 a +116** | 0-1 a +60, retenido por RN-04 |

Variante «el colaborador solo manda el `finished` a +110»: con la rfef presente, **en 4 de 4 casos no publica nada**. Abre `conflict` y el cierre forzoso de +120 toma el marcador rancio de la rfef. Sin rfef, publica `finished · provisional · RN-01`.

## Conclusión para producto: **(C)**

La rfef no deja de observar ni emite `scheduled`. Emite **`live` fresco con prioridad 50 todo el partido, con el marcador congelado entre el descanso y el final**. Con las reglas actuales, un colaborador por debajo de 50 queda tapado en directo **y también en el final**: RN-01 elige a la rfef, RN-04 abre `conflict` y RN-02 cierra con el marcador rancio. Así que es peor que (B). Solo aporta donde la rfef no llega al motor. Hoy eso es la mayoría del hueco medido (E3), pero son fallos nuestros: calendario, alias y explorer caído. Con reglas actuales, el valor neto del colaborador se reduce a **goleadores**, que no pasan por el motor.

## Cambios de reglas por caso (cada uno con su ADR)

- **(A) Directo del colaborador en Tercera.** Enmendar RN-01: con el partido en juego, un `live` de colaborador que **sube** el marcador gana a un `live` de la rfef que no ha cambiado. Hace falta además una excepción en RN-04: no hay conflicto cuando la rfef va por detrás, solo cuando va por delante. Y una regla de cualificador: el colaborador nunca sale `confirmado`, pese a `settle`, que hoy confirma toda prioridad ≥ 50. Con el colaborador a 60, sin esas dos piezas, sale `confirmado` y se congela al primer gol.
- **(B) Solo finales y goleadores.** Enmendar RN-02: al cierre forzoso, un `finished` de colaborador reciente gana al `live` de la rfef. RN-12 debe aceptar después el `FINISHED` de la rfef, como ya hace con el cierre forzoso. Para goleadores no hace falta tocar ninguna RN, pero sí un ADR de precedencia en `match_goals`: ADR-034 §5 solo cubre el back-fill.
- **En cualquier caso (sin ADR de reglas, con su spec):** calendario de Tercera con hora y fecha reales antes de la jornada. Sin eso, la medición de R-SPEC-009-3 mide nuestro calendario y no a la fuente.
