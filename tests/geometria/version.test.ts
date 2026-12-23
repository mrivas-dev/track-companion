import { describe, expect, it, vi } from "vitest";
import { PARAMETROS_POR_DEFECTO, calcularVersionTrazado } from "../../src/geometria/index.js";
import type { ArchivoPista, Punto } from "../../src/geometria/index.js";

/** Trazo cerrado de referencia, sin punto repetido al final. */
const TRAZO: readonly Punto[] = [
  [0, 0],
  [30, 0],
  [60, 10],
  [70, 40],
  [60, 70],
  [30, 80],
  [0, 70],
  [-10, 40],
];

describe("calcularVersionTrazado", () => {
  it("da siempre la misma versión para el mismo trazo, ancho y parámetros", () => {
    const primera = calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO);
    const segunda = calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO);

    expect(primera).toBe("v1-a0fca74c");
    expect(segunda).toBe(primera);
  });

  it("cambia si se mueve un solo punto del trazo", () => {
    const movido: readonly Punto[] = TRAZO.map(([x, z], indice) =>
      indice === 3 ? [x, z + 0.5] : [x, z],
    );

    expect(calcularVersionTrazado(movido, 12, PARAMETROS_POR_DEFECTO)).toBe("v1-0e340a19");
  });

  it("cambia si cambia el ancho de la pista", () => {
    expect(calcularVersionTrazado(TRAZO, 12.5, PARAMETROS_POR_DEFECTO)).toBe("v1-87d8a60d");
  });

  it("cambia si cambia la versión del algoritmo, sin tocar el trazo ni el archivo", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      versionAlgoritmo: "2",
    });

    expect(version).toBe("v2-350e5d01");
  });

  it("cambia si cambia el paso de remuestreo", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      pasoRemuestreo_m: 3,
    });

    expect(version).toBe("v1-f6d65ab3");
  });

  it("cambia si cambia el radio mínimo", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      radioMinimo_m: 12,
    });

    expect(version).toBe("v1-4d25927e");
  });

  it("cambia si cambia la tensión del Catmull-Rom", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      tensionCatmullRom: 0.6,
    });

    expect(version).toBe("v1-9f887637");
  });

  it("no depende de la representación binaria del float: redondea a 6 decimales", () => {
    expect(calcularVersionTrazado(TRAZO, 12.0000001, PARAMETROS_POR_DEFECTO)).toBe(
      calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO),
    );
    expect(calcularVersionTrazado(TRAZO, 12.000001, PARAMETROS_POR_DEFECTO)).not.toBe(
      calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO),
    );
  });

  it("trata al cero negativo como al cero", () => {
    const conCeroNegativo: readonly Punto[] = [
      [-0, 0],
      [30, 0],
      [60, 10],
      [70, 40],
      [60, 70],
      [30, 80],
      [0, 70],
      [-10, 40],
    ];

    expect(calcularVersionTrazado(conCeroNegativo, 12, PARAMETROS_POR_DEFECTO)).toBe(
      calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO),
    );
  });

  it("trata como cero a un valor que redondea a cero por izquierda y por derecha", () => {
    const conCasiCeroNegativo: readonly Punto[] = [
      [-1e-7, 0],
      [30, 0],
      [60, 10],
      [70, 40],
      [60, 70],
      [30, 80],
      [0, 70],
      [-10, 40],
    ];

    expect(calcularVersionTrazado(conCasiCeroNegativo, 12, PARAMETROS_POR_DEFECTO)).toBe(
      "v1-a0fca74c",
    );
  });

  it("no depende del orden en que se calcularon otras versiones antes", () => {
    calcularVersionTrazado(TRAZO, 12.5, PARAMETROS_POR_DEFECTO);
    calcularVersionTrazado(TRAZO, 12, { ...PARAMETROS_POR_DEFECTO, versionAlgoritmo: "2" });
    calcularVersionTrazado([], 1, PARAMETROS_POR_DEFECTO);

    expect(calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO)).toBe("v1-a0fca74c");
  });

  it("no guarda estado entre cargas del módulo", async () => {
    vi.resetModules();
    const moduloNuevo = await import("../../src/geometria/index.js");

    expect(moduloNuevo.calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO)).toBe(
      "v1-a0fca74c",
    );
  });

  it("no depende del orden de las claves de los parámetros", () => {
    const desordenados = {
      tensionCatmullRom: 0.5,
      radioMinimo_m: 10,
      pasoRemuestreo_m: 2,
      versionAlgoritmo: "1",
    };

    expect(calcularVersionTrazado(TRAZO, 12, desordenados)).toBe("v1-a0fca74c");
  });

  it("devuelve un string corto y legible: prefijo del algoritmo y 8 dígitos hex", () => {
    const version = calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO);

    expect(version).toMatch(/^v1-[0-9a-f]{8}$/);
    expect(version).toHaveLength(11);
  });

  it("sobre data/pista-1.json con los parámetros por defecto da una versión fija", () => {
    const archivo = leerArchivoPista();

    expect(
      calcularVersionTrazado(archivo.centerline, archivo.ancho_m, PARAMETROS_POR_DEFECTO),
    ).toBe("v1-38d6c840");
  });

  it("ignora una versión escrita a mano en el archivo (FR-008)", () => {
    const archivo = leerArchivoPista();
    const archivoConVersionEscrita = { ...archivo, version_trazado: "v1-3f2a9c41" };

    expect(
      calcularVersionTrazado(
        archivoConVersionEscrita.centerline,
        archivoConVersionEscrita.ancho_m,
        PARAMETROS_POR_DEFECTO,
      ),
    ).toBe("v1-38d6c840");
  });

  it("usa un hash puro, sin crypto.subtle ni node:crypto, para que corra igual en el navegador", () => {
    const fuentes = import.meta.glob("../../src/geometria/version.ts", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    const [fuente] = Object.values(fuentes);

    expect(fuente).toBeDefined();
    const codigo = (fuente ?? "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    const imports = codigo.match(/^\s*(import|export)[^;]*?from\s+"[^"]+"/gm) ?? [];

    expect(imports).toEqual(['import type { ParametrosCorreccion, Punto } from "./tipos.js"']);
    expect(codigo).not.toMatch(/\bcrypto\b/);
  });
});

function leerArchivoPista(): ArchivoPista {
  const crudos = import.meta.glob("../../data/pista-1.json", {
    query: "?raw",
    import: "default",
    eager: true,
  });
  const [crudo] = Object.values(crudos);

  if (crudo === undefined) {
    throw new Error("no se encontró data/pista-1.json");
  }

  return JSON.parse(crudo) as ArchivoPista;
}
