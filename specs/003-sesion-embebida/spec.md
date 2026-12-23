# Feature Specification: Sesión embebida

**Feature Branch**: `003-sesion-embebida`

**Created**: 2026-12-23

**Status**: Draft

**GitHub**: [#6](https://github.com/mrivas-dev/track-companion/issues/6)

**Input**: El juego vive en la página de inscripción de un evento, sin login propio. La sesión llega desde la página padre. Visitante, piloto e inscripto se distinguen como en el glosario.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Jugar embebido en la inscripción (Priority: P1)

Quien abre la página de inscripción de un evento ve el juego en esa página (iframe). No navega a un sitio aparte para practicar la pista del evento.

**Why this priority**: Es el canal de distribución del PRD.

**Independent Test**: Abrir la página de un evento y jugar una tanda sin salir de esa página.

**Acceptance Scenarios**:

1. **Given** la página de inscripción de un evento con pista conocida, **When** carga, **Then** el juego de esa pista está embebido y se puede jugar.
2. **Given** el juego embebido, **When** el visitante o el piloto corre, **Then** la pista corresponde al evento de esa página.

---

### User Story 2 - Visitante sin sesión (Priority: P1)

Quien no está logueado en el sitio juega como **visitante**: tanda completa, sin guardar vueltas ni aparecer en el ranking. No ve un login del juego; si quiere competir, se loguea en el sitio.

**Why this priority**: El PRD pide práctica sin fricción, y no mezclar el login del sitio con el del juego (ADR 0009, 0002).

**Independent Test**: Abrir la página en una sesión privada, completar una vuelta, recargar: no hay rastro de esa vuelta en ranking ni en el servidor.

**Acceptance Scenarios**:

1. **Given** ninguna sesión, **When** una persona completa vueltas, **Then** juega en modo práctica y no se persiste ninguna vuelta.
2. **Given** un visitante, **When** mira el ranking de la pista, **Then** lo puede ver, pero no aparece él.
3. **Given** un visitante, **When** el juego necesita identidad, **Then** no pide usuario ni contraseña propios.

---

### User Story 3 - Piloto logueado, inscripción opcional (Priority: P1)

Si la página padre envía un token de sesión válido, el jugador es un **piloto**. Sus vueltas se pueden guardar (spec 004) y entra al ranking, tenga o no **inscripción** a ese evento. Si además está inscripto, la vuelta puede llevar el evento.

**Why this priority**: El ranking no depende del modelo de inscripción (ADR 0002).

**Independent Test**: Loguearse en el sitio sin inscripción, jugar, y ver que el juego trata al usuario como piloto. Repetir con inscripción y ver que el evento queda asociado.

**Acceptance Scenarios**:

1. **Given** un token de sesión válido de un usuario del sitio, **When** el iframe lo recibe, **Then** esa persona es un piloto para el resto del juego.
2. **Given** un piloto sin inscripción al evento de la página, **When** corre, **Then** igual es piloto (puede guardar y competir); no se le exige inscribirse para jugar.
3. **Given** un piloto inscripto a ese evento, **When** cierra una vuelta, **Then** esa vuelta puede llevar el evento como dato opcional.

---

### User Story 4 - Token de corta duración, solo en memoria (Priority: P1)

La página padre manda al iframe, por mensaje, un token de corta duración. El iframe solo acepta mensajes de orígenes permitidos, no guarda el token en disco ni en la URL, y pide uno nuevo cuando vence.

**Why this priority**: El backend del juego puede no compartir dominio con el login del sitio (ADR 0009).

**Independent Test**: Inspeccionar que el token no está en la URL ni en almacenamiento persistente, y que un mensaje de un origen no permitido se ignora.

**Acceptance Scenarios**:

1. **Given** un mensaje con token desde un origen permitido, **When** el iframe lo recibe, **Then** autentica al piloto en memoria.
2. **Given** un mensaje desde un origen no permitido, **When** llega, **Then** se ignora.
3. **Given** un token vencido, **When** el juego necesita sesión, **Then** pide uno nuevo a la página padre y no reutiliza el vencido.
4. **Given** un token recibido, **When** se mira la URL del iframe y el almacenamiento persistente, **Then** el token no está ahí.

### Edge Cases

- La página padre no implementa el protocolo: el juego funciona igual, como visitante.
- El token se pierde al recargar el iframe (solo memoria): se vuelve a pedir a la padre; si no hay, visitante.
- El usuario cierra sesión en el sitio: la padre deja de enviar tokens; el juego pasa a visitante en el próximo vencimiento o recarga.
- El usuario se loguea a mitad de una tanda de visitante: las vueltas ya hechas de esa tanda no se reescriben como de piloto; las siguientes sí pueden guardarse.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El juego MUST ejecutarse embebido en la página de inscripción del evento, sin un login propio.
- **FR-002**: Sin token válido, el jugador MUST ser un visitante: práctica sin persistencia ni ranking propio.
- **FR-003**: Con token válido, el jugador MUST ser un piloto, con o sin inscripción al evento.
- **FR-004**: La inscripción MUST ser un dato opcional asociado a la vuelta / al contexto, nunca un requisito para jugar o competir.
- **FR-005**: El iframe MUST aceptar mensajes de sesión solo de orígenes de una lista permitida.
- **FR-006**: El token MUST vivir solo en memoria: MUST NOT ir en la URL ni en almacenamiento persistente del navegador.
- **FR-007**: El iframe MUST poder pedir un token nuevo a la página padre cuando el actual vence o falta.
- **FR-008**: La página de inscripción MUST ser responsable de su lado del protocolo (emitir y renovar el token). Sin eso, el juego degrada a visitante.
- **FR-009**: El juego MUST conocer qué pista (y, si hay, qué evento) corresponde a la página que lo embebe.

### Key Entities

- **Visitante**: Juega sin sesión; no persiste.
- **Piloto**: Usuario logueado del sitio; puede persistir y competir.
- **Inscripto**: Piloto con inscripción a un evento; el evento es opcional en la vuelta.
- **Evento**: Track day (fecha + pista); dueño de la página que embebe el juego.
- **Token de sesión**: Credencial de corta duración emitida por el sitio, consumida en memoria por el iframe.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un visitante completa una tanda en la página de inscripción sin ver un formulario de login del juego.
- **SC-002**: Un usuario ya logueado en el sitio es reconocido como piloto sin un segundo login, cuando la padre envía el token.
- **SC-003**: Un token no aparece en la URL del iframe ni sobrevive a un cierre total de pestaña en almacenamiento persistente.
- **SC-004**: Un mensaje de origen no permitido nunca cambia el estado de sesión (0 de N intentos).

## Assumptions

- El sitio de inscripción existe y puede embeber el iframe y, en un segundo paso, implementar el protocolo de token. V1 del juego se puede desarrollar y probar con una página padre de prueba.
- Si más adelante la API de vueltas comparte dominio con el login, se puede pasar a cookie HttpOnly (alternativa registrada en ADR 0009) sin cambiar las historias de visitante / piloto.
- Identidad del piloto (id, nombre para el ranking) la provee el sitio a través de la sesión; este juego no tiene registro de usuarios.
- Un evento apunta a una pista; una pista puede tener muchos eventos.

## Related

- ADR 0002 — Ranking abierto a pilotos logueados
- ADR 0009 — Sesión por postMessage
- Specs: 002 (jugar), 004 (guardar), 005 (ranking)
- Glosario: Visitante, Piloto, Inscripto, Evento, Pista
