import { ErrorPista, PARAMETROS_POR_DEFECTO, PUNTOS_MINIMOS } from "./tipos.js";
import type { ArchivoPista, ParametrosCorreccion, Pista, Punto, Trazado } from "./tipos.js";
import { corregirTrazo } from "./correccion.js";
import { marcarMetaYSectores } from "./marcas.js";
import { calcularVersionTrazado } from "./version.js";

/** `true` si el valor es un objeto JSON con claves (ni `null` ni un arreglo). */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/** `true` si el valor es un par `[x, z]` de números finitos. */
function esPunto(valor: unknown): valor is Punto {
  if (!Array.isArray(valor) || valor.length !== 2) return false;
  const [x, z] = valor as readonly unknown[];
  return typeof x === "number" && typeof z === "number" && Number.isFinite(x) && Number.isFinite(z);
}

/**
 * Valida el archivo de pista y lo normaliza. Lanza `ErrorPista` si no sirve.
 *
 * Es la puerta de entrada del módulo: recibe lo que salió de un `JSON.parse`,
 * así que no confía en nada y devuelve una `Pista` ya tipada. Los mensajes son
 * para mostrar al usuario, en español.
 */
export function validarArchivoPista(datos: unknown): Pista {
  if (!esObjeto(datos)) {
    throw new ErrorPista("formato", "El archivo de pista no es un objeto JSON válido.");
  }

  const { id, nombre, centerline, ancho_m: ancho, meta_m: meta } = datos;

  if (!Array.isArray(centerline)) {
    throw new ErrorPista(
      "formato",
      'El archivo de pista no trae la lista de puntos del trazo en "centerline".',
    );
  }
  if (typeof ancho !== "number") {
    throw new ErrorPista("formato", 'El archivo de pista no trae un ancho numérico en "ancho_m".');
  }
  // La meta es opcional: si el archivo no la trae, se asume el origen del trazo
  // (asunción del spec 001). Si viene, tiene que ser un número válido.
  const meta_m = meta === undefined ? 0 : meta;
  if (typeof meta_m !== "number") {
    throw new ErrorPista("formato", 'El archivo de pista no trae una meta numérica en "meta_m".');
  }

  const trazo = centerline.map((punto) => {
    if (!esPunto(punto)) {
      throw new ErrorPista(
        "pocos-puntos",
        "El trazo tiene un punto inválido: cada punto es un par de números finitos [x, z].",
      );
    }
    return punto;
  });

  if (trazo.length < PUNTOS_MINIMOS) {
    throw new ErrorPista(
      "pocos-puntos",
      `El trazo tiene ${trazo.length} puntos y un circuito necesita al menos ${PUNTOS_MINIMOS}.`,
    );
  }

  if (!Number.isFinite(ancho) || ancho <= 0) {
    throw new ErrorPista(
      "ancho-invalido",
      `El ancho de la pista tiene que ser un número mayor que 0; llegó ${String(ancho)}.`,
    );
  }

  if (!Number.isFinite(meta_m) || meta_m < 0) {
    throw new ErrorPista(
      "meta-invalida",
      `La meta tiene que ser una distancia en metros mayor o igual a 0; llegó ${String(meta_m)}.`,
    );
  }

  const lineaOptima = validarLineaOptima(datos.linea_optima);

  return {
    id: typeof id === "string" ? id : "",
    nombre: typeof nombre === "string" ? nombre : "",
    ancho_m: ancho,
    trazo: sinPuntoDeCierre(trazo),
    meta_m,
    linea_optima: lineaOptima,
    activa: datos.activa !== false,
  };
}

/**
 * El archivo puede traer el primer punto repetido al final; la `Pista` no. Se
 * compara con igualdad exacta: es el mismo par de números del archivo.
 */
function sinPuntoDeCierre(trazo: readonly Punto[]): Punto[] {
  const primero = trazo[0];
  const ultimo = trazo[trazo.length - 1];
  if (trazo.length > 1 && primero !== undefined && ultimo !== undefined) {
    if (primero[0] === ultimo[0] && primero[1] === ultimo[1]) return trazo.slice(0, -1);
  }
  return [...trazo];
}

/** La línea óptima es opcional; si viene, es una lista de puntos finitos. */
function validarLineaOptima(valor: unknown): readonly Punto[] | null {
  if (valor === undefined || valor === null) return null;
  if (!Array.isArray(valor)) {
    throw new ErrorPista("formato", 'La línea óptima del archivo no es una lista de puntos.');
  }
  return valor.map((punto) => {
    if (!esPunto(punto)) {
      throw new ErrorPista(
        "formato",
        "La línea óptima tiene un punto inválido: cada punto es un par de números finitos [x, z].",
      );
    }
    return punto;
  });
}

/**
 * Entrada principal del módulo: del archivo de pista al trazado completo, con
 * meta, sectores, bordes, línea óptima y versión.
 *
 * Valida el archivo acá adentro, no en el llamador: es la única puerta de
 * entrada, así que ningún consumidor futuro puede saltearse la validación y
 * recibir geometría de un archivo roto (FR-001, casos borde del spec).
 *
 * Compone las tres piezas ya implementadas —corrección (#11), meta y sectores
 * (#13) y versión (#12)— sin reimplementar geometría. Es determinista: no lee
 * nada fuera del archivo y los parámetros, así que dos cargas dan el mismo
 * resultado bit a bit (SC-001).
 *
 * Si el trazado sigue plegado después de corregir, no hay geometría jugable que
 * ofrecer y lanza `ErrorPista` con `trazado-plegado`.
 */
export function construirTrazado(
  archivo: ArchivoPista,
  parametros: ParametrosCorreccion = PARAMETROS_POR_DEFECTO,
): Trazado {
  const pista = validarArchivoPista(archivo);
  const geometria = corregirTrazo(pista.trazo, pista.ancho_m, parametros);

  if (geometria.diagnostico.plegado) {
    throw new ErrorPista(
      "trazado-plegado",
      "El trazado se pliega sobre sí mismo después de corregirlo: la pista no se puede cargar.",
    );
  }

  const { meta, sectores } = marcarMetaYSectores(geometria, pista.meta_m);

  return {
    pistaId: pista.id,
    nombre: pista.nombre,
    version: calcularVersionTrazado(pista.trazo, pista.ancho_m, parametros),
    ancho_m: pista.ancho_m,
    parametros: { ...parametros },
    eje: geometria.eje,
    s: geometria.s,
    longitud_m: geometria.longitud_m,
    meta,
    sectores,
    bordes: geometria.bordes,
    lineaOptima: pista.linea_optima ?? geometria.eje,
    diagnostico: geometria.diagnostico,
  };
}
