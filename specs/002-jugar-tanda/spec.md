# Feature Specification: Jugar una tanda

**Feature Branch**: `002-jugar-tanda`

**Created**: 2026-12-23

**Status**: Draft

**GitHub**: [#5](https://github.com/mrivas-dev/track-companion/issues/5)

**Input**: Recorrer la pista en 3D, cronometrar vueltas de meta a meta, penalizar salidas de pista sin anular la vuelta, y poder reiniciar. Un visitante puede jugar esto entero en modo práctica.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Salir y completar vueltas volantes (Priority: P1)

El piloto (o el visitante) aparece en la **posición de salida**. Hasta el primer cruce de **meta** corre una **vuelta de salida**, sin cronómetro de vuelta. Cada cruce siguiente de meta cierra una **vuelta** y abre la siguiente: vueltas volantes, de meta a meta, con tiempos de los tres **sectores**.

**Why this priority**: Es el loop mínimo del juego: practicar vueltas.

**Independent Test**: Arrancar una tanda, cruzar la meta la primera vez (sin tiempo de vuelta) y la segunda (con tiempo de vuelta y tres sectores).

**Acceptance Scenarios**:

1. **Given** una tanda recién empezada, **When** la moto cruza la meta por primera vez, **Then** no se registra una vuelta; termina la vuelta de salida y arranca el cronómetro.
2. **Given** el cronómetro andando, **When** la moto vuelve a cruzar la meta en el sentido de marcha, **Then** se cierra una vuelta con tiempo de vuelta y tres tiempos de sector.
3. **Given** una vuelta en curso, **When** el piloto sigue corriendo, **Then** la tanda continúa con vueltas seguidas hasta que reinicia o deja de jugar.

---

### User Story 2 - El agarre, no un tope de curva, limita la velocidad (Priority: P1)

En las curvas la moto no frena sola porque el trazado sea cerrado. El límite es el **agarre lateral** sobre el recorrido real (~1,2 g): si entra demasiado rápido, se abre y puede salirse de pista.

**Why this priority**: Es lo que hace útiles los puntos de frenado y la línea óptima (ADR 0007).

**Independent Test**: Entrar a una curva lenta a baja velocidad (se sostiene) y a alta velocidad (se abre / se sale).

**Acceptance Scenarios**:

1. **Given** una curva tomada a una velocidad cuyo radio mínimo (v²/a_lat) cabe en el trazado, **When** el piloto gira, **Then** la moto sigue el recorrido pedido.
2. **Given** la misma curva a una velocidad cuyo radio mínimo no cabe, **When** el piloto gira a tope, **Then** la moto se abre hacia el exterior; no hay un techo de velocidad invisible que la frene al radio del trazado.
3. **Given** una salida de pista por exceso de velocidad, **When** ocurre, **Then** cuenta como salida de pista (historia 3), no como anulación mágica de la curva.

---

### User Story 3 - Salir de pista penaliza, no anula (Priority: P1)

Cada vez que la moto se va fuera del trazado y vuelve es una **salida de pista**. La moto frena al salirse. La vuelta sigue, queda **no limpia**, y cada salida suma 2 s al **tiempo corregido**. El HUD muestra el conteo y si la vuelta va limpia.

**Why this priority**: Regla de competencia del PRD (ADR 0006); sin esto el ranking no tiene sentido.

**Independent Test**: Completar una vuelta sin salirse (limpia, tiempo corregido = tiempo de vuelta) y otra con dos salidas (no limpia, +4 s).

**Acceptance Scenarios**:

1. **Given** una vuelta sin ninguna salida de pista, **When** se cruza la meta, **Then** es una vuelta limpia y el tiempo corregido es igual al tiempo de vuelta.
2. **Given** una vuelta con N salidas de pista (N ≥ 1), **When** se cruza la meta, **Then** es una vuelta no limpia y tiempo_corregido = tiempo_de_vuelta + N × 2 s.
3. **Given** la moto fuera del trazado, **When** sigue fuera sin volver, **Then** no se acumulan salidas extra hasta que vuelve y se vuelve a salir.
4. **Given** una salida de pista, **When** ocurre, **Then** la moto reduce velocidad de forma notable (no sigue a fondo por el pasto).

---

### User Story 4 - HUD de tanda y reinicio (Priority: P2)

Durante la tanda el piloto ve tiempo de vuelta en curso, último tiempo de sector, salidas de la vuelta en curso, y si va limpia. Puede reiniciar la tanda: la moto vuelve a la posición de salida y se descarta la vuelta incompleta.

**Why this priority**: Hace usable la práctica; no bloquea cronometrar.

**Independent Test**: Completar dos vueltas, leer los tiempos, reiniciar, y comprobar que se vuelve a la vuelta de salida.

**Acceptance Scenarios**:

1. **Given** una vuelta en curso, **When** el piloto mira el HUD, **Then** ve cronómetro, sector actual o último sector cerrado, conteo de salidas y marca de limpia / no limpia.
2. **Given** una tanda con vueltas ya cerradas, **When** el piloto reinicia, **Then** la moto vuelve a la posición de salida, la vuelta incompleta no se cierra, y las vueltas ya cerradas de esa tanda quedan como tales (guardarlas es 004).
3. **Given** un visitante, **When** juega una tanda, **Then** tiene el mismo loop de juego que un piloto; no se le pide cuenta.

### Edge Cases

- Cruzar la meta en sentido contrario: no cierra vuelta.
- Recortar por dentro y cruzar la meta sin haber recorrido el trazado: la vuelta se cierra igual, pero las salidas de pista (y el servidor en 004) evitan que un atajo gane a una vuelta limpia.
- Salida de pista que empieza en un sector y termina en otro: cuenta una sola salida, en el momento en que se fue.
- Cerrar el juego a mitad de vuelta: esa vuelta no existe; la tanda termina.
- Telemetría: se registra a 20 Hz fijos durante cada vuelta cronometrada, para que el servidor pueda reconstruir salidas.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Una tanda MUST empezar con la moto en la posición de salida y MUST terminar cuando el piloto reinicia o deja de jugar.
- **FR-002**: El tramo hasta el primer cruce de meta MUST ser una vuelta de salida, sin tiempo de vuelta.
- **FR-003**: Cada cruce de meta siguiente, en sentido de marcha, MUST cerrar una vuelta de meta a meta.
- **FR-004**: Cada vuelta MUST registrar tiempo de vuelta, tres tiempos de sector y telemetría a 20 Hz.
- **FR-005**: El límite de curva MUST ser un agarre lateral máximo de aproximadamente 1,2 g aplicado al recorrido real (radio mínimo v²/a_lat), no un tope de velocidad según el radio del trazado.
- **FR-006**: Una salida de pista MUST definirse como irse fuera del trazado y volver; una vuelta puede tener varias.
- **FR-007**: Cada salida de pista MUST frenar la moto y MUST sumar 2 s al tiempo corregido.
- **FR-008**: Una vuelta con cero salidas MUST ser limpia; con una o más, no limpia. Salir de pista MUST NOT anular la vuelta.
- **FR-009**: El HUD MUST mostrar, como mínimo: tiempo de vuelta en curso, estado limpia / no limpia, y número de salidas de la vuelta en curso.
- **FR-010**: El piloto MUST poder reiniciar la tanda y volver a la posición de salida.
- **FR-011**: Un visitante MUST poder completar este loop entero sin sesión.
- **FR-012**: El tiempo corregido MUST calcularse como tiempo_de_vuelta + salidas × 2 s, también en el cliente, para el HUD.

### Key Entities

- **Tanda**: Vueltas seguidas desde la posición de salida hasta reinicio o abandono.
- **Vuelta de salida**: Recorrido inicial sin cronometrar hasta el primer cruce de meta.
- **Vuelta**: Meta a meta, con sectores, telemetría, salidas, es_limpia, tiempo de vuelta y tiempo corregido.
- **Salida de pista**: Un episodio fuera-y-vuelta.
- **Posición de salida**: Punto del trazado donde aparece la moto al empezar o reiniciar una tanda.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un visitante que nunca se logueó puede completar al menos una vuelta cronometrada en su primera tanda, sin mensajes de cuenta.
- **SC-002**: En una curva tomada de más, la moto se abre o se sale; no aparece un frenado automático al radio del trazado.
- **SC-003**: Dos salidas en una vuelta añaden exactamente 4,0 s al tiempo corregido respecto del tiempo de vuelta, visibles en el HUD al cruzar la meta.
- **SC-004**: Reiniciar siempre devuelve a la posición de salida y al estado de vuelta de salida, en menos de un segundo percibido.

## Assumptions

- Hay una sola moto en pista en v1 (no hay otros pilotos en vivo).
- La posición de salida es un punto del trazado anterior a la meta (metros a lo largo); si el archivo no la define, se coloca un tramo corto antes de la meta.
- Controles concretos (teclado, táctil, gamepad) se deciden en el plan; v1 MUST ser jugable con teclado en escritorio.
- El valor 1,2 g es el de diseño; se puede afinar sin cambiar la regla (agarre sobre el recorrido real).
- Visual 3D, cámara y modelo de moto son decisión de plan; este spec exige que se perciba el trazado, la línea óptima (si hay) y si se está dentro o fuera.

## Related

- ADR 0006 — Salir de pista no invalida la vuelta
- ADR 0007 — Agarre lateral sobre el recorrido real
- Specs: 001 (trazado), 003 (sesión), 004 (guardar), 006 (fantasmas)
- Glosario: Tanda, Vuelta, Vuelta de salida, Meta, Sector, Salida de pista, Vuelta limpia, Tiempo de vuelta, Tiempo corregido
