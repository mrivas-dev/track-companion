/** Telemetría a 20 Hz: posición en metros [x, z] en un instante. */
export type MuestraTelemetria = readonly [number, number];

/** Vuelta cerrada en una tanda (meta a meta). */
export interface VueltaCerrada {
  tiempoVuelta_ms: number;
  sectores_ms: readonly [number, number, number];
  salidas: number;
  es_limpia: boolean;
  tiempoCorregido_ms: number;
  telemetria: readonly MuestraTelemetria[];
}

export type FaseTanda = "vuelta-salida" | "cronometrando";

export interface EstadoCronometro {
  fase: FaseTanda;
  /** Inicio de la vuelta en curso (o de la vuelta de salida) en ms de simulación. */
  inicioVuelta_ms: number;
  /** Inicios de cada sector [1,2,3] dentro de la vuelta cronometrada. */
  inicioSector_ms: readonly [number, number, number];
  sectorActual: 1 | 2 | 3;
  /** Duración del último sector cerrado en la vuelta en curso (ms). */
  ultimoSectorCerrado_ms: number | null;
  salidasVueltaActual: number;
  /** Vueltas ya cerradas en esta tanda. */
  vueltasCerradas: readonly VueltaCerrada[];
  /** Telemetría de la vuelta cronometrada en curso (20 Hz). */
  telemetriaVuelta: readonly MuestraTelemetria[];
  /** Último instante de muestra de telemetría (ms). */
  ultimaTelemetria_ms: number;
}