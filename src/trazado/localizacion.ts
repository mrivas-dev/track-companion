import type { Punto, Trazado } from "../geometria/index.js";

/** Resto en `[0, longitud_m)`. */
export function normalizarS(s_m: number, longitud_m: number): number {
  if (!(longitud_m > 0)) return 0;
  const resto = s_m % longitud_m;
  return resto < 0 ? resto + longitud_m : resto;
}

function distancia2(a: Punto, b: Punto): number {
  const dx = a[0] - b[0];
  const dz = a[1] - b[1];
  return dx * dx + dz * dz;
}

/**
 * Punto más cercano sobre el eje y la `s` a lo largo del trazado.
 * Devuelve también la distancia al eje (metros).
 */
export function proyectarAlEje(
  trazado: Trazado,
  punto: Punto,
): { s_m: number; distancia_m: number; puntoEje: Punto } {
  const { eje, s, longitud_m } = trazado;
  let mejorDist2 = Number.POSITIVE_INFINITY;
  let mejorS = 0;
  let mejorPunto: Punto = eje[0] ?? [0, 0];

  for (let i = 0; i < eje.length; i += 1) {
    const desde = eje[i];
    const hasta = eje[(i + 1) % eje.length];
    const s0 = s[i] ?? 0;
    const s1 = i + 1 < eje.length ? (s[i + 1] ?? longitud_m) : longitud_m;
    if (desde === undefined || hasta === undefined) continue;

    const dx = hasta[0] - desde[0];
    const dz = hasta[1] - desde[1];
    const len2 = dx * dx + dz * dz;
    const t =
      len2 > 0
        ? Math.max(
            0,
            Math.min(
              1,
              ((punto[0] - desde[0]) * dx + (punto[1] - desde[1]) * dz) / len2,
            ),
          )
        : 0;
    const px = desde[0] + t * dx;
    const pz = desde[1] + t * dz;
    const d2 = distancia2(punto, [px, pz]);
    if (d2 < mejorDist2) {
      mejorDist2 = d2;
      mejorS = s0 + t * (s1 - s0);
      mejorPunto = [px, pz];
    }
  }

  return {
    s_m: normalizarS(mejorS, longitud_m),
    distancia_m: Math.sqrt(mejorDist2),
    puntoEje: mejorPunto,
  };
}

/** Posición de salida: `antes_meta` metros antes de la meta sobre el trazado. */
export function posicionSalida_m(trazado: Trazado, antesMeta_m: number): number {
  return normalizarS(trazado.meta.s_m - antesMeta_m, trazado.longitud_m);
}

/**
 * `true` si el centro de la moto está dentro del trazado (más allá del
 * `margen_salida_m` cuenta como fuera).
 */
export function estaEnTrazado(
  trazado: Trazado,
  punto: Punto,
  margen_salida_m: number,
): boolean {
  const { distancia_m } = proyectarAlEje(trazado, punto);
  const medioAncho = trazado.ancho_m / 2;
  return distancia_m <= medioAncho + Math.max(0, margen_salida_m);
}

/**
 * Cruce de la meta en sentido de marcha: la `s` antes y después del paso.
 */
/** Rumbo de la tangente al eje en `s_m` (rad). */
export function rumboEnS(trazado: Trazado, s_m: number): number {
  const { eje, s, longitud_m } = trazado;
  const objetivo = normalizarS(s_m, longitud_m);
  for (let i = 0; i < eje.length; i += 1) {
    const s0 = s[i] ?? 0;
    const s1 = i + 1 < eje.length ? (s[i + 1] ?? longitud_m) : longitud_m;
    if (objetivo >= s0 && objetivo <= s1 + 1e-9) {
      const desde = eje[i];
      const hasta = eje[(i + 1) % eje.length];
      if (!desde || !hasta) break;
      const dx = hasta[0] - desde[0];
      const dz = hasta[1] - desde[1];
      return Math.atan2(dx, dz);
    }
  }
  return trazado.meta.rumbo;
}

export function cruzoMetaAdelante(
  sAntes_m: number,
  sDespues_m: number,
  meta_m: number,
  _longitud_m: number,
): boolean {
  if (sDespues_m === sAntes_m) return false;
  if (sDespues_m >= sAntes_m) {
    return sAntes_m < meta_m && sDespues_m >= meta_m;
  }
  return sAntes_m < meta_m || sDespues_m >= meta_m;
}