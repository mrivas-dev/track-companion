# Track Companion

Juego web 3D, embebido en la página de inscripción a track days de motociclismo, para recorrer la pista de un evento, practicar vueltas y competir por tiempo.

## Personas

**Piloto**:
Usuario logueado en el sitio que juega. Sus vueltas se guardan y compite en el ranking, tenga o no inscripción a un evento.
_Avoid_: Jugador, usuario (cuando se habla de quien compite)

**Inscripto**:
Piloto que además tiene una inscripción a un evento. La inscripción es un dato opcional de la vuelta, no un requisito para competir.
_Avoid_: Usar "inscripto" para cualquier persona que juega

**Visitante**:
Quien juega sin sesión. Juega en modo práctica: no guarda vueltas ni entra al ranking.
_Avoid_: Invitado, anónimo

## Pista y eventos

**Pista**:
Un circuito físico (por ejemplo, el kartódromo) con su trazado. Es la unidad de competencia.
_Avoid_: Circuito, track

**Trazo**:
Los puntos de la línea central de una pista tal como se marcaron a mano. Es el dato de origen, no la geometría que se juega.
En el JSON del archivo (PRD, sección 8.2) el campo se llama `centerline` por compatibilidad con ese formato; en código y documentación del dominio es **trazo**.
_Avoid_: Centerline (como nombre de dominio; el campo JSON es la excepción documentada), trazado (para los puntos crudos)

**Trazado**:
La geometría jugable de una pista: la línea central ya corregida a partir del trazo, más el ancho. Es sobre lo que se corre y se cronometra.
_Avoid_: Trazo (para la geometría corregida), layout

**Versión de trazado**:
Identifica un trazado concreto de una pista. Solo son comparables las vueltas hechas sobre la misma versión de trazado.
_Avoid_: Revisión, versión de pista

**Sentido de marcha**:
La dirección en que se recorre la pista. Es el orden de los puntos del trazo.
_Avoid_: Dirección, sentido de giro

**Línea óptima**:
La línea de referencia que se muestra sobre el trazado para enseñar por dónde ir.
_Avoid_: Trazado óptimo, racing line

**Evento**:
Un track day: una fecha concreta en una pista, a la que los pilotos se inscriben.
_Avoid_: Track day (en código y datos), fecha, sesión

## Competencia

**Vuelta**:
Una vuelta completa de un piloto a una pista, cronometrada de meta a meta, con sus tiempos de sector y su telemetría.
_Avoid_: Intento, lap (en textos de producto)

**Tanda**:
Las vueltas seguidas desde que la moto aparece en la posición de salida hasta que el piloto reinicia o deja de jugar.
_Avoid_: Sesión (se confunde con la sesión de login), stint

**Meta**:
La línea del trazado donde termina una vuelta y empieza la siguiente.
_Avoid_: Largada, línea de salida

**Sector**:
Uno de los tres tramos de igual largo en que se divide el trazado, empezando en la meta.
_Avoid_: Parcial, split (para el tramo; "tiempo de sector" es el tiempo en ese tramo)

**Vuelta de salida**:
El recorrido sin cronometrar desde la posición de salida hasta el primer cruce de meta. No es una vuelta.
_Avoid_: Out lap, vuelta de calentamiento

**Salida de pista**:
Cada vez que la moto se va fuera del trazado y vuelve. Una vuelta puede tener varias, y cada una suma una penalización.
_Avoid_: Off-track, despiste

**Vuelta limpia**:
Vuelta sin ninguna salida de pista. Una vuelta con al menos una salida de pista es una **vuelta no limpia**: sigue siendo una vuelta y puede competir, pero su tiempo corregido suma las penalizaciones.
_Avoid_: Vuelta inválida (para una vuelta con salidas de pista; "rechazada" es solo la que no pasa la validación del servidor)

**Tiempo de vuelta**:
Lo que marca el cronómetro de meta a meta, sin penalizaciones.
_Avoid_: Tiempo bruto, tiempo real

**Tiempo corregido**:
El tiempo de vuelta más una penalización fija por cada salida de pista. En una vuelta limpia, es igual al tiempo de vuelta. Es el tiempo con el que se compite.
_Avoid_: Tiempo penalizado, tiempo oficial

**Mejor vuelta personal**:
La vuelta de menor tiempo corregido de un piloto en una pista. Es la que lo representa en el ranking.
_Avoid_: Récord, PB

**Ranking**:
La clasificación de una pista: la mejor vuelta personal de cada piloto sobre la versión de trazado vigente, ordenadas por tiempo corregido. Acumula todos los eventos de esa pista.
_Avoid_: Leaderboard, tabla

**Vuelta destacada**:
La mejor vuelta personal de un piloto que está en el top 10 del ranking. Hay como máximo diez por pista, una por piloto, y puede ser una vuelta no limpia.
_Avoid_: Vuelta top, vuelta pública

**Fantasma**:
La reproducción de una vuelta, superpuesta a la vuelta en curso del piloto. Puede ser una vuelta destacada, o la mejor vuelta propia (la mejor vuelta personal del piloto o, para un visitante, su mejor vuelta de la tanda), que solo ve quien la corrió.
_Avoid_: Ghost, replay
