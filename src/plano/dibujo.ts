/**
 * Dibujo del plano de la pista en un canvas 2D.
 *
 * Solo geometría: ningún texto del plano se dibuja acá. La meta, los sectores,
 * sus largos y la versión de trazado van en HTML para que se puedan leer con el
 * teclado y asertar sin depender de píxeles (ticket #15).
 */

import type { Punto, Trazado } from "../geometria/index.js";
import { proyectar, recorridoDeSector, vistaQueEncaja } from "./proyeccion.js";
import type { Vista } from "./proyeccion.js";

export const COLORES = {
  asfalto: "#2f3a46",
  bordeAsfalto: "#1b2430",
  eje: "#ffffff",
  meta: "#d7263d",
  optima: "#f2a20c",
  sectores: ["#1f7ae0", "#14a37f", "#8e5bd0"] as const,
  flecha: "#ffffff",
};

export interface OpcionesDibujo {
  anchoPx: number;
  altoPx: number;
  margenPx: number;
  mostrarLineaOptima: boolean;
}

/** Extremos de una línea perpendicular al sentido de marcha, centrada en `punto`. */
function travesia(punto: Punto, rumbo: number, ancho_m: number): [Punto, Punto] {
  // El rumbo es `atan2(dx, dz)`: la tangente es (sen, cos) y la normal
  // perpendicular es (cos, -sen).
  const mitad = ancho_m / 2;
  const nx = Math.cos(rumbo) * mitad;
  const nz = -Math.sin(rumbo) * mitad;
  return [
    [punto[0] + nx, punto[1] + nz],
    [punto[0] - nx, punto[1] - nz],
  ];
}

/** Traza una polilínea de puntos de la pista, ya proyectada al canvas. */
function trazar(ctx: CanvasRenderingContext2D, puntos: readonly Punto[], vista: Vista, cerrar: boolean): void {
  const primero = puntos[0];
  if (primero === undefined) return;

  const inicio = proyectar(primero, vista);
  ctx.beginPath();
  ctx.moveTo(inicio[0], inicio[1]);
  for (let i = 1; i < puntos.length; i += 1) {
    const punto = puntos[i];
    if (punto === undefined) continue;
    const px = proyectar(punto, vista);
    ctx.lineTo(px[0], px[1]);
  }
  if (cerrar) ctx.closePath();
}

/** Contorno cerrado de la banda del trazado: borde izquierdo y derecho de vuelta. */
function contornoBanda(trazado: Trazado): Punto[] {
  return [...trazado.bordes.izquierdo, ...[...trazado.bordes.derecho].reverse()];
}

/** Rellena la banda del trazado con el color del asfalto. */
function dibujarAsfalto(ctx: CanvasRenderingContext2D, trazado: Trazado, vista: Vista): void {
  trazar(ctx, contornoBanda(trazado), vista, true);
  ctx.fillStyle = COLORES.asfalto;
  ctx.fill();
}

