import { describe, expect, it } from "vitest";
import datosPista1 from "../../data/pista-1.json";
import { corregirTrazo, PARAMETROS_POR_DEFECTO } from "../../src/geometria/index.js";
import type { Punto } from "../../src/geometria/index.js";

const PISTA_1: readonly Punto[] = aPuntos(datosPista1.centerline);

function aPuntos(filas: ReadonlyArray<readonly number[]>): Punto[] {
  return filas.map((fila) => {
    const x = fila[0];
    const z = fila[1];
    if (typeof x !== "number" || typeof z !== "number") throw new Error("punto de pista inválido");
    return [x, z] as const;
  });
}

/** Círculo de 60 m de radio muestreado cada 10°: su radio de curvatura es 60 m en todo su recorrido. */
const CIRCULO_AMPLIO: readonly Punto[] = Array.from({ length: 36 }, (_, i) => {
  const angulo = (2 * Math.PI * i) / 36;
  return [60 * Math.cos(angulo), 60 * Math.sin(angulo)] as const;
});

/** Círculo de 4 m de radio: más cerrado que el medio ancho de una pista de 12 m. */
const CIRCULO_CERRADO: readonly Punto[] = Array.from({ length: 24 }, (_, i) => {
  const angulo = (2 * Math.PI * i) / 24;
  return [4 * Math.cos(angulo), 4 * Math.sin(angulo)] as const;
});

/**
 * Cuadrado de 100 m de lado recorrido en sentido antihorario visto desde
 * arriba (X este, Z norte), que es el sentido positivo del área con signo.
 */
const CUADRADO: readonly Punto[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

function distancia(a: Punto, b: Punto): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

describe("corregirTrazo: eje cerrado y paso fijo", () => {
  it("devuelve un eje sin repetir el primer punto, con s acumulado y longitud que incluye el cierre", () => {
    const geometria = corregirTrazo(CUADRADO, 12, PARAMETROS_POR_DEFECTO);
    const eje = geometria.eje;

    expect(eje.length).toBeGreaterThan(100);
    expect(eje[0]).not.toEqual(eje[eje.length - 1]);

    expect(geometria.s.length).toBe(eje.length);
    expect(geometria.s[0]).toBe(0);
    for (let i = 1; i < geometria.s.length; i++) {
      expect(geometria.s[i] as number).toBeGreaterThan(geometria.s[i - 1] as number);
    }

    let perimetro = 0;
    for (let i = 0; i < eje.length; i++) {
      perimetro += distancia(eje[i] as Punto, eje[(i + 1) % eje.length] as Punto);
    }
    expect(geometria.longitud_m).toBeCloseTo(perimetro, 9);
    expect(geometria.longitud_m).toBeGreaterThan(geometria.s[geometria.s.length - 1] as number);
  });

  it("reparte los puntos del eje a un paso fijo cercano a pasoRemuestreo_m", () => {
    const geometria = corregirTrazo(CUADRADO, 12, PARAMETROS_POR_DEFECTO);
    const eje = geometria.eje;

    for (let i = 0; i < eje.length; i++) {
      const paso = distancia(eje[i] as Punto, eje[(i + 1) % eje.length] as Punto);
      expect(paso).toBeGreaterThan(1.98);
      expect(paso).toBeLessThan(2.02);
    }
  });
});

describe("corregirTrazo: radio mínimo", () => {
  it("lleva el punto cerrado del trazo (8,05 m de radio local) a un eje de radio mínimo >= 10 m", () => {
    const geometria = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);

    expect(geometria.diagnostico.radioMinimo_m).toBeGreaterThanOrEqual(PARAMETROS_POR_DEFECTO.radioMinimo_m);
    expect(radioMinimoDelEje(geometria.eje)).toBeGreaterThanOrEqual(PARAMETROS_POR_DEFECTO.radioMinimo_m);
  });

  it("informa el radio mínimo que realmente tiene el eje, no el que se le pidió", () => {
    const geometria = corregirTrazo(CIRCULO_AMPLIO, 12, PARAMETROS_POR_DEFECTO);

    // Un círculo de 60 m de radio no necesita corrección: el eje queda en 60.
    expect(geometria.diagnostico.radioMinimo_m).toBeGreaterThan(55);
    expect(geometria.diagnostico.radioMinimo_m).toBeLessThan(65);
  });
});

