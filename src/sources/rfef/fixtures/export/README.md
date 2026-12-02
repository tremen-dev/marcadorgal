# Fixtures del export de explorer (SPEC-038 CA-1)

Respuestas reales de `GET /api/export/matches?date=<YYYY-MM-DD>` del servicio
**explorer** (`marcadorgal-explorer`, fuera de este repo), con el contrato de
ADR-023 §4, guardadas **sin recortar**: el cuerpo tal cual lo sirvió el
endpoint, byte a byte (el `Content-Length` de la respuesta es el tamaño del
fichero; `explorer.test.ts` lo comprueba). Los tests corren contra estos
ficheros, nunca contra la red. Para ninguna captura se hizo una petición a
`marcadores.rfef.es`: explorer sirve lo que ya tenía en Postgres.

Dos juegos de los mismos tres días:

- `export-<fecha>.json`: el **endpoint desplegado** en Vercel
  (`https://marcadorgal-explorer.vercel.app`), el que consume el tick. Son el
  contrato de CA-1.
- `export-local-<fecha>.json`: el mismo código (`src/export/export-matches.ts`
  de explorer) corriendo en local una hora antes, **durante la jornada**: es el
  único juego con filas `LIVE_PROVISIONAL` reales, y se conserva por eso.

`biome.json` excluye estos JSON del formateador para que sigan byte a byte
(`!src/sources/rfef/fixtures/export/*.json`).

## Endpoint desplegado (Vercel), 2026-11-01 23:15Z

Capturas del titular con el Bearer real contra
`https://marcadorgal-explorer.vercel.app/api/export/matches?date=<fecha>`
(`Authorization: Bearer <RFEF_EXPLORER_TOKEN>`; el token no está en ningún
fichero de esta carpeta). Las cabeceras de cada respuesta están en el
`export-<fecha>.headers` de al lado (sin la petición, finales de línea
normalizados a LF): `HTTP/1.1 200 OK`, `Cache-Control: no-store`,
`Content-Type: application/json; charset=utf-8`, `Server: Vercel`,
`X-Vercel-Cache: BYPASS`. Hechas después del último partido del día
(`lastSeenAt` 22:58Z en todas las filas): no hay ninguna `LIVE_PROVISIONAL`.

| Fichero | Petición | `exportedAt` | `Date` del servidor | Filas | Contenido |
|---|---|---|---|---|---|
| `export-2026-10-31.json` | `?date=2026-10-31` | `2026-11-01T23:15:02.917Z` | `Sun, 01 Nov 2026 23:15:02 GMT` | 25 | todas `FINISHED`: 16 de las cinco competiciones (4 Primera, 4 Segunda, 4 Primera RFEF, 2 Segunda RFEF, 2 Tercera) y 9 de juvenil (`26991075`, `33836117`) |
| `export-2026-11-01.json` | `?date=2026-11-01` | `2026-11-01T23:15:03.547Z` | `Sun, 01 Nov 2026 23:15:03 GMT` | 36 | 35 `FINISHED` y 1 `POSTPONED` (CD Tenerife – FC Andorra, Segunda J12, sin marcador, `strategy: none:scheduled`); 28 de las cinco competiciones (4 Primera, 3+1 Segunda, 6 Primera RFEF, 7 Segunda RFEF, 7 Tercera) y 8 de juvenil. **0 filas duplicadas**: el explorer desplegado deduplica (F-SPEC-038-6). Es el día que explorer leyó por POST a través de proxies |
| `export-2026-11-02.json` | `?date=2026-11-02` | `2026-11-01T23:15:04.032Z` | `Sun, 01 Nov 2026 23:15:04 GMT` | 4 | solo `SCHEDULED` (1 Primera, 3 Segunda): nada que observar |

## Endpoint en local, 2026-11-01 22:07Z

Las tres capturas se tomaron el 2026-11-01 (22:07:51Z) contra el endpoint
**corriendo en local** (`npm run dev` de explorer) sobre su Postgres, con los
datos que explorer había leído de `marcadores.rfef.es` a lo largo del
2026-11-01 (de 12:09Z a 20:51Z, 13 grupos, 170 partidos). Petición con
`Authorization: Bearer <RFEF_EXPLORER_TOKEN>`, respuesta `200`,
`Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`.
En la misma sesión se comprobaron el `401` sin Bearer y el `400` con fecha
mal formada. El explorer en local de entonces **no** deduplicaba filas.