/** Contorno de la banda, para que el ancho real se lea en los bordes. */
function dibujarBordeAsfalto(ctx: CanvasRenderingContext2D, trazado: Trazado, vista: Vista): void {
  trazar(ctx, contornoBanda(trazado), vista, true);
  ctx.strokeStyle = COLORES.bordeAsfalto;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/**
 * Los tres sectores, cada uno pintado sobre el asfalto en su color.
 *
 * Se pintan como polilínea gruesa del ancho real del trazado, recortada a la
 * banda: dos sectores contiguos comparten el punto de corte, así que las bandas
 * se tocan sin costura y no se salen del asfalto en las curvas.
 */
function dibujarSectores(ctx: CanvasRenderingContext2D, trazado: Trazado, vista: Vista): void {
  const anchoPx = trazado.ancho_m * vista.escala;

  trazar(ctx, contornoBanda(trazado), vista, true);
  ctx.save();
  ctx.clip();

  for (const sector of trazado.sectores) {
    const recorrido = recorridoDeSector(trazado, sector);
    const color = COLORES.sectores[sector.numero - 1];
    if (recorrido.length < 2 || color === undefined) continue;

    trazar(ctx, recorrido, vista, false);
    ctx.strokeStyle = color;
    ctx.lineWidth = anchoPx;
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  ctx.restore();
}

/** Eje del trazado, como referencia fina del centro de la pista. */
function dibujarEje(ctx: CanvasRenderingContext2D, trazado: Trazado, vista: Vista): void {
  trazar(ctx, trazado.eje, vista, true);
  ctx.strokeStyle = COLORES.eje;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** La meta: una línea destacada que cruza el ancho de pista. */
function dibujarMeta(ctx: CanvasRenderingContext2D, trazado: Trazado, vista: Vista): void {
  const [extremoA, extremoB] = travesia(trazado.meta.punto, trazado.meta.rumbo, trazado.ancho_m);
  const a = proyectar(extremoA, vista);
  const b = proyectar(extremoB, vista);

  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.strokeStyle = COLORES.meta;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.stroke();
}

/** La línea óptima, distinguible del eje por color y trazo. */
function dibujarLineaOptima(ctx: CanvasRenderingContext2D, trazado: Trazado, vista: Vista): void {
  if (trazado.lineaOptima === null) return;
  trazar(ctx, trazado.lineaOptima, vista, true);
  ctx.strokeStyle = COLORES.optima;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Una flecha sobre el eje que marca el sentido de marcha del trazado. */
function dibujarSentido(ctx: CanvasRenderingContext2D, trazado: Trazado, vista: Vista): void {
  const n = trazado.eje.length;
  if (n < 3) return;

  const indice = Math.floor(n / 4);
  const actual = trazado.eje[indice];
  const siguiente = trazado.eje[(indice + 1) % n];
  if (actual === undefined || siguiente === undefined) return;

  const desde = proyectar(actual, vista);
  const hasta = proyectar(siguiente, vista);
  const dx = hasta[0] - desde[0];
  const dz = hasta[1] - desde[1];
  const largo = Math.hypot(dx, dz);
  if (largo < 1e-6) return;

  const ux = dx / largo;
  const uy = dz / largo;
  const puntaX = desde[0] + ux * 22;
  const puntaY = desde[1] + uy * 22;
  const colaX = desde[0] - ux * 10;
  const colaY = desde[1] - uy * 10;

  ctx.beginPath();
  ctx.moveTo(colaX, colaY);
  ctx.lineTo(puntaX, puntaY);
  ctx.strokeStyle = COLORES.flecha;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.stroke();

  const ala = 7;
  ctx.beginPath();
  ctx.moveTo(puntaX, puntaY);
  ctx.lineTo(puntaX - ux * ala - uy * ala * 0.6, puntaY - uy * ala + ux * ala * 0.6);
  ctx.lineTo(puntaX - ux * ala + uy * ala * 0.6, puntaY - uy * ala - ux * ala * 0.6);
  ctx.closePath();
  ctx.fillStyle = COLORES.flecha;
  ctx.fill();
}

/** Dibuja el plano completo. Devuelve la vista usada, por si hace falta inspeccionarla. */
export function dibujarPlano(
  ctx: CanvasRenderingContext2D,
  trazado: Trazado,
  opciones: OpcionesDibujo,
): Vista {
  const { anchoPx, altoPx, margenPx, mostrarLineaOptima } = opciones;
  ctx.clearRect(0, 0, anchoPx, altoPx);

  const todos = [
    ...trazado.bordes.izquierdo,
    ...trazado.bordes.derecho,
    ...(trazado.lineaOptima ?? []),
  ];
  const vista = vistaQueEncaja(todos, anchoPx, altoPx, margenPx);

  dibujarAsfalto(ctx, trazado, vista);
  dibujarSectores(ctx, trazado, vista);
  dibujarBordeAsfalto(ctx, trazado, vista);
  dibujarEje(ctx, trazado, vista);
  if (mostrarLineaOptima && trazado.lineaOptima !== null) dibujarLineaOptima(ctx, trazado, vista);
  dibujarMeta(ctx, trazado, vista);
  dibujarSentido(ctx, trazado, vista);

  return vista;
}
