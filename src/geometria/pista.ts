import type { ArchivoPista, ParametrosCorreccion, Pista, Trazado } from "./tipos.js";

/** Valida el archivo de pista y lo normaliza. Lanza `ErrorPista` si no sirve. */
export function validarArchivoPista(datos: unknown): Pista {
  void datos;
  throw new Error("validarArchivoPista: no implementado");
}

/**
 * Entrada principal del módulo: del archivo de pista al trazado completo, con
 * meta, sectores, bordes, línea óptima y versión.
 */
export function construirTrazado(
  archivo: ArchivoPista,
  parametros?: ParametrosCorreccion,
): Trazado {
  void archivo;
  void parametros;
  throw new Error("construirTrazado: no implementado");
}
