/**
 * Proyección del plano de la pista (metros, X este / Z norte) al canvas
 * (píxeles, Y hacia abajo). Es la única lógica del plano que no es dibujo:
 * pura, sin DOM y sin canvas, para poder testearla sola.
 */

import type { Punto, Sector, Trazado } from "../geometria/index.js";

/**
 * Cómo se lleva el plano de la pista al canvas.
 *
 * - `escala`: píxeles por metro.
 * - `corrimientoX`: píxeles; `x_px = x_m * escala + corrimientoX`.
 * - `corrimientoY`: metros; el norte queda arriba, así que
 *   `y_px = altoPx - (z_m * escala + corrimientoY)`.
 */
export interface Vista {
  escala: number;
  corrimientoX: number;
  corrimientoY: number;
  altoPx: number;
}

/** Margen de tolerancia para comparar distancias a lo largo del trazado. */
const TOLERANCIA_M = 1e-6;

/** Resto euclídeo: siempre en `[0, modulo_m)`, también para negativos. */
export function modulo(valor: number, modulo_m: number): number {
  if (!(modulo_m > 0)) return 0;
  const resto = valor % modulo_m;
  return resto < 0 ? resto + modulo_m : resto;
}

/**
 * Vista que encaja todos los puntos en el canvas, centrada y con el mismo
 * factor en los dos ejes (la pista no se deforma). `margenPx` queda libre de
 * cada lado.
 */
export function vistaQueEncaja(
  puntos: readonly Punto[],
  anchoPx: number,
  altoPx: number,
  margenPx: number,
): Vista {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const [x, z] of puntos) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minZ)) {
    return { escala: 1, corrimientoX: 0, corrimientoY: 0, altoPx };
  }

  const rangoX = Math.max(maxX - minX, TOLERANCIA_M);
  const rangoZ = Math.max(maxZ - minZ, TOLERANCIA_M);
  const disponibleX = Math.max(anchoPx - 2 * margenPx, 1);
  const disponibleY = Math.max(altoPx - 2 * margenPx, 1);
  const escala = Math.min(disponibleX / rangoX, disponibleY / rangoZ);

  // Centra lo que sobra del eje holgado en lugar de arrinconarlo a la izquierda.
  const sobraX = disponibleX - rangoX * escala;
  const sobraY = disponibleY - rangoZ * escala;

  return {
    escala,
    corrimientoX: margenPx + sobraX / 2 - minX * escala,
    corrimientoY: margenPx + sobraY / 2 - minZ * escala,
    altoPx,
  };
}

/** Punto de la pista (metros) a punto del canvas (píxeles). */
export function proyectar(punto: Punto, vista: Vista): Punto {
  return [
    punto[0] * vista.escala + vista.corrimientoX,
    vista.altoPx - (punto[1] * vista.escala + vista.corrimientoY),
  ];
}

/** Punto del eje que cae a `s_m` metros del inicio, interpolando el tramo. */
export function puntoEnS(trazado: Trazado, s_m: number): Punto {
  const n = trazado.eje.length;
  const longitud = trazado.longitud_m;
  if (n === 0 || !(longitud > 0)) return [0, 0];

  const objetivo = modulo(s_m, longitud);
  let siguiente = 0;
  while (siguiente < n && (trazado.s[siguiente] ?? 0) <= objetivo) siguiente += 1;

  const indiceFin = siguiente % n;
  const indiceInicio = (indiceFin - 1 + n) % n;
  const desde = trazado.eje[indiceInicio];
  const hasta = trazado.eje[indiceFin];
  if (desde === undefined || hasta === undefined) return [0, 0];

  const sInicio = trazado.s[indiceInicio] ?? 0;
  const sFin = indiceFin === 0 ? longitud : (trazado.s[indiceFin] ?? longitud);
  const largo = sFin - sInicio;
  const w = largo > 0 ? (objetivo - sInicio) / largo : 0;

  return [desde[0] + (hasta[0] - desde[0]) * w, desde[1] + (hasta[1] - desde[1]) * w];
}

/**
 * Recorrido del sector como polilínea, en el sentido de marcha.
 *
 * Los extremos son los puntos exactos a `inicio_m` y `fin_m`, interpolados: dos
 * sectores contiguos comparten el punto de corte, así que las bandas se tocan
 * sin costura ni superposición. Si el sector cruza el punto 0 del trazado, el
 * orden sigue siendo el de marcha.
 */
export function recorridoDeSector(trazado: Trazado, sector: Sector): Punto[] {
  const n = trazado.eje.length;
  const longitud = trazado.longitud_m;
  if (n === 0 || !(longitud > 0)) return [];

  const arranque = modulo(sector.inicio_m, longitud);
  const interiores: { punto: Punto; avance: number }[] = [];

  for (let i = 0; i < n; i += 1) {
    const punto = trazado.eje[i];
    const s = trazado.s[i];
    if (punto === undefined || s === undefined) continue;
    // Avance de este punto del eje desde el arranque, en el sentido de marcha.
    const avance = modulo(s - arranque, longitud);
    if (avance > TOLERANCIA_M && avance < sector.largo_m - TOLERANCIA_M) {
      interiores.push({ punto, avance });
    }
  }

  interiores.sort((a, b) => a.avance - b.avance);

  return [
    puntoEnS(trazado, arranque),
    ...interiores.map((entrada) => entrada.punto),
    puntoEnS(trazado, arranque + sector.largo_m),
  ];
}

/**
 * Sentido de marcha del trazado, leído del orden de sus puntos: horario o
 * antihorario visto desde arriba, con el norte arriba (RF-009).
 */
export function sentidoDeMarcha(eje: readonly Punto[]): "horario" | "antihorario" {
  let areaDoble = 0;
  for (let i = 0; i < eje.length; i += 1) {
    const actual = eje[i];
    const siguiente = eje[(i + 1) % eje.length];
    if (actual === undefined || siguiente === undefined) continue;
    areaDoble += actual[0] * siguiente[1] - siguiente[0] * actual[1];
  }
  if (areaDoble === 0) return "horario";
  return areaDoble < 0 ? "horario" : "antihorario";
}
