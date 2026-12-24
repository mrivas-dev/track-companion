/** Penalización fija por salida de pista (segundos), ADR 0006 / D11. */
export const PENALIZACION_SALIDA_S = 2;

/** Tiempo corregido en segundos: tiempo de vuelta + N × 2 s. */
export function tiempoCorregidoS(tiempoVuelta_s: number, salidas: number): number {
  return tiempoVuelta_s + salidas * PENALIZACION_SALIDA_S;
}

export function esLimpia(salidas: number): boolean {
  return salidas === 0;
}