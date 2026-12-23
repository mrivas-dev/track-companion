import type { GeometriaCorregida, ParametrosCorreccion, Punto } from "./tipos.js";

/**
 * Paso del muestreo denso de cada tramo del Catmull-Rom, en metros. Es una
 * resolución interna de cálculo: no entra en la versión de trazado.
 */
const PASO_DENSO_M = 0.25;

function distancia(a: Punto, b: Punto): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  return Math.hypot(dx, dz);
}

/** Punto en la posición `i` de una polilínea cerrada, con índice circular. */
function puntoEn(puntos: readonly Punto[], i: number): Punto {
  const n = puntos.length;
  return puntos[((i % n) + n) % n] as Punto;
}

/**
 * Muestrea el Catmull-Rom cerrado que pasa por los puntos del trazo.
 *
 * Catmull-Rom de Hermite: la tangente en cada punto es `tension` veces la
 * cuerda entre sus dos vecinos, y el tramo entre `p1` y `p2` se interpola con
 * las tangentes de ambos extremos. El muestreo es denso y a paso fijo por
 * tramo, para que el resultado no dependa de dónde caen los puntos del trazo.
 */
function muestrearCatmullRom(trazo: readonly Punto[], tension: number): Punto[] {
  const n = trazo.length;
  const muestras: Punto[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = puntoEn(trazo, i - 1);
    const p1 = puntoEn(trazo, i);
    const p2 = puntoEn(trazo, i + 1);
    const p3 = puntoEn(trazo, i + 2);
    const tangente1x = (p2[0] - p0[0]) * tension;
    const tangente1z = (p2[1] - p0[1]) * tension;
    const tangente2x = (p3[0] - p1[0]) * tension;
    const tangente2z = (p3[1] - p1[1]) * tension;
    const pasos = Math.max(4, Math.ceil(distancia(p1, p2) / PASO_DENSO_M));
    for (let k = 0; k < pasos; k++) {
      const t = k / pasos;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;
      muestras.push([
        h00 * p1[0] + h10 * tangente1x + h01 * p2[0] + h11 * tangente2x,
        h00 * p1[1] + h10 * tangente1z + h01 * p2[1] + h11 * tangente2z,
      ]);
    }
  }
  return muestras;
}

/**
 * Remuestrea la polilínea cerrada a paso fijo: la misma cantidad de puntos, a
 * igual distancia de arco, desde el primero. El paso real es
 * `longitud / cantidad`, lo más cercano posible a `paso_m`.
 */
function remuestrear(puntos: readonly Punto[], paso_m: number): Punto[] {
  const n = puntos.length;
  const acumulada: number[] = [0];
  for (let i = 0; i < n; i++) {
    acumulada.push((acumulada[i] as number) + distancia(puntoEn(puntos, i), puntoEn(puntos, i + 1)));
  }
  const longitud = acumulada[n] as number;
  const cantidad = Math.max(3, Math.round(longitud / paso_m));
  const salida: Punto[] = [];
  let tramo = 0;
  for (let k = 0; k < cantidad; k++) {
    const objetivo = (longitud * k) / cantidad;
    while (tramo < n - 1 && (acumulada[tramo + 1] as number) < objetivo) tramo++;
    const desde = acumulada[tramo] as number;
    const hasta = acumulada[tramo + 1] as number;
    const largo = hasta - desde;
    const w = largo === 0 ? 0 : (objetivo - desde) / largo;
    const a = puntoEn(puntos, tramo);
    const b = puntoEn(puntos, tramo + 1);
    salida.push([a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]);
  }
  return salida;
}

/**
 * Radio de la circunferencia que pasa por tres puntos. `Infinity` si los tres
 * puntos son colineales (tramo recto, sin radio que exigir).
 */
function radioCircunscrito(a: Punto, b: Punto, c: Punto): number {
  const ladoA = distancia(b, c);
  const ladoB = distancia(a, c);
  const ladoC = distancia(a, b);
  const semiperimetro = (ladoA + ladoB + ladoC) / 2;
  const producto = semiperimetro * (semiperimetro - ladoA) * (semiperimetro - ladoB) * (semiperimetro - ladoC);
  if (producto <= 1e-18) return Number.POSITIVE_INFINITY;
  return (ladoA * ladoB * ladoC) / (4 * Math.sqrt(producto));
}

