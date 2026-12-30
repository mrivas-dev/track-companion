# Track Companion

Juego web 3D de track days de motociclismo, embebido en la página de inscripción. Ver [`GLOSSARY.md`](GLOSSARY.md), los [ADR](docs/adr/) y las [specs](specs/README.md).

## Estado

En construcción. Implementado hasta ahora:

- **Geometría de la pista** (`src/geometria/`): corrección del **trazo** al **trazado**, meta y tres **sectores** en metros, y **versión de trazado** calculada. Módulo TypeScript puro, determinista y compartido entre juego y servidor ([ADR 0003](docs/adr/0003-trazado-corregido-al-cargar.md), [ADR 0005](docs/adr/0005-version-de-trazado-calculada.md)).
- **Plano de la pista** (`/`): vista cenital que dibuja el trazado, la meta, los sectores y la línea óptima, y muestra la versión de trazado vigente.
- **Jugar una tanda** (`/jugar.html`, spec 002): loop jugable en vista cenital — vuelta de salida, cronómetro meta a meta, sectores, salidas de pista (+2 s), HUD y reinicio. Modo **visitante** sin sesión.
- **Guardar vueltas** (`npm run dev:stack` → `/vueltas.html`): API mínima en Node (`POST /api/laps`) que valida telemetría a 20 Hz, recalcula salidas con el módulo de geometría (`max(servidor, cliente)`), y persiste vueltas de pilotos (no visitantes). Spec [`004-guardar-y-validar-vueltas`](specs/004-guardar-y-validar-vueltas/spec.md).

## Comandos

```bash
npm install
npm run dev        # plano de la pista en http://localhost:5173
npm run dev:stack  # API (3001) + Vite con proxy /api
npm run servidor   # solo API de vueltas en :3001
npm test           # tests del módulo de geometría (Vitest)
npm run typecheck  # tsc --noEmit
npm run e2e        # Playwright (plano, jugar, vueltas)
```

## Datos de la pista

`data/pista-1.json` sigue el formato del PRD (sección 8.2). Guarda el **trazo** crudo: el trazado se corrige al cargar.

Datos **asumidos**, pendientes de confirmación:

- `ancho_m: 12` — ancho de pista supuesto (el trazo admite hasta ~20 m).
- `meta_m: 100` — meta a mitad de la recta principal; falta confirmar la ubicación real.
- `nombre` — "Kartódromo (nombre a confirmar)": falta el nombre oficial.
- `longitud_m: 1110` — dato de referencia del trazo marcado; la longitud que cuenta es la que calcula el módulo de geometría.
