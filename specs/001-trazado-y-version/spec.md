# Feature Specification: Trazado y versión

**Feature Branch**: `001-trazado-y-version`

**Created**: 2026-12-23

**Status**: Draft

**GitHub**: [#4](https://github.com/mrivas-dev/track-companion/issues/4)

**Input**: Geometría jugable de una pista a partir del trazo marcado a mano; meta y sectores en metros; versión de trazado calculada para que solo se comparen vueltas de la misma geometría.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recorrer un trazado jugable (Priority: P1)

El piloto o el visitante entra al juego de una pista y corre sobre un **trazado** continuo, del ancho correcto, en el **sentido de marcha**. El borde interno no se pliega aunque el **trazo** original tenga curvas más cerradas que el medio ancho.

**Why this priority**: Sin geometría jugable no hay juego ni cronómetro.

**Independent Test**: Cargar una pista cuyo trazo tenga al menos una curva más cerrada que el medio ancho y comprobar que el trazado resultante se puede recorrer de punta a punta sin autointersección del borde interno.

**Acceptance Scenarios**:

1. **Given** un archivo de pista con el trazo crudo y un ancho, **When** el juego carga esa pista, **Then** la geometría sobre la que se corre es el trazado corregido, no los puntos crudos.
2. **Given** un trazo con una curva de radio menor al medio ancho, **When** se corrige al cargar, **Then** el borde interno no se pliega sobre sí mismo.
3. **Given** el orden de los puntos del trazo, **When** se recorre el trazado, **Then** el sentido de marcha es ese orden.

---

### User Story 2 - Meta y sectores estables (Priority: P1)

La **meta** y los tres **sectores** están fijos sobre el trazado en metros, no en índices de punto del trazo. Los sectores son tres tramos de igual largo empezando en la meta.

**Why this priority**: El cronómetro de meta a meta y los tiempos de sector dependen de estas marcas. Si fueran índices del trazo, la corrección las movería.

**Independent Test**: Corregir el mismo trazo dos veces y verificar que meta y cortes de sector caen a la misma distancia a lo largo del trazado.

**Acceptance Scenarios**:

1. **Given** un trazado de longitud L, **When** se marcan los sectores, **Then** hay tres tramos de largo L/3 que empiezan en la meta y recorren el circuito en el sentido de marcha.
2. **Given** una posición de meta expresada en metros a lo largo del trazado, **When** cambia el muestreo de puntos al corregir, **Then** la meta sigue en el mismo lugar físico.
3. **Given** el mismo trazo, ancho y algoritmo, **When** dos consumidores (juego y servidor) cargan la pista, **Then** obtienen el mismo trazado, la misma meta y los mismos cortes de sector.

---

### User Story 3 - Versión de trazado calculada (Priority: P1)

Cada carga de pista produce una **versión de trazado**. Si cambian el trazo, el ancho o el algoritmo de corrección, la versión cambia. Esa versión es la que viaja con cada vuelta y la que el ranking considera vigente.

**Why this priority**: Mezclar tiempos de geometrías distintas invalidaría la competencia (ADR 0004, 0005).

**Independent Test**: Cambiar solo el algoritmo de corrección, sin tocar el archivo, y observar que la versión cambia; no cambiar nada y observar que la versión es idéntica entre juego y servidor.

**Acceptance Scenarios**:

1. **Given** el mismo trazo, ancho y versión de algoritmo, **When** juego y servidor calculan la versión, **Then** el valor es el mismo.
2. **Given** un archivo de pista sin número de versión escrito a mano, **When** se carga, **Then** igual hay una versión de trazado.
3. **Given** un cambio en el trazo, el ancho o el algoritmo, **When** se vuelve a cargar, **Then** la versión es distinta a la anterior.

---

### User Story 4 - Línea óptima de referencia (Priority: P2)

Sobre el trazado se muestra una **línea óptima**: una referencia visual de por dónde ir. No es la geometría que se cronometra.

**Why this priority**: Es el objetivo de aprendizaje, pero se puede enseñar después de que la pista ya se recorra.

**Independent Test**: Cargar la pista y ver la línea óptima superpuesta al trazado, distinguible del eje del trazado.

**Acceptance Scenarios**:

1. **Given** una pista con línea óptima definida, **When** el piloto entra a correr, **Then** ve esa línea sobre el trazado.
2. **Given** la línea óptima, **When** se cronometra una vuelta, **Then** el tiempo no depende de seguir o no esa línea, solo del recorrido real y de las salidas de pista.

### Edge Cases

- Trazo con menos puntos de los necesarios para un circuito cerrado: no se ofrece un trazado jugable; se informa que la pista no se puede cargar.
- Ancho cero o negativo: no se carga.
- Cambio de algoritmo sin cambio de archivo: la versión vigente cambia; las vueltas viejas dejan de ser comparables (lo cubre 005-ranking).
- Dos pistas distintas no comparten versión ni ranking.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El archivo de pista MUST guardar el trazo crudo y el ancho; MUST NOT guardar el trazado ya corregido como fuente de verdad.
- **FR-002**: Al cargar, el sistema MUST corregir el trazo (suavizado y radio mínimo) antes de armar la geometría jugable.
- **FR-003**: La corrección MUST ser determinista: el mismo trazo, ancho y versión de algoritmo producen el mismo trazado en cualquier consumidor.
- **FR-004**: Juego y servidor MUST usar el mismo módulo de corrección; no puede haber una copia divergente.
- **FR-005**: Meta y cortes de sector MUST expresarse en metros a lo largo del trazado, nunca como índices de punto del trazo.
- **FR-006**: El trazado MUST dividirse en exactamente tres sectores de igual largo, empezando en la meta, en el sentido de marcha.
- **FR-007**: La versión de trazado MUST calcularse como un identificador derivado del trazo, el ancho y la versión del algoritmo de corrección.
- **FR-008**: La versión de trazado MUST NOT escribirse a mano en el archivo de pista.
- **FR-009**: El sentido de marcha MUST ser el orden de los puntos del trazo.
- **FR-010**: El sistema MUST poder mostrar una línea óptima de referencia sobre el trazado, sin usarla para cronometrar.
- **FR-011**: El sistema MUST soportar más de una pista, cada una con su trazado y su versión vigente.

### Key Entities

- **Pista**: Circuito físico; unidad de competencia. Tiene trazo, ancho, meta (m), y opcionalmente línea óptima.
- **Trazo**: Puntos crudos de la línea central, en el sentido de marcha.
- **Trazado**: Geometría jugable (eje corregido + ancho) producida al cargar.
- **Versión de trazado**: Identificador calculado; vigente para esa pista mientras no cambien trazo, ancho o algoritmo.
- **Meta**: Posición en metros a lo largo del trazado donde termina una vuelta y empieza la siguiente.
- **Sector**: Uno de tres tramos de largo igual; el primero empieza en la meta.
- **Línea óptima**: Referencia visual; no es el trazado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Dado el mismo archivo de pista, dos cargas independientes producen trazado, meta, sectores y versión bit a bit equivalentes.
- **SC-002**: En una pista cuyo trazo original se pliega, un recorredor puede completar un circuito por el trazado corregido sin atravesar un borde interno autointersectado.
- **SC-003**: Cambiar solo la versión del algoritmo cambia la versión de trazado en el 100 % de las pistas afectadas, aunque el archivo no se toque.
- **SC-004**: Un revisor no técnico puede señalar en pantalla dónde está la meta y los tres sectores, y coinciden con tercios iguales del recorrido.

## Assumptions

- V1 incluye al menos una pista (el kartódromo del PRD); el formato de archivo se define en el plan, no aquí.
- La posición de meta queda definida por pista (metros a lo largo del trazado). Si un archivo no la trae, se asume el origen del trazo.
- La línea óptima puede faltar en v1 de una pista: el juego se puede correr igual.
- El suavizado y el radio mínimo concretos son decisión de plan; el spec exige que existan, sean deterministas y compartidos.

## Related

- ADR 0003 — El trazado se corrige al cargar
- ADR 0004 — Cada vuelta guarda la versión; el ranking muestra la vigente
- ADR 0005 — La versión se calcula; no se escribe a mano
- Glosario: Pista, Trazo, Trazado, Versión de trazado, Sentido de marcha, Línea óptima, Meta, Sector
