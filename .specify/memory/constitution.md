# Track Companion Constitution

Principios que rigen cada spec, plan y tarea. El glosario (`GLOSSARY.md`) y los ADR (`docs/adr/`) son la fuente de las decisiones; este documento las resume para que no se reabran en cada feature.

## Core Principles

### Vocabulario único

Todo artefacto (spec, código, UI, API, tests) usa los términos de `GLOSSARY.md`. No se introducen sinónimos: no hay "jugador" para el piloto, ni "layout" para el trazado, ni "sesión" para la tanda, ni "ghost" en textos de producto.

### Vueltas comparables

Solo se comparan vueltas hechas sobre la misma **versión de trazado**. El ranking y los fantasmas públicos usan únicamente la versión vigente. Las vueltas de versiones anteriores se conservan y quedan fuera de la competencia.

### El ranking es de la pista, no del evento

Hay un ranking por **pista**, que acumula todos los **eventos**. Cualquier **piloto** logueado entra: la **inscripción** es un dato opcional de la vuelta, no un requisito. Cada vuelta guarda el evento cuando lo hay, para un ranking por evento futuro sin migrar datos.

### El trazado se calcula; la versión también

El archivo de pista guarda el **trazo** crudo. El **trazado** (geometría jugable) se corrige al cargar. La **versión de trazado** es un hash del trazo, el ancho y la versión del algoritmo de corrección; no se escribe a mano. La corrección vive en un único módulo determinista, compartido por el juego y el servidor. Meta y sectores se expresan en metros a lo largo del trazado, no como índices de punto del trazo.

### Salir de pista no anula la vuelta

Una **salida de pista** frena la moto, marca la vuelta como **no limpia** y suma una penalización fija de tiempo. La vuelta se guarda y puede competir. El ranking ordena por **tiempo corregido** (`tiempo_de_vuelta + salidas × 2 s`). Las vueltas no limpias pueden ser destacadas y fantasmas, con una marca visible. El cliente puede sumarse salidas; no restárselas. El servidor recalcula desde la telemetría y se queda con el mayor conteo.

### El agarre enseña a correr

La velocidad en curva la limita el agarre lateral sobre el recorrido real de la moto (~1,2 g), no un tope según el radio del trazado. Entrar rápido abre la moto y puede producir una salida de pista. Eso le da sentido a los puntos de frenado y a la **línea óptima**.

### El juego no tiene login propio

El juego vive en un iframe de la página de inscripción. La **sesión** llega por mensaje de la página padre, con un token de corta duración solo en memoria. Un **visitante** (sin sesión) juega en modo práctica: no guarda vueltas ni entra al ranking.

## Límites de alcance

- V1 enseña y cronometra una pista real; no es un simulador de física de moto de competición.
- No hay ranking por evento en v1 (el dato se guarda para no cerrar esa puerta).
- El visitante no persiste nada entre recargas.
- El sistema de inscripción del sitio es dueño del login y de los eventos; este juego no lo replica.

## Gobernanza

Un cambio de principio se registra como ADR, se actualiza el glosario si cambia un término, y se enmienda este constitution. Las specs existentes se revisan si el cambio las deja inconsistentes.

**Version**: 1.0.0 | **Ratified**: 2026-12-23 | **Last Amended**: 2026-12-23
