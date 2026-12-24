/// <reference types="node" />
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ErrorPista,
  PARAMETROS_POR_DEFECTO,
  calcularVersionTrazado,
  construirTrazado,
  validarArchivoPista,
} from "../../src/geometria/index.js";
import type { ArchivoPista } from "../../src/geometria/index.js";

/** Archivo mínimo válido: 8 puntos en un cuadrado, sin punto de cierre repetido. */
function archivoValido(): Record<string, unknown> {
  return {
    id: "prueba",
    nombre: "Pista de prueba",
    longitud_m: 400,
    ancho_m: 12,
    centerline: [
      [0, 0],
      [50, 0],
      [100, 0],
      [100, 50],
      [100, 100],
      [50, 100],
      [0, 100],
      [0, 50],
    ],
    meta_m: 100,
  };
}

describe("validarArchivoPista: formato", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["un número", 42],
    ["un texto", "pista"],
    ["un arreglo", []],
  ])("lanza ErrorPista formato si lo que llegó es %s", (_caso, datos) => {
    expect(() => validarArchivoPista(datos)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "formato" }),
    );
  });

  it("el error es una instancia de ErrorPista con mensaje en español", () => {
    try {
      validarArchivoPista(null);
      expect.unreachable("tendría que haber lanzado");
    } catch (error) {
      expect(error).toBeInstanceOf(ErrorPista);
      expect((error as Error).message).toMatch(/archivo de pista/i);
    }
  });

  it.each([
    ["centerline", (archivo: Record<string, unknown>) => delete archivo.centerline],
    ["ancho_m", (archivo: Record<string, unknown>) => delete archivo.ancho_m],
  ])("lanza ErrorPista formato si falta %s", (_campo, borrar) => {
    const archivo = archivoValido();
    borrar(archivo);

    expect(() => validarArchivoPista(archivo)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "formato" }),
    );
  });

  it("sin meta_m en el archivo, asume el origen del trazo (asunción del spec)", () => {
    // El spec asume: "Si un archivo no la trae, se asume el origen del trazo."
    const archivo = archivoValido();
    delete archivo.meta_m;

    expect(validarArchivoPista(archivo).meta_m).toBe(0);
  });

  it("sin meta_m, el trazado pone la meta en el origen del trazo", () => {
    const archivo = archivoValido();
    delete archivo.meta_m;
    const trazado = construirTrazado(archivo as unknown as ArchivoPista);

    expect(trazado.meta.s_m).toBe(0);
    expect(trazado.meta.punto).toEqual(trazado.eje[0]);
  });

  it.each([
    ["ancho_m como texto", "ancho_m", "12"],
    ["meta_m como texto", "meta_m", "100"],
    ["centerline como texto", "centerline", "no soy una lista"],
    ["centerline como objeto", "centerline", { 0: [0, 0] }],
  ])("lanza ErrorPista formato con %s", (_caso, campo, valor) => {
    const archivo = { ...archivoValido(), [campo]: valor };

    expect(() => validarArchivoPista(archivo)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "formato" }),
    );
  });
});

describe("validarArchivoPista: pocos puntos", () => {
  it.each([
    ["un trazo vacío", 0],
    ["un trazo de 7 puntos", 7],
  ])("lanza ErrorPista pocos-puntos con %s", (_caso, cantidad) => {
    const archivo = { ...archivoValido(), centerline: puntosDe(archivoValido(), cantidad) };

    expect(() => validarArchivoPista(archivo)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "pocos-puntos" }),
    );
  });

  it("acepta un trazo con exactamente PUNTOS_MINIMOS puntos", () => {
    const archivo = { ...archivoValido(), centerline: puntosDe(archivoValido(), 8) };

    expect(validarArchivoPista(archivo).trazo).toHaveLength(8);
  });

  it.each([
    ["un punto que es un número", 5],
    ["un punto que es un texto", "0,0"],
    ["un punto nulo", null],
    ["un punto con un solo número", [3]],
    ["un punto con tres números", [3, 4, 5]],
    ["un punto con NaN", [Number.NaN, 0]],
    ["un punto con infinito", [0, Number.POSITIVE_INFINITY]],
    ["un punto con un texto adentro", [0, "4"]],
  ])("lanza ErrorPista pocos-puntos si %s", (_caso, puntoMalo) => {
    const archivo = archivoValido();
    const centerline = [...(archivo.centerline as unknown[]), puntoMalo];

    expect(() => validarArchivoPista({ ...archivo, centerline })).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "pocos-puntos" }),
    );
  });
});

