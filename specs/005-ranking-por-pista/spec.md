# Feature Specification: Ranking por pista

**Feature Branch**: `005-ranking-por-pista`

**Created**: 2026-12-23

**Status**: Draft

**GitHub**: [#8](https://github.com/mrivas-dev/track-companion/issues/8)

**Input**: Un ranking por pista, de todos los eventos, abierto a cualquier piloto logueado, ordenado por mejor tiempo corregido sobre la versión de trazado vigente.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver quién va primero en esta pista (Priority: P1)

Cualquiera (visitante o piloto) puede ver el **ranking** de la pista: una fila por piloto, su **mejor vuelta personal** (menor tiempo corregido) en la **versión de trazado** vigente, de menor a mayor tiempo corregido. Acumula todos los **eventos** de esa pista.

**Why this priority**: Es la unidad de competencia del PRD (ADR 0001).

**Independent Test**: Tres pilotos con vueltas en dos eventos de la misma pista; el ranking tiene tres filas, la más rápida primero, sin importar el evento.

**Acceptance Scenarios**:

1. **Given** varios pilotos con vueltas en la versión vigente, **When** se abre el ranking de esa pista, **Then** hay una fila por piloto, ordenada por tiempo corregido ascendente.
2. **Given** vueltas del mismo piloto en dos eventos de la misma pista, **When** se arma el ranking, **Then** cuenta una sola fila: su mejor tiempo corregido, da igual el evento.
3. **Given** dos pistas, **When** se consulta el ranking, **Then** no se mezclan.

---

### User Story 2 - Competir sin estar inscripto (Priority: P1)

Un piloto logueado que nunca se inscribió a un evento aparece en el ranking si tiene una vuelta válida. El visitante no.

**Why this priority**: ADR 0002: el juego no depende del modelo de inscripción.

**Independent Test**: Guardar una vuelta con un piloto sin evento; aparece en el ranking. Completar vueltas como visitante; no aparece.

**Acceptance Scenarios**:

1. **Given** un piloto sin inscripción, **When** se acepta su vuelta, **Then** entra al ranking de la pista.
2. **Given** un visitante con mejores tiempos en su tanda, **When** se consulta el ranking, **Then** no hay fila para él.
3. **Given** un inscripto y un no inscripto, **When** se ordena, **Then** solo importa el tiempo corregido, no la inscripción.

---

### User Story 3 - Mejor personal por tiempo corregido, también si no es limpia (Priority: P1)

La mejor vuelta personal es la de menor **tiempo corregido**, no el menor tiempo de vuelta ni “la mejor limpia”. Una no limpia puede ser la mejor personal y puede estar en el top 10. Las no limpias se marcan.

**Why this priority**: ADR 0006: no hay ranking solo de limpias, ni limpias siempre por encima.

**Independent Test**: Un piloto con una limpia de 70 s y una no limpia de 65 s + 1 salida (67 s corregidos): su mejor personal es 67 s, marcada no limpia.

**Acceptance Scenarios**:

1. **Given** un piloto con varias vueltas vigentes, **When** se calcula su mejor personal, **Then** es la de menor tiempo corregido, limpia o no.
2. **Given** una mejor personal no limpia, **When** se muestra en el ranking, **Then** se ve que no es limpia (marca visible).
3. **Given** una limpia más lenta en tiempo corregido que una no limpia, **When** se ordena, **Then** la no limpia queda por encima.

---

### User Story 4 - Solo la versión vigente (Priority: P1)

Al cambiar la versión de trazado, el ranking se arma de nuevo con vueltas de esa versión. Las anteriores no se muestran ahí.

**Why this priority**: ADR 0004.

**Independent Test**: Tener un ranking; cambiar la versión; el ranking queda vacío o solo con nuevas vueltas de esa versión; el historial viejo sigue existiendo.

**Acceptance Scenarios**:

1. **Given** vueltas de una versión anterior, **When** hay una versión vigente nueva, **Then** el ranking de la pista no las incluye.
2. **Given** un piloto que era primero en la versión vieja y aún no corrió la nueva, **When** se mira el ranking vigente, **Then** no aparece.

### Edge Cases

- Empate de tiempo corregido: se desempata por el que se logró antes (timestamp de la vuelta). Si aún empatan, por identidad estable del piloto.
- Ranking vacío (nadie corrió esta versión): se muestra vacío, no un error.
- Más de diez pilotos: el ranking lista más de diez; “destacada” (top 10) es de spec 006.
- Piloto que borra la cuenta en el sitio: fuera de v1; las vueltas quedan hasta que haya una política.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: MUST existir un ranking por pista, no por evento.
- **FR-002**: El ranking MUST incluir solo la versión de trazado vigente.
- **FR-003**: Cada piloto MUST aparecer como máximo una vez, con su mejor vuelta personal (mínimo tiempo corregido) en esa pista y versión.
- **FR-004**: El orden MUST ser por tiempo corregido ascendente.
- **FR-005**: Cualquier piloto con al menos una vuelta aceptada MUST poder aparecer, con o sin evento.
- **FR-006**: Un visitante MUST NOT tener fila.
- **FR-007**: El ranking MUST marcar las filas cuya mejor personal no es limpia.
- **FR-008**: Las vueltas MUST conservar el evento cuando lo hay, aunque v1 no muestre un ranking por evento.
- **FR-009**: Visitantes y pilotos MUST poder consultar el ranking de la pista que están corriendo.

### Key Entities

- **Ranking**: Clasificación de una pista en su versión vigente.
- **Mejor vuelta personal**: La vuelta de menor tiempo corregido de un piloto en esa pista y versión.
- **Vuelta destacada**: Mejor personal que está en el top 10 del ranking (se usa en spec 006).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con N pilotos que tienen vueltas vigentes, el ranking tiene exactamente N filas.
- **SC-002**: Reordenar a mano por tiempo de vuelta (sin penalizaciones) produce un orden distinto cuando hay no limpias; el ranking publicado sigue el tiempo corregido en el 100 % de esos casos.
- **SC-003**: Un piloto sin inscripción aparece si tiene vuelta aceptada; un visitante, nunca.
- **SC-004**: Tras un cambio de versión, el ranking vigente no muestra ninguna vuelta de la versión anterior.

## Assumptions

- El ranking se muestra en el juego (y puede mostrarse también en la página padre); v1 exige al menos la vista en el juego.
- No hay ligas, categorías ni separación por cilindrada en v1.
- Nombres públicos del ranking salen de la identidad del sitio (spec 003).
- Top 10 para fantasmas públicos se define aquí como las diez primeras filas; el comportamiento del fantasma es spec 006.

## Related

- ADR 0001 — Un ranking por pista
- ADR 0002 — Abierto a pilotos logueados
- ADR 0004 — Solo versión vigente
- ADR 0006 — Orden por tiempo corregido
- Specs: 004 (fuente de vueltas), 006 (destacadas)
- Glosario: Ranking, Mejor vuelta personal, Vuelta destacada, Tiempo corregido, Evento, Pista
