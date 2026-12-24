import { describe, expect, it } from "vitest";
import { avanzarSalidas, estadoSalidasInicial } from "../../src/tanda/salidas.js";

describe("contador de salidas por vuelta", () => {
  it("vuelve a cero al reiniciar el episodio entre vueltas", () => {
    let s = estadoSalidasInicial();
    s = avanzarSalidas(s, false, 0.1, 0.5);
    expect(s.salidasEnVuelta).toBe(1);
    expect(estadoSalidasInicial().salidasEnVuelta).toBe(0);
  });
});