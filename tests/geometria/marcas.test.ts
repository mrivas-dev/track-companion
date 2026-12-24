import { describe, expect, it } from "vitest";
import { marcarMetaYSectores } from "../../src/geometria/index.js";
import type { GeometriaCorregida, Punto } from "../../src/geometria/index.js";

/**
 * Las geometrías de este archivo se arman a mano, con `s[]` calculado a mano:
 * así los tests no dependen de `corregirTrazo` (ticket #11).
 */
function geometriaDe(
  eje: readonly Punto[],
  s: readonly number[],
  longitud_m: number,
): GeometriaCorregida {
  return {
    eje,
    s,
    longitud_m,
    bordes: { izquierdo: eje, derecho: eje },
    diagnostico: { radioMinimo_m: 0, plegado: false },
  };
}

/**
 * Rectángulo de 120 × 60 m con los puntos medios de cada lado: 8 puntos de eje.
 * Lados: 60, 30, 60, 30, 60, 30, 60, 30 → 360 m de vuelta.
 */
const RECTANGULO = geometriaDe(
  [
    [0, 0],
    [60, 0],
    [120, 0],
    [120, 30],
    [120, 60],
    [60, 60],
    [0, 60],
    [0, 30],
  ],
  [0, 60, 120, 150, 180, 240, 300, 330],
  360,
);

/**
 * Cuadrado de 100 × 100 m (400 m de vuelta) con `porLado` subdivisiones por
 * lado. Los puntos extra caen sobre los mismos lados, así que cualquier
 * muestreo mide exactamente 400 m: solo cambia la cantidad de puntos del eje.
 */
function cuadrado(porLado: number): GeometriaCorregida {
  const esquinas: Punto[] = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];
  const eje: Punto[] = [];

  for (let lado = 0; lado < 4; lado += 1) {
    const desde = esquinas[lado];
    const hasta = esquinas[(lado + 1) % 4];
    if (!desde || !hasta) throw new Error("cuadrado mal armado");
    for (let k = 0; k < porLado; k += 1) {
      const t = k / porLado;
      eje.push([desde[0] + t * (hasta[0] - desde[0]), desde[1] + t * (hasta[1] - desde[1])]);
    }
  }

  const s = eje.map((_, i) => (i * 400) / eje.length);
  return geometriaDe(eje, s, 400);
}

describe("marcarMetaYSectores con la meta sobre la recta principal", () => {
  /**
   * Reproduce la situación medida en el trazo de la pista 1: la recta principal
   * mide 106 m y empieza a 47 m del punto 0, con `meta_m: 100` a mitad de ella.
   * Vuelta de 426 m.
   */
  const CON_RECTA = geometriaDe(
    [
      [0, 0],
      [47, 0],
      [153, 0],
      [153, 60],
      [76.5, 60],
      [0, 60],
      [0, 30],
    ],
    [0, 47, 153, 213, 289.5, 366, 396],
    426,
  );

  it("cae a mitad de la recta principal, en (100, 0)", () => {
    const { meta } = marcarMetaYSectores(CON_RECTA, 100);

    expect(meta.s_m).toBe(100);
    expect(meta.punto[0]).toBeCloseTo(100, 12);
    expect(meta.punto[1]).toBeCloseTo(0, 12);
    // La recta va hacia el este: atan2(dx, dz) con (dx, dz) = (106, 0).
    expect(meta.rumbo).toBeCloseTo(Math.PI / 2, 12);
  });

  it("arranca los sectores en la meta y los hace dar la vuelta al punto 0", () => {
    const { sectores } = marcarMetaYSectores(CON_RECTA, 100);
    const [primero, segundo, tercero] = sectores;

    if (!primero || !segundo || !tercero) throw new Error("faltan sectores");

    expect(primero.inicio_m).toBeCloseTo(100, 12);
    expect(primero.fin_m).toBeCloseTo(242, 12);
    expect(segundo.inicio_m).toBeCloseTo(242, 12);
    expect(segundo.fin_m).toBeCloseTo(384, 12);
    expect(tercero.inicio_m).toBeCloseTo(384, 12);
    expect(tercero.fin_m).toBeCloseTo(100, 12);
    expect(tercero.fin_m).toBeLessThan(tercero.inicio_m);
  });
});

