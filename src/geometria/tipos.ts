/**
 * Contrato del módulo de geometría (ADR 0003, ADR 0005).
 *
 * Vocabulario (GLOSSARY.md): **trazo** son los puntos crudos del archivo;
 * **trazado** es la geometría jugable que sale de corregirlo; **versión de
 * trazado** identifica ese trazado concreto.
 *
 * Este archivo es solo tipos y constantes: no importa nada del motor 3D y no
 * tiene efectos. El módulo completo es TypeScript puro y determinista, para que
 * el juego y el servidor obtengan exactamente el mismo resultado.
 */

/** Punto del plano de la pista, en metros: `[x (este), z (norte)]`. */
export type Punto = readonly [number, number];

/** Archivo de pista tal como viene del JSON (PRD, sección 8.2). */
export interface ArchivoPista {
  id: string;
  nombre: string;
  /** Dato de referencia: la geometría se mide sobre el trazado, no acá. */
  longitud_m: number;
  ancho_m: number;
  /** El trazo crudo, en metros, en el orden del sentido de marcha. */
  centerline: readonly Punto[];
  /** Posición de la meta en metros a lo largo del trazado desde el punto 0. */
  meta_m: number;
  /** Referencia visual opcional (FR-010). Si falta, no se muestra línea óptima. */
  linea_optima?: readonly Punto[];
}

/** Pista validada, lista para corregir. */
export interface Pista {
  id: string;
  nombre: string;
  ancho_m: number;
  /** El trazo crudo, ya validado, sin el punto de cierre repetido. */
  trazo: readonly Punto[];
  meta_m: number;
  linea_optima: readonly Punto[] | null;
}

/**
 * Parámetros de la corrección trazo → trazado.
 *
 * Todos entran en la versión de trazado: cambiar cualquiera cambia la
 * geometría, así que tiene que cambiar la versión (ADR 0005).
 */
export interface ParametrosCorreccion {
  /** Versión del algoritmo. Subirla es el gesto explícito de cambiar el algoritmo. */
  versionAlgoritmo: string;
  /** Paso del remuestreo del eje corregido, en metros. */
  pasoRemuestreo_m: number;
  /** Radio mínimo de la línea central, en metros. Debe superar el medio ancho. */
  radioMinimo_m: number;
  /** Tensión del Catmull-Rom cerrado (0.5 = centrípeta). */
  tensionCatmullRom: number;
}

export const PARAMETROS_POR_DEFECTO: ParametrosCorreccion = {
  versionAlgoritmo: "2",
  pasoRemuestreo_m: 2,
  radioMinimo_m: 10,
  tensionCatmullRom: 0.5,
};

/** Marca de meta sobre el trazado. */
export interface MarcaMeta {
  /** Distancia a lo largo del trazado, normalizada a `[0, longitud_m)`. */
  s_m: number;
  /** Punto del eje donde cae la meta. */
  punto: Punto;
  /** Rumbo de la tangente en la meta, en radianes (`atan2(dx, dz)`). */
  rumbo: number;
}

/**
 * Uno de los tres tramos de igual largo del trazado (RF-006, D20).
 *
 * El tramo recorre el circuito en el sentido de marcha desde `inicio_m` hasta
 * `fin_m`; si `fin_m` es menor que `inicio_m`, el tramo cruza el punto 0.
 */
export interface Sector {
  numero: 1 | 2 | 3;
  inicio_m: number;
  fin_m: number;
  largo_m: number;
}

/** Resultado de la corrección, para diagnosticar el trazado sin adivinar. */
export interface Diagnostico {
  /** Radio de curvatura mínimo encontrado en el eje, en metros. */
  radioMinimo_m: number;
  /** `true` si algún borde del trazado se pliega sobre sí mismo. */
  plegado: boolean;
}

/** El eje corregido con su ancho ya aplicado: la geometría, sin meta ni versión. */
export interface GeometriaCorregida {
  /** Eje cerrado, sin repetir el primer punto al final. */
  eje: readonly Punto[];
  /** Distancia acumulada desde `eje[0]` hasta cada punto del eje. */
  s: readonly number[];
  longitud_m: number;
  bordes: {
    izquierdo: readonly Punto[];
    derecho: readonly Punto[];
  };
  diagnostico: Diagnostico;
}

/** Meta y los tres sectores de igual largo, ya ubicados sobre el eje. */
export interface MarcaSectores {
  meta: MarcaMeta;
  sectores: readonly Sector[];
}

/**
 * Geometría jugable de una pista.
 *
 * Invariantes:
 * - `eje` es un circuito cerrado sin repetir el primer punto al final: el
 *   segmento `i` va de `eje[i]` a `eje[(i + 1) % eje.length]`.
 * - `s[i]` es la distancia acumulada desde `eje[0]` hasta `eje[i]`; `s[0]` es 0
 *   y `longitud_m` es la suma de todos los segmentos, incluido el de cierre.
 * - `bordes.izquierdo` y `bordes.derecho` tienen un punto por punto del eje,
 *   desplazados `ancho_m / 2` hacia cada lado del sentido de marcha.
 * - Todo es función pura del archivo y de los parámetros: dos cargas del mismo
 *   archivo dan el mismo trazado, la misma meta, los mismos sectores y la misma
 *   versión.
 */
export interface Trazado {
  pistaId: string;
  nombre: string;
  version: string;
  ancho_m: number;
  parametros: ParametrosCorreccion;
  eje: readonly Punto[];
  s: readonly number[];
  longitud_m: number;
  meta: MarcaMeta;
  sectores: readonly Sector[];
  bordes: {
    izquierdo: readonly Punto[];
    derecho: readonly Punto[];
  };
  /** La línea óptima del archivo, o `null` si el archivo no la trae (FR-010). */
  lineaOptima: readonly Punto[] | null;
  diagnostico: Diagnostico;
}

export type CodigoErrorPista =
  | "formato"
  | "pocos-puntos"
  | "ancho-invalido"
  | "meta-invalida"
  | "trazado-plegado"
  | "radio-imposible";

/** Error de carga de pista. El mensaje es para mostrar al usuario, en español. */
export class ErrorPista extends Error {
  readonly codigo: CodigoErrorPista;

  constructor(codigo: CodigoErrorPista, mensaje: string) {
    super(mensaje);
    this.name = "ErrorPista";
    this.codigo = codigo;
  }
}

/** Puntos mínimos para que un circuito cerrado tenga sentido. */
export const PUNTOS_MINIMOS = 8;
