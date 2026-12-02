---
id: SPEC-110
tipo: spec
epica: EPIC-FIX
estado: hecho
aprobada-por: Alberto Fojo
historial:
  - {estado: borrador, fecha: 2026-12-02, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-12-02, por: Alberto Fojo}
  - {estado: en-progreso, fecha: 2026-12-02, por: sdd-implementador}
  - {estado: en-revision, fecha: 2026-12-02, por: sdd-implementador}
  - {estado: en-progreso, fecha: 2026-12-02, por: sdd-verificador}
  - {estado: en-revision, fecha: 2026-12-02, por: sdd-implementador}
  - {estado: hecho, fecha: 2026-12-02, por: sdd-verificador}
---
# SPEC-110 — Los goleadores no se pierden cuando la consulta a explorer llega tarde

## Problema
2026-11-30, portada de prod: Oviedo 2–2 Celta Fortuna (Segunda, J16) sale con cuatro barras de SPEC-095; al recargar, salen los nombres. Datos, alias e identidad (SPEC-070) están bien: `explorer.match_goals` tiene los 4 goles de `acta:70695079`. Lo que falla es la consulta. `enrichMatchesWithGoals` (`src/lib/explorer-enrichment.ts`) pide `GET /api/export/matches?date=` con 2 s de plazo (SPEC-059 CA-4). Si el plazo vence, toda la fecha se queda sin goleadores, sin ningún log (`Promise.allSettled`). La respuesta de `/api/board` se cachea 10+30 s (`src/board/http.ts`), y `applyBoard` (`src/xornada/live.ts`) cambia la fila entera, así que también borra los nombres que ya estaban en pantalla. Causa raíz, en los logs de explorer entre el 29-11 y el 02-12: 3037 peticiones de prod, todas con 200. Hubo 317 arranques en frío, y en 290 de ellos la primera línea de log sale pasados los 2 s (p50 2,3 s, p90 2,6 s), **antes** de consultar la base. `api/index.ts` es la única función de explorer y, al arrancar, carga el scraper, los proveedores, el desofuscador y el perfil TLS, y ejecuta `ensureDatabaseSchema`, `runtimeConfig.init` y `diffEngine.loadInitialStateFromDb`. Por eso un ~9,5 % de las peticiones llega después de que marcador.gal ha dejado de esperar.

## Usuarios / roles afectados
Público (portada, `/es`, sondeo de `/api/board`). Titular: lee el log del fallo y mide en campo.

## Criterios de aceptación
Vitest sin red, con dobles inyectados en `readXornadaBoard`/`enrichMatchesWithGoals`. «Plazo» = `EXPLORER_ENRICHMENT_TIMEOUT_MS` (2000, sin cambios).
- **CA-1 (el fallo deja rastro)**: Si en una lectura la consulta de una fecha vence el plazo o falla (red, HTTP, cuerpo inválido), se escribe exactamente una línea `console.warn` por fecha: `[explorer-enrichment] fecha=<YYYY-MM-DD> motivo=timeout|error ms=<espera> respaldo=ultima-buena|ninguno`. Si la consulta acaba bien, no se escribe nada. Un test por cada motivo y por cada respaldo, y otro para el caso que acaba bien.
- **CA-2 (un timeout no borra goleadores que existen)**: Guardamos la última respuesta buena de cada fecha en memoria de la instancia. Dado que una lectura anterior obtuvo bien el export del 2026-11-30, que es un crudo real del bucket `raw` posterior a 22:27:49Z, como en SPEC-107 CA-1: cuando en la lectura siguiente esa fecha no responde, Oviedo 2–2 Celta Fortuna sale con Isfan 22' y 67', Álvaro Marín 75' y Olmedo 89', y `squareGoals` no devuelve ninguna línea `unknown`. Si no hay ninguna lectura buena antes, sale como hoy: sin goles y, por tanto, con las barras de SPEC-095. Cada respuesta buena sustituye a la que había. Un fallo nunca se guarda. Como mucho se guardan `EXPLORER_LAST_GOOD_DATES` fechas (H-2), y al llenarse sale la que lleva más tiempo sin usarse.
- **CA-3 (la respuesta tardía no se tira)**: Si una consulta vence el plazo, la petición no se aborta hasta `EXPLORER_LATE_FILL_MS` (H-2). Si llega bien antes de ese momento, pasa a ser la última buena (CA-2) y deja la línea `[explorer-enrichment] fecha=… tardia=ok ms=<espera>`. El render no espera a esa respuesta: la lectura resuelve en ≤ plazo + 200 ms (SPEC-085 CA-3), y la espera sigue fuera del render (`after` de `next/server`, inyectado). Prueba: un doble que responde a 2,5 s hace que la lectura resuelva en ≤ 2,2 s y salga sin goles. Una segunda lectura con el doble caído sale con los goles.
- **CA-4 (solo goleadores)**: La última buena solo se usa para los goleadores masculinos. El femenino (ADR-039) sigue igual: si explorer cae, no hay femeninas, y nunca se pinta un marcador femenino viejo (D-9). Se mantiene una sola petición por fecha y lectura (SPEC-085 CA-5), y las filas que ya traen goles de `match_goals` siguen sin consultar explorer (SPEC-094 CA-5). Test con el contador del doble.
- **CA-5 (el sondeo no borra nombres)**: En `applyBoard` se conservan los `goals` de la fila pintada si la fila nueva llega sin `goals` y su marcador, en cada lado, es mayor o igual que el pintado. Si la fila nueva trae goles, o si el marcador baja (gol anulado), manda la fila nueva. Un caso Vitest por cada regla.
- **E-1 (explorer, en su repo, sin tremen-sdd)**: Una función de Vercel propia para `/api/export/*`, con su rewrite delante del catch-all. Su grafo de módulos no carga `src/scraper/**`, ni `src/sync/**`, ni el perfil TLS. Al arrancar no ejecuta `ensureDatabaseSchema`, `runtimeConfig.init` ni `loadInitialStateFromDb`. Responde lo mismo y con la misma autenticación que hoy: test que compara las dos entradas con `app.inject` sobre la misma base. Además, cada export escribe `[export] matches date=… ms=<desde el inicio de la petición> frio=si|no`. En el ledger se anotan el PR y el commit de explorer.
- **CA-6 (campo, medible)**: Tras desplegar E-1 y esta spec, en la primera jornada completa (de viernes a lunes) se miden: (a) de `vercel logs` de explorer, el % de peticiones de dub1 a `/api/export/matches` con `ms` > 2000, y el p90 de `ms` con `frio=si`; (b) de `vercel logs` de marcadorgal, el número de líneas `motivo=timeout` y su reparto por `respaldo`. Se cumple si (a) < 1 % (H-1). La referencia está en Problema: ~9,5 % y p90 de 2,6 s.
- **CA-7 (gates)**: `npm run gates` y `npm run e2e` en verde. No se tocan `src/sources`, `src/decide` ni `src/ingest`. Versión `patch` (ADR-028, fix).