| Fichero | Petición | `exportedAt` | Filas | Contenido |
|---|---|---|---|---|
| `export-local-2026-10-31.json` | `?date=2026-10-31` | `2026-11-01T22:07:51.229Z` | 42 | 33 `FINISHED` (14 de las cinco competiciones: 4 Primera, 4 Segunda, 4 Primera RFEF, 2 Segunda RFEF; el resto, femenino y juvenil), 9 `SCHEDULED`. Las 9 `SCHEDULED` son filas de Tercera y juvenil del panel de jornada, **con marcador** pero sin estado: el adaptador no les hace caso (ADR-023 §5) |
| `export-local-2026-11-01.json` | `?date=2026-11-01` | `2026-11-01T22:07:51.253Z` | 78 | 27 `FINISHED`, 14 `LIVE_PROVISIONAL`, 37 `SCHEDULED`; 12 grupos: los cinco de D-3 (`33836085`, `33836087`, `33836089`, `33836092`, `26991073`) más juvenil (`26991075`, `26992215`, `33836117`) y femenino (`33836143`, `33836145`, `33836148`, `33836149`). 39 filas con `codEquipo*` null y 40 con `codActa` null (el panel no los da en Tercera ni en las filas de jornada). Nombres de Tercera en minúsculas y con comillas (`r.c. celta "B"`). Un mismo partido aparece a veces dos veces (28 pares): la fila `SCHEDULED` del panel de jornada (sin `codActa`) y la fila con estado del panel de resultados |
| `export-local-2026-11-02.json` | `?date=2026-11-02` | `2026-11-01T22:07:51.269Z` | 9 | solo `SCHEDULED` (Primera, Segunda y una de femenino): nada que observar |

## Lo que las capturas tienen y lo que no

- **Desplegado, 11-01:** las cinco competiciones dan `finished` (27, Tercera
  incluida) y el `POSTPONED` real sale `postponed` sin marcador. Nada
  `skipped`, nada `unresolved`.
- **Local, 11-01:** 13 `FINISHED` (3 Primera, 3 Segunda, 4 Primera RFEF, 3
  Segunda RFEF) y 7 `LIVE_PROVISIONAL` de las cinco competiciones. Con el
  kickoff del calendario declarado y la ventana de ADR-023 §5, solo dos salen
  `live` (Amorebieta–Gimnástica, `lastSeenAt` 18:12:37Z, kickoff 17:00Z;
  Extremadura–Unionistas, 20:42:37Z, kickoff 20:00Z); las otras cinco son
  filas vistas horas después de su kickoff (p. ej. Arenteiro–Céltiga, 12:00
  local, vista a las 20:50Z) y salen `skipped: ambiguous_state`. Tercera no da
  ninguna observación en las capturas locales: sus filas son `SCHEDULED` (el
  2026-10-31, con marcador) o `LIVE_PROVISIONAL` fuera de ventana.
- **Hay** un `POSTPONED` real (Tenerife–Andorra, desplegado 11-01). **No hay**
  `SUSPENDED` ni `discardedReadings > 0` reales en ningún juego: no hubo
  suspendidos y explorer no descartó ninguna lectura. `explorer.test.ts`
  deriva esos dos casos de filas reales mutadas en memoria y lo dice en el
  nombre del caso.
- `strategy` siempre es `static:*` o `none:scheduled`: ninguna fila resuelta
  por `vm` ni `playwright` (ADR-023, follow-ups).
- El desplegado no trae ninguna fila de femenino ni del juvenil `26992215`
  (7 grupos frente a los 12 del local); las de femenino están en el local.

## Proveedor abierto (SPEC-069), 2026-11-09 20:34Z

`export-2026-11-09-proveedores.json` **no es byte a byte**: es la respuesta
real del endpoint desplegado a `?date=2026-11-09` (`exportedAt`
`2026-11-09T20:34:48.506Z`, 3 filas `LIVE_PROVISIONAL`, explorer v2.0 con
arbitraje entre proveedores), guardada en el QA de SPEC-039 como
`export-2026-11-09-dia-2034Z.json` (sha256 `3d93ca3f…6a24a4`, 2257 bytes), con
**un solo campo cambiado**: el `liveProvider` de UD Las Palmas – CD Eldense pasa
de `"espn"` a `"proveedor-inventado"`. Quedan una fila `"espn"` (CE Sabadell FC
– Real Sociedad B, descanso), una inventada y una `"marca"` (Liga F, fuera de
las cinco competiciones). No tiene `.headers`: no es una captura íntegra.

