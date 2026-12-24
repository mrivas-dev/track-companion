import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { construirTrazado } from "../../src/geometria/index.js";
import { avanzarCronometro, estadoCronometroInicial } from "../../src/tanda/cronometro.js";

const datos = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../data/pista-1.json"), "utf8"),
);
const trazado = construirTrazado(datos);

describe("cronómetro de tanda", () => {
  it("el primer cruce de meta no cierra vuelta; el segundo sí con tres sectores", () => {
    const meta = trazado.meta.s_m;
    let estado = estadoCronometroInicial(0);

    const paso1 = avanzarCronometro(estado, trazado, meta - 5, meta + 1, 1000, [0, 0], 2);
    expect(paso1.terminoVueltaSalida).toBe(true);
    expect(paso1.vueltaCerrada).toBeNull();
    expect(paso1.estado.fase).toBe("cronometrando");
    expect(paso1.estado.vueltasCerradas).toHaveLength(0);

    estado = paso1.estado;
    const paso2 = avanzarCronometro(
      estado,
      trazado,
      trazado.longitud_m - 5,
      meta + 2,
      90000,
      [1, 1],
      2,
    );
    expect(paso2.vueltaCerrada).not.toBeNull();
    expect(paso2.vueltaCerrada?.tiempoVuelta_ms).toBe(89000);
    expect(paso2.vueltaCerrada?.sectores_ms).toHaveLength(3);
    expect(paso2.estado.vueltasCerradas).toHaveLength(1);
  });
});