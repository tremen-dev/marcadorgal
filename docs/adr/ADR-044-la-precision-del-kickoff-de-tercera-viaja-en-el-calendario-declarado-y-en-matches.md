---
id: ADR-044
tipo: adr
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-11-30, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-11-30, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# ADR-044: La precisión del kickoff de Tercera viaja en el calendario declarado y en matches

- Deciders: sdd-arquitecto propone (2026-11-30) a encargo del orquestador. Lo aprueba **Alberto Fojo (titular)** en el gate.
- Specs relacionadas: SPEC-108 (la ejecuta). **Precisa, sin superseder:** ADR-042: el bot, además de la hora, anota si la anunció. También precisa la nota de SPEC-091 CA-5 «ningún partido masculino lleva `kickoffPrecision`»: ahora los de Tercera pueden llevar `date`. Se apoya en D-3, D-9 y ADR-014 §3.

## Contexto
`tercera-rfef-g1` no tiene importador (SPEC-090). Su fichero declarado guarda `round`, `kickoff`, `home` y `away`, y nada sobre si la hora es real. Desde ADR-042, el kickoff de un partido futuro es real si explorer lo anunció y es de relleno si no. Por el valor no se distingue: 147 de 306 partidos están a las 17:00Z y algunos se juegan de verdad a esa hora. La web ya sabe pintar «Hora por confirmar» con `PublicMatch.kickoffPrecision: "date"` (SPEC-091), pero solo lo usa con el femenino, que llega de explorer. La xornada masculina sale de `public.matches`, y el calendario local sale del fichero.

## Decisión
1. **El dato.** Cada partido de un `DECLARED_COMPETITIONS` puede llevar `timeConfirmed: false` en `data/calendario/**`. Si no lo lleva, la hora es real, igual que en el contrato de explorer. `calendario:load` lo copia a una columna nueva, `matches.time_confirmed boolean not null default true`. Es la única vía de escritura (D-3).
2. **De dónde sale.** Lo escribe `calendario:sync` en cada ejecución, para los partidos con kickoff futuro. Si encuentra la fila anunciada única de ADR-042 §1, quita la marca. Si no la encuentra, o el partido cae fuera de `[now, now + 8 días)`, pone `false`. Si el día del export falla, la marca de ese día no cambia (D-9). Cuando ADR-031 aplica la hora del acta a un partido jugado, quita la marca.
3. **Cómo se fusiona.** Un cambio que solo toca la marca es una línea `~ <id>: hora por confirmar` o `~ <id>: hora anunciada` del diff. Se fusiona y se carga solo, como las reprogramaciones puras de ADR-042 §3. **Excepción, la primera vez** (titular, gate del 2026-11-30): el PR del bot que pone la marca por primera vez (el fichero aún no tiene ningún `timeConfirmed`, ~180 partidos) no se fusiona solo. Lo revisa y lo fusiona el titular a mano. A partir de ahí, se fusiona solo.
4. **Cómo se pinta.** El tablero traduce `time_confirmed = false` a `kickoffPrecision: "date"`, solo para partidos `scheduled`. El calendario local pasa `timeConfirmed: false` a `CalendarView`. Nada más cambia: los textos y la posición son los de SPEC-091.

## Consecuencias
### Positivas
- La web deja de presentar como real una hora inventada (verdad del dato).
- Reutiliza el campo, los textos y la vista que ya existen. No hay elemento visual nuevo.
### Negativas / follow-ups
- Hay una migración y un campo más en el esquema del fichero declarado.
- La primera ejecución produce un diff grande (~180 partidos).
- La fecha de relleno sigue sin marca: `round` queda para otra spec si el titular la quiere.

## Alternativas consideradas
- **Deducirlo en la web (17:00Z de Tercera = relleno):** marcaría como dudosas horas que son reales.
- **Preguntar a explorer al pintar:** acopla la web al export en cada petición y rompe D-3 (el kickoff y su precisión salen del calendario).
- **Solo una columna en la base, sin campo en el fichero:** el calendario local de `/calendario` no lo vería, y `calendario:load` lo pisaría.
- **Aplicarlo a las cinco competiciones:** su importador ya resuelve `timeConfirmed`. No hace falta aquí.

<!-- REGLA: un ADR aceptado es INMUTABLE. Para cambiar la decisión, escribe otro ADR que lo supersede (estado del viejo -> bloqueada + nota "superseded por ADR-NNN"). -->
