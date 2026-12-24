import { describe, expect, it } from "vitest";
import { PARAMETROS_POR_DEFECTO, corregirTrazo } from "../../src/geometria/index.js";
import type { ParametrosCorreccion, Punto } from "../../src/geometria/index.js";

function distancia(a: Punto, b: Punto): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** Círculo de `radio` metros con `lados` vértices, recorrido en sentido horario. */
function circulo(radio: number, lados: number): Punto[] {
  const puntos: Punto[] = [];
  for (let k = 0; k < lados; k += 1) {
    const angulo = (-2 * Math.PI * k) / lados;
    puntos.push([radio * Math.cos(angulo), radio * Math.sin(angulo)]);
  }
  return puntos;
}

/**
 * Rectángulo de 120 × 60 m con el punto medio de cada lado: 8 vértices, el
 * mínimo que tiene sentido para un circuito cerrado.
 */
const RECTANGULO: Punto[] = [
  [0, 0],
  [60, 0],
  [120, 0],
  [120, 30],
  [120, 60],
  [60, 60],
  [0, 60],
  [0, 30],
];

/**
 * `data/pista-1.json`: el trazo medido del kartódromo. 67 puntos, 1109,8 m de
 * polilínea, con la curva de 8,05 m en el punto 65.
 */
const TRAZO_PISTA_1: Punto[] = [
  [7.8, 123.5], [12.6, 124.2], [19.0, 122.9], [33.8, 109.1], [44.7, 98.4],
  [117.0, 21.0], [120.3, 4.3], [113.9, -7.2], [101.1, -12.6], [82.4, -12.4],
  [71.1, -14.9], [47.6, -34.4], [18.8, -42.9], [11.5, -48.2], [6.8, -64.1],
  [-2.5, -91.7], [-11.3, -111.7], [-21.2, -132.5], [-35.2, -138.6], [-49.8, -137.4],
  [-57.0, -132.0], [-62.8, -117.0], [-63.0, -104.7], [-58.9, -91.9], [-45.3, -84.1],
  [-35.0, -77.7], [-17.1, -40.8], [5.2, -6.6], [12.0, 1.8], [20.2, 11.7],
  [26.4, 16.6], [32.8, 18.5], [43.1, 16.6], [48.4, 13.8], [59.5, 12.5],
  [65.7, 17.5], [68.2, 25.7], [64.3, 35.6], [55.0, 44.7], [45.5, 51.2],
  [37.3, 53.7], [27.6, 52.1], [7.6, 41.6], [-16.5, 26.1], [-34.6, 3.1],
  [-46.9, -14.9], [-53.9, -29.5], [-57.9, -50.9], [-63.4, -57.3], [-71.5, -60.2],
  [-81.1, -59.1], [-87.1, -54.0], [-91.4, -42.9], [-91.4, -35.0], [-86.9, -26.2],
  [-81.5, -18.4], [-52.5, 24.7], [-28.6, 61.8], [-20.2, 67.7], [-13.0, 69.0],
  [-2.5, 73.9], [2.3, 79.5], [4.7, 87.3], [4.3, 95.3], [0.2, 109.7],
  [-1.0, 115.7], [2.5, 120.9],
];

const ANCHO_PISTA_1 = 12;

