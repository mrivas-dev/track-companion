import { describe, expect, it } from "vitest";
import { avanzarMoto, estadoMotoEn, radioMinimoPorAgarre } from "../../src/fisica/moto.js";
import type { ParametrosFisica } from "../../src/fisica/parametros.js";

const params: ParametrosFisica = {
  vel_max_kmh: 140,
  aceleracion_ms2: 6,
  frenado_ms2: 12,
  desaceleracion_rodar_ms2: 1,
  aceleracion_lateral_max_ms2: 12,
  giro_max_grados_s: 90,
  penalizacion_fuera_pista: 0.5,
  margen_salida_m: 1,
  penalizacion_salida_s: 2,
  rampa_giro_s: 0.3,
  fin_salida_s: 0.5,
  posicion_salida_antes_meta_m: 150,
};

describe("agarre lateral (ADR 0007)", () => {
  it("no frena al radio del trazado: a alta velocidad el giro pedido se limita por v²/a_lat", () => {
    const v = 30;
    const estado = { ...estadoMotoEn([0, 0], 0), velocidad_ms: v, giroPedido: 1 };
    const despues = avanzarMoto(estado, { gas: 0, freno: 0, giro: 1 }, 0.1, params, true);
    expect(despues.velocidad_ms).toBeGreaterThan(v - 0.2);
    const radioMin = radioMinimoPorAgarre(v, params.aceleracion_lateral_max_ms2);
    expect(radioMin).toBeCloseTo(75, 0);
  });

  it("a baja velocidad puede seguir el giro pedido en pista", () => {
    const estado = { ...estadoMotoEn([0, 0], 0), velocidad_ms: 5, giroPedido: 0.5 };
    const despues = avanzarMoto(estado, { gas: 0, freno: 0, giro: 0.5 }, 0.1, params, true);
    expect(Math.abs(despues.rumbo - estado.rumbo)).toBeGreaterThan(0);
  });
});