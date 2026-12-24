/**
 * Conteo de salidas de pista desde telemetría (ADR 0008, PRD D10 y D13).
 *
 * Misma regla que el juego: el centro de la moto está fuera cuando pasa más allá
 * del borde del trazado más un margen. Una salida termina cuando vuelve adentro y
 * se queda ahí al menos `finSalida_s` segundos seguidos.
 */

import type { Punto, Trazado } from "./tipos.js";

/** Muestra de telemetría en el plano de la pista. */
export interface MuestraTelemetria {
  readonly t_ms: number;
  readonly x: number;
  readonly z: number;
}

export interface ParametrosConteoSalidas {
  /** Distancia más allá del borde a la que cuenta salida (PRD: ~1 m). */
  margenSalida_m: number;
  /** Tiempo continuo adentro para cerrar una salida (PRD: 0,5 s). */
  finSalida_s: number;
}

export const PARAMETROS_CONTEO_SALIDAS: ParametrosConteoSalidas = {
  margenSalida_m: 1,
  finSalida_s: 0.5,
};

/** Cadencia fija de la telemetría (PRD / ADR 0008). */
export const TELEMETRIA_HZ = 20;

const EPSILON = 1e-9;

function distanciaAlSegmento(punto: Punto, a: Punto, b: Punto): { distancia: number; signo: number } {
  const ax = a[0];
  const az = a[1];
  const bx = b[0];
  const bz = b[1];
  const px = punto[0];
  const pz = punto[1];

  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < EPSILON) {
    const dist = Math.hypot(px - ax, pz - az);
    return { distancia: dist, signo: 1 };
  }

  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + t * dx;
  const qz = az + t * dz;
  const dist = Math.hypot(px - qx, pz - qz);

  const tangX = dx;
  const tangZ = dz;
  const lateral = (px - qx) * tangZ - (pz - qz) * tangX;
  const signo = lateral >= 0 ? 1 : -1;
  return { distancia: dist, signo };
}

/**
 * Distancia lateral firmada del punto al eje del trazado (metros).
 * Positivo = izquierda del sentido de marcha.
 */
export function distanciaLateralAlEje(trazado: Trazado, punto: Punto): number {
  const n = trazado.eje.length;
  if (n === 0) return 0;

  let mejor = Number.POSITIVE_INFINITY;
  let signo = 1;

  for (let i = 0; i < n; i += 1) {
    const a = trazado.eje[i]!;
    const b = trazado.eje[(i + 1) % n]!;
    const { distancia, signo: s } = distanciaAlSegmento(punto, a, b);
    if (distancia < mejor) {
      mejor = distancia;
      signo = s;
    }
  }

  return signo * mejor;
}

/** `true` si el centro de la moto está fuera del trazado + margen. */
export function estaFueraDelTrazado(
  trazado: Trazado,
  punto: Punto,
  margenSalida_m: number,
): boolean {
  const lateral = Math.abs(distanciaLateralAlEje(trazado, punto));
  return lateral > trazado.ancho_m / 2 + margenSalida_m + EPSILON;
}

/**
 * Cuenta salidas de pista en una serie temporal a 20 Hz (o coherente con
 * `finSalida_s`).
 */
export function contarSalidasDesdeTelemetria(
  trazado: Trazado,
  muestras: readonly MuestraTelemetria[],
  parametros: ParametrosConteoSalidas = PARAMETROS_CONTEO_SALIDAS,
): number {
  if (muestras.length === 0) return 0;

  const finSalida_ms = parametros.finSalida_s * 1000;
  let salidas = 0;
  let excursionActiva = false;
  let dentroDesde_ms: number | null = null;

  for (const muestra of muestras) {
    const fuera = estaFueraDelTrazado(trazado, [muestra.x, muestra.z], parametros.margenSalida_m);

    if (fuera) {
      if (!excursionActiva) {
        salidas += 1;
        excursionActiva = true;
      }
      dentroDesde_ms = null;
      continue;
    }

    if (!excursionActiva) continue;

    if (dentroDesde_ms === null) {
      dentroDesde_ms = muestra.t_ms;
    }
    if (muestra.t_ms - dentroDesde_ms >= finSalida_ms - EPSILON) {
      excursionActiva = false;
      dentroDesde_ms = null;
    }
  }

  return salidas;
}