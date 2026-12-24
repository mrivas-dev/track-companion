import {
  TELEMETRIA_HZ,
  contarSalidasDesdeTelemetria,
  distanciaLateralAlEje,
  type Trazado,
} from "../geometria/index.js";
import {
  PENALIZACION_SALIDA_MS,
  type EnvioVuelta,
  type SesionPiloto,
  type VueltaGuardada,
  filasATelemetria,
} from "./tipos.js";

const TOLERANCIA_SECTORES_MS = 10;
const MARGEN_VELOCIDAD = 0.8;
const VEL_MAX_MS = 90 / 3.6;
const MIN_MUESTRAS_POR_SEGUNDO = 5;

export interface ContextoValidacion {
  trazado: Trazado;
  versionVigente: string;
  /** Segundos mínimos de vuelta coherente con la longitud del trazado. */
  tiempoMinimo_ms: number;
}

export type ResultadoValidacion =
  | { ok: true; vuelta: VueltaGuardada }
  | { ok: false; codigo: number; motivo: string };

function intervaloEs20Hz(muestras: readonly { t_ms: number }[]): boolean {
  if (muestras.length < 2) return false;
  const esperado = 1000 / TELEMETRIA_HZ;
  for (let i = 1; i < muestras.length; i += 1) {
    const delta = muestras[i]!.t_ms - muestras[i - 1]!.t_ms;
    if (Math.abs(delta - esperado) > 3) return false;
  }
  return true;
}

function recorreCircuito(trazado: Trazado, muestras: readonly { x: number; z: number }[]): boolean {
  if (muestras.length < 10) return false;
  let minS = Number.POSITIVE_INFINITY;
  let maxS = Number.NEGATIVE_INFINITY;
  const n = trazado.eje.length;

  for (const m of muestras) {
    let mejorDist = Number.POSITIVE_INFINITY;
    let mejorS = 0;
    for (let i = 0; i < n; i += 1) {
      const a = trazado.eje[i]!;
      const b = trazado.eje[(i + 1) % n]!;
      const ax = a[0];
      const az = a[1];
      const bx = b[0];
      const bz = b[1];
      const px = m.x;
      const pz = m.z;
      const dx = bx - ax;
      const dz = bz - az;
      const len2 = dx * dx + dz * dz;
      let t = 0;
      if (len2 > 1e-9) {
        t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
      }
      const qx = ax + t * dx;
      const qz = az + t * dz;
      const dist = Math.hypot(px - qx, pz - qz);
      if (dist < mejorDist) {
        mejorDist = dist;
        mejorS = trazado.s[i]! + t * (trazado.s[(i + 1) % n]! - trazado.s[i]!);
      }
    }
    if (mejorS < minS) minS = mejorS;
    if (mejorS > maxS) maxS = mejorS;
  }

  const recorrido = maxS - minS;
  return recorrido >= trazado.longitud_m * 0.4;
}

export function calcularSalidasOficial(salidasServidor: number, salidasCliente: number): number {
  return Math.max(salidasServidor, salidasCliente);
}

export function calcularTiempoCorregido(tiempo_ms: number, salidasOficial: number): number {
  return tiempo_ms + salidasOficial * PENALIZACION_SALIDA_MS;
}

export function tiempoCorregidoHud(tiempo_ms: number, salidasCliente: number): number {
  return calcularTiempoCorregido(tiempo_ms, salidasCliente);
}

export function validarYConstruirVuelta(
  envio: EnvioVuelta,
  sesion: SesionPiloto,
  ctx: ContextoValidacion,
  ahora: Date = new Date(),
): ResultadoValidacion {
  if (envio.track_id !== ctx.trazado.pistaId) {
    return { ok: false, codigo: 422, motivo: "Pista no coincide con el trazado cargado." };
  }

  if (envio.version_trazado !== ctx.versionVigente) {
    return {
      ok: false,
      codigo: 422,
      motivo: "La versión de trazado no es la vigente; la vuelta no entra a competencia.",
    };
  }

  if (envio.tiempo_ms < ctx.tiempoMinimo_ms) {
    return { ok: false, codigo: 422, motivo: "Tiempo de vuelta demasiado corto para esta pista." };
  }

  const sumaSectores = envio.sectores_ms[0] + envio.sectores_ms[1] + envio.sectores_ms[2];
  if (Math.abs(sumaSectores - envio.tiempo_ms) > TOLERANCIA_SECTORES_MS) {
    return { ok: false, codigo: 422, motivo: "La suma de sectores no coincide con el tiempo de vuelta." };
  }

  if (!envio.telemetria.length) {
    return { ok: false, codigo: 422, motivo: "Falta telemetría." };
  }

  const muestras = filasATelemetria(envio.telemetria);
  const duracion_s = envio.tiempo_ms / 1000;
  if (muestras.length / duracion_s < MIN_MUESTRAS_POR_SEGUNDO) {
    return { ok: false, codigo: 422, motivo: "Telemetría con muy pocas muestras para la duración." };
  }

  if (!intervaloEs20Hz(muestras)) {
    return { ok: false, codigo: 422, motivo: "La telemetría no está a 20 Hz fijos." };
  }

  const ultima = muestras[muestras.length - 1]!;
  if (Math.abs(ultima.t_ms - envio.tiempo_ms) > 100) {
    return { ok: false, codigo: 422, motivo: "La telemetría no cubre el tiempo de vuelta." };
  }

  for (const fila of envio.telemetria) {
    const v_ms = fila[3] / 3.6;
    if (v_ms > VEL_MAX_MS * 1.05) {
      return { ok: false, codigo: 422, motivo: "Velocidad fuera de rango en la telemetría." };
    }
  }

  if (!recorreCircuito(ctx.trazado, muestras)) {
    return { ok: false, codigo: 422, motivo: "La telemetría no recorre el circuito." };
  }

  const salidasServidor = contarSalidasDesdeTelemetria(ctx.trazado, muestras);
  const salidas = calcularSalidasOficial(salidasServidor, envio.salidas);
  const tiempo_corregido_ms = calcularTiempoCorregido(envio.tiempo_ms, salidas);
  const es_limpia = salidas === 0;

  const vuelta: VueltaGuardada = {
    id: envio.id,
    track_id: envio.track_id,
    version_trazado: envio.version_trazado,
    piloto_id: sesion.piloto_id,
    evento_id: sesion.evento_id ?? envio.evento_id ?? null,
    tiempo_ms: envio.tiempo_ms,
    sectores_ms: [...envio.sectores_ms],
    salidas_cliente: envio.salidas,
    salidas_servidor: salidasServidor,
    salidas,
    tiempo_corregido_ms,
    es_limpia,
    estado: "aceptada",
    motivo_rechazo: null,
    competitiva: true,
    creado_en: ahora.toISOString(),
  };

  return { ok: true, vuelta };
}

/** Expuesto para tests de coherencia HUD vs servidor. */
export function distanciaRecorridaEnTelemetria(trazado: Trazado, muestras: readonly { x: number; z: number }[]): number {
  if (muestras.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < muestras.length; i += 1) {
    const dx = muestras[i]!.x - muestras[i - 1]!.x;
    const dz = muestras[i]!.z - muestras[i - 1]!.z;
    total += Math.hypot(dx, dz);
  }
  return total;
}

export function puntoMasAlejadoDelEje(trazado: Trazado, muestras: readonly { x: number; z: number }[]): number {
  let max = 0;
  for (const m of muestras) {
    const d = Math.abs(distanciaLateralAlEje(trazado, [m.x, m.z]));
    if (d > max) max = d;
  }
  return max;
}