import type { ParametrosCorreccion, Punto } from "./tipos.js";

/**
 * Versión de trazado: identificador calculado a partir del trazo, el ancho y la
 * versión del algoritmo de corrección (ADR 0005, FR-007, FR-008).
 */
export function calcularVersionTrazado(
  trazo: readonly Punto[],
  ancho_m: number,
  parametros: ParametrosCorreccion,
): string {
  void trazo;
  void ancho_m;
  void parametros;
  throw new Error("calcularVersionTrazado: no implementado");
}
