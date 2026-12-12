---
id: ADR-045
tipo: adr
estado: aprobada
historial:
  - {estado: borrador, fecha: 2026-12-12, por: sdd-arquitecto}
  - {estado: aprobada, fecha: 2026-12-12, por: Alberto Fojo}
aprobada-por: Alberto Fojo
---
# ADR-045: El fondo es un campo de fútbol con tres momentos del día (enmienda D-8, ADR-005 y ADR-029)

- Deciders: sdd-arquitecto propone (2026-12-12) a encargo del orquestador. **Alberto Fojo (titular)** decidió el 2026-12-12, tras un prototipo sobre marcador.gal real (solo variables CSS sobrescritas en el navegador): fondo «campo», tres momentos por la hora, elección manual día / noche / automático, superficies sólidas («moito mellor así»), sin verde saturado ni naranja en el fondo, y la dirección de las paletas Néboa (día), serán y Atlántico (noite). En el gate del borrador (2026-12-12) aceptó las correcciones de contraste, confirmó el logotipo en `#0099CC` y el selector en el pie, y pidió que «automático» respete el oscuro del sistema. Pendiente de su aprobación.
- Specs relacionadas: SPEC-115 (implementación). Enmienda D-8 («solo modo oscuro»), ADR-005 («Solo modo oscuro»; «Modo claro no existe») y ADR-029 §1 (valores de `--marca`/`--marca-deep`/`--marca-ink`).

## Contexto
D-8 y ADR-005 fijan un solo modo, oscuro, sobre negro `#111110`. La web ya toma todo color de variables CSS (`tokens.ts` → `tokens.css`, sin hex sueltos), así que un modo es un juego de valores. El titular quiere que la página se lea como un campo y que acompañe la hora: de día, al atardecer y de noche. El prototipo midió los textos solo contra `--bg`; las filas viven sobre `--bg-elev` y `--bg-live`, donde algún valor no llega a 4,5:1.

