import type { GeometriaCorregida, MarcaSectores } from "./tipos.js";

/**
 * Ubica la meta en metros a lo largo del trazado y divide el circuito en tres
 * sectores de igual largo que empiezan en la meta (FR-005, FR-006).
 */
export function marcarMetaYSectores(geometria: GeometriaCorregida, meta_m: number): MarcaSectores {
  void geometria;
  void meta_m;
  throw new Error("marcarMetaYSectores: no implementado");
}
