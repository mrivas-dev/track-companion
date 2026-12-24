import { ErrorPista, PARAMETROS_POR_DEFECTO } from "./tipos.js";
import type { GeometriaCorregida, ParametrosCorreccion, Punto } from "./tipos.js";

/**
 * Corrección del trazo crudo al trazado jugable (ADR 0003).
 *
 * Cadena: Catmull-Rom cerrado → remuestreo a paso fijo → radio mínimo → bordes.
 * Todo es aritmética en coma flotante de doble precisión, sin aleatoriedad ni
 * acumulación dependiente del orden: dos cargas del mismo trazo dan el mismo eje
 * bit a bit (FR-003, SC-001).
 */

/** Tramos del muestreo denso por cada paso de remuestreo. */
const SUBMUESTRAS_POR_PASO = 4;
/** Cuánto se pide de más al radio mínimo, para que el remuestreo no lo baje. */
const MARGEN_RADIO = 1.02;
const MAX_VUELTAS_RADIO = 8;
const MAX_BARRIDOS_RELAJADO = 64;
/** Cuánto del punto se corre hacia el punto medio de sus vecinos por barrido. */
const PESO_RELAJADO = 0.5;
/** Si la relajación encoge el circuito más que esto, se descarta. */
const PISO_LONGITUD_RELAJADO = 0.5;
/** Tolerancia de las comparaciones de distancias acumuladas. */
const EPSILON = 1e-9;

/**
 * Constantes internas que mueven la geometría aunque no estén en
 * `ParametrosCorreccion`. Entran en la versión de trazado (ADR 0005).
 */
export function constantesCorreccionCanonicas(): string {
  return [
    `SUBMUESTRAS_POR_PASO:${SUBMUESTRAS_POR_PASO}`,
    `MARGEN_RADIO:${MARGEN_RADIO}`,
    `MAX_VUELTAS_RADIO:${MAX_VUELTAS_RADIO}`,
    `MAX_BARRIDOS_RELAJADO:${MAX_BARRIDOS_RELAJADO}`,
    `PESO_RELAJADO:${PESO_RELAJADO}`,
    `PISO_LONGITUD_RELAJADO:${PISO_LONGITUD_RELAJADO}`,
  ].join("\n");
}

/** Radio medio desde el centroide del trazo; sirve para saber si el circuito es más chico que el radio pedido. */
function radioMedioDesdeCentroide(trazo: readonly Punto[]): number {
  if (trazo.length === 0) return 0;
  let cx = 0;
  let cz = 0;
  for (const [x, z] of trazo) {
    cx += x;
    cz += z;
  }
  cx /= trazo.length;
  cz /= trazo.length;
  let suma = 0;
  for (const [x, z] of trazo) {
    suma += Math.hypot(x - cx, z - cz);
  }
  return suma / trazo.length;
}

function distancia(a: Punto, b: Punto): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * Radio de la circunferencia que pasa por tres puntos, en metros.
 *
 * Es la definición de radio local que usan las notas de exploración: el
 * circunscrito de tres puntos consecutivos. Con puntos alineados o repetidos el
 * radio es infinito: la curva no dobla.
 */
function radioLocal(a: Punto, b: Punto, c: Punto): number {
  const ab = distancia(a, b);
  const bc = distancia(b, c);
  const ca = distancia(c, a);
  if (ab <= 0 || bc <= 0 || ca <= 0) return Number.POSITIVE_INFINITY;

  const dobleArea = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  if (dobleArea <= 1e-12) return Number.POSITIVE_INFINITY;

  return (ab * bc * ca) / (2 * dobleArea);
}

function radioMinimo(puntos: readonly Punto[]): number {
  if (puntos.length < 3) return Number.POSITIVE_INFINITY;

  let minimo = Number.POSITIVE_INFINITY;
  for (let i = 0; i < puntos.length; i += 1) {
    const a = puntos[(i - 1 + puntos.length) % puntos.length];
    const b = puntos[i];
    const c = puntos[(i + 1) % puntos.length];
    if (a === undefined || b === undefined || c === undefined) continue;
    const radio = radioLocal(a, b, c);
    if (radio < minimo) minimo = radio;
  }

  return minimo;
}

