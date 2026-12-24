import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { construirTrazado, validarArchivoPista } from "../geometria/index.js";
import type { ArchivoPista, Trazado } from "../geometria/index.js";
import type { EnvioVuelta, SesionPiloto, VueltaGuardada } from "../vuelta/tipos.js";
import { validarYConstruirVuelta, type ContextoValidacion } from "../vuelta/validar.js";
import { AlmacenEnMemoria, type AlmacenVueltas } from "./almacen.js";

const VEL_MAX_MS = 90 / 3.6;
const MARGEN_VELOCIDAD = 0.8;

export interface ServidorVueltas {
  readonly puerto: number;
  readonly trazado: Trazado;
  readonly versionVigente: string;
  readonly almacen: AlmacenVueltas;
  iniciar(): Promise<void>;
  detener(): Promise<void>;
  fijarVersionVigente(version: string): void;
}

async function leerCuerpo(req: IncomingMessage): Promise<string> {
  const trozos: Buffer[] = [];
  for await (const trozo of req) {
    trozos.push(trozo as Buffer);
  }
  return Buffer.concat(trozos).toString("utf8");
}

function parsearSesion(encabezado: string | undefined): SesionPiloto | null {
  if (!encabezado?.startsWith("Bearer ")) return null;
  const token = encabezado.slice("Bearer ".length).trim();
  if (token === "visitante" || token === "") return null;
  if (token.startsWith("piloto:")) {
    const resto = token.slice("piloto:".length);
    const partes = resto.split(":");
    const piloto_id = partes[0] ?? resto;
    const alias = partes[1] ?? piloto_id;
    return { piloto_id, alias, evento_id: null };
  }
  return { piloto_id: token, alias: token, evento_id: null };
}

function json(res: ServerResponse, codigo: number, cuerpo: unknown): void {
  res.writeHead(codigo, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(cuerpo));
}

export interface OpcionesServidor {
  puerto: number;
  datosPista: ArchivoPista;
  almacen?: AlmacenVueltas;
  versionVigente?: string;
}

export function crearServidorVueltas(opciones: OpcionesServidor): ServidorVueltas {
  validarArchivoPista(opciones.datosPista);
  const trazado = construirTrazado(opciones.datosPista);
  const almacen = opciones.almacen ?? new AlmacenEnMemoria();
  let versionVigente = opciones.versionVigente ?? trazado.version;

  const ctxBase = (): ContextoValidacion => ({
    trazado,
    versionVigente,
    tiempoMinimo_ms: Math.floor((trazado.longitud_m / VEL_MAX_MS) * MARGEN_VELOCIDAD * 1000),
  });

  let servidorHttp = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const metodo = req.method ?? "GET";

    if (metodo === "GET" && url.pathname === "/api/health") {
      json(res, 200, { ok: true });
      return;
    }

    if (metodo === "GET" && url.pathname === `/api/tracks/${trazado.pistaId}`) {
      json(res, 200, {
        id: trazado.pistaId,
        nombre: trazado.nombre,
        version_trazado: versionVigente,
        longitud_m: trazado.longitud_m,
      });
      return;
    }

    if (metodo === "GET" && url.pathname === `/api/tracks/${trazado.pistaId}/ranking`) {
      const limite = Math.min(50, Number(url.searchParams.get("limit") ?? "10"));
      const filas = almacen
        .listarCompetitivas(trazado.pistaId, versionVigente)
        .sort((a, b) => a.tiempo_corregido_ms - b.tiempo_corregido_ms)
        .slice(0, limite)
        .map((v) => ({
          id: v.id,
          piloto_id: v.piloto_id,
          tiempo_corregido_ms: v.tiempo_corregido_ms,
          es_limpia: v.es_limpia,
          salidas: v.salidas,
        }));
      json(res, 200, { version_trazado: versionVigente, filas });
      return;
    }

    const historialPiloto = url.pathname.match(/^\/api\/pilotos\/([^/]+)\/laps$/);
    if (metodo === "GET" && historialPiloto) {
      const piloto_id = historialPiloto[1]!;
      const historial = almacen.listarPorPiloto(piloto_id, trazado.pistaId);
      json(res, 200, { filas: historial });
      return;
    }

    if (metodo === "POST" && url.pathname === "/api/laps") {
      const sesion = parsearSesion(req.headers.authorization);
      if (!sesion) {
        json(res, 401, { error: "Se requiere sesión de piloto." });
        return;
      }

      let envio: EnvioVuelta;
      try {
        envio = JSON.parse(await leerCuerpo(req)) as EnvioVuelta;
      } catch {
        json(res, 400, { error: "JSON inválido." });
        return;
      }

      const existente = almacen.buscarPorId(envio.id);
      if (existente) {
        json(res, 200, { vuelta: existente, duplicada: true });
        return;
      }

      const resultado = validarYConstruirVuelta(envio, sesion, ctxBase());
      if (!resultado.ok) {
        json(res, resultado.codigo, { error: resultado.motivo });
        return;
      }

      almacen.guardar(resultado.vuelta);
      json(res, 201, { vuelta: resultado.vuelta });
      return;
    }

    json(res, 404, { error: "No encontrado." });
  });

  return {
    puerto: opciones.puerto,
    trazado,
    get versionVigente() {
      return versionVigente;
    },
    almacen,
    iniciar() {
      return new Promise((resolve) => {
        servidorHttp.listen(opciones.puerto, () => resolve());
      });
    },
    detener() {
      return new Promise((resolve, reject) => {
        servidorHttp.close((err) => (err ? reject(err) : resolve()));
      });
    },
    fijarVersionVigente(version: string) {
      versionVigente = version;
    },
  };
}

export function resumenVuelta(v: VueltaGuardada) {
  return {
    id: v.id,
    salidas: v.salidas,
    salidas_servidor: v.salidas_servidor,
    salidas_cliente: v.salidas_cliente,
    tiempo_corregido_ms: v.tiempo_corregido_ms,
    es_limpia: v.es_limpia,
    competitiva: v.competitiva,
    version_trazado: v.version_trazado,
  };
}