describe("corregirTrazo devuelve un circuito cerrado", () => {
  it("arranca en el primer punto del trazo y no repite el cierre al final", () => {
    const { eje } = corregirTrazo(RECTANGULO, 12, PARAMETROS_POR_DEFECTO);

    expect(eje[0]).toEqual(RECTANGULO[0]);
    expect(eje[eje.length - 1]).not.toEqual(RECTANGULO[0]);
  });

  it("cierra todos los tramos con largo positivo", () => {
    const { eje } = corregirTrazo(RECTANGULO, 12, PARAMETROS_POR_DEFECTO);

    for (let i = 0; i < eje.length; i += 1) {
      expect(distancia(eje[i]!, eje[(i + 1) % eje.length]!)).toBeGreaterThan(0);
    }
  });

  it("acumula s[] desde 0 y cierra longitud_m con el segmento de cierre", () => {
    const { eje, s, longitud_m } = corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, PARAMETROS_POR_DEFECTO);

    expect(s).toHaveLength(eje.length);
    expect(s[0]).toBe(0);

    let acumulado = 0;
    for (let i = 0; i < eje.length; i += 1) {
      expect(s[i]).toBeCloseTo(acumulado, 9);
      acumulado += distancia(eje[i]!, eje[(i + 1) % eje.length]!);
    }

    // `longitud_m` incluye el tramo de cierre `eje[n-1] → eje[0]`, que no está en
    // `s[]` porque `s[n]` no existe.
    expect(longitud_m).toBeCloseTo(acumulado, 9);
    expect(longitud_m).toBeGreaterThan(s[s.length - 1]!);
  });

  it("remuestrea a paso fijo: todos los tramos miden lo mismo", () => {
    const { eje } = corregirTrazo(RECTANGULO, 12, PARAMETROS_POR_DEFECTO);
    const paso = PARAMETROS_POR_DEFECTO.pasoRemuestreo_m;

    const largos = eje.map((punto, i) => distancia(punto, eje[(i + 1) % eje.length]!));
    for (const largo of largos) {
      expect(largo).toBeCloseTo(paso, 2);
    }
  });

  it("mantiene los bordes uno por punto del eje, separados exactamente el ancho", () => {
    const { eje, bordes } = corregirTrazo(RECTANGULO, 12, PARAMETROS_POR_DEFECTO);

    expect(bordes.izquierdo).toHaveLength(eje.length);
    expect(bordes.derecho).toHaveLength(eje.length);

    for (let i = 0; i < eje.length; i += 1) {
      expect(distancia(bordes.izquierdo[i]!, bordes.derecho[i]!)).toBeCloseTo(12, 9);
      // Cada borde está a medio ancho del eje, no a otra distancia.
      expect(distancia(eje[i]!, bordes.izquierdo[i]!)).toBeCloseTo(6, 9);
      expect(distancia(eje[i]!, bordes.derecho[i]!)).toBeCloseTo(6, 9);
    }
  });

  it("deja el borde izquierdo a la izquierda del sentido de marcha", () => {
    // Círculo de 50 m recorrido en sentido horario: el interior queda a la
    // derecha, así que el borde derecho está en 50 - 6 = 44 m del centro y el
    // izquierdo en 50 + 6 = 56 m.
    const { bordes } = corregirTrazo(circulo(50, 32), 12, PARAMETROS_POR_DEFECTO);

    for (const punto of bordes.izquierdo) {
      expect(Math.hypot(punto[0], punto[1])).toBeCloseTo(56, 2);
    }
    for (const punto of bordes.derecho) {
      expect(Math.hypot(punto[0], punto[1])).toBeCloseTo(44, 2);
    }
  });
});

describe("corregirTrazo respeta el sentido de marcha", () => {
  it("recorre el eje en el orden del trazo", () => {
    const { eje } = corregirTrazo(RECTANGULO, 12, PARAMETROS_POR_DEFECTO);

    // El trazo arranca en la esquina (0, 0) y avanza hacia el este. El eje tiene
    // que avanzar también hacia el este al principio, no hacia el norte.
    const primero = eje[0]!;
    const siguiente = eje[1]!;
    expect(siguiente[0] - primero[0]).toBeGreaterThan(0);
    expect(Math.abs(siguiente[1] - primero[1])).toBeLessThan(siguiente[0] - primero[0]);
  });

  it("conserva la orientación del trazo (mismo signo de área)", () => {
    const area = (puntos: readonly Punto[]): number => {
      let doble = 0;
      for (let i = 0; i < puntos.length; i += 1) {
        const a = puntos[i]!;
        const b = puntos[(i + 1) % puntos.length]!;
        doble += a[0] * b[1] - b[0] * a[1];
      }
      return doble / 2;
    };

    const { eje } = corregirTrazo(RECTANGULO, 12, PARAMETROS_POR_DEFECTO);
    expect(Math.sign(area(eje))).toBe(Math.sign(area(RECTANGULO)));
  });
});

/**
 * Radio local medido acá a mano, con la fórmula del circunscrito, para no
 * depender del `radioMinimo_m` del diagnóstico: si el diagnóstico mintiera, el
 * test tiene que verlo.
 */
function radioCircunscrito(a: Punto, b: Punto, c: Punto): number {
  const ab = distancia(a, b);
  const bc = distancia(b, c);
  const ca = distancia(c, a);
  const dobleArea = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  if (dobleArea === 0) return Number.POSITIVE_INFINITY;
  return (ab * bc * ca) / (2 * dobleArea);
}