describe("marcarMetaYSectores", () => {
  it("ubica la meta interpolando sobre el segmento donde cae meta_m", () => {
    // 130 m: 10 m después de la esquina (120, 0), sobre el lado que sube hacia (120, 30).
    const { meta } = marcarMetaYSectores(RECTANGULO, 130);

    expect(meta.s_m).toBe(130);
    expect(meta.punto[0]).toBeCloseTo(120, 12);
    expect(meta.punto[1]).toBeCloseTo(10, 12);
    // La tangente ahí es (dx, dz) = (0, 30): rumbo 0, mirando al norte.
    expect(meta.rumbo).toBeCloseTo(0, 12);
  });

  it("da la vuelta cuando meta_m pasa la longitud del trazado", () => {
    // 490 m sobre una vuelta de 360 m son los mismos 130 m de la meta anterior.
    const { meta } = marcarMetaYSectores(RECTANGULO, 490);

    expect(meta.s_m).toBeCloseTo(130, 12);
    expect(meta.punto[0]).toBeCloseTo(120, 12);
    expect(meta.punto[1]).toBeCloseTo(10, 12);
  });

  it("normaliza la meta a [0, longitud_m): longitud_m exacta vuelve al punto 0", () => {
    const { meta } = marcarMetaYSectores(RECTANGULO, 360);

    expect(meta.s_m).toBe(0);
    expect(meta.punto[0]).toBeCloseTo(0, 12);
    expect(meta.punto[1]).toBeCloseTo(0, 12);
  });

  it("divide la vuelta en tres sectores de igual largo que empiezan en la meta", () => {
    const { sectores } = marcarMetaYSectores(RECTANGULO, 130);

    expect(sectores).toHaveLength(3);
    expect(sectores.map((s) => s.numero)).toEqual([1, 2, 3]);
    for (const sector of sectores) {
      expect(sector.largo_m).toBeCloseTo(120, 9);
    }
  });

  it("deja los sectores contiguos y cerrados sobre la meta", () => {
    const { meta, sectores } = marcarMetaYSectores(RECTANGULO, 130);
    const [primero, segundo, tercero] = sectores;

    if (!primero || !segundo || !tercero) throw new Error("faltan sectores");

    expect(primero.inicio_m).toBeCloseTo(meta.s_m, 9);
    expect(segundo.inicio_m).toBeCloseTo(primero.fin_m, 9);
    expect(tercero.inicio_m).toBeCloseTo(segundo.fin_m, 9);
    expect(tercero.fin_m).toBeCloseTo(meta.s_m, 9);
  });

  it("hace que los sectores crucen el punto 0 cuando los cortes pasan la longitud", () => {
    // Meta en 130: los cortes caen en 250, 370 y 490; los dos últimos dan la vuelta.
    const { sectores } = marcarMetaYSectores(RECTANGULO, 130);
    const [primero, segundo, tercero] = sectores;

    if (!primero || !segundo || !tercero) throw new Error("faltan sectores");

    expect(primero).toMatchObject({ inicio_m: 130 });
    expect(primero.fin_m).toBeCloseTo(250, 9);
    expect(segundo.inicio_m).toBeCloseTo(250, 9);
    expect(segundo.fin_m).toBeCloseTo(10, 9);
    expect(segundo.fin_m).toBeLessThan(segundo.inicio_m);
    expect(tercero.inicio_m).toBeCloseTo(10, 9);
    expect(tercero.fin_m).toBeCloseTo(130, 9);
  });

  it("no mueve la meta ni los cortes cuando cambia el muestreo del eje", () => {
    // El mismo cuadrado de 400 m con un punto por lado y con 25 puntos por lado.
    const grueso = marcarMetaYSectores(cuadrado(1), 130);
    const fino = marcarMetaYSectores(cuadrado(25), 130);

    expect(fino.meta.s_m).toBeCloseTo(grueso.meta.s_m, 9);
    expect(fino.meta.punto[0]).toBeCloseTo(grueso.meta.punto[0], 9);
    expect(fino.meta.punto[1]).toBeCloseTo(grueso.meta.punto[1], 9);
    expect(fino.meta.rumbo).toBeCloseTo(grueso.meta.rumbo, 9);

    expect(fino.sectores.map((s) => s.inicio_m)).toEqual(
      grueso.sectores.map((s) => expect.closeTo(s.inicio_m, 9)),
    );
    expect(fino.sectores.map((s) => s.fin_m)).toEqual(
      grueso.sectores.map((s) => expect.closeTo(s.fin_m, 9)),
    );
  });

  it.each([
    ["negativo", -1],
    ["no finito", Number.NaN],
    ["infinito", Number.POSITIVE_INFINITY],
    ["menos infinito", Number.NEGATIVE_INFINITY],
  ])("lanza ErrorPista meta-invalida con un meta_m %s", (_caso, meta_m) => {
    expect(() => marcarMetaYSectores(RECTANGULO, meta_m)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "meta-invalida" }),
    );
  });
});
