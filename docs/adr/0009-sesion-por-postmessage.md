# La sesión llega al juego por postMessage, con un token de corta duración solo en memoria

El juego corre en un iframe de la página de inscripción, no tiene login propio, y su backend puede no compartir dominio con el login del sitio. La página padre le manda al iframe, por `postMessage`, un token de sesión de corta duración. El iframe acepta mensajes solo de orígenes permitidos, guarda el token solo en memoria (nunca en localStorage ni en la URL) y le pide uno nuevo a la página padre cuando vence.

## Considered Options

- Cookie compartida del sitio (HttpOnly): más simple y más segura, pero solo sirve si la API de vueltas vive en el mismo dominio que el backend de login. Se puede adoptar si eso se confirma.
- Token en la URL del iframe: descartado, porque queda en logs, historial y cabeceras Referer.

## Consequences

La página de inscripción tiene que implementar su lado del protocolo: responder al pedido de token del iframe.
