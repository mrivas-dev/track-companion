import type { Trazado } from "../geometria/index.js";
import type { EntradaMoto, EstadoMoto, ParametrosFisica } from "../fisica/index.js";
import { avanzarMoto, estadoMotoEn } from "../fisica/index.js";
import { puntoEnS } from "../plano/proyeccion.js";
import {
  avanzarCronometro,
  avanzarSalidas,
  estadoCronometroInicial,
  estadoSalidasInicial,
  reiniciarTanda,
} from "../tanda/index.js";
import type { EstadoCronometro, VueltaCerrada } from "../tanda/index.js";
import {
  estaEnTrazado,
  posicionSalida_m,
  proyectarAlEje,
  rumboEnS,
} from "../trazado/index.js";
import type { EstadoSalidas } from "../tanda/index.js";

export interface EstadoSimulacion {
  tiempo_ms: number;
  moto: EstadoMoto;
  cronometro: EstadoCronometro;
  salidas: EstadoSalidas;
  s_m: number;
  trazado: Trazado;
  params: ParametrosFisica;
  /** Última vuelta cerrada en el paso anterior (para HUD). */
  ultimaVueltaCerrada: VueltaCerrada | null;
}

export function crearSimulacion(trazado: Trazado, params: ParametrosFisica): EstadoSimulacion {
  const s0 = posicionSalida_m(trazado, params.posicion_salida_antes_meta_m);
  const punto = puntoEnS(trazado, s0);
  const rumbo = rumboEnS(trazado, s0);
  return {
    tiempo_ms: 0,
    moto: estadoMotoEn(punto, rumbo),
    cronometro: estadoCronometroInicial(0),
    salidas: estadoSalidasInicial(),
    s_m: s0,
    trazado,
    params,
    ultimaVueltaCerrada: null,
  };
}

export function reiniciarSimulacion(estado: EstadoSimulacion): EstadoSimulacion {
  const t = estado.tiempo_ms;
  const s0 = posicionSalida_m(estado.trazado, estado.params.posicion_salida_antes_meta_m);
  const punto = puntoEnS(estado.trazado, s0);
  const rumbo = rumboEnS(estado.trazado, s0);
  const vueltas = estado.cronometro.vueltasCerradas;
  return {
    ...estado,
    moto: estadoMotoEn(punto, rumbo),
    cronometro: reiniciarTanda(estado.cronometro, t),
    salidas: estadoSalidasInicial(),
    s_m: s0,
    ultimaVueltaCerrada: vueltas.at(-1) ?? null,
  };
}

export function pasoSimulacion(
  estado: EstadoSimulacion,
  entrada: EntradaMoto,
  dt_s: number,
  factorTiempo = 1,
): EstadoSimulacion {
  const dt = dt_s * factorTiempo;
  const sAntes = estado.s_m;
  const enTrazadoAntes = estaEnTrazado(
    estado.trazado,
    estado.moto.posicion,
    estado.params.margen_salida_m,
  );

  let moto = avanzarMoto(estado.moto, entrada, dt, estado.params, enTrazadoAntes);
  const enTrazadoDespues = estaEnTrazado(
    estado.trazado,
    moto.posicion,
    estado.params.margen_salida_m,
  );

  let salidas = avanzarSalidas(
    estado.salidas,
    enTrazadoDespues,
    dt,
    estado.params.fin_salida_s,
  );

  const { s_m } = proyectarAlEje(estado.trazado, moto.posicion);
  const tiempo_ms = estado.tiempo_ms + dt * 1000;

  let cronometro = {
    ...estado.cronometro,
    salidasVueltaActual: salidas.salidasEnVuelta,
  };

  const pasoCrono = avanzarCronometro(
    cronometro,
    estado.trazado,
    sAntes,
    s_m,
    tiempo_ms,
    moto.posicion,
    estado.params.penalizacion_salida_s,
  );
  cronometro = pasoCrono.estado;

  if (pasoCrono.vueltaCerrada !== null || pasoCrono.terminoVueltaSalida) {
    salidas = estadoSalidasInicial();
    cronometro = { ...cronometro, salidasVueltaActual: 0 };
  }

  return {
    ...estado,
    tiempo_ms,
    moto,
    cronometro,
    salidas,
    s_m,
    ultimaVueltaCerrada: pasoCrono.vueltaCerrada,
  };
}