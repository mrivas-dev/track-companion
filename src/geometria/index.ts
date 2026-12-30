/**
 * Módulo de geometría: la superficie pública que comparten el juego y el
 * servidor (ADR 0003, FR-004).
 *
 * Todo lo que un consumidor necesita saber está en `tipos.ts`. Este archivo es
 * el único punto de entrada del módulo: si algo no sale de acá, no es parte del
 * contrato.
 */

export * from "./tipos.js";
export { constantesCorreccionCanonicas, corregirTrazo } from "./correccion.js";
export { marcarMetaYSectores } from "./marcas.js";
export { calcularVersionTrazado } from "./version.js";
export { validarArchivoPista, construirTrazado } from "./pista.js";
export {
  PARAMETROS_CONTEO_SALIDAS,
  TELEMETRIA_HZ,
  contarSalidasDesdeTelemetria,
  distanciaLateralAlEje,
  estaFueraDelTrazado,
} from "./salidas.js";
export type { MuestraTelemetria, ParametrosConteoSalidas } from "./salidas.js";
