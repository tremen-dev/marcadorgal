---
id: EPIC-010
tipo: epica
estado: bloqueada
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-producto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
  - {estado: bloqueada, fecha: 2026-11-30, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# EPIC-010 — Colaboradores: marcador y goleadores a mano

> **Bloqueada (titular, 2026-11-30).** El spike
> (`docs/investigaciones/2026-11-30-rfef-en-partidos-sin-directo.md`)
> muestra que la rfef tapa a un colaborador con prioridad < 50 y que con
> > 50 sale `confirmado`. Decisión: por ahora **colaborador = operador**, con
> cuenta propia en EPIC-005. Esta épica se desbloquea si hace falta limitar
> el peso o el alcance de los colaboradores.

## Objetivo
Cubrir el hueco medido (R-SPEC-009-3): 2–4 de 9 partidos de Tercera RFEF G1
por jornada y 1 de 9 de Segunda RFEF G1 se quedan sin directo de la fuente.
Para eso, personas invitadas por el titular apuntan marcador, final y
goleadores. Hay dos perfiles: el **oyente de radio** (varios partidos, a
ratos) y el **responsable de equipo** (siempre el mismo equipo, en directo o
al acabar).

El colaborador es **una fuente con menos peso que la federación**. No es un
operador. Lo que apunta sale `provisional`, nunca tuitea y solo pasa a
`confirmado` si otra fuente coincide o si el operador lo valida.

*Depende de EPIC-005* (fuente push, Auth, crudo, pantalla, trazabilidad de
goleadores). *Piloto:* el titular tiene 1–2 colaboradores con nombre
(2026-11-30).

## Criterios de éxito
1. **Hueco cubierto.** En una jornada real medida, al menos 2 partidos de
   Tercera o Segunda RFEF G1 sin directo de la fuente tienen marcador y
   goleadores puestos por colaboradores. Cada uno se contrasta con el acta.
2. **Cero falsos confirmados.** En esa jornada no se publica como
   `confirmado` ningún dato de colaborador que el acta desmienta, y ninguno
   genera un tweet.
3. **Se distingue a la vista.** El público distingue un dato de colaborador
   de uno de la federación por un rasgo que no es solo el color (D-8).
4. **Abuso contenido.** Una entrada falsa de prueba en un partido fuera del
   alcance del colaborador se rechaza. Una dentro de su alcance queda
   registrada con autor, salta la alerta al operador y desaparece de la
   pantalla al revocar la cuenta, sin tocar la base a mano.
5. **Privacidad al día.** `privacidade` explica qué se guarda del
   colaborador (email y alcance) y la pantalla de entrada avisa de que todo
   queda registrado.

## Alcance
- Dentro: fuente `contributor` por debajo de la federación (< 50), alta solo
  por invitación (enlace mágico, ADR-015), alcance por equipo o por
  competición, registro inmutable de quién dijo qué, revocación inmediata y
  alertas visibles para el operador.
- Fuera (aparcado a propósito, no por descuido):
  - **Registro abierto**, ranking de colaboradores, chat y comentarios. No
    somos una red social (`vision.md`).
  - **Preferente, Primeira Galega y femenino.** Están fuera de D-3, o sin
    motor (ADR-039). Si se quieren, van en una épica aparte.
  - **Que la radio adelante a la rfef** en partidos que la rfef sí da en
    directo. Sería una enmienda a RN-01/RN-03 con su ADR, y solo se abre si el
    spike lo justifica.
  - **Métrica norte:** una entrada de colaborador **no cuenta** como
    intervención manual, porque es una fuente. Validar o rechazar esa entrada
    sí cuenta.

## Specs
<!-- El estado por spec vive en el frontmatter de cada spec; el tablero agregado se regenera con /sdd-tablero (docs/tablero.md). No mantengas listas de specs a mano aquí. -->
Desglose orientativo; lo decide sdd-arquitecto. **Ninguna spec antes del spike.**

| # | Pieza | Nota |
|---|---|---|
| 0 | Spike con datos: qué observa la rfef en los partidos sin directo | ¿Emite `scheduled` durante el partido? Si lo hace, el colaborador con < 50 pierde (RN-01) y el valor se reduce a goleadores y a finales que la fuente no cierra. |
| 1 | ADR: identidad, alcance y prioridad del colaborador | ¿Prioridad por persona o por equipo? Si pesa más en su equipo, cambia el modelo de `dominio.md`. |
| 2 | Invitación, alcance y revocación | Criterio 4. |
| 3 | Rasgo «de colaborador» en pantalla y privacidad | Criterios 3 y 5. |

## Riesgos
- **Arranque en frío.** Sin audiencia medida (EPIC-009 sigue abierta), no
  está demostrado que haya gente dispuesta cada fin de semana. El piloto con
  1–2 personas lo mide antes de escalar.
- **La rfef tapa al colaborador** (pieza 0). Si se confirma, la épica se
  reduce a goleadores y finales. Si eso ya lo cubre EPIC-005 con el titular,
  esta épica se aparca.
- **Moderación en una sola persona.** Todo lo que no confirme otra fuente
  espera al titular.
- **Choque con el principio 5** de `vision.md` («sin nadie detrás un sábado
  normal»). Un colaborador es gente detrás, aunque no sea el titular. Por
  eso el dato de colaborador nunca se trata como verdad por sí solo.
