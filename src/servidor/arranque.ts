import type { ArchivoPista } from "../geometria/index.js";
import { crearServidorVueltas } from "./http.js";

export async function arrancarServidorDesdeCli(opciones: {
  puerto: number;
  datosPista: ArchivoPista;
}): Promise<void> {
  const servidor = crearServidorVueltas({
    puerto: opciones.puerto,
    datosPista: opciones.datosPista,
  });
  await servidor.iniciar();
  console.log(
    `Servidor de vueltas en http://localhost:${opciones.puerto} (pista ${servidor.trazado.pistaId}, versión ${servidor.versionVigente})`,
  );
}