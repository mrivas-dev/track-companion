# Track Companion

Juego web 3D, embebido en la página de inscripción a track days de motociclismo, para recorrer la pista de un evento, practicar vueltas y competir por tiempo.

## Personas

**Piloto**:
Usuario logueado en el sitio que juega. Sus vueltas se guardan y compite en el ranking, tenga o no inscripción a un evento.
_Avoid_: Jugador, usuario (cuando se habla de quien compite)

**Inscripto**:
Piloto que además tiene una inscripción a un evento. La inscripción es un dato opcional de la vuelta, no un requisito para competir.
_Avoid_: Usar "inscripto" para cualquier persona que juega

## Pista y eventos

**Pista**:
Un circuito físico (por ejemplo, el kartódromo) con su trazado. Es la unidad de competencia.
_Avoid_: Circuito, track

**Evento**:
Un track day: una fecha concreta en una pista, a la que los pilotos se inscriben.
_Avoid_: Track day (en código y datos), fecha, sesión

## Competencia

**Vuelta**:
Una vuelta completa de un piloto a una pista, cronometrada de meta a meta, con sus tiempos de sector y su telemetría.
_Avoid_: Intento, lap (en textos de producto)

**Mejor vuelta personal**:
La vuelta más rápida de un piloto en una pista.
_Avoid_: Récord, PB

**Ranking**:
La clasificación de una pista: la mejor vuelta personal de cada piloto, de la más rápida a la más lenta. Acumula todos los eventos de esa pista.
_Avoid_: Leaderboard, tabla

**Vuelta destacada**:
La mejor vuelta personal de un piloto que está en el top 10 del ranking. Hay como máximo diez por pista, una por piloto.
_Avoid_: Vuelta top, vuelta pública

**Fantasma**:
La reproducción de una vuelta destacada, superpuesta a la vuelta en curso del piloto.
_Avoid_: Ghost, replay
