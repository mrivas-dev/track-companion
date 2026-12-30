import { describe, expect, it } from "vitest";
import { construirTrazado } from "../../src/geometria/index.js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  calcularSalidasOficial,
  calcularTiempoCorregido,
  tiempoCorregidoHud,
  validarYConstruirVuelta,
} from "../../src/vuelta/validar.js";
import { PENALIZACION_SALIDA_MS } from "../../src/vuelta/tipos.js";
import { telemetriaConExcursionFuera, telemetriaLimpiaSobreEje } from "../helpers/telemetria.js";

const datosPista = JSON.parse(readFileSync(join(import.meta.dirname, "../../data/pista-1.json"), "utf8"));
const trazado = construirTrazado(datosPista);
const tiempo_ms = 55_000;
const sectores_ms: [number, number, number] = [
  Math.floor(tiempo_ms / 3),
  Math.floor(tiempo_ms / 3),
  tiempo_ms - 2 * Math.floor(tiempo_ms / 3),
];

const ctx = {
  trazado,
  versionVigente: trazado.version,
  tiempoMinimo_ms: 8_000,
};

describe("validarYConstruirVuelta", () => {
  it("acepta una vuelta limpia con telemetría a 20 Hz sobre el eje", () => {
    const resultado = validarYConstruirVuelta(
      {
        id: "lap-1",
        track_id: trazado.pistaId,
        version_trazado: trazado.version,
        tiempo_ms,
        sectores_ms,
        salidas: 0,
        telemetria: telemetriaLimpiaSobreEje(trazado, tiempo_ms),
      },
      { piloto_id: "p1", alias: "Ana", evento_id: null },
      ctx,
    );
    if (!resultado.ok) {
      throw new Error(resultado.motivo);
    }
    expect(resultado.vuelta.es_limpia).toBe(true);
    expect(resultado.vuelta.salidas).toBe(0);
    expect(resultado.vuelta.tiempo_corregido_ms).toBe(tiempo_ms);
  });

  it("usa max(servidor, cliente) y marca no limpia con +2 s por salida oficial", () => {
    const telemetria = telemetriaLimpiaSobreEje(trazado, tiempo_ms);
    const resultadoClienteCero = validarYConstruirVuelta(
      {
        id: "lap-2",
        track_id: trazado.pistaId,
        version_trazado: trazado.version,
        tiempo_ms,
        sectores_ms,
        salidas: 0,
        telemetria: telemetriaConExcursionFuera(trazado, tiempo_ms),
      },
      { piloto_id: "p1", alias: "Ana", evento_id: null },
      ctx,
    );
    expect(resultadoClienteCero.ok).toBe(true);
    if (!resultadoClienteCero.ok) return;
    expect(resultadoClienteCero.vuelta.salidas_servidor).toBeGreaterThanOrEqual(1);
    expect(resultadoClienteCero.vuelta.salidas).toBe(resultadoClienteCero.vuelta.salidas_servidor);
    expect(resultadoClienteCero.vuelta.es_limpia).toBe(false);
    expect(resultadoClienteCero.vuelta.tiempo_corregido_ms).toBe(
      tiempo_ms + resultadoClienteCero.vuelta.salidas * PENALIZACION_SALIDA_MS,
    );

    const salidasCliente = 3;
    const resultadoClienteMayor = validarYConstruirVuelta(
      {
        id: "lap-3",
        track_id: trazado.pistaId,
        version_trazado: trazado.version,
        tiempo_ms,
        sectores_ms,
        salidas: salidasCliente,
        telemetria,
      },
      { piloto_id: "p1", alias: "Ana", evento_id: null },
      ctx,
    );
    expect(resultadoClienteMayor.ok).toBe(true);
    if (!resultadoClienteMayor.ok) return;
    expect(resultadoClienteMayor.vuelta.salidas).toBe(salidasCliente);
    expect(resultadoClienteMayor.vuelta.tiempo_corregido_ms).toBe(
      tiempo_ms + salidasCliente * PENALIZACION_SALIDA_MS,
    );
  });

  it("rechaza una versión de trazado distinta a la vigente", () => {
    const resultado = validarYConstruirVuelta(
      {
        id: "lap-vieja",
        track_id: trazado.pistaId,
        version_trazado: "v1-00000000",
        tiempo_ms,
        sectores_ms,
        salidas: 0,
        telemetria: telemetriaLimpiaSobreEje(trazado, tiempo_ms),
      },
      { piloto_id: "p1", alias: "Ana", evento_id: null },
      ctx,
    );
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.codigo).toBe(422);
  });

  it("el tiempo corregido oficial nunca es menor que el HUD del piloto", () => {
    const salidasCliente = 2;
    const telemetria = telemetriaLimpiaSobreEje(trazado, tiempo_ms);
    const resultado = validarYConstruirVuelta(
      {
        id: "lap-hud",
        track_id: trazado.pistaId,
        version_trazado: trazado.version,
        tiempo_ms,
        sectores_ms,
        salidas: salidasCliente,
        telemetria,
      },
      { piloto_id: "p1", alias: "Ana", evento_id: null },
      ctx,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const hud = tiempoCorregidoHud(tiempo_ms, salidasCliente);
    expect(resultado.vuelta.tiempo_corregido_ms).toBeGreaterThanOrEqual(hud);
    expect(calcularSalidasOficial(resultado.vuelta.salidas_servidor, salidasCliente)).toBe(
      resultado.vuelta.salidas,
    );
    expect(calcularTiempoCorregido(tiempo_ms, resultado.vuelta.salidas)).toBe(
      resultado.vuelta.tiempo_corregido_ms,
    );
  });
});