## Emparejamiento estricto (SPEC-070), 2026-11-08

`export-2026-11-08-emparejamiento.json` **no es byte a byte**: son dos filas
copiadas tal cual (mismo contenido, reserializado con 2 espacios) de la
respuesta real del endpoint desplegado a `?date=2026-11-08` guardada en el QA
de SPEC-039 como `docs/epicas/EPIC-004-fuente-rfef/_qa/SPEC-039/export-2026-11-08-acta.json`
(`exportedAt` `2026-11-09T11:42:38.910Z`, 33 filas, sha256 `25a7abd8…3efc5fc3`,
24539 bytes), con su `exportedAt` y su `date`:

- `70692248`: juvenil (`codGrupo` 33836117, fuera del mapa), Real Oviedo –
  Real Sporting de Gijón, 16:30, `FINISHED` 0-0, **sin**
  `canonicalCompetitionId`. Es la fila que `historico:sync --dry-run` tomó
  por Sporting–Valladolid.
- `70695047`: Segunda (`codGrupo` 33836087), Real Sporting de Gijón – Real
  Valladolid CF, 18:30, `FINISHED` 1-2, 3 goles. La buena.

No tiene `.headers`: no es una captura íntegra.

## Ventana (SPEC-071), 2026-11-10 02:14Z

`export-2026-10-31-celta-fortuna-cordoba.json` es la respuesta **byte a byte**
del endpoint desplegado a `?date=2026-10-31`, pedida por el implementador de
SPEC-071 con el Bearer real (GET de solo lectura; el token no está en ningún
fichero). Cabeceras en `export-2026-10-31-celta-fortuna-cordoba.headers`
(`HTTP/1.1 200 OK`, `Content-Length: 18668`, `Date: Tue, 10 Nov 2026 02:14:39
GMT`, `X-Vercel-Cache: BYPASS`). `exportedAt` `2026-11-10T02:14:39.574Z`, 25
filas, sha256 `8f6f588b…babc26ce`. A diferencia de `export-2026-10-31.json`
(capturado el 11-01), trae los campos de explorer v2 (`canonical*`,
`liveProvider`, `goals`). La fila que importa es `70695028`: Segunda J12, RC
Celta Fortuna – Córdoba CF, `18:30`, `FINISHED` 2-2, 4 goles; el calendario
declarado la tiene el 2026-11-01 a las 16:00Z (relleno), y SPEC-071 CA-1 la
empareja por la ventana de ±3 días.

## Calendario de Segunda RFEF (SPEC-074, SPEC-076), 2026-11-10 14:07Z

`calendar-segunda-rfef-g1-2026-27-2026-11-10T1407Z.json` es la respuesta
**byte a byte** de otro endpoint del explorer desplegado,
`GET /api/export/calendar?competition=segunda-rfef-g1&season=2026-27` (el que
lee `calendario:sync`, ADR-026), pedida por el implementador de SPEC-076 con
el Bearer real (GET de solo lectura; el token no está en ningún fichero).
Cabeceras en el `.headers` de al lado (`HTTP/1.1 200 OK`,
`Content-Length: 51373`, `Date: Tue, 10 Nov 2026 14:07:00 GMT`,
`X-Vercel-Cache: BYPASS`). `exportedAt` `2026-11-10T14:07:01Z`, 18 equipos,
306 partidos, sha256 `7fb2afa4…07cda01e`. Es posterior a la corrección
de explorer: trae `rayo-cantabria` «Rayo Cantabria» (34 partidos, ninguno con
`racing-ferrol`) y las filiales con su nombre nuevo (`alaves-b` «Alavés B»,
`eibar-b` «Eibar B», `astorga` «Atlético Astorga»). `sync-rfef.test.ts`
(`src/calendar/`) la sincroniza contra el calendario y el alias del repo sin
ningún override (SPEC-074 CA-1, SPEC-076 CA-3). Sustituye a la captura de las
10:26Z (`…-2026-11-10.json`, `racing-ferrol` «Racing Club de Ferrol» en lugar
del Rayo Cantabria), retirada por SPEC-076: sin el override ya no sincroniza
limpia. No es un export de partidos: `alias.test.ts` la lee con los demás
`.json` y no encuentra filas con `codGrupo`.