function radioMinimoDelEje(eje: readonly Punto[]): number {
  let minimo = Number.POSITIVE_INFINITY;
  for (let i = 0; i < eje.length; i += 1) {
    const radio = radioCircunscrito(
      eje[(i - 1 + eje.length) % eje.length]!,
      eje[i]!,
      eje[(i + 1) % eje.length]!,
    );
    minimo = Math.min(minimo, radio);
  }
  return minimo;
}

/** Distancia mínima entre tramos no contiguos del eje, segmento a segmento. */
function separacionMinimaDelEje(eje: readonly Punto[], saltoMinimo: number): number {
  const n = eje.length;
  const puntoEnSegmento = (p: Punto, a: Punto, b: Punto): Punto => {
    const vx = b[0] - a[0];
    const vz = b[1] - a[1];
    const wx = p[0] - a[0];
    const wz = p[1] - a[1];
    const largo2 = vx * vx + vz * vz;
    const t = largo2 > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / largo2)) : 0;
    return [a[0] + t * vx, a[1] + t * vz];
  };
  const entreSegmentos = (a: Punto, b: Punto, c: Punto, d: Punto): number => {
    let mejor = Number.POSITIVE_INFINITY;
    for (const p of [a, b]) mejor = Math.min(mejor, distancia(p, puntoEnSegmento(p, c, d)));
    for (const p of [c, d]) mejor = Math.min(mejor, distancia(p, puntoEnSegmento(p, a, b)));
    return mejor;
  };

  let minimo = Number.POSITIVE_INFINITY;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const salto = Math.min(Math.abs(i - j), n - Math.abs(i - j));
      if (salto <= saltoMinimo) continue;
      minimo = Math.min(
        minimo,
        entreSegmentos(eje[i]!, eje[(i + 1) % n]!, eje[j]!, eje[(j + 1) % n]!),
      );
    }
  }
  return minimo;
}

/**
 * Área con signo de la polilínea cerrada (fórmula del zapatero). El signo dice
 * el sentido de giro: negativo es horario visto con el norte arriba.
 */
function areaConSigno(puntos: readonly Punto[]): number {
  let doble = 0;
  for (let i = 0; i < puntos.length; i += 1) {
    const a = puntos[i]!;
    const b = puntos[(i + 1) % puntos.length]!;
    doble += a[0] * b[1] - b[0] * a[1];
  }
  return doble / 2;
}

/** Cuántos pares de tramos no vecinos de la polilínea se cruzan. */
function crucesDelBorde(borde: readonly Punto[]): number {
  const orientacion = (a: Punto, b: Punto, c: Punto): number => {
    const valor = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return Math.abs(valor) < 1e-12 ? 0 : valor > 0 ? 1 : -1;
  };
  const seCruzan = (p1: Punto, p2: Punto, p3: Punto, p4: Punto): boolean => {
    const o1 = orientacion(p1, p2, p3);
    const o2 = orientacion(p1, p2, p4);
    const o3 = orientacion(p3, p4, p1);
    const o4 = orientacion(p3, p4, p2);
    if (o1 === 0 || o2 === 0 || o3 === 0 || o4 === 0) return false;
    return o1 !== o2 && o3 !== o4;
  };

  const n = borde.length;
  let cruces = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if ((j + 1) % n === i || (i + 1) % n === j) continue;
      if (seCruzan(borde[i]!, borde[(i + 1) % n]!, borde[j]!, borde[(j + 1) % n]!)) cruces += 1;
    }
  }
  return cruces;
}

/** Cuántos tramos del borde van en contra de su tramo del eje (producto punto < 0). */
function retrocesosDelBorde(eje: readonly Punto[], borde: readonly Punto[]): number {
  const n = borde.length;
  let retrocesos = 0;
  for (let i = 0; i < n; i += 1) {
    const ejeA = eje[i]!;
    const ejeB = eje[(i + 1) % n]!;
    const bordeA = borde[i]!;
    const bordeB = borde[(i + 1) % n]!;
    const producto =
      (ejeB[0] - ejeA[0]) * (bordeB[0] - bordeA[0]) +
      (ejeB[1] - ejeA[1]) * (bordeB[1] - bordeA[1]);
    if (producto < 0) retrocesos += 1;
  }
  return retrocesos;
}