/** Los primeros `cantidad` puntos de un cuadrado de 8 puntos, recortados a esa cantidad. */
function puntosDe(archivo: Record<string, unknown>, cantidad: number): unknown[] {
  return (archivo.centerline as unknown[]).slice(0, cantidad);
}

describe("validarArchivoPista: ancho", () => {
  it.each([
    ["cero", 0],
    ["negativo", -12],
    ["no finito", Number.NaN],
    ["infinito", Number.POSITIVE_INFINITY],
  ])("lanza ErrorPista ancho-invalido con un ancho %s", (_caso, ancho) => {
    const archivo = { ...archivoValido(), ancho_m: ancho };

    expect(() => validarArchivoPista(archivo)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "ancho-invalido" }),
    );
  });

  it("dice en el mensaje que el ancho tiene que ser mayor que cero", () => {
    try {
      validarArchivoPista({ ...archivoValido(), ancho_m: 0 });
      expect.unreachable("tendría que haber lanzado");
    } catch (error) {
      expect((error as Error).message).toMatch(/ancho/i);
    }
  });
});

describe("validarArchivoPista: meta", () => {
  it.each([
    ["negativa", -1],
    ["no finita", Number.NaN],
    ["infinito", Number.POSITIVE_INFINITY],
    ["menos infinito", Number.NEGATIVE_INFINITY],
  ])("lanza ErrorPista meta-invalida con una meta %s", (_caso, meta) => {
    const archivo = { ...archivoValido(), meta_m: meta };

    expect(() => validarArchivoPista(archivo)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "meta-invalida" }),
    );
  });

  it("acepta la meta en 0 y una meta mayor que la vuelta, que se normaliza después", () => {
    expect(validarArchivoPista({ ...archivoValido(), meta_m: 0 }).meta_m).toBe(0);
    expect(validarArchivoPista({ ...archivoValido(), meta_m: 5000 }).meta_m).toBe(5000);
  });
});

describe("validarArchivoPista: normalización", () => {
  it("devuelve id, nombre, ancho, meta y el trazo crudo tal cual", () => {
    const archivo = archivoValido();
    const pista = validarArchivoPista(archivo);

    expect(pista.id).toBe("prueba");
    expect(pista.nombre).toBe("Pista de prueba");
    expect(pista.ancho_m).toBe(12);
    expect(pista.meta_m).toBe(100);
    expect(pista.trazo).toEqual(archivo.centerline);
  });

  it("saca el punto de cierre repetido: el trazo no repite el primero al final", () => {
    const archivo = archivoValido();
    const centerline = [...(archivo.centerline as unknown[]), [0, 0]];
    const pista = validarArchivoPista({ ...archivo, centerline });

    expect(pista.trazo).toHaveLength(8);
    expect(pista.trazo[pista.trazo.length - 1]).toEqual([0, 50]);
  });

  it("no toca un trazo que no repite el punto de cierre", () => {
    const pista = validarArchivoPista(archivoValido());

    expect(pista.trazo).toHaveLength(8);
  });

  it("usa linea_optima: null cuando el archivo no la trae", () => {
    expect(validarArchivoPista(archivoValido()).linea_optima).toBeNull();
  });

  it("conserva la línea óptima del archivo tal cual, sin corregirla", () => {
    const linea_optima = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    const pista = validarArchivoPista({ ...archivoValido(), linea_optima });

    expect(pista.linea_optima).toEqual(linea_optima);
  });

  it.each([
    ["no es una lista", "por acá paso"],
    ["trae un punto inválido", [[0, 0], [1]]],
    ["trae un punto no finito", [[0, 0], [Number.NaN, 1]]],
  ])("lanza ErrorPista formato si la línea óptima %s", (_caso, linea_optima) => {
    expect(() => validarArchivoPista({ ...archivoValido(), linea_optima })).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "formato" }),
    );
  });


  it("no deja pasar una versión escrita a mano en el archivo (FR-008)", () => {
    const pista = validarArchivoPista({ ...archivoValido(), version_trazado: "v1-3f2a9c41" });

    expect(pista).not.toHaveProperty("version_trazado");
    expect(pista).not.toHaveProperty("version");
  });

  it("el id y el nombre son opcionales en los datos y caen a texto vacío", () => {
    const archivo = archivoValido();
    delete archivo.id;
    delete archivo.nombre;
    const pista = validarArchivoPista(archivo);

    expect(pista.id).toBe("");
    expect(pista.nombre).toBe("");
  });
});

