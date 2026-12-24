import type { VueltaGuardada } from "../vuelta/tipos.js";

export interface AlmacenVueltas {
  buscarPorId(id: string): VueltaGuardada | undefined;
  guardar(vuelta: VueltaGuardada): void;
  listarPorPiloto(piloto_id: string, track_id: string): VueltaGuardada[];
  listarCompetitivas(track_id: string, version_trazado: string): VueltaGuardada[];
  contarFilas(): number;
}

/** Almacén en memoria para desarrollo y pruebas. */
export class AlmacenEnMemoria implements AlmacenVueltas {
  private readonly filas = new Map<string, VueltaGuardada>();

  buscarPorId(id: string): VueltaGuardada | undefined {
    return this.filas.get(id);
  }

  guardar(vuelta: VueltaGuardada): void {
    this.filas.set(vuelta.id, vuelta);
  }

  listarPorPiloto(piloto_id: string, track_id: string): VueltaGuardada[] {
    return [...this.filas.values()].filter(
      (v) => v.piloto_id === piloto_id && v.track_id === track_id,
    );
  }

  listarCompetitivas(track_id: string, version_trazado: string): VueltaGuardada[] {
    return [...this.filas.values()].filter(
      (v) =>
        v.track_id === track_id &&
        v.version_trazado === version_trazado &&
        v.competitiva &&
        v.estado === "aceptada",
    );
  }

  contarFilas(): number {
    return this.filas.size;
  }
}