# El trazado se corrige al cargar, en el navegador

El trazo marcado a mano tiene curvas más cerradas que el medio ancho de la pista, así que el borde interno se pliega. Decidimos que el archivo de pista guarde el trazo crudo y que el juego lo corrija al cargar (suavizado y radio mínimo) antes de armar la malla. La alternativa era un script offline que versionara el trazado ya corregido. Elegimos así para poder ajustar la corrección sin regenerar archivos.

## Consequences

El trazado depende del archivo y también del código de corrección. Cambiar ese código cambia la geometría aunque el archivo no cambie. Cualquier otro consumidor del trazado (por ejemplo, el servidor al validar vueltas) tiene que usar exactamente el mismo algoritmo. Por eso la corrección vive en un único módulo TypeScript puro y determinista, sin dependencias del motor 3D, que importan el juego y el servidor, con tests que fijan que el mismo trazo produce el mismo trazado. Cómo se versiona el resultado está en ADR 0005.

Como los puntos del trazo no sobreviven a la corrección (se suavizan y se remuestrean), las posiciones sobre la pista, como la meta y los cortes de sector, se expresan en metros a lo largo del trazado y no como índices de punto del trazo.
