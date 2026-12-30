import {
  enviarVuelta,
  obtenerHistorialPiloto,
  obtenerPista,
  obtenerRanking,
  type RolSesion,
} from "../api/cliente.js";
import { PENALIZACION_SALIDA_MS, type EnvioVuelta } from "../vuelta/tipos.js";
import { tiempoCorregidoHud } from "../vuelta/validar.js";
import { telemetriaConExcursionFuera, telemetriaLimpiaSobreEje } from "../telemetria/sintetica.js";

const PILOTO_DEMO = "demo-piloto";
const TRACK_ID = "kartodromo-1";

const pistaResumen = document.querySelector<HTMLParagraphElement>("#pista-resumen")!;
const resultadoMensaje = document.querySelector<HTMLParagraphElement>("#resultado-mensaje")!;
const resultadoDetalles = document.querySelector<HTMLDListElement>("#resultado-detalles")!;
const resSalidas = document.querySelector<HTMLElement>("#res-salidas")!;
const resTiempoCorregido = document.querySelector<HTMLElement>("#res-tiempo-corregido")!;
const resLimpia = document.querySelector<HTMLElement>("#res-limpia")!;
const rankingVersion = document.querySelector<HTMLElement>("#ranking-version")!;
const rankingLista = document.querySelector<HTMLUListElement>("#ranking-lista")!;
const historialLista = document.querySelector<HTMLUListElement>("#historial-lista")!;

let versionVigente = "";

function rolActual(): RolSesion {
  const input = document.querySelector<HTMLInputElement>('input[name="rol"]:checked');
  return input?.value === "visitante" ? "visitante" : "piloto";
}

function sectoresPara(tiempo_ms: number): [number, number, number] {
  const tercio = Math.floor(tiempo_ms / 3);
  return [tercio, tercio, tiempo_ms - 2 * tercio];
}

async function refrescarRanking(): Promise<void> {
  const ranking = await obtenerRanking("", TRACK_ID);
  rankingVersion.textContent = `Versión vigente del ranking: ${ranking.version_trazado}`;
  rankingLista.replaceChildren(
    ...ranking.filas.map((fila) => {
      const li = document.createElement("li");
      li.textContent = `${fila.id}: ${fila.tiempo_corregido_ms} ms`;
      return li;
    }),
  );
  if (ranking.filas.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Sin vueltas competitivas.";
    rankingLista.append(li);
  }
}

async function refrescarHistorial(): Promise<void> {
  const { filas } = await obtenerHistorialPiloto("", PILOTO_DEMO);
  historialLista.replaceChildren(
    ...filas.map((v) => {
      const li = document.createElement("li");
      li.textContent = `${v.id} · v=${v.version_trazado} · ${v.tiempo_corregido_ms} ms · ${v.salidas} salidas`;
      return li;
    }),
  );
  if (filas.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Sin vueltas guardadas.";
    historialLista.append(li);
  }
}

function mostrarVueltaGuardada(vuelta: {
  salidas: number;
  tiempo_corregido_ms: number;
  es_limpia: boolean;
  salidas_cliente: number;
  tiempo_ms: number;
}): void {
  resultadoDetalles.hidden = false;
  resSalidas.textContent = String(vuelta.salidas);
  resTiempoCorregido.textContent = String(vuelta.tiempo_corregido_ms);
  resLimpia.textContent = vuelta.es_limpia ? "Sí" : "No";
  const hud = tiempoCorregidoHud(vuelta.tiempo_ms, vuelta.salidas_cliente);
  resultadoMensaje.textContent = `Guardada. HUD del piloto (con salidas cliente): ${hud} ms; oficial: ${vuelta.tiempo_corregido_ms} ms (penalización ${PENALIZACION_SALIDA_MS} ms/salida).`;
}

async function enviarDemo(
  variante: "limpia" | "excursion" | "version-vieja",
): Promise<void> {
  const rol = rolActual();
  const tiempo_ms = 55_000;
  const id = `demo-${variante}-${Date.now()}`;

  const pistaJson = await fetch("/data/pista-1.json").then((r) => r.json());
  const { construirTrazado } = await import("../geometria/index.js");
  const trazado = construirTrazado(pistaJson);

  const tele =
    variante === "excursion"
      ? telemetriaConExcursionFuera(trazado, tiempo_ms)
      : telemetriaLimpiaSobreEje(trazado, tiempo_ms);

  const envio: EnvioVuelta = {
    id,
    track_id: TRACK_ID,
    version_trazado: variante === "version-vieja" ? "v1-00000000" : versionVigente,
    tiempo_ms,
    sectores_ms: sectoresPara(tiempo_ms),
    salidas: 0,
    telemetria: tele,
  };

  const hud = tiempoCorregidoHud(envio.tiempo_ms, envio.salidas);

  const resultado = await enviarVuelta("", rol, PILOTO_DEMO, envio);
  if (!resultado.ok) {
    resultadoDetalles.hidden = true;
    if (rol === "visitante" && resultado.status === 401) {
      resultadoMensaje.textContent =
        "Visitante: el servidor rechazó el envío (401). No quedó ninguna vuelta persistida.";
      await refrescarRanking();
      await refrescarHistorial();
      return;
    }
    resultadoMensaje.textContent = `Rechazada (${resultado.status}): ${resultado.error}. HUD habría mostrado ${hud} ms.`;
    await refrescarRanking();
    await refrescarHistorial();
    return;
  }

  mostrarVueltaGuardada({
    ...resultado.vuelta,
    salidas_cliente: envio.salidas,
    tiempo_ms: envio.tiempo_ms,
  });
  await refrescarRanking();
  await refrescarHistorial();
}

async function iniciar(): Promise<void> {
  const pista = await obtenerPista("", TRACK_ID);
  versionVigente = pista.version_trazado;
  pistaResumen.textContent = `${pista.nombre} (${pista.id}) · versión vigente ${pista.version_trazado} · ${pista.longitud_m.toFixed(1)} m`;

  document.querySelector("#btn-limpia")!.addEventListener("click", () => void enviarDemo("limpia"));
  document.querySelector("#btn-excursion")!.addEventListener("click", () => void enviarDemo("excursion"));
  document.querySelector("#btn-version-vieja")!.addEventListener("click", () => void enviarDemo("version-vieja"));

  await refrescarRanking();
  await refrescarHistorial();
}

void iniciar();