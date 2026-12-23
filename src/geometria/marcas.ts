import { ErrorPista } from "./tipos.js";
import type { GeometriaCorregida, MarcaMeta, MarcaSectores, Punto, Sector } from "./tipos.js";

interface Tramo {
  /** Distancia del eje donde arranca el tramo. */
  inicio_m: number;
  /** Largo del tramo en metros. */
  largo_m: number;
  desde: Punto;
  hasta: Punto;
}

/** Los tramos del eje cerrado, incluido el de cierre (`eje[n-1]` → `eje[0]`). */
function tramos(geometria: GeometriaCorregida): Tramo[] {
  const { eje, s, longitud_m } = geometria;
  const salida: Tramo[] = [];

  for (let i = 0; i < eje.length; i += 1) {
    const desde = eje[i];
    const hasta = eje[(i + 1) % eje.length];
    const inicio_m = s[i];
    const fin_m = i + 1 < eje.length ? s[i + 1] : longitud_m;
    if (desde === undefined || hasta === undefined || inicio_m === undefined || fin_m === undefined) {
      continue;
    }
    salida.push({ inicio_m, largo_m: fin_m - inicio_m, desde, hasta });
  }

  return salida;
}

/**
 * Lleva una distancia a `[0, longitud_m)`, dando la vuelta las veces que haga
 * falta. `-0` se devuelve como `0` para que dos cargas comparen igual.
 */
function normalizar(s_m: number, longitud_m: number): number {
  const resto = s_m % longitud_m;
  if (resto < 0) return resto + longitud_m;
  return resto === 0 ? 0 : resto;
}

function metaEn(geometria: GeometriaCorregida, s_m: number): MarcaMeta {
  const recorrido = tramos(geometria);
  const tramo =
    recorrido.find((t) => s_m >= t.inicio_m && s_m < t.inicio_m + t.largo_m) ??
    recorrido[recorrido.length - 1];

  if (tramo === undefined || tramo.largo_m <= 0) {
    throw new ErrorPista("meta-invalida", "El trazado no tiene tramos con largo para ubicar la meta.");
  }

  const t = (s_m - tramo.inicio_m) / tramo.largo_m;
  const dx = tramo.hasta[0] - tramo.desde[0];
  const dz = tramo.hasta[1] - tramo.desde[1];

  return {
    s_m,
    punto: [tramo.desde[0] + t * dx, tramo.desde[1] + t * dz],
    rumbo: Math.atan2(dx, dz),
  };
}

/**
 * Los tres sectores arrancan en la meta y avanzan en el sentido de marcha. Un
 * corte que pasa la longitud vuelve a `[0, longitud_m)`, así que `fin_m` puede
 * quedar antes que `inicio_m`: ese sector cruza el punto 0.
 */
function sectoresDesde(meta_m: number, longitud_m: number): Sector[] {
  const largo_m = longitud_m / 3;
  // El último corte es la meta misma, sin pasar por la aritmética: así el tercer
  // sector cierra exacto sobre el primero y no queda un hueco de coma flotante.
  const cortes = [
    meta_m,
    normalizar(meta_m + largo_m, longitud_m),
    normalizar(meta_m + 2 * largo_m, longitud_m),
    meta_m,
  ];

  const sector = (numero: Sector["numero"], desde: number, hasta: number): Sector => ({
    numero,
    inicio_m: desde,
    fin_m: hasta,
    largo_m,
  });

  return [
    sector(1, cortes[0] ?? meta_m, cortes[1] ?? meta_m),
    sector(2, cortes[1] ?? meta_m, cortes[2] ?? meta_m),
    sector(3, cortes[2] ?? meta_m, cortes[3] ?? meta_m),
  ];
}

/**
 * Ubica la meta en metros a lo largo del trazado y divide el circuito en tres
 * sectores de igual largo que empiezan en la meta (FR-005, FR-006).
 */
export function marcarMetaYSectores(geometria: GeometriaCorregida, meta_m: number): MarcaSectores {
  if (!Number.isFinite(meta_m) || meta_m < 0) {
    throw new ErrorPista(
      "meta-invalida",
      `La meta tiene que ser una distancia en metros mayor o igual a 0; llegó ${String(meta_m)}.`,
    );
  }

  const s_m = normalizar(meta_m, geometria.longitud_m);

  return {
    meta: metaEn(geometria, s_m),
    sectores: sectoresDesde(s_m, geometria.longitud_m),
  };
}
