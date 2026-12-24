/// <reference types="node" />
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  PARAMETROS_POR_DEFECTO,
  calcularVersionTrazado,
  constantesCorreccionCanonicas,
} from "../../src/geometria/index.js";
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

    expect(primera).toBe("v2-35a4487a");
    expect(segunda).toBe(primera);
  });

  it("cambia si se mueve un solo punto del trazo", () => {
    const movido: readonly Punto[] = TRAZO.map(([x, z], indice) =>
      indice === 3 ? [x, z + 0.5] : [x, z],
    );

    expect(calcularVersionTrazado(movido, 12, PARAMETROS_POR_DEFECTO)).toBe("v2-4a9bf759");
  });

  it("cambia si cambia el ancho de la pista", () => {
    expect(calcularVersionTrazado(TRAZO, 12.5, PARAMETROS_POR_DEFECTO)).toBe("v2-fbdc6125");
  });

  it("cambia si cambia la versión del algoritmo, sin tocar el trazo ni el archivo", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      versionAlgoritmo: "3",
    });

    expect(version).toBe("v3-a44775f3");
  });

  it("cambia si cambia el paso de remuestreo", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      pasoRemuestreo_m: 3,
    });

    expect(version).toBe("v2-10ec6fb3");
  });

  it("cambia si cambia el radio mínimo", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      radioMinimo_m: 12,
    });

    expect(version).toBe("v2-286eb77c");
  });

  it("cambia si cambia la tensión del Catmull-Rom", () => {
    const version = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      tensionCatmullRom: 0.6,
    });

    expect(version).toBe("v2-1aaff93b");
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
      "v2-35a4487a",
    );
  });

  it("no depende del orden en que se calcularon otras versiones antes", () => {
    calcularVersionTrazado(TRAZO, 12.5, PARAMETROS_POR_DEFECTO);
    calcularVersionTrazado(TRAZO, 12, { ...PARAMETROS_POR_DEFECTO, versionAlgoritmo: "3" });
    calcularVersionTrazado([], 1, PARAMETROS_POR_DEFECTO);

    expect(calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO)).toBe("v2-35a4487a");
  });

  it("no guarda estado entre cargas del módulo", async () => {
    vi.resetModules();
    const moduloNuevo = await import("../../src/geometria/index.js");

    expect(moduloNuevo.calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO)).toBe(
      "v2-35a4487a",
    );
  });

  it("no depende del orden de las claves de los parámetros", () => {
    const desordenados = {
      tensionCatmullRom: 0.5,
      radioMinimo_m: 10,
      pasoRemuestreo_m: 2,
      versionAlgoritmo: "2",
    };

    expect(calcularVersionTrazado(TRAZO, 12, desordenados)).toBe("v2-35a4487a");
  });

  it("devuelve un string corto y legible: prefijo del algoritmo y 8 dígitos hex", () => {
    const version = calcularVersionTrazado(TRAZO, 12, PARAMETROS_POR_DEFECTO);

    expect(version).toMatch(/^v2-[0-9a-f]{8}$/);
    expect(version).toHaveLength(11);
  });

  it("sobre data/pista-1.json con los parámetros por defecto da una versión fija", () => {
    const archivo = leerArchivoPista();

    expect(
      calcularVersionTrazado(archivo.centerline, archivo.ancho_m, PARAMETROS_POR_DEFECTO),
    ).toBe("v2-7291d9f6");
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
    ).toBe("v2-7291d9f6");
  });

  /**
   * Huella del código de `correccion.ts` que corresponde a cada `versionAlgoritmo`.
   *
   * Existe porque el hash de la versión solo prueba que la versión *depende* de
   * la constante: si alguien reescribe el algoritmo y no la sube, dos geometrías
   * distintas quedan con la misma etiqueta y el ranking las compara (ADR 0005).
   * Esta tabla obliga a que el gesto de cambiar el algoritmo sea explícito: si el
   * código de la corrección cambia, la entrada de la versión vigente deja de
   * coincidir y hay que subir `versionAlgoritmo` y registrar su huella nueva.
   */
  const HUELLAS_POR_VERSION: Record<string, string> = {
    // Algoritmo anterior (commit 0e2ab46), el que producía `v1-38d6c840`.
    "1": "89d8a0a03194cdaee772ed068a208ff025187b0b82afb75f7ddf4f54f82130c6",
    // Algoritmo vigente: pliegue por cruce y por retroceso, radio mínimo por relajación.
    "2": "4314761e5fa0c02cc47a0b6266228eec81993b6bd32a02d37b829291ac3271eb",
  };

  it("entran las constantes internas de la corrección en el hash (ADR 0005)", () => {
    const sinConstantes = calcularVersionTrazado(TRAZO, 12, {
      ...PARAMETROS_POR_DEFECTO,
      pasoRemuestreo_m: 2.000001,
    });
    expect(constantesCorreccionCanonicas()).toMatch(/PESO_RELAJADO:0\.5/);
    expect(sinConstantes).not.toBe("v2-35a4487a");
  });

  it("la versión vigente corresponde al código que la implementa (ADR 0005)", () => {
    const huella = huellaDeLaCorreccion();

    expect(HUELLAS_POR_VERSION[PARAMETROS_POR_DEFECTO.versionAlgoritmo]).toBe(huella);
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

    expect(imports).toEqual([
      'import { constantesCorreccionCanonicas } from "./correccion.js"',
      'import type { ParametrosCorreccion, Punto } from "./tipos.js"',
      'import { sinPuntoDeCierre } from "./trazo.js"',
    ]);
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

/**
 * Huella del código de `correccion.ts`, sin comentarios ni espacios.
 *
 * Sin comentarios porque documentar el algoritmo no cambia la geometría; sin
 * espacios porque reformatear tampoco. Lo que queda es el algoritmo.
 */
function huellaDeLaCorreccion(): string {
  const ruta = join(dirname(fileURLToPath(import.meta.url)), "../../src/geometria/correccion.ts");
  const codigo = readFileSync(ruta, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/\s+/g, " ")
    .trim();

  return createHash("sha256").update(codigo).digest("hex");
}
