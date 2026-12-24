import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { crearServidorVueltas } from "../../src/servidor/http.js";
import { telemetriaLimpiaSobreEje } from "../helpers/telemetria.js";

const datosPista = JSON.parse(readFileSync(join(import.meta.dirname, "../../data/pista-1.json"), "utf8"));

describe("POST /api/laps", () => {
  const servidores: Awaited<ReturnType<typeof crearServidorVueltas>>[] = [];

  afterEach(async () => {
    while (servidores.length) {
      await servidores.pop()?.detener();
    }
  });

  async function servidorEnPuerto(puerto: number) {
    const s = crearServidorVueltas({ puerto, datosPista });
    await s.iniciar();
    servidores.push(s);
    return s;
  }

  it("no persiste vueltas de un visitante (sin Bearer de piloto)", async () => {
    const puerto = 31_001;
    const s = await servidorEnPuerto(puerto);
    const tiempo_ms = 55_000;
    const sectores: [number, number, number] = [18_000, 18_000, 19_000];
    const res = await fetch(`http://127.0.0.1:${puerto}/api/laps`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer visitante" },
      body: JSON.stringify({
        id: "v-visit",
        track_id: s.trazado.pistaId,
        version_trazado: s.versionVigente,
        tiempo_ms,
        sectores_ms: sectores,
        salidas: 0,
        telemetria: telemetriaLimpiaSobreEje(s.trazado, tiempo_ms),
      }),
    });
    expect(res.status).toBe(401);
    expect(s.almacen.contarFilas()).toBe(0);
  });

  it("guarda una vuelta de piloto y la expone en ranking solo si la versión es vigente", async () => {
    const puerto = 31_002;
    const s = await servidorEnPuerto(puerto);
    const tiempo_ms = 55_000;
    const sectores: [number, number, number] = [18_000, 18_000, 19_000];
    const telemetria = telemetriaLimpiaSobreEje(s.trazado, tiempo_ms);

    const guardar = await fetch(`http://127.0.0.1:${puerto}/api/laps`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer piloto:ana:Ana",
      },
      body: JSON.stringify({
        id: "v-ana-1",
        track_id: s.trazado.pistaId,
        version_trazado: s.versionVigente,
        tiempo_ms,
        sectores_ms: sectores,
        salidas: 0,
        telemetria,
      }),
    });
    expect(guardar.status).toBe(201);

    const ranking = await fetch(`http://127.0.0.1:${puerto}/api/tracks/${s.trazado.pistaId}/ranking`);
    const cuerpoRanking = (await ranking.json()) as { filas: { id: string }[] };
    expect(cuerpoRanking.filas.some((f) => f.id === "v-ana-1")).toBe(true);

    const rechazo = await fetch(`http://127.0.0.1:${puerto}/api/laps`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer piloto:ana:Ana",
      },
      body: JSON.stringify({
        id: "v-ana-vieja",
        track_id: s.trazado.pistaId,
        version_trazado: "v1-vieja",
        tiempo_ms,
        sectores_ms: sectores,
        salidas: 0,
        telemetria,
      }),
    });
    expect(rechazo.status).toBe(422);
    expect(s.almacen.contarFilas()).toBe(1);

    s.fijarVersionVigente("v1-nueva");
    const rankingNuevo = await fetch(
      `http://127.0.0.1:${puerto}/api/tracks/${s.trazado.pistaId}/ranking`,
    );
    const cuerpoNuevo = (await rankingNuevo.json()) as { filas: unknown[] };
    expect(cuerpoNuevo.filas.length).toBe(0);

    const historial = await fetch(`http://127.0.0.1:${puerto}/api/pilotos/ana/laps`);
    const cuerpoHist = (await historial.json()) as { filas: { id: string }[] };
    expect(cuerpoHist.filas.some((f) => f.id === "v-ana-1")).toBe(true);
  });
});