## Entidades y reglas afectadas
D-9 (un fallo de explorer no se convierte en estado; los goleadores no son estado), D-5 (no se toca), ADR-014 §6 (la caché CDN no cambia), ADR-036 (Realtime apagado), ADR-037, ADR-039. SPEC-059 CA-4 (el plazo no cambia), SPEC-085 CA-3/CA-5, SPEC-094 CA-5, SPEC-095 (las barras se mantienen cuando de verdad no hay autor), SPEC-070.

## Fuera de alcance
- **Subir el plazo**: descartado. Lo taparía solo a medias, porque el p90 del arranque ya es de 2,6 s sin contar la base, y chocaría con SPEC-085 (H-1, 800 ms de mediana en `MISS`).
- **Persistir los goleadores en `match_goals` desde el tick** (H-3).
- Instancias calientes en explorer: su cron ya lo llama cada minuto y aun así hay ráfagas de arranques en frío.
- La región de explorer (`vercel.json` dice cdg1 y los logs salen de dub1).
- `applyDelta` (Realtime, apagado).

## Notas para el gate humano
- **H-1 Umbral de CA-6.** Recomendado: < 1 % de peticiones por encima de 2 s. Es una hipótesis: no hay ninguna medición de E-1 todavía.
- **H-2 Cifras.** `EXPLORER_LAST_GOOD_DATES` = 8 (la portada mezcla como mucho dos semanas) y `EXPLORER_LATE_FILL_MS` = 8000 (el máximo observado, 62 s, es un caso raro y no compensa esperarlo). La espera tardía alarga un poco la vida de la función, pero casi sin CPU.
- **H-3 Opción elegida: arreglar la causa (E-1) y poner una red en marcador.gal (CA-2, CA-3, CA-5) antes que persistir al ingerir.** Persistir es más robusto, pero cambia el contrato `SourceAdapter` (ADR-003, D-4: `ParseResult` ganaría un canal de goles) y ADR-034 §1/§5 (hoy solo `historico:sync` escribe `match_goals`). Además, retrasaría los goleadores en directo un minuto más. Si lo prefieres, necesita su propio ADR y su propia spec. Esta spec no lo impide.
- **H-4 Sin ADR.** La última buena es memoria de una sola instancia, igual que el calendario femenino de SPEC-085 CA-4: no añade infraestructura ni cambia dónde viven los goleadores. Su límite: una instancia nueva de marcador.gal, con explorer frío, aún pinta barras en su primera lectura (CA-1 lo deja registrado).
- **H-5 CA-5 y el gol anulado.** Si el marcador baja, se descartan los goles pintados. Si no baja, `squareGoals` cuadra (SPEC-094).
