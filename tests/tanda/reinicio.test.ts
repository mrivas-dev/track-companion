import { describe, expect, it } from "vitest";
import { estadoCronometroInicial, reiniciarTanda } from "../../src/tanda/cronometro.js";
import type { VueltaCerrada } from "../../src/tanda/modelo.js";

const vueltaStub: VueltaCerrada = {
  tiempoVuelta_ms: 60_000,
  sectores_ms: [20_000, 20_000, 20_000],
  salidas: 0,
  es_limpia: true,
  tiempoCorregido_ms: 60_000,
  telemetria: [],
};

describe("reiniciarTanda", () => {
  it("conserva las vueltas ya cerradas", () => {
    const estado = { ...estadoCronometroInicial(0), vueltasCerradas: [vueltaStub] };
    const reiniciado = reiniciarTanda(estado, 5000);
    expect(reiniciado.fase).toBe("vuelta-salida");
    expect(reiniciado.vueltasCerradas).toHaveLength(1);
    expect(reiniciado.vueltasCerradas[0]?.tiempoVuelta_ms).toBe(60_000);
  });
});