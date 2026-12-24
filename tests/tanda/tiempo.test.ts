import { describe, expect, it } from "vitest";
import { PENALIZACION_SALIDA_S, esLimpia, tiempoCorregidoS } from "../../src/tanda/tiempo.js";

describe("tiempo corregido", () => {
  it("dos salidas suman exactamente 4,0 s al tiempo de vuelta", () => {
    const vuelta = 83.25;
    expect(tiempoCorregidoS(vuelta, 2)).toBe(83.25 + 4);
    expect(tiempoCorregidoS(vuelta, 2) - vuelta).toBe(2 * PENALIZACION_SALIDA_S);
  });

  it("vuelta limpia sin salidas", () => {
    expect(esLimpia(0)).toBe(true);
    expect(tiempoCorregidoS(60, 0)).toBe(60);
  });

  it("honra penalizacion_salida_s del config", () => {
    expect(tiempoCorregidoS(10, 2, 2.5)).toBe(15);
  });

  it("vuelta no limpia con una o más salidas", () => {
    expect(esLimpia(1)).toBe(false);
    expect(tiempoCorregidoS(60, 1)).toBe(62);
  });
});