function longitud(puntos: readonly Punto[]): number {
  let total = 0;
  for (let i = 0; i < puntos.length; i += 1) {
    const a = puntos[i];
    const b = puntos[(i + 1) % puntos.length];
    if (a === undefined || b === undefined) continue;
    total += distancia(a, b);
  }

  return total;
}

/**
 * Muestreo denso del Catmull-Rom cerrado.
 *
 * Se usa la forma de tensión (cardinal): las tangentes en `p1` y `p2` son
 * `tension * (p2 - p0)` y `tension * (p3 - p1)`, y cada tramo se interpola con
 * los polinomios de Hermite. Con `tension = 0.5` queda el Catmull-Rom clásico.
 *
 * El muestreo es denso (varios puntos por paso) a propósito: así el remuestreo
 * a paso fijo no se saltea curvas cerradas ni esquinas, y el radio mínimo se
 * mide sobre una curva fina, no sobre la polilínea de control.
 */
function muestrearCatmullRom(
  trazo: readonly Punto[],
  tension: number,
  pasoDenso: number,
): Punto[] {
  const n = trazo.length;
  const salida: Punto[] = [];

  for (let i = 0; i < n; i += 1) {
    const p0 = trazo[(i - 1 + n) % n];
    const p1 = trazo[i];
    const p2 = trazo[(i + 1) % n];
    const p3 = trazo[(i + 2) % n];
    if (p0 === undefined || p1 === undefined || p2 === undefined || p3 === undefined) continue;

    const m1x = tension * (p2[0] - p0[0]);
    const m1z = tension * (p2[1] - p0[1]);
    const m2x = tension * (p3[0] - p1[0]);
    const m2z = tension * (p3[1] - p1[1]);

    const tramos = Math.max(1, Math.ceil(distancia(p1, p2) / pasoDenso));
    for (let k = 0; k < tramos; k += 1) {
      const t = k / tramos;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;

      salida.push([
        h00 * p1[0] + h10 * m1x + h01 * p2[0] + h11 * m2x,
        h00 * p1[1] + h10 * m1z + h01 * p2[1] + h11 * m2z,
      ]);
    }
  }

  return salida;
}

/**
 * Remuestreo a paso fijo, sin repetir el primer punto al final.
 *
 * El paso efectivo es `longitud / round(longitud / paso)`: si se usara `paso`
 * tal cual, el último tramo quedaría corto y el eje no cerraría parejo. Con el
 * paso corregido todos los tramos miden lo mismo y el de cierre también.
 */
function remuestrear(curva: readonly Punto[], paso: number): Punto[] {
  const total = longitud(curva);
  const cantidad = Math.max(3, Math.round(total / paso));
  const pasoEfectivo = total / cantidad;
  const salida: Punto[] = [];

  let objetivo = 0;
  let recorrido = 0;

  for (let i = 0; i < curva.length && salida.length < cantidad; i += 1) {
    const a = curva[i];
    const b = curva[(i + 1) % curva.length];
    if (a === undefined || b === undefined) continue;

    const tramo = distancia(a, b);
    if (tramo <= 0) continue;

    while (salida.length < cantidad && objetivo < recorrido + tramo - EPSILON) {
      const t = (objetivo - recorrido) / tramo;
      salida.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      objetivo += pasoEfectivo;
    }

    recorrido += tramo;
  }

  return salida;
}

function copiar(puntos: readonly Punto[]): Punto[] {
  return puntos.map(([x, z]): Punto => [x, z]);
}

/**
 * Sube el radio mínimo del eje por relajación: cada punto cuya curva con sus
 * vecinos es más cerrada que el objetivo se corre hacia el punto medio de esos
 * vecinos.
 *
 * Este método y no otro: es determinista (barridos en orden fijo, sin azar), no
 * mueve la geometría más de lo necesario (solo los puntos que incumplen, y de a
 * poco) y no recorta esquinas ni reparametriza la curva, así que el sentido de
 * marcha y la forma general del circuito se conservan. Las alternativas que se
 * probaron (empujar cada punto fuera del círculo osculador, recortar esquinas
 * con Chaikin, o pasar un filtro gaussiano) o explotan el largo del circuito o
 * colapsan las curvas cerradas en un punto.
 *
 * El punto 0 no se mueve: el eje arranca en el primer punto del trazo y así el
 * corte de meta queda en el mismo lugar físico en todas las cargas (FR-005).
 *
 * Devuelve `null` si el circuito se encoge tanto que la relajación lo está
 * colapsando: ahí la relajación no sirve y hay que agrandar el circuito.
 */