describe("corregirTrazo: bordes", () => {
  it("desplaza cada borde exactamente medio ancho del eje, a izquierda y derecha", () => {
    const geometria = corregirTrazo(CUADRADO, 12, PARAMETROS_POR_DEFECTO);

    expect(geometria.bordes.izquierdo.length).toBe(geometria.eje.length);
    expect(geometria.bordes.derecho.length).toBe(geometria.eje.length);
    for (let i = 0; i < geometria.eje.length; i++) {
      const centro = geometria.eje[i] as Punto;
      expect(distancia(centro, geometria.bordes.izquierdo[i] as Punto)).toBeCloseTo(6, 6);
      expect(distancia(centro, geometria.bordes.derecho[i] as Punto)).toBeCloseTo(6, 6);
    }
  });

  it("deja los bordes a lados opuestos del eje, nunca del mismo lado", () => {
    const geometria = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);

    for (let i = 0; i < geometria.eje.length; i++) {
      const izquierdo = geometria.bordes.izquierdo[i] as Punto;
      const derecho = geometria.bordes.derecho[i] as Punto;
      const centro = geometria.eje[i] as Punto;
      // El producto escalar de los dos desplazamientos es negativo: apuntan en
      // direcciones contrarias, así que el eje queda entre los dos bordes.
      const aIzquierda = [izquierdo[0] - centro[0], izquierdo[1] - centro[1]] as const;
      const aDerecha = [derecho[0] - centro[0], derecho[1] - centro[1]] as const;
      expect(aIzquierda[0] * aDerecha[0] + aIzquierda[1] * aDerecha[1]).toBeLessThan(0);
    }
  });

  it("respeta un ancho distinto: con 20 m los bordes quedan a 10 m del eje", () => {
    const geometria = corregirTrazo(CUADRADO, 20, PARAMETROS_POR_DEFECTO);

    expect(distancia(geometria.eje[0] as Punto, geometria.bordes.izquierdo[0] as Punto)).toBeCloseTo(10, 6);
    expect(distancia(geometria.eje[0] as Punto, geometria.bordes.derecho[0] as Punto)).toBeCloseTo(10, 6);
  });
});

describe("corregirTrazo: diagnóstico de plegado", () => {
  it("no marca plegado en la pista 1, aunque sus tramos no contiguos estén a 4,85 m", () => {
    // El trazo tiene la horquilla del cierre con tramos a 4,85 m: con 12 m de
    // ancho los bordes se tocan ahí, pero es el ancho real de la pista, no un
    // borde plegado sobre sí mismo.
    const geometria = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);

    expect(geometria.diagnostico.plegado).toBe(false);
  });

  it("marca plegado cuando el eje conserva una curva más cerrada que el medio ancho", () => {
    // Un círculo de 4 m de radio con 12 m de ancho: el borde interno se cruza
    // sobre sí mismo en el centro, sin importar cuán suave sea el eje.
    const parametrosSinRadioMinimo = { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 1 };
    const geometria = corregirTrazo(CIRCULO_CERRADO, 12, parametrosSinRadioMinimo);

    expect(geometria.diagnostico.plegado).toBe(true);
  });

  it("no confunde la horquilla del cierre con un borde plegado: el eje conserva tramos no contiguos cerca", () => {
    const geometria = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);

    // La horquilla del cierre junta dos tramos del eje a menos de un ancho; si el
    // diagnóstico midiera cercanía entre tramos del eje, este test lo delataría.
    expect(separacionMinimaNoContigua(geometria.eje)).toBeLessThan(12);
    expect(geometria.diagnostico.plegado).toBe(false);
  });
});

