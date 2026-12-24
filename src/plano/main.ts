/**
 * Página del plano de la pista (ticket #15, spec 001 US4, FR-010, SC-004).
 *
 * Carga `data/pista-1.json`, construye el **trazado** con el módulo compartido
 * y lo dibuja en un canvas 2D. Los datos del plano (meta, sectores, largos,
 * versión de trazado) van en HTML: el canvas solo lleva la geometría.
 */

import { ErrorPista, construirTrazado } from "../geometria/index.js";
import type { ArchivoPista, Trazado } from "../geometria/index.js";
import { dibujarPlano } from "./dibujo.js";
import { sentidoDeMarcha } from "./proyeccion.js";

const ARCHIVO_PISTA = "/data/pista-1.json";
const MARGEN_PX = 28;

/** Nombres de los sectores, en el orden del sentido de marcha. */
const NOMBRES_SECTORES = ["Sector 1", "Sector 2", "Sector 3"] as const;

function elemento<T extends HTMLElement>(id: string): T {
  const encontrado = document.getElementById(id);
  if (encontrado === null) throw new Error(`Falta el elemento #${id} en la página.`);
  return encontrado as T;
}

/** Metros con separador decimal español y sin decimales de más. */
export function formatearMetros(metros: number): string {
  return `${metros.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
}

/** Aviso de error legible para el usuario, en español. */
function mostrarAviso(mensaje: string): void {
  const aviso = elemento("aviso-carga");
  aviso.textContent = mensaje;
  aviso.hidden = false;
}

async function cargarArchivoPista(): Promise<ArchivoPista> {
  const respuesta = await fetch(ARCHIVO_PISTA);
  if (!respuesta.ok) {
    throw new ErrorPista("formato", `No se pudo leer el archivo de la pista (HTTP ${respuesta.status}).`);
  }
  return (await respuesta.json()) as ArchivoPista;
}

/** Escribe en HTML los datos del trazado: meta, sectores, versión y sentido. */
function escribirDatosDelTrazado(trazado: Trazado): void {
  elemento("titulo-pista").textContent = trazado.nombre;
  elemento("version-trazado").textContent = trazado.version;
  elemento("largo-trazado").textContent = formatearMetros(trazado.longitud_m);
  elemento("meta-distancia").textContent = formatearMetros(trazado.meta.s_m);

  const sentido = sentidoDeMarcha(trazado.eje);
  elemento("sentido-marcha").textContent =
    sentido === "horario" ? "Horario, visto desde arriba" : "Antihorario, visto desde arriba";

  const lista = elemento<HTMLOListElement>("lista-sectores");
  lista.replaceChildren();

  for (const sector of trazado.sectores) {
    const item = document.createElement("li");
    item.className = `sector sector-${sector.numero}`;
    item.dataset["sector"] = String(sector.numero);

    const numero = document.createElement("span");
    numero.className = "sector-numero";
    numero.textContent = NOMBRES_SECTORES[sector.numero - 1] ?? `Sector ${sector.numero}`;

    const largo = document.createElement("span");
    largo.className = "sector-largo";
    largo.textContent = formatearMetros(sector.largo_m);

    item.append(numero, largo);
    lista.append(item);
  }
}

/** Muestra el control de línea óptima solo si el archivo trae una. */
function configurarLineaOptima(trazado: Trazado): void {
  const control = elemento<HTMLInputElement>("mostrar-linea-optima");
  const etiqueta = control.closest("label");
  const referencia = document.querySelector(".referencia .muestra-optima")?.closest(".referencia");

  const hayLinea = trazado.lineaOptima !== null;
  const visibilidad = hayLinea ? "" : "none";
  control.hidden = !hayLinea;
  if (etiqueta instanceof HTMLElement) {
    etiqueta.hidden = !hayLinea;
    etiqueta.style.display = visibilidad;
  }
  if (referencia instanceof HTMLElement) {
    referencia.hidden = !hayLinea;
    referencia.style.display = visibilidad;
  }
  if (!hayLinea) control.checked = false;
}

/** Dibuja el plano en el canvas, con el estado actual del control de línea óptima. */
function dibujar(trazado: Trazado): void {
  const lienzo = elemento<HTMLCanvasElement>("lienzo");
  const contexto = lienzo.getContext("2d");
  if (contexto === null) {
    mostrarAviso("Este navegador no puede dibujar el plano de la pista.");
    return;
  }

  const control = elemento<HTMLInputElement>("mostrar-linea-optima");
  dibujarPlano(contexto, trazado, {
    anchoPx: lienzo.width,
    altoPx: lienzo.height,
    margenPx: MARGEN_PX,
    mostrarLineaOptima: control.checked,
  });
}

/**
 * Anota en el `<body>` que el plano terminó de cargar. Es la señal que espera
 * el test de Playwright para no leer la página a medio armar.
 */
function marcarPlanoListo(trazado: Trazado): void {
  document.body.dataset["estado"] = "listo";
  document.body.dataset["pista"] = trazado.pistaId;
  document.body.dataset["version"] = trazado.version;
}

async function iniciar(): Promise<void> {
  try {
    const archivo = await cargarArchivoPista();
    const trazado = construirTrazado(archivo);

    escribirDatosDelTrazado(trazado);
    configurarLineaOptima(trazado);
    dibujar(trazado);

    const control = elemento<HTMLInputElement>("mostrar-linea-optima");
    control.addEventListener("change", () => {
      dibujar(trazado);
    });

    marcarPlanoListo(trazado);
  } catch (error) {
    const mensaje =
      error instanceof ErrorPista
        ? error.message
        : error instanceof Error
          ? `No se pudo cargar la pista: ${error.message}`
          : "No se pudo cargar la pista.";
    document.body.dataset["estado"] = "error";
    mostrarAviso(mensaje);
  }
}

void iniciar();