describe("construirTrazado: el trazado completo de data/pista-1.json", () => {
  const archivo = leerArchivoPista();
  const trazado = construirTrazado(archivo);

  it("devuelve todas las piezas del trazado, ninguna vacía", () => {
    expect(trazado.pistaId).toBe("kartodromo-1");
    expect(trazado.ancho_m).toBe(12);
    expect(trazado.eje.length).toBeGreaterThan(100);
    expect(trazado.s).toHaveLength(trazado.eje.length);
    expect(trazado.bordes.izquierdo).toHaveLength(trazado.eje.length);
    expect(trazado.bordes.derecho).toHaveLength(trazado.eje.length);
    expect(trazado.sectores).toHaveLength(3);
    expect(trazado.lineaOptima).toBeNull();
    expect(trazado.diagnostico).toBeDefined();
    expect(trazado.parametros).toEqual(PARAMETROS_POR_DEFECTO);
  });

  it("mide una vuelta de ~1119 m, la del eje corregido y no los 1110 m de referencia del archivo", () => {
    expect(trazado.longitud_m).toBeGreaterThan(1119 * 0.99);
    expect(trazado.longitud_m).toBeLessThan(1119 * 1.01);
  });

  it("pone la meta a mitad de la recta principal, a 100 m del origen del trazado", () => {
    expect(trazado.meta.s_m).toBe(100);

    // La recta principal del trazo va del punto 4 al 5 (105,92 m). La meta tiene
    // que caer sobre su mitad, no sobre una curva.
    const desde: readonly [number, number] = [44.7, 98.4];
    const hasta: readonly [number, number] = [117.0, 21.0];
    const dx = hasta[0] - desde[0];
    const dz = hasta[1] - desde[1];
    const largo = Math.hypot(dx, dz);
    const px = trazado.meta.punto[0] - desde[0];
    const pz = trazado.meta.punto[1] - desde[1];
    const aLoLargo = (px * dx + pz * dz) / largo;
    const perpendicular = Math.abs(px * dz - pz * dx) / largo;

    expect(aLoLargo / largo).toBeGreaterThan(0.45);
    expect(aLoLargo / largo).toBeLessThan(0.55);
    expect(perpendicular).toBeLessThan(1);
  });

  it("divide la vuelta en tres sectores de igual largo que arrancan en la meta", () => {
    const [primero, segundo, tercero] = trazado.sectores;

    if (!primero || !segundo || !tercero) throw new Error("faltan sectores");

    expect(primero.inicio_m).toBe(trazado.meta.s_m);
    expect(segundo.inicio_m).toBeCloseTo(primero.fin_m, 9);
    expect(tercero.inicio_m).toBeCloseTo(segundo.fin_m, 9);
    expect(tercero.fin_m).toBe(trazado.meta.s_m);
    for (const sector of trazado.sectores) {
      expect(sector.largo_m).toBeCloseTo(trazado.longitud_m / 3, 9);
    }
  });

  it("trae la versión calculada con los parámetros por defecto", () => {
    expect(trazado.version).toBe("v2-7291d9f6");
  });

  it("no marca el trazado de la pista 1 como plegado", () => {
    expect(trazado.diagnostico.plegado).toBe(false);
    expect(trazado.diagnostico.radioMinimo_m).toBeGreaterThanOrEqual(10);
  });

  it("el eje cierra sin repetir el primer punto y el último tramo vuelve al principio", () => {
    const eje = trazado.eje;

    expect(eje[0]).not.toEqual(eje[eje.length - 1]);
    expect(trazado.s[0]).toBe(0);
    for (let i = 1; i < trazado.s.length; i++) {
      expect(trazado.s[i] as number).toBeGreaterThan(trazado.s[i - 1] as number);
    }
    expect(trazado.longitud_m).toBeGreaterThan(trazado.s[trazado.s.length - 1] as number);
  });
});

