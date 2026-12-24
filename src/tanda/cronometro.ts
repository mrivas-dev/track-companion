import type { Sector, Trazado } from "../geometria/index.js";
import { cruzoMetaAdelante, normalizarS } from "../trazado/localizacion.js";
import { esLimpia, tiempoCorregidoS } from "./tiempo.js";
import type { EstadoCronometro, FaseTanda, MuestraTelemetria, VueltaCerrada } from "./modelo.js";

export function estadoCronometroInicial(tiempo_ms: number): EstadoCronometro {
  const t = tiempo_ms;
  return {
    fase: "vuelta-salida",
    inicioVuelta_ms: t,
    inicioSector_ms: [t, t, t],
    sectorActual: 1,
    ultimoSectorCerrado_ms: null,
    salidasVueltaActual: 0,
    vueltasCerradas: [],
    telemetriaVuelta: [],
    ultimaTelemetria_ms: 0,
  };
}

function indiceSector(s_m: number, sectores: readonly Sector[], longitud_m: number): 1 | 2 | 3 {
  const s = normalizarS(s_m, longitud_m);
  for (const sec of sectores) {
    const enRango =
      sec.inicio_m <= sec.fin_m
        ? s >= sec.inicio_m && s < sec.fin_m
        : s >= sec.inicio_m || s < sec.fin_m;
    if (enRango) return sec.numero;
  }
  return 3;
}

function cerrarVuelta(
  estado: EstadoCronometro,
  tiempo_ms: number,
  penalizacion_salida_s: number,
): { estado: EstadoCronometro; vuelta: VueltaCerrada | null } {
  if (estado.fase !== "cronometrando") {
    return { estado, vuelta: null };
  }

  const tiempoVuelta_ms = tiempo_ms - estado.inicioVuelta_ms;
  const sectores_ms: [number, number, number] = [
    estado.inicioSector_ms[1] - estado.inicioVuelta_ms,
    estado.inicioSector_ms[2] - estado.inicioSector_ms[1],
    tiempo_ms - estado.inicioSector_ms[2],
  ];
  const salidas = estado.salidasVueltaActual;
  const tiempoCorregido_ms =
    tiempoCorregidoS(tiempoVuelta_ms / 1000, salidas, penalizacion_salida_s) * 1000;

  const vuelta: VueltaCerrada = {
    tiempoVuelta_ms,
    sectores_ms,
    salidas,
    es_limpia: esLimpia(salidas),
    tiempoCorregido_ms,
    telemetria: estado.telemetriaVuelta,
  };

  const nuevo: EstadoCronometro = {
    fase: "cronometrando",
    inicioVuelta_ms: tiempo_ms,
    inicioSector_ms: [tiempo_ms, tiempo_ms, tiempo_ms],
    sectorActual: 1,
    ultimoSectorCerrado_ms: null,
    salidasVueltaActual: 0,
    vueltasCerradas: [...estado.vueltasCerradas, vuelta],
    telemetriaVuelta: [],
    ultimaTelemetria_ms: 0,
  };

  return { estado: nuevo, vuelta };
}

export interface PasoCronometro {
  estado: EstadoCronometro;
  vueltaCerrada: VueltaCerrada | null;
  /** La vuelta de salida terminó en este paso (cronómetro arranca). */
  terminoVueltaSalida: boolean;
}

/**
 * Avanza el cronómetro al cruzar meta o cambiar de sector.
 */
export function avanzarCronometro(
  estado: EstadoCronometro,
  trazado: Trazado,
  sAntes_m: number,
  sDespues_m: number,
  tiempo_ms: number,
  punto: MuestraTelemetria,
  penalizacion_salida_s: number,
  frecuenciaTelemetria_ms = 50,
): PasoCronometro {
  let actual = estado;
  let vueltaCerrada: VueltaCerrada | null = null;
  let terminoVueltaSalida = false;

  const cruzo = cruzoMetaAdelante(
    sAntes_m,
    sDespues_m,
    trazado.meta.s_m,
    trazado.longitud_m,
  );

  if (cruzo) {
    if (actual.fase === "vuelta-salida") {
      actual = {
        ...actual,
        fase: "cronometrando",
        inicioVuelta_ms: tiempo_ms,
        inicioSector_ms: [tiempo_ms, tiempo_ms, tiempo_ms],
        sectorActual: 1,
        telemetriaVuelta: [],
        ultimaTelemetria_ms: 0,
      };
      terminoVueltaSalida = true;
    } else {
      const cerrado = cerrarVuelta(actual, tiempo_ms, penalizacion_salida_s);
      actual = cerrado.estado;
      vueltaCerrada = cerrado.vuelta;
    }
  }

  if (actual.fase === "cronometrando") {
    const sectorNuevo = indiceSector(sDespues_m, trazado.sectores, trazado.longitud_m);
    if (sectorNuevo !== actual.sectorActual) {
      const inicios = [...actual.inicioSector_ms] as [number, number, number];
      const inicioSectorAnterior = actual.inicioSector_ms[actual.sectorActual - 1] ?? tiempo_ms;
      const ultimoSectorCerrado_ms = tiempo_ms - inicioSectorAnterior;
      inicios[sectorNuevo - 1] = tiempo_ms;
      actual = {
        ...actual,
        sectorActual: sectorNuevo,
        inicioSector_ms: inicios,
        ultimoSectorCerrado_ms,
      };
    }

    if (
      actual.telemetriaVuelta.length === 0 ||
      tiempo_ms - actual.ultimaTelemetria_ms >= frecuenciaTelemetria_ms
    ) {
      actual = {
        ...actual,
        telemetriaVuelta: [...actual.telemetriaVuelta, punto],
        ultimaTelemetria_ms: tiempo_ms,
      };
    }
  }

  return { estado: actual, vueltaCerrada, terminoVueltaSalida };
}

/**
 * Reinicia la tanda: vuelta de salida, sin cerrar la vuelta incompleta.
 * Las vueltas ya cerradas se conservan (spec 002 US4).
 */
export function reiniciarTanda(estado: EstadoCronometro, tiempo_ms: number): EstadoCronometro {
  return { ...estadoCronometroInicial(tiempo_ms), vueltasCerradas: estado.vueltasCerradas };
}

export function faseLegible(fase: FaseTanda): string {
  return fase === "vuelta-salida" ? "Vuelta de salida" : "Cronometrando";
}