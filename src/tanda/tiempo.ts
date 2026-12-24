/** Valor por defecto (PRD / `config/fisica.json`). */
export const PENALIZACION_SALIDA_S = 2;

/** Tiempo corregido en segundos: tiempo de vuelta + N × penalización por salida. */
export function tiempoCorregidoS(
  tiempoVuelta_s: number,
  salidas: number,
  penalizacion_salida_s: number = PENALIZACION_SALIDA_S,
): number {
  return tiempoVuelta_s + salidas * penalizacion_salida_s;
}

export function esLimpia(salidas: number): boolean {
  return salidas === 0;
}