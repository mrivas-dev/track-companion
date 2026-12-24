import { describe, expect, it } from "vitest";
import {
  modulo,
  proyectar,
  puntoEnS,
  recorridoDeSector,
  sentidoDeMarcha,
  vistaQueEncaja,
} from "../../src/plano/proyeccion.js";
import type { Punto, Sector, Trazado } from "../../src/geometria/index.js";

/** Trazado mínimo con la forma que necesita la proyección: eje, s, longitud, sectores. */
function trazadoDe(eje: readonly Punto[], longitud_m: number): Trazado {
  const s: number[] = [];
  let acumulada = 0;
  for (let i = 0; i < eje.length; i += 1) {
    s.push(acumulada);
    const actual = eje[i] as Punto;
    const siguiente = eje[(i + 1) % eje.length] as Punto;
    acumulada += Math.hypot(siguiente[0] - actual[0], siguiente[1] - actual[1]);
  }

  return {
    pistaId: "prueba",
    nombre: "Prueba",
    version: "v2-00000000",
    ancho_m: 12,
    parametros: {
      versionAlgoritmo: "2",
      pasoRemuestreo_m: 2,
      radioMinimo_m: 10,
      tensionCatmullRom: 0.5,
    },
    eje,
    s,
    longitud_m,
    meta: { s_m: 0, punto: eje[0] ?? [0, 0], rumbo: 0 },
    sectores: [],
    bordes: { izquierdo: eje, derecho: eje },
    lineaOptima: null,
    diagnostico: { radioMinimo_m: 0, plegado: false },
  };
}

/**
 * Cuadrado de 100 × 100 m recorrido en sentido horario visto desde arriba
 * (norte arriba): (0,0) → (0,100) → (100,100) → (100,0) → cierre.
 * Cada lado mide 100 m, la vuelta 400 m.
 */
const CUADRADO_HORARIO: readonly Punto[] = [
  [0, 0],
  [0, 100],
  [100, 100],
  [100, 0],
];

describe("modulo", () => {
  it("devuelve el resto dentro del rango también para valores negativos", () => {
    expect(modulo(-10, 400)).toBe(390);
    expect(modulo(410, 400)).toBe(10);
    expect(modulo(0, 400)).toBe(0);
  });
});

describe("sentidoDeMarcha", () => {
  it("lee el sentido del orden de los puntos del eje", () => {
    expect(sentidoDeMarcha(CUADRADO_HORARIO)).toBe("horario");
    expect(sentidoDeMarcha([...CUADRADO_HORARIO].reverse())).toBe("antihorario");
  });
});

describe("vistaQueEncaja", () => {
  it("encaja el plano completo dentro del canvas y conserva la proporción", () => {
    const vista = vistaQueEncaja(CUADRADO_HORARIO, 400, 400, 20);

    // 400 px de canvas, 20 de margen por lado: 360 px para 100 m.
    expect(vista.escala).toBeCloseTo(3.6, 6);

    const esquinaInferiorIzquierda = proyectar([0, 0], vista);
    const esquinaSuperiorDerecha = proyectar([100, 100], vista);

    expect(esquinaInferiorIzquierda[0]).toBeCloseTo(20, 6);
    expect(esquinaInferiorIzquierda[1]).toBeCloseTo(380, 6);
    expect(esquinaSuperiorDerecha[0]).toBeCloseTo(380, 6);
    expect(esquinaSuperiorDerecha[1]).toBeCloseTo(20, 6);
  });

  it("pone el norte arriba: más z es menos píxeles de y", () => {
    const vista = vistaQueEncaja(CUADRADO_HORARIO, 400, 400, 20);
    const sur = proyectar([50, 0], vista);
    const norte = proyectar([50, 100], vista);

    expect(norte[1]).toBeLessThan(sur[1]);
    expect(norte[0]).toBeCloseTo(sur[0], 6);
  });

  it("centra un plano más ancho que alto en el eje que sobra", () => {
    const vista = vistaQueEncaja(
      [
        [0, 0],
        [200, 0],
        [200, 100],
        [0, 100],
      ],
      400,
      400,
      20,
    );

    const izquierda = proyectar([0, 50], vista);
    const derecha = proyectar([200, 50], vista);

    expect(izquierda[0]).toBeCloseTo(20, 6);
    expect(derecha[0]).toBeCloseTo(380, 6);
    // Sin deformar: 200 m ocupan 360 px, así que 100 m ocupan 180 px y el alto
    // sobrante se reparte en dos márgenes iguales.
    expect(proyectar([100, 0], vista)[1]).toBeCloseTo(290, 6);
  });
});

describe("puntoEnS", () => {
  const trazado = trazadoDe(CUADRADO_HORARIO, 400);

  it("devuelve el punto del eje en la distancia pedida", () => {
    expect(puntoEnS(trazado, 0)).toEqual([0, 0]);
    expect(puntoEnS(trazado, 50)).toEqual([0, 50]);
    expect(puntoEnS(trazado, 100)).toEqual([0, 100]);
    expect(puntoEnS(trazado, 250)).toEqual([100, 50]);
  });

  it("da la vuelta al pasar la longitud del trazado", () => {
    expect(puntoEnS(trazado, 450)).toEqual([0, 50]);
  });
});

describe("recorridoDeSector", () => {
  const trazado = trazadoDe(CUADRADO_HORARIO, 400);

  it("empieza y termina en los puntos exactos de los cortes de sector", () => {
    const sector: Sector = { numero: 1, inicio_m: 0, fin_m: 100, largo_m: 100 };

    // De 0 a 100 m del cuadrado horario: la arista oeste, de sur a norte.
    expect(recorridoDeSector(trazado, sector)).toEqual([
      [0, 0],
      [0, 100],
    ]);
  });

  it("incluye los puntos del eje que caen dentro del sector", () => {
    const sector: Sector = { numero: 1, inicio_m: 0, fin_m: 250, largo_m: 250 };

    // De 0 a 250 m entran los puntos de 100 y 200 m; el de 300 m ya queda afuera,
    // y el cierre del sector cae a mitad de la arista este.
    expect(recorridoDeSector(trazado, sector)).toEqual([
      [0, 0],
      [0, 100],
      [100, 100],
      [100, 50],
    ]);
  });

  it("cruza el punto 0 sin cortar el orden de marcha", () => {
    const sector: Sector = { numero: 2, inicio_m: 300, fin_m: 133.333, largo_m: 233.333 };

    const recorrido = recorridoDeSector(trazado, sector);

    // De 300 m a 133 m: arranca en la esquina (100, 0), pasa por el punto 0 del
    // eje y cierra sobre la arista norte, un tercio adentro.
    expect(recorrido[0]).toEqual([100, 0]);
    expect(recorrido[1]).toEqual([0, 0]);
    expect(recorrido[2]).toEqual([0, 100]);
    expect(recorrido[recorrido.length - 1]?.[0]).toBeCloseTo(33.333, 3);
    expect(recorrido[recorrido.length - 1]?.[1]).toBeCloseTo(100, 6);
  });
});
