import type { Punto } from "./tipos.js";

/**
 * El archivo puede repetir el primer punto al final; el módulo no. Igualdad exacta
 * de coordenadas, no de referencia.
 */
export function sinPuntoDeCierre(trazo: readonly Punto[]): Punto[] {
  const primero = trazo[0];
  const ultimo = trazo[trazo.length - 1];
  if (trazo.length > 1 && primero !== undefined && ultimo !== undefined) {
    if (primero[0] === ultimo[0] && primero[1] === ultimo[1]) return trazo.slice(0, -1);
  }
  return [...trazo];
}