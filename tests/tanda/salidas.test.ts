import { describe, expect, it } from "vitest";
import { avanzarSalidas, estadoSalidasInicial } from "../../src/tanda/salidas.js";

describe("salidas de pista", () => {
  it("cuenta un episodio al salir y no acumula extra mientras sigue fuera", () => {
    let e = estadoSalidasInicial();
    e = avanzarSalidas(e, false, 0.1, 0.5);
    expect(e.salidasEnVuelta).toBe(1);
    e = avanzarSalidas(e, false, 0.5, 0.5);
    expect(e.salidasEnVuelta).toBe(1);
  });

  it("otra salida tras volver dentro", () => {
    let e = estadoSalidasInicial();
    e = avanzarSalidas(e, false, 0.1, 0.5);
    for (let i = 0; i < 6; i += 1) {
      e = avanzarSalidas(e, true, 0.1, 0.5);
    }
    expect(e.fuera).toBe(false);
    e = avanzarSalidas(e, false, 0.1, 0.5);
    expect(e.salidasEnVuelta).toBe(2);
  });
});