# Feature Specification: Guardar y validar vueltas

**Feature Branch**: `004-guardar-y-validar-vueltas`

**Created**: 2026-12-23

**Status**: Draft

**GitHub**: [#7](https://github.com/mrivas-dev/track-companion/issues/7)

**Input**: Las vueltas de un piloto se persisten. El servidor no confía en el conteo de salidas del cliente: las recalcula con la telemetría y el mismo trazado, y se queda con el mayor. Solo acepta la versión de trazado vigente.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - El piloto conserva sus vueltas (Priority: P1)

Cuando un piloto cierra una vuelta, esa vuelta se guarda: tiempos, sectores, salidas, si es limpia, telemetría, versión de trazado, y el evento si lo hay. Un visitante no guarda.

**Why this priority**: Sin persistencia no hay ranking ni fantasma propio entre tandas.

**Independent Test**: Completar una vuelta como piloto, recargar, y ver esa vuelta en su historial / mejor personal. Repetir como visitante y no ver nada persistido.

**Acceptance Scenarios**:

1. **Given** un piloto en una tanda, **When** cruza la meta y cierra una vuelta, **Then** esa vuelta queda guardada con tiempo de vuelta, tres sectores, telemetría a 20 Hz, versión de trazado y conteo de salidas.
2. **Given** un visitante, **When** cierra una vuelta, **Then** no se envía ni se almacena en el servidor.
3. **Given** un piloto inscripto al evento de la página, **When** se guarda la vuelta, **Then** lleva el evento; si no está inscripto, se guarda igual sin evento.

---

### User Story 2 - El servidor es quien decide salidas y tiempo corregido (Priority: P1)

El servidor reconstruye las salidas de pista desde la telemetría, con el mismo trazado que el juego. El conteo oficial es el **mayor** entre servidor y cliente. Con ese conteo calcula `es_limpia` y el tiempo corregido. El cliente no puede bajar el conteo.

**Why this priority**: Las salidas cambian el orden del ranking (ADR 0008).

**Independent Test**: Enviar una vuelta donde el cliente declara 0 salidas pero la telemetría muestra 2; el guardado queda en 2, no limpia, +4 s. Enviar una donde el cliente declara 3 y el servidor ve 1; queda en 3.

**Acceptance Scenarios**:

1. **Given** telemetría que muestra más salidas que las declaradas por el cliente, **When** el servidor valida, **Then** usa el conteo del servidor.
2. **Given** un cliente que declara más salidas que las que el servidor ve a 20 Hz, **When** valida, **Then** usa el conteo del cliente (salidas cortas que el HUD ya mostró).
3. **Given** el conteo oficial N, **When** se calcula el resultado, **Then** es_limpia = (N == 0) y tiempo_corregido = tiempo_de_vuelta + N × 2 s.
4. **Given** un cliente que declara menos salidas de las que el HUD del piloto llegó a ver, **When** compara, **Then** eso no puede ocurrir a la baja respecto del máximo: el oficial nunca es menor que el del cliente.

---

### User Story 3 - Solo la versión vigente se acepta a competencia (Priority: P1)

Cada vuelta viaja con su versión de trazado. El servidor rechaza (no guarda como competitiva) una vuelta cuya versión no es la vigente de esa pista. Las vueltas ya guardadas de versiones viejas no se borran.

**Why this priority**: ADR 0004 y 0005: no mezclar geometrías.

**Independent Test**: Guardar una vuelta con la versión actual (ok). Cambiar la versión vigente y reenviar una vuelta de la versión anterior (rechazada para competencia, datos viejos intactos).

**Acceptance Scenarios**:

1. **Given** una vuelta con la versión de trazado vigente, **When** el servidor la recibe bien formada, **Then** la acepta.
2. **Given** una vuelta con otra versión, **When** el servidor la recibe, **Then** no entra al ranking ni reemplaza la mejor personal vigente; no se borra el historial previo.
3. **Given** una vuelta sin telemetría o con telemetría que no corresponde a 20 Hz, **When** valida, **Then** se rechaza.

### Edge Cases

- Falla de red al guardar: el piloto ya vio su tiempo en el HUD; se reintenta. Si se pierde, esa vuelta no existe en el servidor.
- Dos vueltas del mismo piloto casi a la vez: ambas se guardan; la mejor personal se recalcula (spec 005).
- Telemetría que nunca sale del trazado pero el cliente cuenta una salida: gana el cliente.
- Recorte largo por fuera: el servidor cuenta al menos una salida; el tiempo corregido no puede ganar a una limpia equivalente restando el atajo sin penalización.
- Vuelta de salida: no se guarda como vuelta.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST persistir cada vuelta cerrada de un piloto, y MUST NOT persistir vueltas de un visitante.
- **FR-002**: Cada vuelta persistida MUST incluir: piloto, pista, versión de trazado, tiempo de vuelta, tres tiempos de sector, telemetría a 20 Hz, conteo de salidas del cliente, evento opcional.
- **FR-003**: El servidor MUST recalcular las salidas con el mismo módulo de trazado que el juego, sobre esa telemetría.
- **FR-004**: El conteo oficial MUST ser max(conteo_servidor, conteo_cliente).
- **FR-005**: es_limpia y tiempo_corregido MUST calcularse en el servidor a partir del conteo oficial y MUST ser los valores de competencia.
- **FR-006**: El servidor MUST rechazar vueltas que no sean de la versión de trazado vigente de esa pista.
- **FR-007**: El servidor MUST rechazar vueltas sin telemetría usable (faltante, cadencia distinta de 20 Hz, o que no recorra un circuito).
- **FR-008**: Las vueltas de versiones anteriores MUST conservarse; MUST NOT borrarse al cambiar la versión vigente.
- **FR-009**: Una vuelta rechazada MUST NOT contar para ranking ni mejor personal de la versión vigente.
- **FR-010**: La penalización MUST ser 2 s por cada salida oficial.

### Key Entities

- **Vuelta (persistida)**: Resultado oficial de un piloto en una pista y una versión de trazado.
- **Telemetría**: Serie temporal a 20 Hz de la posición de la moto durante la vuelta.
- **Conteo oficial de salidas**: max(servidor, cliente).
- **Vuelta rechazada**: No pasó validación; no compite. Distinta de vuelta no limpia.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En una muestra de vueltas con salidas reales, el tiempo corregido oficial nunca es menor que el que el piloto vio penalizado en el HUD.
- **SC-002**: Una vuelta enviada con versión distinta a la vigente no aparece en el ranking de esa pista.
- **SC-003**: Un visitante no deja ninguna fila de vuelta en el almacén, aunque complete tandas.
- **SC-004**: Tras un cambio de versión de trazado, las vueltas viejas siguen consultables en historial y ausentes del ranking vigente.

## Assumptions

- La identidad del piloto llega de la sesión (spec 003).
- El módulo de trazado es el de spec 001; este spec no redefine la geometría.
- Reintentos de red y autenticación de la API se detallan en el plan.
- No hay edición ni borrado de vueltas por el piloto en v1.
- “Rechazada” es solo validación de servidor; “no limpia” es una vuelta aceptada con salidas.

## Related

- ADR 0004, 0005 — Versión de trazado
- ADR 0008 — El servidor cuenta las salidas
- ADR 0006 — Penalización, no anulación
- Specs: 001, 003, 005, 006
- Glosario: Vuelta, Vuelta limpia, Tiempo corregido, Salida de pista, Versión de trazado