describe("corregirTrazo lleva el radio mínimo al valor pedido", () => {
  it("abre la curva de 8,05 m del punto 65 de la pista 1 hasta 10 m", () => {
    const { eje, diagnostico } = corregirTrazo(
      TRAZO_PISTA_1,
      ANCHO_PISTA_1,
      PARAMETROS_POR_DEFECTO,
    );

    expect(radioMinimoDelEje(eje)).toBeGreaterThanOrEqual(PARAMETROS_POR_DEFECTO.radioMinimo_m);
    expect(diagnostico.radioMinimo_m).toBeGreaterThanOrEqual(PARAMETROS_POR_DEFECTO.radioMinimo_m);
  });

  it("respeta el radio mínimo en cualquier circuito, no solo en el de la pista 1", () => {
    // Círculos de 12 m y de 5 m de radio: el segundo no entra en 10 m sin
    // agrandar el circuito, así que ejercita el camino de la semejanza.
    for (const radio of [50, 12, 5]) {
      const { eje } = corregirTrazo(circulo(radio, 32), 12, PARAMETROS_POR_DEFECTO);
      expect(radioMinimoDelEje(eje)).toBeGreaterThanOrEqual(PARAMETROS_POR_DEFECTO.radioMinimo_m);
    }
  });

  it("rechaza un radio mínimo imposible sin deformar la pista entera (FR-002)", () => {
    const parametros: ParametrosCorreccion = { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 12 };

    expect(() => corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, parametros)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "radio-imposible" }),
    );
  });

  it("no toca un trazo cuyas curvas ya superan el radio mínimo", () => {
    // Un círculo de 50 m ya cumple: el eje tiene que quedar pegado al trazo.
    const trazo = circulo(50, 32);
    const { eje } = corregirTrazo(trazo, 12, PARAMETROS_POR_DEFECTO);

    for (const punto of eje) {
      expect(Math.hypot(punto[0], punto[1])).toBeCloseTo(50, 0);
    }
  });

  it("baja el radio mínimo cuando los parámetros piden menos", () => {
    const parametros: ParametrosCorreccion = { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 0 };
    const { diagnostico } = corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, parametros);

    // Sin radio mínimo, el suavizado solo no alcanza: la curva cerrada queda
    // por debajo del medio ancho.
    expect(diagnostico.radioMinimo_m).toBeLessThan(ANCHO_PISTA_1 / 2);
  });
});

describe("el diagnóstico de plegado mira el borde interno contra sí mismo", () => {
  it("no marca plegado por la horquilla del cierre, donde el eje pasa a 5,9 m", () => {
    // Trampas 1 y 66 del trazo están a 4,85 m; con 12 m de ancho los bordes se
    // superponen ahí. Eso es el ancho real de la pista en la horquilla, no un
    // borde plegado: el eje no se autointersecta.
    const { eje, diagnostico } = corregirTrazo(
      TRAZO_PISTA_1,
      ANCHO_PISTA_1,
      PARAMETROS_POR_DEFECTO,
    );

    expect(separacionMinimaDelEje(eje, 3)).toBeLessThan(ANCHO_PISTA_1);
    expect(diagnostico.plegado).toBe(false);
  });

  it("marca plegado por retroceso con una curva más cerrada que el medio ancho", () => {
    // Sin radio mínimo, la curva de 8,05 m deja el borde interno con radio
    // negativo: se da vuelta sobre sí mismo. Este caso dispara retroceso (y
    // además cruce); la rama de cruce sola se prueba aparte.
    const parametros: ParametrosCorreccion = { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 0 };
    const { diagnostico } = corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, parametros);

    expect(diagnostico.plegado).toBe(true);
  });

  it("marca plegado cuando el borde interno se cruza sin retroceder", () => {
    // "U" de brazos a 3 m con 12 m de ancho: el borde interno de un brazo cruza
    // el del otro, pero cada tramo del borde sigue yendo para adelante respecto
    // de su tramo del eje. Es la única señal que lo delata: si la detección de
    // cruces se rompe, este test es el que se entera.
    const u: Punto[] = [
      [0, 0],
      [0, 50],
      [50, 50],
      [50, 3],
      [3, 3],
      [3, 47],
      [47, 47],
      [47, 6],
    ];
    const parametros: ParametrosCorreccion = { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 1 };
    const { eje, bordes, diagnostico } = corregirTrazo(u, 12, parametros);

    // El borde interno es el de adentro: con el eje en sentido horario, el derecho.
    const bordeInterno = areaConSigno(eje) < 0 ? bordes.derecho : bordes.izquierdo;

    expect(crucesDelBorde(bordeInterno)).toBeGreaterThan(0);
    expect(retrocesosDelBorde(eje, bordeInterno)).toBe(0);
    expect(diagnostico.plegado).toBe(true);
  });

  it("marca plegado en un circuito más chico que el medio ancho", () => {
    // Círculo de 4 m con 12 m de ancho: el borde interno no puede existir sin
    // darse vuelta, por más que se suavice el eje.
    const parametros: ParametrosCorreccion = { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 1 };
    const { diagnostico } = corregirTrazo(circulo(4, 24), 12, parametros);

    expect(diagnostico.plegado).toBe(true);
  });

  it("no marca plegado en un circuito con curvas más abiertas que el medio ancho", () => {
    // Mismo círculo pero de 12 m de radio con 12 m de ancho: el borde interno
    // se queda justo en el centro, sin darse vuelta.
    const { diagnostico } = corregirTrazo(circulo(12, 32), 12, PARAMETROS_POR_DEFECTO);

    expect(diagnostico.plegado).toBe(false);
  });

  it("no marca plegado en un cuadrado, cuyas esquinas se redondean al corregir", () => {
    const cuadrado: Punto[] = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    const { diagnostico } = corregirTrazo(cuadrado, 12, PARAMETROS_POR_DEFECTO);

    expect(diagnostico.plegado).toBe(false);
  });
});

