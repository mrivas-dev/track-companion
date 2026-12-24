import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { construirTrazado } from "../src/geometria/index.js";
import { puntoEnS, proyectar, vistaQueEncaja } from "../src/plano/proyeccion.js";
import type { Punto, Trazado } from "../src/geometria/index.js";
import type { Vista } from "../src/plano/proyeccion.js";

/**
 * Gate de Playwright del plano de la pista (ticket #15, spec 001 US4, FR-010,
 * SC-004).
 *
 * Las superficies con texto (meta, sectores, versión, sentido) se asertan con
 * locators; el canvas se verifica por píxeles contra el **trazado del módulo
 * compartido**, no contra constantes: el test construye el trazado con
 * `construirTrazado` y comprueba que lo dibujado coincide con ese modelo. Así
 * una página que muestra tercios inventados, colores iguales o la meta en el
 * origen no pasa.
 */

/** Naranja de la línea óptima (`--optima` en `plano.css`, `COLORES.optima` en el dibujo). */
const COLOR_LINEA_OPTIMA = [242, 162, 12] as const;
/** Los tres colores de sector, en el orden del sentido de marcha (`COLORES.sectores`). */
const COLORES_SECTORES = [
  [31, 122, 224],
  [20, 163, 127],
  [142, 91, 208],
] as const;
/** Rojo de la meta (`COLORES.meta`). */
const COLOR_META = [215, 38, 61] as const;
/** Contorno de la banda del trazado (`COLORES.bordeAsfalto`): lo que deja ver el ancho real. */
const COLOR_CONTORNO_ASFALTO = [27, 36, 48] as const;
/** Margen del dibujo, en píxeles: el `MARGEN_PX` de `src/plano/main.ts`. */
const MARGEN_PX = 28;

/** El archivo que sirve la página, y el trazado que el módulo compartido saca de él. */
const RUTA_DATOS = join(dirname(fileURLToPath(import.meta.url)), "../data/pista-1.json");
const ARCHIVO = JSON.parse(readFileSync(RUTA_DATOS, "utf8")) as Parameters<typeof construirTrazado>[0];
const MODELO = construirTrazado(ARCHIVO);

/** Espera a que la página termine de construir el trazado antes de mirar nada. */
async function abrirPlano(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-estado", "listo");
}

/** Metros que muestra la página: `1.114,5 m` → `1114.5`. */
function metrosDeTexto(texto: string): number {
  const numero = texto.replace(/\s*m$/i, "").replace(/\./g, "").replace(",", ".");
  const valor = Number(numero);
  if (!Number.isFinite(valor)) throw new Error(`no pude leer metros de "${texto}"`);
  return valor;
}

/** La vista con la que la página dibuja: la misma geometría y el mismo tamaño de canvas. */
function vistaDeLaPagina(anchoPx: number, altoPx: number, trazado: Trazado): Vista {
  const todos = [
    ...trazado.bordes.izquierdo,
    ...trazado.bordes.derecho,
    ...(trazado.lineaOptima ?? []),
  ];
  return vistaQueEncaja(todos, anchoPx, altoPx, MARGEN_PX);
}

/** Tamaño real del canvas de la página. */
async function tamanoDelLienzo(lienzo: import("@playwright/test").Locator): Promise<[number, number]> {
  return lienzo.evaluate((nodo) => {
    const canvas = nodo as HTMLCanvasElement;
    return [canvas.width, canvas.height] as [number, number];
  });
}

/**
 * Cuántos píxeles del canvas son (casi) del color pedido. Se usa para verificar
 * que una capa se dibujó de verdad, sin comparar capturas completas.
 */
async function contarPixelesDelColor(
  lienzo: import("@playwright/test").Locator,
  color: readonly [number, number, number],
): Promise<number> {
  return lienzo.evaluate((nodo, [r, g, b]) => {
    const canvas = nodo as HTMLCanvasElement;
    const contexto = canvas.getContext("2d");
    if (contexto === null) return 0;
    const { data } = contexto.getImageData(0, 0, canvas.width, canvas.height);
    let encontrados = 0;
    for (let i = 0; i < data.length; i += 4) {
      const dr = Math.abs((data[i] ?? 0) - (r ?? 0));
      const dg = Math.abs((data[i + 1] ?? 0) - (g ?? 0));
      const db = Math.abs((data[i + 2] ?? 0) - (b ?? 0));
      const alfa = data[i + 3] ?? 0;
      if (alfa > 200 && dr <= 6 && dg <= 6 && db <= 6) encontrados += 1;
    }
    return encontrados;
  }, [color[0], color[1], color[2]] as const);
}

