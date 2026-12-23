# Track Companion

Juego web 3D de track days de motociclismo, embebido en la página de inscripción. Ver [`GLOSSARY.md`](GLOSSARY.md), los [ADR](docs/adr/) y las [specs](specs/README.md).

## Estado

En construcción. Implementado hasta ahora:

- **Geometría de la pista** (`src/geometria/`): corrección del **trazo** al **trazado**, meta y tres **sectores** en metros, y **versión de trazado** calculada. Módulo TypeScript puro, determinista y compartido entre juego y servidor ([ADR 0003](docs/adr/0003-trazado-corregido-al-cargar.md), [ADR 0005](docs/adr/0005-version-de-trazado-calculada.md)).
- **Plano de la pista** (`npm run dev`): vista cenital que dibuja el trazado, la meta, los sectores y la línea óptima, y muestra la versión de trazado vigente.

## Comandos

```bash
npm install
npm run dev        # plano de la pista en http://localhost:5173
npm test           # tests del módulo de geometría (Vitest)
npm run typecheck  # tsc --noEmit
npm run e2e        # Playwright sobre el plano de la pista
```

## Datos de la pista

`data/pista-1.json` sigue el formato del PRD (sección 8.2). Guarda el **trazo** crudo: el trazado se corrige al cargar.

Datos **asumidos**, pendientes de confirmación:

- `ancho_m: 12` — ancho de pista supuesto (el trazo admite hasta ~20 m).
- `meta_m: 100` — meta a mitad de la recta principal; falta confirmar la ubicación real.
- `nombre` — "Kartódromo (nombre a confirmar)": falta el nombre oficial.
- `longitud_m: 1110` — dato de referencia del trazo marcado; la longitud que cuenta es la que calcula el módulo de geometría.