## 2ª Federación Femenina G1 (SPEC-091), 2026-11-17 12:20Z

Lectura única de producción hecha por el orquestador de SPEC-091 (GET de solo
lectura con el Bearer real; el token no está en ningún fichero), guardada
**tal cual**, sin `.headers`. Explorer encendió `fem-galicia` el 2026-11-17
hacia las 10:15Z: los tres días de partidos **no traen ninguna fila de G1**
(la primera jornada con filas es la del sábado 2026-11-21).

| Fichero | Petición | `exportedAt` / `updatedAt` | Contenido |
|---|---|---|---|
| `calendar-segunda-federacion-fem-g1-2026-27-2026-11-17T1220Z.json` | `/api/export/calendar?competition=segunda-federacion-fem-g1&season=2026-27` | `2026-11-17T12:20:34Z` | 14 equipos, 182 partidos, 26 jornadas; 175 con `dateConfirmed:false` (fecha nominal 00:00Z) y 7 fechados (J10) |
| `standings-segunda-federacion-fem-g1-2026-27-2026-11-17T1220Z.json` | `/api/export/standings?competition=segunda-federacion-fem-g1&season=2026-27` | `2026-11-17T10:35:04.021Z` | 14 filas RFEF; 1ª Depor ABANCA B, 22 pts |
| `export-2026-11-14-2026-11-17T1220Z.json` | `/api/export/matches?date=2026-11-14` | `2026-11-17T12:20:35.493Z` | 22 filas masculinas y juvenil, ninguna de G1 |
| `export-2026-11-15-2026-11-17T1220Z.json` | `/api/export/matches?date=2026-11-15` | `2026-11-17T12:20:35.928Z` | 23 filas masculinas y juvenil, ninguna de G1 |
| `export-2026-11-17-2026-11-17T1220Z.json` | `/api/export/matches?date=2026-11-17` | `2026-11-17T12:20:36.308Z` | 0 filas |

`explorer-xornada.spec091.test.ts` empareja toda fila de G1 de los
`export-*.json` de esta carpeta contra el calendario (SPEC-070, sin alias):
una captura con filas de G1 que se añada aquí entra sola en ese caso.

## Alias

`data/alias/2026-27/rfef.json` resuelve todos los nombres de las cinco
competiciones de los seis ficheros (`npm run alias:rfef -- --export <fichero>`
lista los que faltan: 0 en cada uno; `alias.test.ts` lo exige sobre todos los
`.json` de esta carpeta). `gran peña f.c.` (Tercera, J9 contra Villalbés)
apunta a `celta-c`: el titular confirmó (2026-11-02) que Gran Peña FC es el
Celta C; el nombre que el calendario declarado le da («RC Celta C») se corrige
en `data/calendario/2026-27/tercera-rfef-g1.json` como entrada de EPIC-MANT
(F-SPEC-038-1).

## Tercera J13 anunciada (SPEC-106), crudo del bucket `raw`, 2026-11-28 y 2026-11-29 10:50Z

El **cuerpo tal cual** de la única petición de dos capturas del tick
(`raw/rfef/<día>/…json.gz`, leídas por el implementador de SPEC-106 con un GET
de solo lectura a Storage de producción), sin `.headers`: el crudo guarda
`url`, `status` (200) y `contentType` (`application/json; charset=utf-8`),
no las cabeceras. Explorer desplegado; ninguna petición a la RFEF. Las nueve
filas de Tercera J13 (`codGrupo` 26991073) están en `SCHEDULED`, con
`fechaIso` y `horaTexto`: el anuncio de ADR-042.

| Fichero | Objeto del bucket `raw` | `exportedAt` | Filas | sha256 |
|---|---|---|---|---|
| `export-2026-11-28-2026-11-28T1050Z.json` | `rfef/2026-11-28/2026-11-28T10-50-01.954Z-f3287ba9-5da5-4867-a45b-a9cf65f0beb2.json.gz` | `2026-11-28T10:50:03.228Z` | 35; Tercera: 4 `SCHEDULED` (16:00, 17:00, 18:00, 20:00) | `ebce7cdd…6f03d0a7` |
| `export-2026-11-29-2026-11-29T1050Z.json` | `rfef/2026-11-29/2026-11-29T10-50-06.384Z-84666b84-71fa-40f7-8bfa-328efecf85c8.json.gz` | `2026-11-29T10:50:06.692Z` | 26; Tercera: 5 `SCHEDULED` (12:00, 16:30, 17:00, 17:00, 17:15) | `65b2fd30…f7337f57c` |

