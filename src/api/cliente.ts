import type { EnvioVuelta, VueltaGuardada } from "../vuelta/tipos.js";

export type RolSesion = "visitante" | "piloto";

export interface InfoPista {
  id: string;
  nombre: string;
  version_trazado: string;
  longitud_m: number;
}

function encabezadoSesion(rol: RolSesion, pilotoId: string): HeadersInit {
  if (rol === "visitante") {
    return { Authorization: "Bearer visitante" };
  }
  return { Authorization: `Bearer piloto:${pilotoId}:${pilotoId}` };
}

export async function obtenerPista(apiBase: string, trackId: string): Promise<InfoPista> {
  const res = await fetch(`${apiBase}/api/tracks/${trackId}`);
  if (!res.ok) throw new Error("No se pudo cargar la pista.");
  return res.json() as Promise<InfoPista>;
}

export async function enviarVuelta(
  apiBase: string,
  rol: RolSesion,
  pilotoId: string,
  envio: EnvioVuelta,
): Promise<{ ok: true; vuelta: VueltaGuardada } | { ok: false; status: number; error: string }> {
  const res = await fetch(`${apiBase}/api/laps`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...encabezadoSesion(rol, pilotoId),
    },
    body: JSON.stringify(envio),
  });
  const cuerpo = (await res.json()) as { vuelta?: VueltaGuardada; error?: string };
  if (!res.ok) {
    return { ok: false, status: res.status, error: cuerpo.error ?? res.statusText };
  }
  return { ok: true, vuelta: cuerpo.vuelta! };
}

export async function obtenerRanking(
  apiBase: string,
  trackId: string,
): Promise<{ version_trazado: string; filas: { id: string; tiempo_corregido_ms: number }[] }> {
  const res = await fetch(`${apiBase}/api/tracks/${trackId}/ranking`);
  if (!res.ok) throw new Error("Ranking no disponible.");
  return res.json() as Promise<{
    version_trazado: string;
    filas: { id: string; tiempo_corregido_ms: number }[];
  }>;
}

export async function obtenerHistorialPiloto(
  apiBase: string,
  pilotoId: string,
): Promise<{ filas: VueltaGuardada[] }> {
  const res = await fetch(`${apiBase}/api/pilotos/${pilotoId}/laps`);
  if (!res.ok) throw new Error("Historial no disponible.");
  return res.json() as Promise<{ filas: VueltaGuardada[] }>;
}