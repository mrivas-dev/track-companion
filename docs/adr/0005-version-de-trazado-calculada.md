# La versión de trazado se calcula; no se escribe a mano

Como el trazado sale del trazo y también del algoritmo de corrección (ADR 0003), un número de versión manual en el archivo dejaría pasar los cambios de algoritmo, y el ranking mezclaría geometrías distintas (ADR 0004). La versión de trazado es un hash del trazo, el ancho y la versión del algoritmo de corrección, calculado por el módulo compartido. El juego la manda con cada vuelta, y el servidor solo acepta vueltas de la versión vigente. Lo que descartamos fue el número manual, porque depende de que alguien se acuerde de subirlo.
