# Fixtures de `src/lib`

## Export del 2026-11-30, Oviedo 2–2 Celta Fortuna (SPEC-110 CA-2), crudo del bucket `raw`

El **cuerpo tal cual** de la única petición (`?date=2026-11-30`, 200,
`application/json; charset=utf-8`) de una captura del tick, leída por el
implementador de SPEC-110 el 2026-12-02 con un GET de solo lectura a Storage
de producción. Sin `.headers`: el crudo guarda `url`, `status` y
`contentType`, no las cabeceras.

| Fichero | Objeto del bucket `raw` | `exportedAt` | Filas | sha256 |
|---|---|---|---|---|
| `export-2026-11-30-2026-11-30T2156Z.json` | `rfef/2026-11-30/2026-11-30T21-56-06.411Z-b1a6d583-a828-46e1-a152-1a0eeb543412.json.gz` | `2026-11-30T21:56:06.689Z` | 2: `Real Oviedo` – `RC Celta Fortuna` `FINISHED` 2-2 con 4 goles; `RCD Espanyol` – `Getafe CF` `FINISHED` 0-0 | `54179a68…75e08399` |

Es la **última captura** del bucket para esa fecha: no hay ninguna posterior
a 2026-11-30T22:27:49Z (la carpeta `rfef/2026-11-30/` acaba a las 21:56:06Z
y no existe `rfef/2026-12-01/`). Sus cuatro goles son, campo a campo
(jugador, minuto, lado, penalti), las cuatro filas de `explorer.match_goals`
con `match_key = 'acta:70695079'` (`created_at` 2026-11-30T22:27:49.641Z,
`SELECT` en una transacción `read only` sobre producción): Alexandru Mihai
Isfan 22' y 67' (local), Alvaro Marin Sesma 75' de penalti y Alexis Olmedo
89' (visitante). La fila del export aún trae `codActa: null`; el
emparejamiento de SPEC-070 no lo usa (grupo y equipos por alias).
