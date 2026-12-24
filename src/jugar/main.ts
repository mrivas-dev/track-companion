/**
 * Loop jugable de una tanda (spec 002, issue #5).
 *
 * Vista cenital 2D: el piloto o visitante corre vueltas meta a meta con HUD,
 * penalización por salida de pista y reinicio. El motor 3D queda para el plan.
 */

import { ErrorPista, construirTrazado } from "../geometria/index.js";
import type { ArchivoPista, Trazado } from "../geometria/index.js";
import { validarParametrosFisica } from "../fisica/index.js";
import type { EntradaMoto, ParametrosFisica } from "../fisica/index.js";
import { dibujarPlano, COLORES } from "../plano/dibujo.js";
import { proyectar } from "../plano/proyeccion.js";
import { esLimpia, faseLegible } from "../tanda/index.js";
import { estaEnTrazado } from "../trazado/index.js";
import { crearSimulacion, pasoSimulacion, reiniciarSimulacion } from "./simulacion.js";
import type { EstadoSimulacion } from "./simulacion.js";
import fisicaJson from "../../config/fisica.json";

const ARCHIVO_PISTA = "/data/pista-1.json";
const MARGEN_PX = 28;

function elemento<T extends HTMLElement>(id: string): T {
  const encontrado = document.getElementById(id);
  if (encontrado === null) throw new Error(`Falta el elemento #${id} en la página.`);
  return encontrado as T;
}

function formatearTiempo(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const total = ms / 1000;
  const min = Math.floor(total / 60);
  const seg = total - min * 60;
  return `${min}:${seg.toFixed(2).padStart(5, "0")}`;
}

function factorTiempoDesdeUrl(): number {
  const valor = new URLSearchParams(window.location.search).get("factor");
  const n = valor ? Number(valor) : 1;
  return Number.isFinite(n) && n > 0 ? Math.min(n, 100) : 1;
}

function mostrarAviso(mensaje: string): void {
  const aviso = elemento("aviso-carga");
  aviso.textContent = mensaje;
  aviso.hidden = false;
}

async function cargarJson<T>(ruta: string): Promise<T> {
  const resp = await fetch(ruta);
  if (!resp.ok) throw new Error(`No se pudo leer ${ruta} (HTTP ${resp.status}).`);
  return (await resp.json()) as T;
}

function actualizarHud(sim: EstadoSimulacion): void {
  const { cronometro } = sim;
  elemento("hud-fase").textContent = faseLegible(cronometro.fase);

  if (cronometro.fase === "cronometrando") {
    const transcurrido = sim.tiempo_ms - cronometro.inicioVuelta_ms;
    elemento("hud-tiempo-vuelta").textContent = formatearTiempo(transcurrido);
    const sec = cronometro.sectorActual;
    const ultimo = cronometro.ultimoSectorCerrado_ms;
    elemento("hud-sector").textContent =
      ultimo !== null
        ? `Sector ${sec} (último: ${formatearTiempo(ultimo)})`
        : `Sector ${sec}`;
  } else {
    elemento("hud-tiempo-vuelta").textContent = "—";
    elemento("hud-sector").textContent = "—";
  }

  elemento("hud-salidas").textContent = String(cronometro.salidasVueltaActual);
  const limpia = esLimpia(cronometro.salidasVueltaActual);
  const hudLimpia = elemento("hud-limpia");
  hudLimpia.textContent = cronometro.fase === "vuelta-salida" ? "—" : limpia ? "Limpia" : "No limpia";
  hudLimpia.className = limpia ? "hud-limpia" : "hud-no-limpia";

  elemento("hud-vueltas-cerradas").textContent = String(cronometro.vueltasCerradas.length);

  const ultima = sim.ultimaVueltaCerrada ?? cronometro.vueltasCerradas.at(-1);
  if (ultima) {
    const corr = formatearTiempo(ultima.tiempoCorregido_ms);
    const raw = formatearTiempo(ultima.tiempoVuelta_ms);
    elemento("hud-ultima-vuelta").textContent = `${corr} corregido (${raw}, ${ultima.salidas} salidas)`;
  } else if (cronometro.vueltasCerradas.length === 0) {
    elemento("hud-ultima-vuelta").textContent = "—";
  }
}