`src/calendar/announced-kickoffs.test.ts` las usa con
`src/calendar/fixtures/tercera-rfef-g1-2026-27-2026-11-28.json` (el fichero
declarado vigente el 2026-11-28, `b0498b3`).

## Tercera J13, final tras el cierre forzoso (SPEC-107 CA-1), crudo del bucket `raw`

El **cuerpo tal cual** de la única petición de dos capturas del tick del
2026-11-29 (`?date=2026-11-29`), leídas por el implementador de SPEC-107 con
un GET de solo lectura a Storage de producción, sin `.headers` (el crudo
guarda `url`, `status` 200 y `contentType`, no las cabeceras). Explorer
desplegado; ninguna petición a la RFEF ni a futgal.es.

| Fichero | Objeto del bucket `raw` | `exportedAt` | Filas | sha256 |
|---|---|---|---|---|
| `export-2026-11-29-2026-11-29T1822Z.json` | `rfef/2026-11-29/2026-11-29T18-22-37.691Z-6e87c739-d41d-4e11-9f3d-745626b60e5a.json.gz` | `2026-11-29T18:22:37.908Z` | 26; Tercera: `c.d. barco` – `c.d. estradense` `LIVE_PROVISIONAL` 1-0 (`lastSeenAt` 18:22:37.644Z, su última lectura en juego), `antela f.c.` `LIVE_PROVISIONAL` 0-0, `portonovo s.d.` `FINISHED` 2-1 (18:22:37.624Z) | `4ee63298…d316097d` |
| `export-2026-11-29-2026-11-30T0305Z.json` | `rfef/2026-11-30/2026-11-30T03-05-47.963Z-aacad80f-4854-4591-9eb8-5f2bd372f0b6.json.gz` | `2026-11-30T03:05:49.429Z` | 26; Tercera: las cinco del 11-29 `FINISHED`, `c.d. barco` 1-2 (`lastSeenAt` 03:00:50.902Z) y `antela f.c.` 0-1 | `fcd445cb…08ead` |

El `FINISHED` de la segunda captura lo escribió el descubrimiento nocturno de
explorer (panel de la RFEF, 2026-11-30 03:00Z), no la lectura de cierre de
futgal de ADR-043 ni el back-fill de SPEC-107 E-4: a 2026-12-01 no hay
ningún export con un `FINISHED` escrito por futgal. El marcador es el mismo
que el del acta en futgal.es (1-2, captura de E-1 en explorer) y el contrato
del export no distingue el origen de la fila. `src/ingest/tercera-cierre.spec107.test.ts` las
pasa por el adaptador del export y `replay()`.

## Dos filas del mismo partido (SPEC-112), 2026-12-02

`export-2026-12-02-real-sociedad-real-madrid-duplicada.json` **no es byte a
byte**: está construido (SPEC-112 H-5). No hay captura del export de esas
horas. Reproduce lo que explorer sirvió para Real Sociedad – Real Madrid
(Primera J23, `?date=2026-12-02`): **dos filas** del mismo partido, ambas con
`codGrupo` 33836085, `jornada` "23", `fechaIso` 2026-12-02 y `codActa` null.

- Fila 0 (**A**, la del acta): `LIVE_PROVISIONAL` 0-4, `liveProvider` "espn",
  `minute` 88, `lastSeenAt` 19:43:12.208Z. Sin `goals` (campo ausente): no se
  lee producción ni se inventan goles.
- Fila 1 (**B**, la compuesta): `LIVE_PROVISIONAL` 0-0, `liveProvider` "rfef",
  `minute` null, `halfTime` false, `lastSeenAt` 19:45:09.412Z, posterior al de
  A. La RFEF no da marcador en directo de Primera.

Los dos `lastSeenAt` caen dentro de la ventana de directo del kickoff
declarado (18:00Z). No tiene `.headers`: no es una captura íntegra.
`explorer.spec112.test.ts` lo lee con un calendario declarado en el propio
test.
