import { expect, test } from "@playwright/test";

/**
 * Gate de Playwright del plano de la pista (ticket #15, spec 001 US4, FR-010,
 * SC-004).
 *
 * Las seis superficies visibles se asertan con locators de rol o de texto: los
 * datos del plano van en HTML justamente para no depender de píxeles. El canvas
 * se verifica aparte, como imagen con su etiqueta y como geometría pintada.
 */

/** Naranja de la línea óptima (`--optima` en `plano.css`, `COLORES.optima` en el dibujo). */
const COLOR_LINEA_OPTIMA = [242, 162, 12] as const;

/** Espera a que la página termine de construir el trazado antes de mirar nada. */
async function abrirPlano(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-estado", "listo");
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

    // La banda del ancho real: el ancho del archivo se muestra como dato.
    await expect(page.getByText("Asfalto (trazado)")).toBeVisible();
  });

  test("2. la meta: la etiqueta «Meta» y su distancia están en HTML", async ({ page }) => {
    await abrirPlano(page);

    await expect(page.getByRole("heading", { name: "Meta", exact: true })).toBeVisible();
    await expect(page.getByText(/La meta está a/)).toBeVisible();
    await expect(page.locator("#meta-distancia")).toHaveText(/\d+,\d m/);
  });

  test("3. los tres sectores: número y largo en metros, en HTML", async ({ page }) => {
    await abrirPlano(page);

    const sectores = page.getByRole("list", { name: "Sectores" }).getByRole("listitem");
    await expect(sectores).toHaveCount(3);

    for (const numero of [1, 2, 3]) {
      const sector = page.locator(`li.sector-${numero}`);
      await expect(sector).toBeVisible();
      await expect(sector.getByText(`Sector ${numero}`, { exact: true })).toBeVisible();
      await expect(sector.locator(".sector-largo")).toHaveText(/\d+,\d m/);
    }

    // Tercios iguales del recorrido: los tres largos son el mismo número.
    const largos = await page.locator(".sector-largo").allTextContents();
    expect(new Set(largos).size).toBe(1);
  });

  test("4. la línea óptima: se oculta y se muestra con el control", async ({ page }) => {
    await abrirPlano(page);

    const control = page.getByRole("checkbox", { name: "Mostrar línea óptima" });
    await expect(control).toBeVisible();
    await expect(control).toBeChecked();
    await expect(page.getByText("Línea óptima", { exact: true })).toBeVisible();

    const lienzo = page.getByRole("img", { name: /plano cenital del trazado/i });
    const conOptima = await contarPixelesDelColor(lienzo, COLOR_LINEA_OPTIMA);
    expect(conOptima).toBeGreaterThan(0);

    await control.uncheck();
    await expect(control).not.toBeChecked();
    // Ocultarla borra su trazo del canvas: no es un control decorativo.
    expect(await contarPixelesDelColor(lienzo, COLOR_LINEA_OPTIMA)).toBe(0);

    await control.check();
    await expect(control).toBeChecked();
    // Vuelve a dibujarse entera. El antialias del canvas no es bit a bit estable
    // entre dibujos, así que se compara con holgura.
    const otraVez = await contarPixelesDelColor(lienzo, COLOR_LINEA_OPTIMA);
    expect(otraVez).toBeGreaterThan(conOptima * 0.75);
    expect(otraVez).toBeLessThan(conOptima * 1.25);
  });

  test("5. la versión de trazado vigente se muestra como texto", async ({ page }) => {
    await abrirPlano(page);

    await expect(page.getByText("Versión de trazado")).toBeVisible();
    // Formato del contrato: `v<algoritmo>-<8 hex>`, por ejemplo `v1-3f2a9c41`.
    await expect(page.locator("#version-trazado")).toHaveText(/^v\d+-[0-9a-f]{8}$/);
  });

  test("6. el sentido de marcha tiene su indicador", async ({ page }) => {
    await abrirPlano(page);

    await expect(page.getByText("Sentido de marcha")).toBeVisible();
    await expect(page.locator("#sentido-marcha")).toHaveText(/^(Horario|Antihorario), visto desde arriba$/);
  });
});