function relajarRadio(puntos: readonly Punto[], radio: number): Punto[] | null {
  const n = puntos.length;
  let actual = copiar(puntos);
  const largoInicial = longitud(actual);

  for (let barrido = 0; barrido < MAX_BARRIDOS_RELAJADO; barrido += 1) {
    if (radioMinimo(actual) >= radio) return actual;

    const siguiente = copiar(actual);
    let movio = false;

    for (let i = 1; i < n; i += 1) {
      const a = actual[(i - 1 + n) % n];
      const b = actual[i];
      const c = actual[(i + 1) % n];
      if (a === undefined || b === undefined || c === undefined) continue;
      if (radioLocal(a, b, c) >= radio) continue;

      const medioX = (a[0] + c[0]) / 2;
      const medioZ = (a[1] + c[1]) / 2;
      siguiente[i] = [
        b[0] + PESO_RELAJADO * (medioX - b[0]),
        b[1] + PESO_RELAJADO * (medioZ - b[1]),
      ];
      movio = true;
    }

    if (!movio) break;
    actual = siguiente;
    if (longitud(actual) < PISO_LONGITUD_RELAJADO * largoInicial) return null;
  }

  return radioMinimo(actual) >= radio ? actual : null;
}

/** Agranda el circuito desde su centroide: es una semejanza, multiplica todo radio por `factor`. */
function escalarDesdeCentroide(puntos: readonly Punto[], factor: number): Punto[] {
  const n = puntos.length;
  let sumaX = 0;
  let sumaZ = 0;
  for (const [x, z] of puntos) {
    sumaX += x;
    sumaZ += z;
  }
  const centroX = sumaX / n;
  const centroZ = sumaZ / n;

  return puntos.map(([x, z]): Punto => [
    centroX + factor * (x - centroX),
    centroZ + factor * (z - centroZ),
  ]);
}

/**
 * Del trazo crudo al eje con el radio mínimo garantizado.
 *
 * Una vuelta completa es: muestrear el Catmull-Rom, remuestrear a paso fijo y
 * mirar el radio. Si entra, listo. Si no, se relaja el eje, que es lo que menos
 * deforma. Si aun así no entra, el circuito es más chico que dos veces el radio
 * pedido y no hay forma de cumplirlo sin agrandarlo: se agranda el trazo desde
 * su centroide (una semejanza, así que no cambia la forma ni el sentido de
 * marcha) y se rehace la vuelta entera. Repetir el muestreo después de agrandar
 * es lo que evita el círculo vicioso de agrandar y volver a perder radio en el
 * remuestreo.
 *
 * Al final el eje se traslada rígido para que arranque exactamente en el primer
 * punto del trazo. Una traslación no cambia ningún radio ni el sentido de
 * marcha, y deja el corte de meta en el mismo lugar físico que el trazo crudo:
 * `meta_m` se mide desde el punto 0 del archivo.
 */
function ejeConRadioMinimo(
  trazo: readonly Punto[],
  parametros: ParametrosCorreccion,
  paso: number,
): Punto[] {
  const objetivo = parametros.radioMinimo_m * MARGEN_RADIO;
  const pasoDenso = paso / SUBMUESTRAS_POR_PASO;
  let control = copiar(trazo);

  const anclar = (eje: readonly Punto[]): Punto[] => {
    const inicio = eje[0];
    const ancla = trazo[0];
    if (inicio === undefined || ancla === undefined) return copiar(eje);
    const dx = ancla[0] - inicio[0];
    const dz = ancla[1] - inicio[1];
    return eje.map(([x, z]): Punto => [x + dx, z + dz]);
  };

  for (let vuelta = 0; vuelta < MAX_VUELTAS_RADIO; vuelta += 1) {
    const eje = remuestrear(
      muestrearCatmullRom(control, parametros.tensionCatmullRom, pasoDenso),
      paso,
    );
    if (radioMinimo(eje) >= parametros.radioMinimo_m) return anclar(eje);

    const relajado = relajarRadio(eje, objetivo);
    if (relajado !== null) {
      const corregido = remuestrear(relajado, paso);
      if (radioMinimo(corregido) >= parametros.radioMinimo_m) return anclar(corregido);
    }

    const circuitoMasChicoQueElRadio =
      radioMedioDesdeCentroide(trazo) < parametros.radioMinimo_m;
    const pideMasRadioQueElPlan =
      parametros.radioMinimo_m > PARAMETROS_POR_DEFECTO.radioMinimo_m;
    if (!circuitoMasChicoQueElRadio && pideMasRadioQueElPlan) {
      throw new ErrorPista(
        "radio-imposible",
        `El trazo no puede cumplir un radio mínimo de ${String(parametros.radioMinimo_m)} m sin deformar la pista: la pista no se puede cargar.`,
      );
    }
    const factor = Math.max(1.05, objetivo / radioMinimo(eje));
    control = escalarDesdeCentroide(control, factor);
  }

  throw new ErrorPista(
    "radio-imposible",
    `El trazo no puede cumplir un radio mínimo de ${String(parametros.radioMinimo_m)} m: la pista no se puede cargar.`,
  );
}