describe("corregirTrazo es determinista", () => {
  it("da el mismo trazado bit a bit en dos cargas del mismo archivo", () => {
    const primera = corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, PARAMETROS_POR_DEFECTO);
    const segunda = corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, PARAMETROS_POR_DEFECTO);

    // Igualdad estricta, sin tolerancia (SC-001).
    expect(segunda.eje).toStrictEqual(primera.eje);
    expect(segunda.s).toStrictEqual(primera.s);
    expect(segunda.longitud_m).toBe(primera.longitud_m);
    expect(segunda.bordes).toStrictEqual(primera.bordes);
    expect(segunda.diagnostico).toStrictEqual(primera.diagnostico);
  });

  it("no depende de una copia mutable del trazo de entrada", () => {
    const copia: Punto[] = TRAZO_PISTA_1.map(([x, z]) => [x, z]);
    const referencia = corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, PARAMETROS_POR_DEFECTO);
    const conCopia = corregirTrazo(copia, ANCHO_PISTA_1, PARAMETROS_POR_DEFECTO);

    expect(conCopia.eje).toStrictEqual(referencia.eje);
    // Y no modifica el arreglo que recibió.
    expect(copia).toStrictEqual(TRAZO_PISTA_1);
  });
});

describe("el eje suavizado de la pista 1 mide lo que dice la spec", () => {
  it("mide 1119 m ± 1 % (el suavizado alarga la polilínea de 1109,8 m)", () => {
    const { longitud_m } = corregirTrazo(TRAZO_PISTA_1, ANCHO_PISTA_1, PARAMETROS_POR_DEFECTO);

    expect(longitud_m).toBeGreaterThanOrEqual(1119 * 0.99);
    expect(longitud_m).toBeLessThanOrEqual(1119 * 1.01);
    // Y efectivamente alarga: la polilínea cruda mide 1109,8 m.
    expect(longitud_m).toBeGreaterThan(1109.8);
  });
});

describe("corregirTrazo valida lo que recibe", () => {
  it("rechaza un trazo con menos de 3 puntos", () => {
    expect(() =>
      corregirTrazo([[0, 0], [10, 0]], 12, PARAMETROS_POR_DEFECTO),
    ).toThrowError(expect.objectContaining({ name: "ErrorPista", codigo: "pocos-puntos" }));
  });

  it.each([
    ["cero", 0],
    ["negativo", -4],
    ["no finito", Number.NaN],
  ])("rechaza un ancho %s", (_caso, ancho) => {
    expect(() =>
      corregirTrazo(RECTANGULO, ancho, PARAMETROS_POR_DEFECTO),
    ).toThrowError(expect.objectContaining({ name: "ErrorPista", codigo: "ancho-invalido" }));
  });
});