## Decisión
1. **Fondo «campo», solo CSS.** El fondo de la página son franjas verticales de corte de césped, línea de medio campo y círculo central con su punto, fijos al viewport, sin imágenes ni peticiones nuevas (SPEC-085). Medidas y regla móvil en SPEC-115. Ni verde saturado (choca con `--victoria` y con el punto de Primera Federación) ni naranja (es el directo).
2. **Superficies sólidas.** Cabecera, barra de filtros, columnas de competición y pie van en `--bg-elev` con `--line` de separación. **Ningún texto se pinta directamente sobre el campo.**
3. **Tres momentos**: `dia`, `seran`, `noite`, cada uno un juego completo de los tokens de color de la interfaz (incluidos `--directo`, `--amber`, `--alerta`, `--victoria`, `--velo`, `--sombra-dialogo`) más los del campo. La semántica de ADR-005 no cambia: ember solo `live`, ámbar lo que espera, rojo sen sinal y conflicto, verde solo victoria, nada solo por color. Cambian los valores, no los papeles.
4. **Automático = hora del navegador y preferencia del sistema**: `dia` [08:00, 17:00), `seran` [17:00, 19:00), `noite` el resto. Si el sistema pide oscuro (`prefers-color-scheme: dark`), nunca `dia`: sus horas dan `noite` y el resto sigue la hora. Se elige `noite` y no `seran` porque es predecible (el mismo aspecto que de madrugada) y porque la luz de atardecer de `seran` a las 10:00 contaría una hora falsa. Es aspecto, nunca un dato: no entra en el modelo, ni en `src/decide/`, ni en la frescura (D-9). En automático, la página que sigue abierta cambia sola al cruzar una frontera o al cambiar la preferencia del sistema.
5. **Elección manual** día / noite / automático (por defecto automático; lo manual manda sobre la preferencia del sistema), guardada en `localStorage` del dispositivo, como las ligas de SPEC-057: no es cookie, no sale del navegador y la política de cookies la lista. Un script en línea y síncrono en `<head>` fija el momento, con hora y preferencia del sistema, antes de la primera pintura (las páginas salen cacheadas de la CDN; el servidor no puede saberlo). Sin JS, `noite`.
6. **Contraste**: todo token de texto ≥ 4,5:1 sobre cada superficie donde se pinta texto en su momento; el test de contraste manda sobre cualquier valor. Correcciones aceptadas sobre el prototipo: `--fg-dim` serán `#8994A1` y noite `#7A8F9D`; `--marca-deep` día `#00749B`, serán `#4A9CC0`, noite `#3E95BB`; puntos de liga de día `primera-rfef-g1` `#0EA573` y `segunda-rfef-g1` `#C98209` (≥ 3:1). Tabla completa en el anexo de SPEC-115.
7. **Marca (enmienda ADR-029 §1).** El celeste de bandera `#0099CC` sigue siendo el color de marca y pinta el logotipo (bloque del wordmark) en los tres momentos con el token fijo `--marca-bandera` (confirmado por el titular). `--marca`, `--marca-deep` y `--marca-ink` pasan a ser tonos por momento para texto y rellenos con texto (día: `--marca` `#006A8E` con tinta `#FFFFFF`). La regla «la marca nunca es estado» sigue.
8. **Identidad rasterizada sin cambios**: iconos, `og.png`, assets de redes y `manifest` siguen en la paleta oscura actual (`COLORS`). Repintarlos es otra spec.
9. **`docs/diseno/` se edita** (excepción a ADR-005, como ADR-029 §5 y ADR-035 §4): `_tokens.css` gana los tres momentos y el campo, y `HERENCIA.md` lo anota. `sistema-de-deseno-marcador-gal.html` sigue siendo la foto del 2026-09-12.
10. **Al aprobar**: D-8 recibe la nota *«Enmendado el 2026-12-12 por decisión del titular (Alberto Fojo), ADR-045: tres momentos (día, serán, noite) sobre fondo campo en lugar de solo modo oscuro»*, y ADR-005 y ADR-029 una nota «enmendado por ADR-045», sin tocar su decisión (precedente: ADR-033, ADR-029, ADR-035).

## Consecuencias
### Positivas
La pantalla gana identidad sin un byte de imagen. El cambio vive en tokens: los componentes no se tocan salvo el fondo y las superficies. `--fg-dim` deja de estar a 3,77:1.
### Negativas / follow-ups
- Tres juegos de tokens que mantener; la paridad `tokens.ts` ↔ `_tokens.css` crece.
- Un script en línea en `<head>` (< 1 KB) y `suppressHydrationWarning` en `<html>`.
- Con el sistema en oscuro, «automático» nunca da `dia`: quien quiera el modo día con el sistema oscuro lo elige a mano.
- De día `--marca-deep` queda muy cerca de `--marca`: la distinción del equipo galego que pierde se nota poco.
- Los artboards de `docs/diseno/` siguen dibujados en oscuro; la referencia de los momentos es `_tokens.css`.
- Clima (lluvia, niebla…) queda para una spec posterior.

## Alternativas consideradas
- **Seguir solo en oscuro**: rechazada por el titular.
- **Solo claro/oscuro por `prefers-color-scheme`**: no da el «serán» ni ata la página a la hora del partido, que es la idea; queda como límite (oscuro excluye `dia`), no como regla.
- **Oscuro del sistema → `seran` en horas de día**: menos predecible y finge un atardecer a media mañana.
- **Automático que ignora el sistema**: era el borrador; el titular lo rechazó.
- **Fondo con imagen (foto o SVG de césped)**: peso y peticiones contra SPEC-085.
- **Momento en el servidor (cookie o cabecera)**: cookie no esencial contra FOUNDATION, y rompe la caché de CDN por petición.
- **Campo también tras el texto (sin superficies sólidas)**: el titular lo descartó en el prototipo, y `--fg-dim` no llega a 4,5:1 sobre las franjas de día.