/** Píxeles de un color con su centroide, para ubicar una capa en el plano. */
async function centroideDelColor(
  lienzo: import("@playwright/test").Locator,
  color: readonly [number, number, number],
): Promise<{ cantidad: number; x: number; y: number }> {
  return lienzo.evaluate((nodo, [r, g, b]) => {
    const canvas = nodo as HTMLCanvasElement;
    const contexto = canvas.getContext("2d");
    if (contexto === null) return { cantidad: 0, x: 0, y: 0 };
    const { data } = contexto.getImageData(0, 0, canvas.width, canvas.height);
    let cantidad = 0;
    let sumaX = 0;
    let sumaY = 0;
    for (let i = 0; i < data.length; i += 4) {
      const dr = Math.abs((data[i] ?? 0) - (r ?? 0));
      const dg = Math.abs((data[i + 1] ?? 0) - (g ?? 0));
      const db = Math.abs((data[i + 2] ?? 0) - (b ?? 0));
      if ((data[i + 3] ?? 0) <= 200 || dr > 6 || dg > 6 || db > 6) continue;
      const pixel = i / 4;
      cantidad += 1;
      sumaX += pixel % canvas.width;
      sumaY += Math.floor(pixel / canvas.width);
    }
    return { cantidad, x: cantidad > 0 ? sumaX / cantidad : 0, y: cantidad > 0 ? sumaY / cantidad : 0 };
  }, [color[0], color[1], color[2]] as const);
}

/** Color del píxel del canvas que corresponde a un punto de la pista, en metros. */
async function colorEn(
  lienzo: import("@playwright/test").Locator,
  punto: Punto,
  vista: Vista,
): Promise<[number, number, number, number]> {
  const [px, py] = proyectar(punto, vista);
  return lienzo.evaluate(
    (nodo, [x, y]) => {
      const canvas = nodo as HTMLCanvasElement;
      const contexto = canvas.getContext("2d");
      if (contexto === null) return [0, 0, 0, 0] as [number, number, number, number];
      const { data } = contexto.getImageData(Math.round(x), Math.round(y), 1, 1);
      return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0, data[3] ?? 0] as [
        number,
        number,
        number,
        number,
      ];
    },
    [px, py] as const,
  );
}

/**
 * Ancho pintado, en metros, de la banda del trazado sobre la perpendicular a un
 * punto de la pista: cuenta la corrida de píxeles opacos hacia los dos lados.
 */
async function anchoPintadoEn(
  lienzo: import("@playwright/test").Locator,
  punto: Punto,
  rumbo: number,
  vista: Vista,
): Promise<number> {
  const [px, py] = proyectar(punto, vista);
  // Normal a la tangente (sen, cos) del rumbo, en píxeles: el canvas invierte el eje Z.
  const nx = Math.cos(rumbo);
  const ny = Math.sin(rumbo);

  const corrida = await lienzo.evaluate(
    (nodo, [x, y, dx, dy]) => {
      const canvas = nodo as HTMLCanvasElement;
      const contexto = canvas.getContext("2d");
      if (contexto === null) return 0;
      const opaco = (px: number, py: number): boolean => {
        if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return false;
        return (contexto.getImageData(px, py, 1, 1).data[3] ?? 0) > 0;
      };
      let cuenta = 0;
      for (const sentido of [1, -1]) {
        for (let paso = 1; paso < 400; paso += 1) {
          if (!opaco(Math.round(x + sentido * paso * dx), Math.round(y + sentido * paso * dy))) break;
          cuenta += 1;
        }
      }
      return cuenta;
    },
    [px, py, nx, ny] as const,
  );

  return corrida / vista.escala;
}

