export interface ParametrosFisica {
  vel_max_kmh: number;
  aceleracion_ms2: number;
  frenado_ms2: number;
  desaceleracion_rodar_ms2: number;
  aceleracion_lateral_max_ms2: number;
  giro_max_grados_s: number;
  penalizacion_fuera_pista: number;
  margen_salida_m: number;
  penalizacion_salida_s: number;
  rampa_giro_s: number;
  fin_salida_s: number;
  posicion_salida_antes_meta_m: number;
}

export function validarParametrosFisica(datos: unknown): ParametrosFisica {
  if (typeof datos !== "object" || datos === null) {
    throw new Error("config/fisica.json inválido");
  }
  const o = datos as Record<string, unknown>;
  const num = (k: string) => {
    const v = o[k];
    if (typeof v !== "number" || !Number.isFinite(v)) {
      throw new Error(`config/fisica.json: falta número válido en "${k}"`);
    }
    return v;
  };
  return {
    vel_max_kmh: num("vel_max_kmh"),
    aceleracion_ms2: num("aceleracion_ms2"),
    frenado_ms2: num("frenado_ms2"),
    desaceleracion_rodar_ms2: num("desaceleracion_rodar_ms2"),
    aceleracion_lateral_max_ms2: num("aceleracion_lateral_max_ms2"),
    giro_max_grados_s: num("giro_max_grados_s"),
    penalizacion_fuera_pista: num("penalizacion_fuera_pista"),
    margen_salida_m: num("margen_salida_m"),
    penalizacion_salida_s: num("penalizacion_salida_s"),
    rampa_giro_s: num("rampa_giro_s"),
    fin_salida_s: num("fin_salida_s"),
    posicion_salida_antes_meta_m: num("posicion_salida_antes_meta_m"),
  };
}