/** El archivo de pista de prueba, tal cual sale de `JSON.parse`. */
function leerArchivoPista(): ArchivoPista {
  return JSON.parse(readFileSync(join(DIRECTORIO_DATOS, "pista-1.json"), "utf8")) as ArchivoPista;
}

const DIRECTORIO_DATOS = join(dirname(fileURLToPath(import.meta.url)), "../../data");

describe("construirTrazado: determinismo (SC-001)", () => {
  it("dos cargas del mismo archivo dan eje, s, meta, cortes de sector y versión idénticos", () => {
    const primera = construirTrazado(leerArchivoPista());
    const segunda = construirTrazado(leerArchivoPista());

    // Igualdad estricta, no `toBeCloseTo`: dos cargas tienen que dar los mismos bits.
    expect(segunda.eje.length).toBe(primera.eje.length);
    for (let i = 0; i < primera.eje.length; i++) {
      expect((segunda.eje[i] as readonly [number, number])[0]).toBe(
        (primera.eje[i] as readonly [number, number])[0],
      );
      expect((segunda.eje[i] as readonly [number, number])[1]).toBe(
        (primera.eje[i] as readonly [number, number])[1],
      );
    }
    expect(segunda.s).toEqual(primera.s);
    expect(segunda.longitud_m).toBe(primera.longitud_m);
    expect(segunda.meta).toEqual(primera.meta);
    expect(segunda.sectores).toEqual(primera.sectores);
    expect(segunda.bordes).toEqual(primera.bordes);
    expect(segunda.version).toBe(primera.version);
  });

  it("el trazado serializado es idéntico entre dos cargas", () => {
    expect(JSON.stringify(construirTrazado(leerArchivoPista()))).toBe(
      JSON.stringify(construirTrazado(leerArchivoPista())),
    );
  });

  it("no comparte los parámetros por defecto: tocar los de un trazado no afecta a la próxima carga", () => {
    const primero = construirTrazado(leerArchivoPista());
    expect(primero.parametros).not.toBe(PARAMETROS_POR_DEFECTO);

    (primero.parametros as { pasoRemuestreo_m: number }).pasoRemuestreo_m = 99;

    expect(PARAMETROS_POR_DEFECTO.pasoRemuestreo_m).toBe(2);
    expect(construirTrazado(leerArchivoPista()).parametros).toEqual(PARAMETROS_POR_DEFECTO);
  });
});