test.describe("plano de la pista", () => {
  test("la página carga sin errores de consola", async ({ page }) => {
    const errores: string[] = [];
    page.on("console", (mensaje) => {
      if (mensaje.type() === "error") errores.push(mensaje.text());
    });
    page.on("pageerror", (error) => errores.push(error.message));

    await abrirPlano(page);

    expect(errores).toEqual([]);
  });

  test("sirve el archivo de este repo y la versión de este módulo, no la de otro checkout", async ({
    page,
  }) => {
    await abrirPlano(page);

    await expect(page.locator("body")).toHaveAttribute("data-pista", MODELO.pistaId);
    // La versión de la página tiene que ser la que calcula el módulo compartido
    // sobre el archivo de este checkout: si el servidor fuera otro worktree con
    // otro algoritmo, acá se ve.
    await expect(page.locator("#version-trazado")).toHaveText(MODELO.version);
    await expect(page.locator("body")).toHaveAttribute("data-version", MODELO.version);
  });

  test("1. el asfalto: el canvas dibuja el trazado como banda del ancho real", async ({ page }) => {
    await abrirPlano(page);

    const lienzo = page.getByRole("img", { name: /plano cenital del trazado/i });
    await expect(lienzo).toBeVisible();

    // El canvas tiene píxeles pintados: sin geometría quedaría transparente.
    const pintado = await lienzo.evaluate((nodo) => {
      const canvas = nodo as HTMLCanvasElement;
      const contexto = canvas.getContext("2d");
      if (contexto === null) return 0;
      const { data } = contexto.getImageData(0, 0, canvas.width, canvas.height);
      let opacos = 0;
      for (let i = 3; i < data.length; i += 4) {
        if ((data[i] ?? 0) > 0) opacos += 1;
      }
      return opacos;
    });

    expect(pintado).toBeGreaterThan(0);

    // El ancho es el del archivo (12 m), medido sobre el canvas: una banda a un
    // cuarto del ancho, o al doble, no pasa.
    const [anchoPx, altoPx] = await tamanoDelLienzo(lienzo);
    const vista = vistaDeLaPagina(anchoPx, altoPx, MODELO);
    const sobreLaRecta = puntoEnS(MODELO, MODELO.meta.s_m + 20);
    const anchoDibujado = await anchoPintadoEn(lienzo, sobreLaRecta, MODELO.meta.rumbo, vista);

    expect(anchoDibujado).toBeGreaterThan(MODELO.ancho_m * 0.8);
    expect(anchoDibujado).toBeLessThan(MODELO.ancho_m * 1.2);

    // El asfalto tiene que estar pintado de verdad: los tres sectores lo cubren
    // a todo el ancho, así que lo que deja ver la banda es su contorno oscuro.
    // Sin ese contorno el ancho real no se lee en el plano.
    const contorno = await contarPixelesDelColor(lienzo, COLOR_CONTORNO_ASFALTO);
    expect(contorno).toBeGreaterThan(1000);

    // La banda del ancho real: el ancho del archivo se muestra como dato.
    await expect(page.getByText("Asfalto (trazado)")).toBeVisible();
  });

  test("2. la meta: la etiqueta, su distancia y la línea dibujada donde dice el modelo", async ({
    page,
  }) => {
    await abrirPlano(page);

    await expect(page.getByRole("heading", { name: "Meta", exact: true })).toBeVisible();
    await expect(page.getByText(/La meta está a/)).toBeVisible();
    await expect(page.locator("#meta-distancia")).toHaveText(/\d+,\d m/);

    // La meta del archivo, en metros a lo largo del trazado (FR-005).
    expect(metrosDeTexto(await page.locator("#meta-distancia").innerText())).toBeCloseTo(
      ARCHIVO.meta_m,
      0,
    );

    // Y la línea roja del canvas está sobre el punto de meta del modelo.
    const lienzo = page.getByRole("img", { name: /plano cenital del trazado/i });
    const [anchoPx, altoPx] = await tamanoDelLienzo(lienzo);
    const vista = vistaDeLaPagina(anchoPx, altoPx, MODELO);
    const rojo = await centroideDelColor(lienzo, COLOR_META);
    const [metaX, metaY] = proyectar(MODELO.meta.punto, vista);

    expect(rojo.cantidad).toBeGreaterThan(20);
    // Holgura de 6 px: la línea tiene 4 px de grosor y el antialias corre el
    // centroide un píxel; la escala es de ~2,7 px por metro.
    expect(Math.hypot(rojo.x - metaX, rojo.y - metaY)).toBeLessThan(6);
  });

  test("3. los tres sectores: tercios iguales del recorrido, en HTML y en el canvas", async ({
    page,
  }) => {
    await abrirPlano(page);

    const sectores = page.getByRole("list", { name: "Sectores" }).getByRole("listitem");
    await expect(sectores).toHaveCount(3);

    for (const numero of [1, 2, 3]) {
      const sector = page.locator(`li.sector-${numero}`);
      await expect(sector).toBeVisible();
      await expect(sector.getByText(`Sector ${numero}`, { exact: true })).toBeVisible();
      await expect(sector.locator(".sector-largo")).toHaveText(/\d+,\d m/);
    }

    // Tercios del recorrido que muestra la página: cada sector mide L/3 y los
    // tres suman L (FR-006, SC-004). Los largos vienen redondeados a un decimal,
    // así que la tolerancia es de una décima.
    const largoTrazado = metrosDeTexto(await page.locator("#largo-trazado").innerText());
    const largos = (await page.locator(".sector-largo").allTextContents()).map(metrosDeTexto);
    const tercio = largoTrazado / 3;

    expect(largos).toHaveLength(3);
    for (const largo of largos) {
      expect(Math.abs(largo - tercio)).toBeLessThan(0.11);
    }
    expect(Math.abs(largos.reduce((suma, largo) => suma + largo, 0) - largoTrazado)).toBeLessThan(0.2);

    // Y el largo total es el del modelo, no un número escrito a mano.
    expect(largoTrazado).toBeCloseTo(MODELO.longitud_m, 1);

    // En el canvas: los tres colores existen, con áreas comparables (un tercio
    // cada uno), y el orden de los colores sigue el sentido de marcha.
    const lienzo = page.getByRole("img", { name: /plano cenital del trazado/i });
    const areas: number[] = [];
    for (const color of COLORES_SECTORES) {
      areas.push(await contarPixelesDelColor(lienzo, color));
    }

    for (const area of areas) expect(area).toBeGreaterThan(1000);
    const mayor = Math.max(...areas);
    const menor = Math.min(...areas);
    expect(menor).toBeGreaterThan(mayor * 0.85);

    const [anchoPx, altoPx] = await tamanoDelLienzo(lienzo);
    const vista = vistaDeLaPagina(anchoPx, altoPx, MODELO);
    const tangente: Punto = [Math.sin(MODELO.meta.rumbo), Math.cos(MODELO.meta.rumbo)];
    const normal: Punto = [tangente[1], -tangente[0]];
    const muestra = (avance: number): Punto => [
      MODELO.meta.punto[0] + avance * tangente[0] + 3 * normal[0],
      MODELO.meta.punto[1] + avance * tangente[1] + 3 * normal[1],
    ];

    // Adelante de la meta empieza el sector 1; atrás termina el sector 3.
    const adelante = await colorEn(lienzo, muestra(3), vista);
    const atras = await colorEn(lienzo, muestra(-3), vista);
    for (let canal = 0; canal < 3; canal += 1) {
      expect(Math.abs((adelante[canal] ?? 0) - (COLORES_SECTORES[0][canal] ?? 0))).toBeLessThan(24);
      expect(Math.abs((atras[canal] ?? 0) - (COLORES_SECTORES[2][canal] ?? 0))).toBeLessThan(24);
    }
  });

  test("4. sin línea óptima en el archivo, no se ofrece ni se dibuja una", async ({ page }) => {
    await abrirPlano(page);

    await expect(page.getByRole("checkbox", { name: "Mostrar línea óptima" })).toBeHidden();
    await expect(page.getByText("Línea óptima", { exact: true })).toBeHidden();

    const lienzo = page.getByRole("img", { name: /plano cenital del trazado/i });
    expect(await contarPixelesDelColor(lienzo, COLOR_LINEA_OPTIMA)).toBe(0);
  });

  test("4b. con línea óptima en el archivo, el control la oculta y la muestra", async ({ page }) => {
    const linea_optima: Punto[] = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    await page.route("**/data/pista-1.json", async (ruta) => {
      await ruta.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ...ARCHIVO, linea_optima }),
      });
    });

    await abrirPlano(page);

    const control = page.getByRole("checkbox", { name: "Mostrar línea óptima" });
    await expect(control).toBeVisible();
    await expect(control).toBeChecked();

    const lienzo = page.getByRole("img", { name: /plano cenital del trazado/i });
    const conOptima = await contarPixelesDelColor(lienzo, COLOR_LINEA_OPTIMA);
    expect(conOptima).toBeGreaterThan(0);

    await control.uncheck();
    expect(await contarPixelesDelColor(lienzo, COLOR_LINEA_OPTIMA)).toBe(0);

    await control.check();
    const otraVez = await contarPixelesDelColor(lienzo, COLOR_LINEA_OPTIMA);
    expect(otraVez).toBeGreaterThan(conOptima * 0.75);
  });

  test("5. la versión de trazado vigente se muestra como texto", async ({ page }) => {
    await abrirPlano(page);

    await expect(page.getByText("Versión de trazado")).toBeVisible();
    // Formato del contrato: `v<algoritmo>-<8 hex>`, por ejemplo `v2-e3a47b45`.
    await expect(page.locator("#version-trazado")).toHaveText(/^v\d+-[0-9a-f]{8}$/);
    // El texto y el dato del body son la misma versión: no hay dos fuentes.
    const version = await page.locator("#version-trazado").innerText();
    expect(await page.locator("body").getAttribute("data-version")).toBe(version);
  });

  test("6. el sentido de marcha tiene su indicador y coincide con el orden del trazo", async ({
    page,
  }) => {
    await abrirPlano(page);

    await expect(page.getByText("Sentido de marcha")).toBeVisible();
    await expect(page.locator("#sentido-marcha")).toHaveText(/^(Horario|Antihorario), visto desde arriba$/);

    // El sentido sale del orden de los puntos del trazado (FR-009): la página
    // tiene que decir el mismo que el área con signo del eje.
    let areaDoble = 0;
    for (let i = 0; i < MODELO.eje.length; i += 1) {
      const actual = MODELO.eje[i] as Punto;
      const siguiente = MODELO.eje[(i + 1) % MODELO.eje.length] as Punto;
      areaDoble += actual[0] * siguiente[1] - siguiente[0] * actual[1];
    }
    const esperado = areaDoble < 0 ? "Horario" : "Antihorario";
    await expect(page.locator("#sentido-marcha")).toContainText(esperado);
  });

  test("8. con el trazo invertido, la página dice Antihorario", async ({ page }) => {
    // La pista real es horaria, así que un "Horario" hardcodeado pasa el test 6.
    // Invertir el orden de los puntos invierte el sentido de marcha (FR-009): es
    // la única forma de que la aserción distinga leer el eje de adivinar.
    const invertido = [...(ARCHIVO.centerline as Punto[])].reverse();
    await page.route("**/data/pista-1.json", async (ruta) => {
      await ruta.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ...ARCHIVO, centerline: invertido }),
      });
    });

    await page.goto("/");
    await expect(page.locator("body")).toHaveAttribute("data-estado", "listo");
    await expect(page.locator("#sentido-marcha")).toHaveText("Antihorario, visto desde arriba");
    // Y la versión es otra: es otro trazo.
    await expect(page.locator("#version-trazado")).toHaveText(construirTrazado({ ...ARCHIVO, centerline: invertido }).version);
  });

  test("7. un trazo de 5 puntos no ofrece trazado jugable y avisa", async ({ page }) => {
    await page.route("**/data/pista-1.json", async (ruta) => {
      await ruta.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ...ARCHIVO, centerline: (ARCHIVO.centerline as Punto[]).slice(0, 5) }),
      });
    });

    await page.goto("/");

    await expect(page.locator("body")).toHaveAttribute("data-estado", "error");
    const aviso = page.getByRole("alert");
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText(/5 puntos/);
    await expect(aviso).toContainText(/al menos 8/);
    // Y no hay plano dibujado: ni versión, ni sectores, ni banda de asfalto.
    await expect(page.locator("#version-trazado")).toHaveText("—");
    await expect(page.locator(".sector-largo")).toHaveCount(0);
    const lienzo = page.getByRole("img", { name: /plano cenital del trazado/i });
    expect(await contarPixelesDelColor(lienzo, COLOR_CONTORNO_ASFALTO)).toBe(0);
    expect(await contarPixelesDelColor(lienzo, COLORES_SECTORES[0])).toBe(0);
  });
});
