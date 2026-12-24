import type { Punto } from "../geometria/index.js";
import type { ParametrosFisica } from "./parametros.js";

export interface EntradaMoto {
  gas: number;
  freno: number;
  /** Pedido de giro −1…1 (izquierda positivo en sentido horario visto desde arriba). */
  giro: number;
}

export interface EstadoMoto {
  posicion: Punto;
  /** Rumbo en radianes (`atan2` de la velocidad, 0 = norte +Z). */
  rumbo: number;
  velocidad_ms: number;
  /** Giro pedido suavizado −1…1. */
  giroPedido: number;
}

export function estadoMotoEn(posicion: Punto, rumbo: number): EstadoMoto {
  return { posicion, rumbo, velocidad_ms: 0, giroPedido: 0 };
}

function kmh_a_ms(kmh: number): number {
  return (kmh * 1000) / 3600;
}

function limitar(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Un paso de física arcade (ADR 0007): el límite de curva es el agarre lateral
 * sobre el recorrido real, no el radio del trazado.
 */
export function avanzarMoto(
  estado: EstadoMoto,
  entrada: EntradaMoto,
  dt_s: number,
  params: ParametrosFisica,
  enTrazado: boolean,
): EstadoMoto {
  const velMax = kmh_a_ms(params.vel_max_kmh);
  let v = estado.velocidad_ms;

  const gas = limitar(entrada.gas, 0, 1);
  const freno = limitar(entrada.freno, 0, 1);

  if (freno > 0) {
    v -= params.frenado_ms2 * freno * dt_s;
  } else if (gas > 0) {
    v += params.aceleracion_ms2 * gas * dt_s;
  } else {
    v -= params.desaceleracion_rodar_ms2 * dt_s;
  }

  if (!enTrazado) {
    v *= Math.pow(params.penalizacion_fuera_pista, dt_s);
  }

  v = limitar(v, 0, velMax);

  const giroObjetivo = limitar(entrada.giro, -1, 1);
  const pasoGiro = Math.min(1, dt_s / Math.max(params.rampa_giro_s, 1e-6));
  const giroPedido = estado.giroPedido + (giroObjetivo - estado.giroPedido) * pasoGiro;

  const giroMaxRadS = (params.giro_max_grados_s * Math.PI) / 180;
  const giroPedidoRadS = giroPedido * giroMaxRadS;

  /** Radio mínimo por agarre: v² / a_lat. Si v≈0, giro libre. */
  const aLat = params.aceleracion_lateral_max_ms2;
  const radioMinGrip = v > 0.5 ? (v * v) / aLat : Number.POSITIVE_INFINITY;

  const curvaturaPedida = Math.abs(giroPedidoRadS) / Math.max(v, 0.5);
  const radioPedido = curvaturaPedida > 1e-9 ? 1 / curvaturaPedida : Number.POSITIVE_INFINITY;

  let giroAplicadoRadS = giroPedidoRadS;
  if (radioPedido < radioMinGrip) {
    const curvaturaMax = 1 / radioMinGrip;
    giroAplicadoRadS = Math.sign(giroPedidoRadS) * curvaturaMax * v;
  }

  const rumbo = estado.rumbo + giroAplicadoRadS * dt_s;
  const sinR = Math.sin(rumbo);
  const cosR = Math.cos(rumbo);

  const posicion: Punto = [
    estado.posicion[0] + sinR * v * dt_s,
    estado.posicion[1] + cosR * v * dt_s,
  ];

  return { posicion, rumbo, velocidad_ms: v, giroPedido };
}

/** Radio de giro mínimo por agarre a la velocidad dada (metros). */
export function radioMinimoPorAgarre(velocidad_ms: number, a_lat_ms2: number): number {
  if (velocidad_ms <= 0) return Number.POSITIVE_INFINITY;
  return (velocidad_ms * velocidad_ms) / a_lat_ms2;
}