describe("construirTrazado: línea óptima (FR-010, RF-32)", () => {
  const archivo = leerArchivoPista();

  it("sin linea_optima en el archivo, no hay línea óptima que mostrar", () => {
    const { linea_optima: _ignorada, ...sinLinea } = archivo;
    const trazado = construirTrazado(sinLinea);

    expect(trazado.lineaOptima).toBeNull();
  });

  it("con linea_optima en el archivo, la usa tal cual, sin corregirla", () => {
    const linea_optima = [
      [10, 20],
      [110, 20],
      [110, 120],
      [10, 120],
    ] as const;
    const trazado = construirTrazado({ ...archivo, linea_optima });

    expect(trazado.lineaOptima).toEqual(linea_optima);
    expect(trazado.lineaOptima).not.toEqual(trazado.eje);
    // La geometría jugable no cambia por traer línea óptima: no se cronometra contra ella.
    expect(trazado.eje).toEqual(construirTrazado(archivo).eje);
    expect(trazado.version).toBe(construirTrazado(archivo).version);
  });
});

describe("construirTrazado: la versión no se escribe a mano (FR-008)", () => {
  it("ignora un version_trazado escrito en el archivo y sigue calculando la versión", () => {
    const archivo = leerArchivoPista();
    const conVersionEscrita = { ...archivo, version_trazado: "v1-3f2a9c41" } as ArchivoPista & {
      version_trazado: string;
    };

    expect(construirTrazado(conVersionEscrita).version).toBe(construirTrazado(archivo).version);
    expect(construirTrazado(conVersionEscrita).version).toBe("v2-7291d9f6");
  });
});

describe("construirTrazado: dos pistas distintas (FR-011)", () => {
  const otra: ArchivoPista = {
    id: "otra-pista",
    nombre: "Otra pista",
    longitud_m: 400,
    ancho_m: 12,
    centerline: [
      [0, 0],
      [50, 0],
      [100, 0],
      [100, 50],
      [100, 100],
      [50, 100],
      [0, 100],
      [0, 50],
    ],
    meta_m: 100,
  };

  it("dan versiones distintas y trazados independientes", () => {
    const primera = construirTrazado(leerArchivoPista());
    const segunda = construirTrazado(otra);

    expect(segunda.version).not.toBe(primera.version);
    expect(segunda.pistaId).toBe("otra-pista");
    expect(segunda.longitud_m).not.toBeCloseTo(primera.longitud_m, 0);
    expect(segunda.eje).not.toEqual(primera.eje);
    expect(segunda.meta.s_m).toBe(100);
  });

  it("cargar la segunda pista no cambia el resultado de la primera", () => {
    const antes = construirTrazado(leerArchivoPista());
    construirTrazado(otra);
    const despues = construirTrazado(leerArchivoPista());

    expect(despues.version).toBe(antes.version);
    expect(despues.eje).toEqual(antes.eje);
  });
});

describe("construirTrazado: trazado plegado", () => {
  it("lanza ErrorPista trazado-plegado si el trazado sigue plegado después de corregir", () => {
    // Círculo de 4 m de radio con 12 m de ancho y radio mínimo desactivado: el
    // borde interno se cruza sobre sí mismo por más que se suavice el eje.
    const cerrado: ArchivoPista = {
      id: "cerrado",
      nombre: "Círculo cerrado",
      longitud_m: 25,
      ancho_m: 12,
      centerline: Array.from({ length: 24 }, (_, i) => {
        const angulo = (2 * Math.PI * i) / 24;
        return [4 * Math.cos(angulo), 4 * Math.sin(angulo)] as const;
      }),
      meta_m: 0,
    };
    const sinRadioMinimo = { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 1 };

    expect(() => construirTrazado(cerrado, sinRadioMinimo)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "trazado-plegado" }),
    );
  });

  it("no lanza con la pista 1, que queda sana después de corregir", () => {
    expect(() => construirTrazado(leerArchivoPista())).not.toThrow();
  });
});

