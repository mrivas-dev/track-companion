/**
 * Conteo de salidas de pista: un episodio fuera-y-vuelta (spec 002, FR-006).
 *
 * Mientras sigue fuera no se acumulan salidas extra; al volver y salir otra vez,
 * cuenta otra.
 */

export interface EstadoSalidas {
  fuera: boolean;
  /** Segundos acumulados dentro del trazado desde que salió. */
  tiempoDentroDesdeSalida_s: number;
  salidasEnVuelta: number;
}

export function estadoSalidasInicial(): EstadoSalidas {
  return { fuera: false, tiempoDentroDesdeSalida_s: 0, salidasEnVuelta: 0 };
}

/**
 * Avanza el conteo un paso de simulación.
 *
 * @param finSalida_s Tiempo continuo dentro para dar el episodio por terminado.
 */
export function avanzarSalidas(
  estado: EstadoSalidas,
  enTrazado: boolean,
  dt_s: number,
  finSalida_s: number,
): EstadoSalidas {
  if (!estado.fuera && !enTrazado) {
    return {
      fuera: true,
      tiempoDentroDesdeSalida_s: 0,
      salidasEnVuelta: estado.salidasEnVuelta + 1,
    };
  }

  if (estado.fuera && enTrazado) {
    const acum = estado.tiempoDentroDesdeSalida_s + dt_s;
    if (acum >= finSalida_s) {
      return { fuera: false, tiempoDentroDesdeSalida_s: 0, salidasEnVuelta: estado.salidasEnVuelta };
    }
    return { ...estado, tiempoDentroDesdeSalida_s: acum };
  }

  if (estado.fuera && !enTrazado) {
    return { ...estado, tiempoDentroDesdeSalida_s: 0 };
  }

  return estado;
}