/** Radio local de cada punto: el de sus tres puntos consecutivos. */
function radiosLocales(eje: readonly Punto[]): number[] {
  return eje.map((_, i) =>
    radioCircunscrito(puntoEn(eje, i - 1), puntoEn(eje, i), puntoEn(eje, i + 1)),
  );
}

function radioMinimo(eje: readonly Punto[]): number {
  let minimo = Number.POSITIVE_INFINITY;
  for (const radio of radiosLocales(eje)) {
    if (radio < minimo) minimo = radio;
  }
  return minimo;
}

/** Peso del corte de esquinas por pasada: qué fracción del camino al punto medio se recorre. */
const PESO_CORTE = 0.25;

/** Cuántos puntos a cada lado de una curva cerrada se incluyen en el corte. */
const ALCANCE_CORTE = 2;

/** Reducciones del peso que se prueban antes de abandonar una pasada. */
const REDUCCIONES_PESO = 10;

/** Pasadas máximas del corte de esquinas. */
const PASADAS_MAXIMAS = 500;

/**
 * Abre las curvas del eje que quedaron por debajo del radio mínimo.
 *
 * Método: corte de esquinas enmascarado. Solo se mueven los puntos cuya curva
 * es demasiado cerrada (y sus vecinos, para que la curva nueva no tenga un
 * vértice), y cada punto se acerca a la mitad del segmento entre sus vecinos.
 * Cada pasada se acepta solo si el radio mínimo del eje entero sube, y el peso
 * se reduce a la mitad cuando no sube. Se eligió este método y no un empuje
 * radial ni un empalme de arcos porque es local (no toca los tramos rectos),
 * monótono (el radio mínimo nunca baja) y no depende de una tolerancia oculta:
 * la condición de parada es el radio mínimo medido sobre el propio eje.
 */
function abrirCurvas(eje: readonly Punto[], radioMinimo_m: number, paso_m: number): Punto[] {
  let actual: Punto[] = eje.map((p) => [p[0], p[1]] as Punto);
  let peso = PESO_CORTE;
  for (let pasada = 0; pasada < PASADAS_MAXIMAS; pasada++) {
    const minimo = radioMinimo(actual);
    if (minimo >= radioMinimo_m) break;
    const n = actual.length;
    const radios = radiosLocales(actual);
    let afectado = radios.map((radio) => radio < radioMinimo_m);
    for (let vuelta = 0; vuelta < ALCANCE_CORTE; vuelta++) {
      const siguiente = afectado.slice();
      for (let i = 0; i < n; i++) {
        if (!afectado[i]) continue;
        siguiente[(i - 1 + n) % n] = true;
        siguiente[(i + 1) % n] = true;
      }
      afectado = siguiente;
    }

    let aceptada = false;
    for (let intento = 0; intento < REDUCCIONES_PESO; intento++) {
      const candidato = actual.map((p, i) => {
        if (!afectado[i]) return p;
        const anterior = puntoEn(actual, i - 1);
        const siguiente = puntoEn(actual, i + 1);
        return [
          p[0] + ((anterior[0] + siguiente[0]) / 2 - p[0]) * peso,
          p[1] + ((anterior[1] + siguiente[1]) / 2 - p[1]) * peso,
        ] as Punto;
      });
      const candidatoRemuestreado = remuestrear(candidato, paso_m);
      if (radioMinimo(candidatoRemuestreado) > minimo + 1e-12) {
        actual = candidatoRemuestreado;
        aceptada = true;
        break;
      }
      peso /= 2;
    }
    if (!aceptada) break;
  }
  return actual;
}

/**
 * Tangente unitaria en cada punto del eje, por diferencia central de sus
 * vecinos. Es el criterio de normal de los bordes: el borde se aparta del eje
 * en la perpendicular a esa tangente, sin compensar el ángulo entre tramos, así
 * que el ancho es exacto en tramos rectos y apenas menor en las curvas.
 */
function tangentesUnitarias(eje: readonly Punto[]): Punto[] {
  return eje.map((_, i) => {
    const anterior = puntoEn(eje, i - 1);
    const siguiente = puntoEn(eje, i + 1);
    const dx = siguiente[0] - anterior[0];
    const dz = siguiente[1] - anterior[1];
    const largo = Math.hypot(dx, dz);
    if (largo < 1e-12) return [0, 1] as Punto;
    return [dx / largo, dz / largo] as Punto;
  });
}