describe("construirTrazado: versión alineada con calcularVersionTrazado (FR-003, FR-007)", () => {
  it("con el punto de cierre repetido, construir y calcular dan la misma versión", () => {
    const archivo = leerArchivoPista();
    const primero = archivo.centerline[0];
    const conCierre = {
      ...archivo,
      centerline: [...archivo.centerline, primero] as ArchivoPista["centerline"],
    };

    const trazado = construirTrazado(conCierre);

    expect(
      calcularVersionTrazado(conCierre.centerline, conCierre.ancho_m, PARAMETROS_POR_DEFECTO),
    ).toBe(trazado.version);
  });
});

describe("construirTrazado: es la única puerta de entrada (FR-001, casos borde del spec)", () => {
  it("ignora geometría corregida escrita en el archivo: solo corrige el trazo crudo", () => {
    const archivo = leerArchivoPista();
    const trazadoLimpio = construirTrazado(archivo);
    const ejeFalso = [[999, 999]] as const;
    const conGeometriaGuardada = {
      ...archivo,
      eje: ejeFalso,
      trazado_corregido: ejeFalso,
    } as ArchivoPista & { eje: typeof ejeFalso; trazado_corregido: typeof ejeFalso };

    const trazado = construirTrazado(conGeometriaGuardada);

    expect(trazado.eje).toEqual(trazadoLimpio.eje);
    expect(trazado.version).toBe(trazadoLimpio.version);
  });
  it("rechaza un radio mínimo imposible sin deformar la pista (FR-002)", () => {
    const archivo = leerArchivoPista();

    expect(() =>
      construirTrazado(archivo, { ...PARAMETROS_POR_DEFECTO, radioMinimo_m: 12 }),
    ).toThrowError(expect.objectContaining({ name: "ErrorPista", codigo: "radio-imposible" }));
  });

  it("rechaza un trazo de 5 puntos en vez de ofrecer un trazado jugable", () => {
    const archivo = { ...leerArchivoPista(), centerline: leerArchivoPista().centerline.slice(0, 5) };

    expect(() => construirTrazado(archivo)).toThrowError(
      expect.objectContaining({ name: "ErrorPista", codigo: "pocos-puntos" }),
    );
  });

  it.each([
    ["sin centerline", (archivo: Record<string, unknown>) => delete archivo.centerline],
    ["con ancho 0", (archivo: Record<string, unknown>) => (archivo.ancho_m = 0)],
    ["con meta negativa", (archivo: Record<string, unknown>) => (archivo.meta_m = -1)],
  ])("lanza ErrorPista con código, no un TypeError, con un archivo %s", (_caso, romper) => {
    const archivo = { ...leerArchivoPista() } as unknown as Record<string, unknown>;
    romper(archivo);

    // La validación tiene que correr adentro de `construirTrazado`: un
    // consumidor nuevo no puede saltearla y recibir geometría de un archivo roto.
    expect(() => construirTrazado(archivo as unknown as ArchivoPista)).toThrowError(
      expect.objectContaining({ name: "ErrorPista" }),
    );
  });
});

describe("construirTrazado: cambiar el algoritmo cambia la versión en todas las pistas (SC-003)", () => {
  /** Un segundo trazo, distinto del kartódromo: cuadrado de 100 × 100 m. */
  const OTRA_PISTA: ArchivoPista = {
    id: "cuadrado-100",
    nombre: "Cuadrado de 100 m",
    longitud_m: 400,
    ancho_m: 12,
    centerline: [
      [0, 0],
      [50, 0],
      [100, 0],
      [100, 50],
      [100, 100],
      [50, 100],
      [0, 100],
      [0, 50],
    ],
    meta_m: 100,
  };

  it.each([
    ["data/pista-1.json", () => leerArchivoPista(), "v2-7291d9f6"],
    ["un segundo trazo", () => OTRA_PISTA, "v2-9dea5706"],
  ])("subir versionAlgoritmo cambia la versión de %s", (_caso, leer, versionVigente) => {
    const archivo = leer();
    const vigente = construirTrazado(archivo);
    const anterior = construirTrazado(archivo, { ...PARAMETROS_POR_DEFECTO, versionAlgoritmo: "1" });

    // El archivo no se toca: solo cambia el algoritmo.
    expect(vigente.version).toBe(versionVigente);
    expect(vigente.version).not.toBe(anterior.version);
    expect(vigente.version.startsWith("v2-")).toBe(true);
    expect(anterior.version.startsWith("v1-")).toBe(true);
    // Y la geometría es la misma: lo que cambia es la etiqueta.
    expect(vigente.eje).toEqual(anterior.eje);
  });

  it("dos trazos distintos no comparten versión bajo el mismo algoritmo", () => {
    const primera = construirTrazado(leerArchivoPista());
    const segunda = construirTrazado(OTRA_PISTA);

    expect(primera.version).not.toBe(segunda.version);
  });
});