describe("corregirTrazo: sentido de marcha", () => {
  it("avanza en el orden de los puntos del trazo", () => {
    const geometria = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);
    const eje = geometria.eje;

    // Cada punto del trazo tiene un punto del eje más cercano. Si el sentido de
    // marcha se respeta, esos índices recorren el eje en orden, dando la vuelta
    // una sola vez.
    const indices = PISTA_1.map((punto) => indiceMasCercano(eje, punto));
    expect(indices[0]).toBe(0);

    for (let i = 1; i < indices.length; i++) {
      let salto = (indices[i] as number) - (indices[i - 1] as number);
      if (salto < 0) salto += eje.length;
      expect(salto).toBeLessThan(eje.length / 2);
    }
    expect(indices[indices.length - 1] as number).toBeGreaterThan(eje.length / 2);
  });

  it("no invierte el recorrido de un circuito: el área con signo conserva el sentido", () => {
    const geometria = corregirTrazo(CUADRADO, 12, PARAMETROS_POR_DEFECTO);

    // El cuadrado de prueba se recorre en sentido antihorario visto desde arriba,
    // así que su área con signo es positiva y grande; el eje corregido tiene que
    // conservar ese sentido y no encogerse a una fracción del área original.
    const areaEje = areaConSigno(geometria.eje);
    expect(areaEje).toBeGreaterThan(0);
    expect(areaEje).toBeGreaterThan(areaConSigno(CUADRADO) * 0.9);
  });
});

describe("corregirTrazo: longitud del trazado", () => {
  it("el eje corregido de la pista 1 mide ~1119 m, dentro del 1 %", () => {
    // Literal del ticket #11: el suavizado alarga el trazo crudo de 1109,8 m y
    // el eje corregido queda en torno a 1119 m.
    const geometria = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);

    expect(geometria.longitud_m).toBeGreaterThan(1119 * 0.99);
    expect(geometria.longitud_m).toBeLessThan(1119 * 1.01);
  });

  it("es más largo que el trazo crudo, porque el suavizado redondea las esquinas hacia afuera", () => {
    const geometria = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);
    const perimetroCrudo = perimetro(PISTA_1);

    expect(perimetroCrudo).toBeCloseTo(1109.8, 0);
    expect(geometria.longitud_m).toBeGreaterThan(perimetroCrudo);
  });
});

/**
 * Separación mínima entre dos tramos no contiguos de la polilínea cerrada,
 * medida segmento a segmento. Es la métrica que NO debe usar el diagnóstico de
 * plegado: dos tramos cercanos son una horquilla, no un borde plegado.
 *
 * Se descartan los pares que están a menos de `separacionMinima` índices de
 * distancia circular: a esa distancia los tramos son el mismo tramo visto dos
 * muestras después, no dos ramas distintas del circuito.
 */
function separacionMinimaNoContigua(polilinea: readonly Punto[], separacionMinima = 3): number {  const n = polilinea.length;
  let minimo = Number.POSITIVE_INFINITY;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const distanciaEnIndices = Math.min(j - i, n - (j - i));
      if (distanciaEnIndices <= separacionMinima) continue;
      minimo = Math.min(
        minimo,
        distanciaEntreSegmentos(
          polilinea[i] as Punto,
          polilinea[(i + 1) % n] as Punto,
          polilinea[j] as Punto,
          polilinea[(j + 1) % n] as Punto,
        ),
      );
    }
  }
  return minimo;
}

function distanciaEntreSegmentos(a: Punto, b: Punto, c: Punto, d: Punto): number {
  const ab = [b[0] - a[0], b[1] - a[1]] as const;
  const cd = [d[0] - c[0], d[1] - c[1]] as const;
  const ca = [a[0] - c[0], a[1] - c[1]] as const;
  const denominador = ab[0] * cd[0] + ab[1] * cd[1];
  const largoAb = ab[0] * ab[0] + ab[1] * ab[1];
  const largoCd = cd[0] * cd[0] + cd[1] * cd[1];
  const escalarCaAb = ab[0] * ca[0] + ab[1] * ca[1];
  const escalarCaCd = cd[0] * ca[0] + cd[1] * ca[1];
  const det = largoAb * largoCd - denominador * denominador;

  let s: number;
  let t: number;
  if (Math.abs(det) < 1e-12) {
    s = 0;
    t = largoCd > 1e-12 ? escalarCaCd / largoCd : 0;
  } else {
    s = (denominador * escalarCaCd - largoCd * escalarCaAb) / det;
    t = (largoAb * escalarCaCd - denominador * escalarCaAb) / det;
  }
  s = Math.min(1, Math.max(0, s));
  t = Math.min(1, Math.max(0, t));

  return distancia(
    [a[0] + ab[0] * s, a[1] + ab[1] * s],
    [c[0] + cd[0] * t, c[1] + cd[1] * t],
  );
}