function dibujarMoto(
  ctx: CanvasRenderingContext2D,
  sim: EstadoSimulacion,
  vista: ReturnType<typeof dibujarPlano>,
): void {
  const p = proyectar(sim.moto.posicion, vista);
  const enPista = estaEnTrazado(sim.trazado, sim.moto.posicion, sim.params.margen_salida_m);
  ctx.fillStyle = enPista ? "#ffffff" : "#f2a20c";
  ctx.beginPath();
  ctx.arc(p[0], p[1], 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORES.meta;
  ctx.lineWidth = 2;
  const len = 14;
  const sinR = Math.sin(sim.moto.rumbo);
  const cosR = Math.cos(sim.moto.rumbo);
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  ctx.lineTo(p[0] + sinR * len, p[1] - cosR * len);
  ctx.stroke();
}

function teclasActivas(): EntradaMoto {
  const entrada: EntradaMoto = { gas: 0, freno: 0, giro: 0 };
  for (const [tecla, accion] of Object.entries(TECLA_A_ACCION)) {
    if (teclas.has(tecla)) accion(entrada);
  }
  return entrada;
}

const TECLA_A_ACCION: Record<string, (e: EntradaMoto) => void> = {
  w: (e) => {
    e.gas = 1;
  },
  arrowup: (e) => {
    e.gas = 1;
  },
  s: (e) => {
    e.freno = 1;
  },
  arrowdown: (e) => {
    e.freno = 1;
  },
  a: (e) => {
    e.giro = 1;
  },
  arrowleft: (e) => {
    e.giro = 1;
  },
  d: (e) => {
    e.giro = -1;
  },
  arrowright: (e) => {
    e.giro = -1;
  },
};

const teclas = new Set<string>();

async function main(): Promise<void> {
  const factor = factorTiempoDesdeUrl();
  let sim: EstadoSimulacion;
  let trazado: Trazado;
  let params: ParametrosFisica;

  try {
    const archivo = await cargarJson<ArchivoPista>(ARCHIVO_PISTA);
    trazado = construirTrazado(archivo);
    params = validarParametrosFisica(fisicaJson);
    sim = crearSimulacion(trazado, params);
    elemento("titulo-pista").textContent = trazado.nombre;
  } catch (error) {
    const mensaje =
      error instanceof ErrorPista
        ? error.message
        : error instanceof Error
          ? error.message
          : "No se pudo iniciar la tanda.";
    mostrarAviso(mensaje);
    document.body.dataset["estado"] = "error";
    return;
  }

  document.body.dataset["estado"] = "listo";
  const canvas = elemento<HTMLCanvasElement>("lienzo");
  const ctxRaw = canvas.getContext("2d");
  if (!ctxRaw) {
    mostrarAviso("El navegador no soporta canvas 2D.");
    return;
  }
  const ctx = ctxRaw;

  window.addEventListener("keydown", (ev) => {
    teclas.add(ev.key.toLowerCase());
    if (ev.key.toLowerCase() === "r") {
      sim = reiniciarSimulacion(sim);
    }
  });
  window.addEventListener("keyup", (ev) => {
    teclas.delete(ev.key.toLowerCase());
  });

  elemento("reiniciar-tanda").addEventListener("click", () => {
    sim = reiniciarSimulacion(sim);
  });

  let ultimo = performance.now();

  function frame(ahora: number): void {
    const dt = Math.min(0.05, (ahora - ultimo) / 1000);
    ultimo = ahora;
    sim = pasoSimulacion(sim, teclasActivas(), dt, factor);
    actualizarHud(sim);

    const vista = dibujarPlano(ctx, trazado, {
      anchoPx: canvas.width,
      altoPx: canvas.height,
      margenPx: MARGEN_PX,
      mostrarLineaOptima: true,
    });
    dibujarMoto(ctx, sim, vista);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((error: unknown) => {
  const mensaje = error instanceof Error ? error.message : "Error al iniciar.";
  mostrarAviso(mensaje);
  document.body.dataset["estado"] = "error";
});