/**
 * Borde desplazado `desplazamiento_m` del eje: `lado` +1 es la izquierda del
 * sentido de marcha (normal `(-tz, tx)`, es decir, la tangente girada 90° en
 * sentido antihorario) y -1 la derecha.
 */
function bordeDelEje(
  eje: readonly Punto[],
  tangentes: readonly Punto[],
  desplazamiento_m: number,
  lado: 1 | -1,
): Punto[] {
  return eje.map((p, i) => {
    const tangente = tangentes[i] as Punto;
    return [
      p[0] - tangente[1] * desplazamiento_m * lado,
      p[1] + tangente[0] * desplazamiento_m * lado,
    ] as Punto;
  });
}

/** Signo del área barrida por el giro `a → b → c`; 0 si los tres puntos son colineales. */
function orientacion(a: Punto, b: Punto, c: Punto): number {
  const valor = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(valor) < 1e-12) return 0;
  return valor > 0 ? 1 : -1;
}

/** `true` si los segmentos `p1p2` y `p3p4` se cruzan en un punto interior de ambos. */
function seCruzan(p1: Punto, p2: Punto, p3: Punto, p4: Punto): boolean {
  const o1 = orientacion(p1, p2, p3);
  const o2 = orientacion(p1, p2, p4);
  const o3 = orientacion(p3, p4, p1);
  const o4 = orientacion(p3, p4, p2);
  if (o1 === 0 || o2 === 0 || o3 === 0 || o4 === 0) return false;
  return o1 !== o2 && o3 !== o4;
}

/**
 * `true` si la polilínea cerrada se cruza a sí misma en tramos no contiguos.
 *
 * Mide el borde contra sí mismo, no la cercanía entre tramos distintos del eje:
 * dos tramos paralelos a menos de un ancho no son un borde plegado, son una
 * horquilla con el ancho real de la pista.
 */
function seAutointersecta(polilinea: readonly Punto[]): boolean {
  const n = polilinea.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (seCruzan(puntoEn(polilinea, i), puntoEn(polilinea, i + 1), puntoEn(polilinea, j), puntoEn(polilinea, j + 1))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * `true` si algún tramo del borde retrocede respecto del eje: el borde dobla
 * hacia atrás sobre el sentido de marcha.
 *
 * Es la firma de un borde interno plegado cuando la curva del eje es más
 * cerrada que el medio ancho: el desplazamiento supera el radio de la curva y
 * el borde cruza al otro lado del centro. No confunde una horquilla (dos tramos
 * cercanos con curvatura propia sana) con un plegado.
 */
function retrocedeElBorde(eje: readonly Punto[], borde: readonly Punto[]): boolean {
  for (let i = 0; i < eje.length; i++) {
    const ejeAx = puntoEn(eje, i + 1)[0] - puntoEn(eje, i)[0];
    const ejeAz = puntoEn(eje, i + 1)[1] - puntoEn(eje, i)[1];
    const bordeBx = puntoEn(borde, i + 1)[0] - puntoEn(borde, i)[0];
    const bordeBz = puntoEn(borde, i + 1)[1] - puntoEn(borde, i)[1];
    if (ejeAx * bordeBx + ejeAz * bordeBz <= 0) return true;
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
  const eje = abrirCurvas(
    remuestrear(muestrearCatmullRom(trazo, parametros.tensionCatmullRom), parametros.pasoRemuestreo_m),
    parametros.radioMinimo_m,
    parametros.pasoRemuestreo_m,
  );

  const s: number[] = [0];
  for (let i = 0; i < eje.length; i++) {
    s.push((s[i] as number) + distancia(puntoEn(eje, i), puntoEn(eje, i + 1)));
  }
  const longitud_m = s.pop() as number;

  const tangentes = tangentesUnitarias(eje);
  const medioAncho = ancho_m / 2;
  const bordes = {
    izquierdo: bordeDelEje(eje, tangentes, medioAncho, 1),
    derecho: bordeDelEje(eje, tangentes, medioAncho, -1),
  };

  return {
    eje,
    s,
    longitud_m,
    bordes,
    diagnostico: {
      radioMinimo_m: radioMinimo(eje),
      plegado:
        seAutointersecta(bordes.izquierdo) ||
        seAutointersecta(bordes.derecho) ||
        retrocedeElBorde(eje, bordes.izquierdo) ||
        retrocedeElBorde(eje, bordes.derecho),
    },
  };
}
