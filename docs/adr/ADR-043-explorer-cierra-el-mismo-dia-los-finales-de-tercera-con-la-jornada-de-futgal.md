---
id: ADR-043
tipo: adr
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# ADR-043: Explorer cierra el mismo día los finales de Tercera con la jornada de futgal

- Deciders: sdd-arquitecto propone (2026-11-30) a encargo del orquestador. **Alberto Fojo (titular)** decidió ese día que el problema tenga spec propia en EPIC-FIX. Lo aprueba él en el gate.
- Specs relacionadas: SPEC-107 (la ejecuta). **Precisa, sin superseder:** ADR-023 §4: para Tercera, `lastSeenAt` de una fila `FINISHED` puede ser una respuesta de futgal.es (RFGF, la misma plataforma Novanet). §2 (reglas de acceso de explorer) y §5 (mapeo) siguen como están. No toca SPEC-099 ni ADR-042.

## Contexto
Tercera G1 (`26991072`/`26991073`) es un grupo de la RFGF. Explorer solo lo lee en directo por el panel en juego de `marcadores.rfef.es`. El ciclo `today_groups` y la regla de varados excluyen los grupos `2699…`. Si el partido sale del panel antes del `FINISHED`, o la RFEF mete al cliente en cooldown, la fila se queda en `LIVE_PROVISIONAL`. Luego, el descubrimiento nocturno lee la jornada actual: a veces la cierra y, si ya cambió de jornada, nunca. Con eso, el final llega en el día en 4–5 de 9 partidos (spike del 2026-11-30, E4). futgal.es publica la misma jornada con las actas. Explorer ya la lee: su calendario cada 12 h (`RFEF_GROUP_SOURCES`, host `futgal`) y el back-fill de jornadas pasadas, con su propio cliente y el mismo `JornadaParser`. El 11-29 a las 22:11Z, el calendario de futgal guardado ya traía los marcadores de la J13, mientras dos filas seguían en `LIVE_PROVISIONAL`.

## Decisión
1. **Lectura de cierre del mismo día.** Para un partido de `tercera-rfef-g1` de hoy (Madrid) sin estado final, entre +105 y +540 min de su `horaTexto`, explorer pide a futgal la página `NFG_CmpJornada` de su jornada. Va con el cliente de futgal, como mucho una vez cada 5 min por grupo, y deja de pedir cuando no queda ningún partido así.
2. **Solo cierra.** De esa página solo se aplican las filas `FINISHED` con los dos goles desofuscados sin anomalía, y van por `processBatch`, el camino del sondeo. El crudo se guarda antes de interpretarlo. Una fila en juego, programada o ilegible no toca nada: el directo sigue siendo del panel.
3. **Independiente del cooldown de la RFEF.** La lectura va a otro host y con otro cliente. Nunca pide nada a `marcadores.rfef.es`.
4. **marcador.gal no cambia.** El export trae la fila `FINISHED` con `lastSeenAt` fresco. El tick, o el barrido de ADR-025 tras el cierre forzoso (RN-12), la convierte en `finished · confirmado`.

## Consecuencias
### Positivas
- El final de Tercera llega en minutos desde que se cierra el acta, también con la RFEF en cooldown.
- No hay regla nueva en el motor. `src/decide/` y el contrato del export no cambian.
### Negativas / follow-ups
- Más carga a futgal en día de partido. En el peor caso, un partido que nunca cierra, son ~87 peticiones al día (de +105 a +540, cada 5 min). Lo normal son unas pocas por partido. CA-3 de SPEC-107 lo cuenta.
- Depende de que el árbitro cierre el acta. Si no la cierra, el cierre forzoso de RN-02 sigue siendo `provisional`.
- Si futgal y el panel de la RFEF discrepan en un final, la segunda lectura sigue las reglas actuales de explorer (anti-regresión, `ANNUL_GOAL`). Este ADR no las cambia, y SPEC-107 no lo prueba.

## Alternativas consideradas
- **Añadir `jornada` a `pages` de Tercera (la lectura de SPEC-099):** es del día siguiente y alimenta el export de calendario, no el de partidos, así que el motor no la ve.
- **Quitar el filtro `2699…` de `today_groups` contra la RFEF:** `marcadores.rfef.es` devolvió 0 bytes al calendario de Tercera (comentario de `RFEF_GROUP_SOURCES`), y además gasta presupuesto del cliente que se bloquea.
- **Sondear futgal en directo (`FutgalProviderAdapter`, cableado pero sin uso en el planificador):** es más carga y cambia el directo. El directo va a EPIC-010.
- **Corregir a mano con ADR-034 cada semana:** no llega en el día, y con el mismo marcador no confirma (§3).

<!-- REGLA: un ADR aceptado es INMUTABLE. Para cambiar la decisión, escribe otro ADR que lo supersede (estado del viejo -> bloqueada + nota "superseded por ADR-NNN"). -->