/**
 * Bordes izquierdo y derecho del eje, desplazados medio ancho a cada lado.
 *
 * El normal se toma con la diferencia central entre los vecinos
 * (`eje[i+1] - eje[i-1]`), no con el segmento anterior: así el borde no hace
 * escalón al pasar por un vértice del eje y no se abre en las curvas. Es
 * determinista y simétrico, y deja los dos bordes separados exactamente el
 * ancho en los tramos rectos.
 */
function desplazarBordes(
  eje: readonly Punto[],
  medioAncho: number,
): { izquierdo: Punto[]; derecho: Punto[] } {
  const n = eje.length;
  const izquierdo: Punto[] = [];
  const derecho: Punto[] = [];

  for (let i = 0; i < n; i += 1) {
    const anterior = eje[(i - 1 + n) % n];
    const siguiente = eje[(i + 1) % n];
    const punto = eje[i];
    if (anterior === undefined || siguiente === undefined || punto === undefined) continue;

    let dx = siguiente[0] - anterior[0];
    let dz = siguiente[1] - anterior[1];
    let largo = Math.hypot(dx, dz);

    if (largo <= 0) {
      dx = punto[0] - anterior[0];
      dz = punto[1] - anterior[1];
      largo = Math.hypot(dx, dz);
    }
    if (largo <= 0) {
      izquierdo.push([punto[0], punto[1]]);
      derecho.push([punto[0], punto[1]]);
      continue;
    }

    // Normal izquierda del sentido de marcha: rotar (dx, dz) un cuarto de vuelta.
    const normalX = -dz / largo;
    const normalZ = dx / largo;

    izquierdo.push([punto[0] + medioAncho * normalX, punto[1] + medioAncho * normalZ]);
    derecho.push([punto[0] - medioAncho * normalX, punto[1] - medioAncho * normalZ]);
  }

  return { izquierdo, derecho };
}

/** Distancia acumulada de cada punto del eje, y la longitud con el segmento de cierre. */
function acumular(eje: readonly Punto[]): { s: number[]; longitud_m: number } {
  const s: number[] = [0];
  let total = 0;

  for (let i = 0; i < eje.length; i += 1) {
    const a = eje[i];
    const b = eje[(i + 1) % eje.length];
    if (a === undefined || b === undefined) continue;
    total += distancia(a, b);
    s.push(total);
  }

  return { s: s.slice(0, eje.length), longitud_m: total };
}

function orientacion(puntos: readonly Punto[]): number {
  let dobleArea = 0;
  for (let i = 0; i < puntos.length; i += 1) {
    const a = puntos[i];
    const b = puntos[(i + 1) % puntos.length];
    if (a === undefined || b === undefined) continue;
    dobleArea += a[0] * b[1] - b[0] * a[1];
  }

  return dobleArea / 2;
}

function seCruzan(p1: Punto, p2: Punto, p3: Punto, p4: Punto): boolean {
  const orientar = (a: Punto, b: Punto, c: Punto): number =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

  const d1 = orientar(p3, p4, p1);
  const d2 = orientar(p3, p4, p2);
  const d3 = orientar(p1, p2, p3);
  const d4 = orientar(p1, p2, p4);

  return (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0) && d1 !== 0 && d2 !== 0 && d3 !== 0 && d4 !== 0;
}

