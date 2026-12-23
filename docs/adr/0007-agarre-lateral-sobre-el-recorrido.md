# La velocidad en curva la limita el agarre lateral sobre el recorrido real de la moto

El PRD original limitaba la velocidad según el radio local de la pista: la moto frenaba sola en las curvas y nunca se abría por exceso de velocidad. Decidimos que el límite sea un agarre lateral máximo (`aceleracion_lateral_max_ms2`, ~1,2 g) aplicado al recorrido real: a velocidad v, la moto no puede girar más cerrado que un radio v²/a_lat. Si entra muy rápido, se abre y se sale de pista, con su penalización. Es lo que le da sentido a los puntos de frenado y a la línea óptima, que son el objetivo de aprendizaje del juego.

## Considered Options

- Tope de velocidad por el radio del trazado: descartado, porque hace irrelevantes la frenada y la línea.
- Una mezcla de tope y agarre: descartada por complejidad, sin un beneficio claro.
