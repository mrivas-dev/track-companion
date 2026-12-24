import type { MuestraTelemetria } from "../geometria/index.js";

/** Penalización fija por salida (PRD: 2 s). */
export const PENALIZACION_SALIDA_MS = 2000;

/** Formato de telemetría en la API (PRD sección 9.1). */
export type FilaTelemetria = readonly [t_ms: number, x: number, z: number, v_kmh: number, inclinacion_grados: number];

export interface EnvioVuelta {
  id: string;
  track_id: string;
  version_trazado: string;
  tiempo_ms: number;
  sectores_ms: readonly [number, number, number];
  salidas: number;
  telemetria: readonly FilaTelemetria[];
  evento_id?: string | null;
}

export type EstadoVuelta = "aceptada" | "rechazada";

/** Vuelta ya validada y persistida. */
export interface VueltaGuardada {
  id: string;
  track_id: string;
  version_trazado: string;
  piloto_id: string;
  evento_id: string | null;
  tiempo_ms: number;
  sectores_ms: [number, number, number];
  salidas_cliente: number;
  salidas_servidor: number;
  salidas: number;
  tiempo_corregido_ms: number;
  es_limpia: boolean;
  estado: EstadoVuelta;
  motivo_rechazo: string | null;
  competitiva: boolean;
  creado_en: string;
}

export interface SesionPiloto {
  piloto_id: string;
  alias: string;
  evento_id: string | null;
}

export function filasATelemetria(filas: readonly FilaTelemetria[]): MuestraTelemetria[] {
  return filas.map(([t_ms, x, z]) => ({ t_ms, x, z }));
}