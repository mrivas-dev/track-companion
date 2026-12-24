import {
  PARAMETROS_CONTEO_SALIDAS,
  TELEMETRIA_HZ,
  estaFueraDelTrazado,
  type Trazado,
} from "../geometria/index.js";
import type { FilaTelemetria } from "../vuelta/tipos.js";

/** Punto del eje a una distancia `s_m` (normalizada al circuito). */
export function puntoEnEje(trazado: Trazado, s_m: number): [number, number] {
  const longitud = trazado.longitud_m;
  let s = s_m % longitud;
  if (s < 0) s += longitud;
  const n = trazado.eje.length;
  for (let i = 0; i < n; i += 1) {
    const s0 = trazado.s[i]!;
    const s1 = i + 1 < n ? trazado.s[i + 1]! : longitud;
    if (s >= s0 && s <= s1 + 1e-9) {
      const a = trazado.eje[i]!;
      const b = trazado.eje[(i + 1) % n]!;
      const t = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
      return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])] as [number, number];
    }
  }
  const primero = trazado.eje[0]!;
  return [primero[0], primero[1]];
}

/** Telemetría sintética a 20 Hz siguiendo el eje (vuelta limpia). */
export function telemetriaLimpiaSobreEje(
  trazado: Trazado,
  tiempo_ms: number,
  v_kmh = 60,
): FilaTelemetria[] {
  const paso_ms = 1000 / TELEMETRIA_HZ;
  const filas: FilaTelemetria[] = [];
  const n = Math.floor(tiempo_ms / paso_ms) + 1;
  for (let i = 0; i < n; i += 1) {
    const t_ms = Math.min(i * paso_ms, tiempo_ms);
    const frac = t_ms / tiempo_ms;
    const s = frac * trazado.longitud_m;
    const [x, z] = puntoEnEje(trazado, s);
    filas.push([Math.round(t_ms), x, z, v_kmh, 0]);
  }
  const ultima = filas[filas.length - 1]!;
  if (ultima[0] !== tiempo_ms) {
    const [x, z] = puntoEnEje(trazado, trazado.longitud_m);
    filas.push([tiempo_ms, x, z, v_kmh, 0]);
  }
  return filas;
}

function puntoFueraDelTrazado(trazado: Trazado, semilla: [number, number]): [number, number] {
  const pasos = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15];
  for (const d of pasos) {
    for (const dx of [-d, 0, d]) {
      for (const dz of [-d, 0, d]) {
        if (dx === 0 && dz === 0) continue;
        const cand: [number, number] = [semilla[0] + dx, semilla[1] + dz];
        if (estaFueraDelTrazado(trazado, cand, PARAMETROS_CONTEO_SALIDAS.margenSalida_m)) {
          return cand;
        }
      }
    }
  }
  return [semilla[0] + 15, semilla[1]];
}

/** Inserta un tramo fuera del trazado (para pruebas y demos). */
export function telemetriaConExcursionFuera(
  trazado: Trazado,
  tiempo_ms: number,
  duracionExcursion_s = 0.8,
): FilaTelemetria[] {
  const base = [...telemetriaLimpiaSobreEje(trazado, tiempo_ms)];
  const mitad = Math.floor(base.length / 2);
  const muestrasExcursion = Math.ceil(duracionExcursion_s * TELEMETRIA_HZ);
  for (let i = mitad; i < Math.min(mitad + muestrasExcursion, base.length); i += 1) {
    const m = base[i]!;
    const fuera = puntoFueraDelTrazado(trazado, [m[1], m[2]]);
    base[i] = [m[0], fuera[0], fuera[1], m[3], m[4]];
  }
  return base;
}