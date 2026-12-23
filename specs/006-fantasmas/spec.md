# Feature Specification: Fantasmas

**Feature Branch**: `006-fantasmas`

**Created**: 2026-12-23

**Status**: Draft

**GitHub**: [#9](https://github.com/mrivas-dev/track-companion/issues/9)

**Input**: Reproducir otra vuelta superpuesta a la tanda en curso: las diez **vueltas destacadas** de la pista y la **mejor vuelta propia** (mejor personal del piloto, o mejor de la tanda del visitante).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Correr contra una destacada (Priority: P1)

El piloto o el visitante puede superponer el **fantasma** de una **vuelta destacada**: la mejor personal de un piloto del top 10 del ranking vigente. Hay como máximo diez, una por piloto. Puede ser no limpia, con marca visible.

**Why this priority**: Es la forma de aprender de los más rápidos de esa pista.

**Independent Test**: Con un ranking de al menos una fila, elegir esa destacada y ver una reproducción superpuesta durante la tanda.

**Acceptance Scenarios**:

1. **Given** un ranking con k ≤ 10 pilotos, **When** se listan fantasmas públicos, **Then** hay k destacadas, una por piloto, iguales a su mejor personal.
2. **Given** un ranking con más de 10, **When** se listan destacadas, **Then** hay exactamente 10, las del top 10.
3. **Given** una destacada no limpia, **When** se reproduce, **Then** se ve que no es limpia.
4. **Given** una destacada elegida, **When** el piloto corre, **Then** el fantasma recorre esa vuelta superpuesto al trazado, en el tiempo original (sin re-aplicar penalización a la animación: el recorrido es el que se hizo).

---

### User Story 2 - Mejor vuelta propia del piloto (Priority: P1)

El piloto puede superponer su **mejor vuelta personal** vigente, aunque no esté en el top 10. Solo la ve él.

**Why this priority**: Practicar contra uno mismo es el loop de mejora cuando todavía no se es destacada.

**Independent Test**: Bajar el mejor personal, empezar otra tanda, y correr contra el fantasma de esa mejor.

**Acceptance Scenarios**:

1. **Given** un piloto con mejor personal vigente, **When** elige su fantasma propio, **Then** se reproduce esa vuelta y no se ofrece como pública a otros.
2. **Given** un piloto que mejora su mejor personal, **When** arranca la siguiente tanda, **Then** el fantasma propio disponible es el nuevo mejor.
3. **Given** un piloto sin vueltas vigentes, **When** mira fantasmas propios, **Then** no hay mejor personal (sí puede haber destacadas ajenas).

---

### User Story 3 - Mejor de la tanda del visitante (Priority: P2)

El visitante no tiene mejor personal persistida. Puede correr contra la mejor vuelta **de su tanda actual** (menor tiempo corregido de esa tanda). Al reiniciar o recargar, se pierde.

**Why this priority**: Da el mismo loop de mejora en práctica, sin persistir (glosario: Fantasma).

**Independent Test**: Visitante hace una vuelta de 80 s y otra de 75 s; en la tercera puede ver el fantasma de 75 s. Reinicia: no hay fantasma propio.

**Acceptance Scenarios**:

1. **Given** un visitante con al menos una vuelta cerrada en la tanda, **When** sigue corriendo, **Then** puede superponer la de menor tiempo corregido de esa tanda.
2. **Given** un visitante que reinicia la tanda o recarga, **When** vuelve a salir, **Then** no hay fantasma propio hasta que cierre otra vuelta.
3. **Given** un visitante, **When** mira destacadas, **Then** puede usar las públicas igual que un piloto.

---

### User Story 4 - Elegir y no saturar (Priority: P2)

Se puede elegir un fantasma destacado **o** el propio (no es obligatorio apilar los diez a la vez). Quitar el fantasma vuelve a la tanda sin reproducción.

**Why this priority**: Diez fantasmas a la vez no enseñan.

**Independent Test**: Activar una destacada, cambiar a la propia, desactivar: la tanda sigue.

**Acceptance Scenarios**:

1. **Given** varias destacadas y un propio, **When** el piloto elige, **Then** como máximo se reproduce un destacado y, si quiere, el propio a la vez — no el resto del top 10.
2. **Given** un fantasma activo, **When** lo desactiva, **Then** la tanda continúa sin esa superposición.

### Edge Cases

- Destacada de una versión que deja de ser vigente: deja de ofrecerse; el fantasma en una tanda ya empezada puede terminar esa tanda y no se ofrece en la siguiente.
- Mejor propia no limpia: se reproduce igual, con marca.
- Telemetría faltante en una destacada: no se ofrece como fantasma.
- Visitante vs destacada: permitido (las destacadas son públicas).
- Empate en el puesto 10: aplica el mismo desempate que el ranking (spec 005).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Una vuelta destacada MUST ser la mejor personal de un piloto en el top 10 del ranking vigente de esa pista.
- **FR-002**: MUST haber como máximo diez destacadas por pista, una por piloto.
- **FR-003**: Una destacada MAY ser no limpia y MUST llevar marca visible en selector y reproducción.
- **FR-004**: El fantasma MUST reproducir el recorrido real de la vuelta (telemetría), superpuesto a la tanda en curso.
- **FR-005**: El piloto MUST poder usar su mejor vuelta personal como fantasma, visible solo para él.
- **FR-006**: El visitante MUST poder usar como fantasma propio la mejor vuelta de su tanda (menor tiempo corregido), solo en esa tanda.
- **FR-007**: Destacadas y propio MUST poder desactivarse sin terminar la tanda.
- **FR-008**: MUST NOT ser obligatorio mostrar las diez destacadas a la vez; el selector elige cuál destacada, y por separado el propio.
- **FR-009**: Solo se ofrecen fantasmas de la versión de trazado vigente (salvo terminar una tanda ya empezada).
- **FR-010**: Una vuelta sin telemetría MUST NOT ofrecerse como fantasma.

### Key Entities

- **Fantasma**: Reproducción superpuesta de una vuelta.
- **Vuelta destacada**: Mejor personal en el top 10; fantasma público.
- **Mejor vuelta propia**: Mejor personal del piloto, o mejor de la tanda del visitante; fantasma privado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En una pista con 12 pilotos en el ranking, el selector de destacadas muestra 10, coincidentes con el top 10.
- **SC-002**: Un piloto fuera del top 10 puede correr contra su mejor personal; otro piloto no ve ese fantasma en el selector público.
- **SC-003**: Un visitante ve el fantasma de su mejor vuelta de la tanda después de la segunda vuelta, y lo pierde al reiniciar.
- **SC-004**: Un fantasma no limpia se distingue de uno limpio antes de activarlo.

## Assumptions

- La reproducción es visual (moto o línea de rastro); el detalle de estilo es del plan.
- No hay fantasmas de sector sueltos ni de vueltas que no sean la mejor personal / mejor de tanda.
- No hay compartir fantasma por enlace en v1.
- El “propio + una destacada” a la vez es el máximo útil de v1; no se apilan más.

## Related

- ADR 0004 — Solo versión vigente
- ADR 0006 — No limpias pueden ser destacadas y fantasmas
- Specs: 002 (tanda), 004 (telemetría), 005 (top 10)
- Glosario: Fantasma, Vuelta destacada, Mejor vuelta personal, Tanda, Visitante