function indiceMasCercano(eje: readonly Punto[], punto: Punto): number {
  let mejor = 0;
  let mejorDistancia = Number.POSITIVE_INFINITY;
  for (let i = 0; i < eje.length; i++) {
    const d = distancia(eje[i] as Punto, punto);
    if (d < mejorDistancia) {
      mejorDistancia = d;
      mejor = i;
    }
  }
  return mejor;
}

function perimetro(polilinea: readonly Punto[]): number {
  let total = 0;
  for (let i = 0; i < polilinea.length; i++) {
    total += distancia(polilinea[i] as Punto, polilinea[(i + 1) % polilinea.length] as Punto);
  }
  return total;
}

function areaConSigno(polilinea: readonly Punto[]): number {
  let doble = 0;
  for (let i = 0; i < polilinea.length; i++) {
    const a = polilinea[i] as Punto;
    const b = polilinea[(i + 1) % polilinea.length] as Punto;
    doble += a[0] * b[1] - b[0] * a[1];
  }
  return doble / 2;
}

/**
 * Radio de la circunferencia que pasa por tres puntos consecutivos del eje: la
 * misma definición que usan las notas de exploración, calculada acá con la
 * fórmula del área para no compartir código con la implementación.
 */
function radioCircunscrito(a: Punto, b: Punto, c: Punto): number {
  const ladoA = distancia(b, c);
  const ladoB = distancia(a, c);
  const ladoC = distancia(a, b);
  const areaDoble = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  if (areaDoble < 1e-12) return Number.POSITIVE_INFINITY;
  return (ladoA * ladoB * ladoC) / (2 * areaDoble);
}

function radioMinimoDelEje(eje: readonly Punto[]): number {
  let minimo = Number.POSITIVE_INFINITY;
  for (let i = 0; i < eje.length; i++) {
    const radio = radioCircunscrito(
      eje[(i - 1 + eje.length) % eje.length] as Punto,
      eje[i] as Punto,
      eje[(i + 1) % eje.length] as Punto,
    );
    minimo = Math.min(minimo, radio);
  }
  return minimo;
}

describe("corregirTrazo: determinismo", () => {
  it("el mismo trazo corregido dos veces da exactamente el mismo eje, sin tolerancia", () => {
    const primera = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);
    const segunda = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);

    // Igualdad estricta punto por punto, no `toBeCloseTo`: dos cargas tienen que
    // dar los mismos bits, que es lo que exige SC-001.
    expect(segunda.eje.length).toBe(primera.eje.length);
    for (let i = 0; i < primera.eje.length; i++) {
      expect((segunda.eje[i] as Punto)[0]).toBe((primera.eje[i] as Punto)[0]);
      expect((segunda.eje[i] as Punto)[1]).toBe((primera.eje[i] as Punto)[1]);
    }
    expect(segunda.s).toEqual(primera.s);
    expect(segunda.longitud_m).toBe(primera.longitud_m);
    expect(segunda.bordes.izquierdo).toEqual(primera.bordes.izquierdo);
    expect(segunda.bordes.derecho).toEqual(primera.bordes.derecho);
    expect(segunda.diagnostico).toEqual(primera.diagnostico);
  });

  it("el resultado serializado es idéntico entre dos cargas", () => {
    const primera = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);
    const segunda = corregirTrazo(PISTA_1, 12, PARAMETROS_POR_DEFECTO);

    expect(JSON.stringify(segunda)).toBe(JSON.stringify(primera));
  });
});
