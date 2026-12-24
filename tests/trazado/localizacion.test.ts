import { describe, expect, it } from "vitest";
import { cruzoMetaAdelante } from "../../src/trazado/localizacion.js";

describe("cruce de meta", () => {
  const longitud = 1000;
  const meta = 100;

  it("detecta cruce en sentido de marcha", () => {
    expect(cruzoMetaAdelante(95, 105, meta, longitud)).toBe(true);
  });

  it("no cierra vuelta al retroceder sobre la meta", () => {
    expect(cruzoMetaAdelante(105, 95, meta, longitud)).toBe(false);
  });
});