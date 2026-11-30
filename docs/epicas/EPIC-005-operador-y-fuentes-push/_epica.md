---
id: EPIC-005
tipo: epica
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-producto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# EPIC-005 — Operador y fuentes push

## Objetivo
Que el titular y las personas que él invite, todas como **operador** (D-5,
`dominio.md`), corrijan o completen un partido desde el móvil sin tocar la base de datos: marcador, estado
(descanso, final) y, si lo sabe, goleador. Entra como **una fuente más**
(`operator`, prioridad máxima). Nunca edita una Decision. Su crudo se guarda
antes de que salga la Observation (D-6).

*Enmienda (titular, 2026-11-30):* por ahora, **colaborador = operador**. Los
1–2 colaboradores del piloto (oyente de radio, responsable de equipo) entran
con su propia cuenta y el mismo peso que el titular: sus goles son
`confirmado` y se tuitean. Limitar su alcance o su peso se verá más adelante
(EPIC-010, bloqueada). Motivo: el spike
`docs/investigaciones/2026-11-30-rfef-en-partidos-sin-directo.md` muestra
que con prioridad < 50 la rfef los tapa.

*Por qué ahora (titular, 2026-11-30):* lo que queda en «Ahora» son sobre todo
mediciones de campo, que no compiten por implementación. Las incidencias
medidas (el 2-1 fantasma del Albacete–Tenerife, finales sin cerrar con
API-Football sin plan, R-SPEC-009-3) se corrigen hoy a mano en la base. Eso
rompe la métrica norte «cobertura con `finished` correcta al 100 %» mientras
no se corrige.

## Criterios de éxito
1. **< 60 s.** En una jornada real, un operador corrige un marcador desde el
   móvil y una pantalla pública ya abierta lo ve en menos de 60 s, medido con
   el reloj del ledger. *Relajado por el titular el 2026-11-30:* sin Realtime,
   con la consulta periódica (peor caso ~46 s, ADR-041). Bajar a 10 s
   exigiría empuje y queda fuera.
2. **Sin SQL.** Durante una jornada real medida, ninguna corrección se hace
   con SQL ni editando la base a mano. Todas pasan por el panel y quedan como
   Observation de `operator` con su crudo.
3. **Trazable.** Cada entrada del operador (marcador, estado o goleador)
   sabe quién la hizo, cuándo y desde qué crudo. Esto incluye los goleadores,
   que hoy no guardan su fuente.
4. **Cerrado al público.** El público sigue sin cuenta. Solo entran en el
   panel las cuentas que da de alta el titular (por invitación, sin registro
   abierto).
5. **Cuentas bajo control.** El titular invita y revoca una cuenta sin tocar
   la base a mano. Tras revocarla, esa cuenta no puede meter ningún gesto
   más. Cada gesto queda con su autor en un registro inmutable. `privacidade`
   explica qué se guarda de un operador (email y gestos) y el panel avisa de
   que todo queda registrado.
6. **Lo del operador aguanta.** Una corrección del operador no la deshace
   otra fuente al pasar 5 minutos ni al cerrar el partido, hasta que la fuente
   coincide o un operador la deshace (ADR-041, H-1 aceptada por el titular).

## Alcance
- Dentro: Auth de operadores (cuentas por invitación, revocables), fuente push `operator`, crudo
  antes de la Observation, pantalla móvil de un partido (+1 local, +1
  visitante, descanso, final, goleador opcional), alertas de RN-03/RN-04
  visibles en el panel y trazabilidad de goleadores por fuente.
- Fuera (aparcado a propósito, no por descuido):
  - **Varios niveles de confianza** (colaborador con menos peso, alcance por
    equipo): EPIC-010, bloqueada.
  - **Realtime / empuje para bajar de 60 s** (ADR-036 sigue sin encender).
  - **Webhook genérico para terceros:** no hay ningún tercero que empuje
    datos. Se reabre cuando aparezca uno.
  - **Ligas territoriales y femenino** (ADR-039): fuera de D-3 y del motor.
  - **Editar el calendario declarado** desde el panel.
  - **Métrica norte:** una entrada del operador **cuenta** como intervención
    manual. Que una jornada sin incidencias acabe con 0 intervenciones sigue
    siendo el objetivo.

## Specs
<!-- El estado por spec vive en el frontmatter de cada spec; el tablero agregado se regenera con /sdd-tablero (docs/tablero.md). No mantengas listas de specs a mano aquí. -->
Desglose orientativo; lo decide sdd-arquitecto.

| # | Pieza | Nota |
|---|---|---|
| 1 | ADR: trazabilidad de goleadores | Fuente y crudo por gol. Que la ingesta de explorer no borre lo que metió un humano. Qué hacer si discrepan. |
| 2 | Fuente push `operator` + Auth | Crudo antes de la Observation; ADR-015. |
| 3 | Pantalla móvil de un partido | `docs/diseno/`, i18n, tokens. Criterio 1. |

## Riesgos
- **Monotonía y conflicto.** Con la prioridad máxima, un error del operador
  se publica al momento. *Hipótesis:* basta con deshacer desde la misma
  pantalla. El arquitecto lo confirma.
- **< 60 s con caché.** La primera pintura puede tardar hasta ≤ 40 s
  (EPIC-009). El criterio 1 se mide en una pantalla ya abierta (consulta
  periódica), no en una carga en frío.
- **Un colaborador con peso de operador.** Un gol falso se publica como
  `confirmado` y se tuitea. Se acepta con 1–2 personas de confianza con
  nombre; la contención es la revocación, el registro con autor y el
  deshacer (que tuitea la anulación).
- **Goleadores mutables.** `match_goals` se borra y se reescribe en cada
  ingesta de explorer. Sin el ADR de la pieza 1, lo que meta el operador se
  pierde en el siguiente tick.