/**
 * `true` si el borde se pliega sobre sí mismo.
 *
 * Dos señales, las dos sobre el borde interno:
 *
 * - **Autointersección**: dos tramos no vecinos del borde se cruzan. Ahí el
 *   borde se da vuelta y encierra un lazo.
 * - **Retroceso**: un tramo del borde va en sentido contrario al tramo del eje
 *   que le corresponde (`producto punto < 0`). Pasa cuando el radio local del
 *   eje es menor que el medio ancho: desplazar hacia adentro más que el radio
 *   hace que el borde se dé vuelta en punta. No siempre deja un cruce discreto,
 *   así que medir solo cruces se perdería la mayoría de los pliegues.
 *
 * Lo que **no** cuenta: dos tramos del borde que se acercan sin cruzarse ni
 * retroceder. En la horquilla del cierre de la pista 1 el eje pasa a 5,9 m y los
 * bordes de 6 m se tocan, pero cada borde sigue yendo para adelante: eso es el
 * ancho real de la pista, no un pliegue.
 */
function bordePlegado(eje: readonly Punto[], borde: readonly Punto[]): boolean {
  const n = borde.length;

  for (let i = 0; i < n; i += 1) {
    const ejeA = eje[i];
    const ejeB = eje[(i + 1) % n];
    const bordeA = borde[i];
    const bordeB = borde[(i + 1) % n];
    if (ejeA === undefined || ejeB === undefined || bordeA === undefined || bordeB === undefined) {
      continue;
    }

    const avanceEjeX = ejeB[0] - ejeA[0];
    const avanceEjeZ = ejeB[1] - ejeA[1];
    const avanceBordeX = bordeB[0] - bordeA[0];
    const avanceBordeZ = bordeB[1] - bordeA[1];
    if (avanceEjeX * avanceBordeX + avanceEjeZ * avanceBordeZ < 0) return true;
  }

  for (let i = 0; i < n; i += 1) {
    const a = borde[i];
    const b = borde[(i + 1) % n];
    if (a === undefined || b === undefined) continue;

    for (let j = i + 1; j < n; j += 1) {
      if ((j + 1) % n === i || (i + 1) % n === j) continue;
      const c = borde[j];
      const d = borde[(j + 1) % n];
      if (c === undefined || d === undefined) continue;
      if (seCruzan(a, b, c, d)) return true;
    }
  }

  return false;
}

/**
 * Corrige el trazo crudo y devuelve la geometría jugable: suavizado
 * Catmull-Rom cerrado, remuestreo y radio mínimo (ADR 0003).
 */
export function corregirTrazo(
  trazo: readonly Punto[],
  ancho_m: number,
  parametros: ParametrosCorreccion,
): GeometriaCorregida {
  if (trazo.length < 3) {
    throw new ErrorPista(
      "pocos-puntos",
      `El trazo necesita al menos 3 puntos para cerrar un circuito; llegaron ${String(trazo.length)}.`,
    );
  }
  if (!Number.isFinite(ancho_m) || ancho_m <= 0) {
    throw new ErrorPista(
      "ancho-invalido",
      `El ancho tiene que ser un número de metros mayor que 0; llegó ${String(ancho_m)}.`,
    );
  }
  if (!Number.isFinite(parametros.pasoRemuestreo_m) || parametros.pasoRemuestreo_m <= 0) {
    throw new ErrorPista(
      "formato",
      `El paso de remuestreo tiene que ser mayor que 0; llegó ${String(parametros.pasoRemuestreo_m)}.`,
    );
  }
  if (!Number.isFinite(parametros.radioMinimo_m) || parametros.radioMinimo_m < 0) {
    throw new ErrorPista(
      "formato",
      `El radio mínimo tiene que ser un número mayor o igual a 0; llegó ${String(parametros.radioMinimo_m)}.`,
    );
  }

  const paso = parametros.pasoRemuestreo_m;
  const eje = ejeConRadioMinimo(trazo, parametros, paso);
  const bordes = desplazarBordes(eje, ancho_m / 2);
  const { s, longitud_m } = acumular(eje);

  // El borde interno es el de adentro de la vuelta: con el eje en sentido
  // horario (área firmada negativa) el interior queda a la derecha.
  const interior = orientacion(eje) < 0 ? bordes.derecho : bordes.izquierdo;

  return {
    eje,
    s,
    longitud_m,
    bordes,
    diagnostico: {
      radioMinimo_m: radioMinimo(eje),
      plegado: bordePlegado(eje, interior),
    },
  };
}
