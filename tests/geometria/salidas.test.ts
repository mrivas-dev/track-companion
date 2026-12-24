import { describe, expect, it } from "vitest";
import { construirTrazado, contarSalidasDesdeTelemetria, estaFueraDelTrazado } from "../../src/geometria/index.js";
import type { ArchivoPista } from "../../src/geometria/index.js";
import { telemetriaConExcursionFuera, telemetriaLimpiaSobreEje, puntoEnEje } from "../helpers/telemetria.js";

const archivoCuadrado: ArchivoPista = {
  id: "test-cuad",
  nombre: "Cuadrado",
  longitud_m: 400,
  ancho_m: 10,
  centerline: [
    [0, 0],
    [25, 0],
    [50, 0],
    [75, 0],
    [100, 0],
    [100, 50],
    [100, 100],
    [50, 100],
    [0, 100],
    [0, 50],
  ],
  meta_m: 0,
};

describe("contarSalidasDesdeTelemetria", () => {
  const trazado = construirTrazado(archivoCuadrado);

  it("no cuenta salida si la telemetría sigue el eje", () => {
    const tiempo_ms = 8_000;
    const filas = telemetriaLimpiaSobreEje(trazado, tiempo_ms);
    const muestras = filas.map(([t_ms, x, z]) => ({ t_ms, x, z }));
    expect(contarSalidasDesdeTelemetria(trazado, muestras)).toBe(0);
  });

  it("cuenta al menos una salida cuando hay un tramo fuera del trazado", () => {
    const tiempo_ms = 10_000;
    const filas = telemetriaConExcursionFuera(trazado, tiempo_ms);
    const muestras = filas.map(([t_ms, x, z]) => ({ t_ms, x, z }));
    expect(contarSalidasDesdeTelemetria(trazado, muestras)).toBeGreaterThanOrEqual(1);
  });
});

describe("estaFueraDelTrazado", () => {
  const trazado = construirTrazado(archivoCuadrado);

  it("un punto sobre el eje no está fuera", () => {
    const enEje = puntoEnEje(trazado, trazado.longitud_m * 0.25);
    expect(estaFueraDelTrazado(trazado, enEje, 1)).toBe(false);
  });

  it("un punto lejos del eje está fuera", () => {
    const enEje = puntoEnEje(trazado, trazado.longitud_m * 0.25);
    expect(estaFueraDelTrazado(trazado, [enEje[0] + 30, enEje[1]], 1)).toBe(true);
  });
});