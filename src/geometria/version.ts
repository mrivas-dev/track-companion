import { constantesCorreccionCanonicas } from "./correccion.js";
import type { ParametrosCorreccion, Punto } from "./tipos.js";
import { sinPuntoDeCierre } from "./trazo.js";

/**
 * Versión de trazado: identificador calculado a partir del trazo, el ancho y la
 * versión del algoritmo de corrección (ADR 0005, FR-007, FR-008).
 *
 * Hash: FNV-1a de 32 bits, escrito a mano en TypeScript. No usa `crypto.subtle`
 * (es asíncrono y obligaría a que la carga del trazado lo fuera) ni
 * `node:crypto` (no existe en el navegador). Con 32 bits alcanza para detectar
 * cambios accidentales de geometría; no es una firma criptográfica.
 *
 * Formato: `v<versión del algoritmo>-<8 dígitos hex>`, por ejemplo `v1-3f2a9c41`.
 * La versión del algoritmo va como prefijo además de entrar en el hash, para que
 * se lea de un vistazo en el plano de la pista.
 */
export function calcularVersionTrazado(
  trazo: readonly Punto[],
  ancho_m: number,
  parametros: ParametrosCorreccion,
): string {
  const hash = fnv1a32(entradaCanonica(sinPuntoDeCierre(trazo), ancho_m, parametros));
  return `v${parametros.versionAlgoritmo}-${hash.toString(16).padStart(8, "0")}`;
}

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * Texto del que sale el hash. Es canónico a propósito:
 * - los números van con `toFixed(6)`, así el último bit del float no cambia la versión;
 * - cada dato va en su propia línea con su nombre, así mover un punto no puede
 *   confundirse con mover otro ni con cambiar el ancho;
 * - el largo del trazo va explícito, así agregar o quitar puntos siempre cambia el texto;
 * - entran todos los parámetros que afectan la geometría, porque si uno queda
 *   afuera la versión miente (ADR 0005).
 */
function entradaCanonica(
  trazo: readonly Punto[],
  ancho_m: number,
  parametros: ParametrosCorreccion,
): string {
  const lineas: string[] = [`trazo:${trazo.length}`];

  for (const [x, z] of trazo) {
    lineas.push(`${numeroCanonico(x)},${numeroCanonico(z)}`);
  }

  lineas.push(`ancho_m:${numeroCanonico(ancho_m)}`);
  lineas.push(`versionAlgoritmo:${JSON.stringify(parametros.versionAlgoritmo)}`);
  lineas.push(`pasoRemuestreo_m:${numeroCanonico(parametros.pasoRemuestreo_m)}`);
  lineas.push(`radioMinimo_m:${numeroCanonico(parametros.radioMinimo_m)}`);
  lineas.push(`tensionCatmullRom:${numeroCanonico(parametros.tensionCatmullRom)}`);
  lineas.push(constantesCorreccionCanonicas());

  return lineas.join("\n");
}

/** `toFixed(6)` con una sola forma para el cero: `-0` y `0` dan el mismo texto. */
function numeroCanonico(valor: number): string {
  const texto = valor.toFixed(6);
  return texto === "-0.000000" ? "0.000000" : texto;
}

/** FNV-1a de 32 bits sobre los bytes UTF-8 del texto. */
function fnv1a32(texto: string): number {
  let hash = FNV_OFFSET_BASIS;

  for (const byte of new TextEncoder().encode(texto)) {
    hash = Math.imul(hash ^ byte, FNV_PRIME);
  }

  return hash >>> 0;
}