describe("construirTrazado: parámetros explícitos", () => {
  it("usa los parámetros por defecto si no se le pasan y los respeta si se le pasan", () => {
    const archivo = leerArchivoPista();
    const porDefecto = construirTrazado(archivo);
    const explicito = construirTrazado(archivo, PARAMETROS_POR_DEFECTO);

    expect(porDefecto.parametros).toEqual(PARAMETROS_POR_DEFECTO);
    expect(explicito.version).toBe(porDefecto.version);

    const otroPaso = construirTrazado(archivo, { ...PARAMETROS_POR_DEFECTO, pasoRemuestreo_m: 3 });

    expect(otroPaso.parametros.pasoRemuestreo_m).toBe(3);
    expect(otroPaso.version).not.toBe(porDefecto.version);
    expect(otroPaso.eje.length).not.toBe(porDefecto.eje.length);
  });
});

describe("el módulo de geometría es el único que corrige (FR-004)", () => {
  const DIRECTORIO_SRC = join(DIRECTORIO_DATOS, "../src");

  /** Todos los `.ts` de `src/`, con su ruta relativa a `src/`. */
  function archivosDeSrc(directorio = DIRECTORIO_SRC, prefijo = ""): { archivo: string; codigo: string }[] {
    const salida: { archivo: string; codigo: string }[] = [];

    for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
      const relativa = prefijo === "" ? entrada.name : `${prefijo}/${entrada.name}`;
      if (entrada.isDirectory()) {
        salida.push(...archivosDeSrc(join(directorio, entrada.name), relativa));
      } else if (entrada.name.endsWith(".ts")) {
        salida.push({ archivo: relativa, codigo: readFileSync(join(directorio, entrada.name), "utf8") });
      }
    }

    return salida;
  }

  const fueraDelModulo = archivosDeSrc().filter(
    ({ archivo }) => !archivo.startsWith("geometria/"),
  );

  it("encuentra los archivos de fuera del módulo, para que el chequeo no pase por vacío", () => {
    // Se exige que estén los conocidos, no una lista exacta: agregar un archivo
    // nuevo a `src/` no tiene que romper este test, pero vaciar la carpeta sí.
    expect(fueraDelModulo.map(({ archivo }) => archivo).sort()).toEqual(
      expect.arrayContaining([
        "plano/dibujo.ts",
        "plano/main.ts",
        "plano/proyeccion.ts",
        "servidor/almacen.ts",
        "servidor/arranque-cli.ts",
        "servidor/arranque.ts",
        "servidor/http.ts",
        "vuelta/tipos.ts",
        "vuelta/validar.ts",
        "telemetria/sintetica.ts",
        "api/cliente.ts",
        "vueltas/main.ts",
      ]),
    );
  });

  it("ningún archivo de fuera del módulo importa los tipos por dentro: se entra por index.js", () => {
    // Importar `tipos.js` desde afuera es el primer paso de una copia divergente:
    // el consumidor se ata a las piezas internas en vez de al contrato (FR-004).
    const infractores = fueraDelModulo
      .filter(({ codigo }) => /from\s+"[^"]*geometria\/tipos\.js"/.test(codigo))
      .map(({ archivo }) => archivo);

    expect(infractores).toEqual([]);
  });

  it("ningún archivo de fuera del módulo duplica la API de geometría", () => {
    // Una copia de la corrección en `src/plano/` (el lugar natural: el canvas)
    // pasaría todos los demás tests y rompería el ranking de ADR 0004/0005.
    const api = [
      "corregirTrazo",
      "marcarMetaYSectores",
      "calcularVersionTrazado",
      "validarArchivoPista",
      "construirTrazado",
    ];
    const declaraAlguno = (codigo: string, nombre: string): boolean =>
      new RegExp(`export\\s+(?:async\\s+)?(?:function|const|let|var|class)\\s+${nombre}\\b`).test(
        codigo,
      ) || new RegExp(`export\\s*\\{[^}]*\\b${nombre}\\b`).test(codigo);

    const infractores = fueraDelModulo
      .filter(({ codigo }) => api.some((nombre) => declaraAlguno(codigo, nombre)))
      .map(({ archivo }) => archivo);

    expect(infractores).toEqual([]);
  });

  it("el módulo es el único lugar de src/ que define la corrección y el remuestreo", () => {
    // Además de la API, los detalles del algoritmo (los parámetros que mueven la
    // geometría) no pueden vivir afuera: dos copias con otra constante es
    // exactamente lo que el verificador hizo sobrevivir a los 134 tests.
    const detalles = ["PESO_RELAJADO", "SUBMUESTRAS_POR_PASO", "MARGEN_RADIO", "PESO_CORTE"];
    const infractores = fueraDelModulo
      .filter(({ codigo }) => detalles.some((nombre) => new RegExp(`\\b${nombre}\\b`).test(codigo)))
      .map(({ archivo }) => archivo);

    expect(infractores).toEqual([]);
  });
});

