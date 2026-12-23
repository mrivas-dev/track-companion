import type { GeometriaCorregida, ParametrosCorreccion, Punto } from "./tipos.js";

/**
 * Corrige el trazo crudo y devuelve la geometría jugable: suavizado
 * Catmull-Rom cerrado, remuestreo y radio mínimo (ADR 0003).
 */
export function corregirTrazo(
  trazo: readonly Punto[],
  ancho_m: number,
  parametros: ParametrosCorreccion,
): GeometriaCorregida {
  void trazo;
  void ancho_m;
  void parametros;
  throw new Error("corregirTrazo: no implementado");
}