describe("el módulo de geometría corre en Node y en el navegador", () => {
  const DIRECTORIO_GEOMETRIA = join(DIRECTORIO_DATOS, "../src/geometria");

  const fuentes = (readdirSync(DIRECTORIO_GEOMETRIA) as string[])
    .filter((archivo: string) => archivo.endsWith(".ts"))
    .map((archivo: string) => ({
      archivo,
      // Sin comentarios: `version.ts` nombra `crypto.subtle` y `node:crypto` para
      // explicar por qué no los usa, y eso no es un import.
      codigo: readFileSync(join(DIRECTORIO_GEOMETRIA, archivo), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, ""),
    }));

  it("lee todos los archivos del módulo, para que el chequeo no pase por vacío", () => {
    expect(fuentes.map(({ archivo }) => archivo).sort()).toEqual([
      "correccion.ts",
      "index.ts",
      "marcas.ts",
      "pista.ts",
      "salidas.ts",
      "tipos.ts",
      "trazo.ts",
      "version.ts",
    ]);
  });

  it.each(["three", "node:", "document", "window", "crypto.subtle"])(
    "ningún archivo de src/geometria/ menciona %s",
    (prohibido) => {
      const infractores = fuentes
        .filter(({ codigo }) => codigo.includes(prohibido))
        .map(({ archivo }) => archivo);

      expect(infractores).toEqual([]);
    },
  );

  it("pista.ts importa solo módulos relativos del propio módulo", () => {
    const pista = fuentes.find(({ archivo }) => archivo === "pista.ts");

    expect(pista).toBeDefined();
    const imports = (pista?.codigo ?? "").match(/from\s+"([^"]+)"/g) ?? [];

    expect(imports.length).toBeGreaterThan(0);
    for (const sentencia of imports) {
      expect(sentencia).toMatch(/from\s+"\.\/[a-z]+\.js"/);
    }
  });
});
