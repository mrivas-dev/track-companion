import { expect, test } from "@playwright/test";

/**
 * Gate de Playwright de jugar una tanda (issue #5, spec 002).
 *
 * Visitante, HUD y reinicio. Los criterios numéricos (cronómetro, +4 s, agarre)
 * quedan en tests de unidad ejecutables.
 */

async function abrirJuego(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/jugar.html");
  await expect(page.locator("body")).toHaveAttribute("data-estado", "listo");
}

test.describe("jugar una tanda — visitante", () => {
  test("muestra rol visitante sin pedir cuenta", async ({ page }) => {
    await abrirJuego(page);
    await expect(page.getByTestId("rol-visitante")).toHaveText("visitante");
    await expect(page.getByRole("button", { name: /iniciar sesión/i })).toHaveCount(0);
    await expect(page.getByRole("form")).toHaveCount(0);
  });

  test("HUD de tanda y reinicio vuelven a vuelta de salida", async ({ page }) => {
    await abrirJuego(page);
    await expect(page.getByTestId("hud-tanda")).toBeVisible();
    await expect(page.getByTestId("hud-tiempo-vuelta")).toBeVisible();
    await expect(page.getByTestId("hud-salidas")).toHaveText("0");

    await page.getByTestId("reiniciar-tanda").click();
    await expect(page.locator("#hud-fase")).toHaveText("Vuelta de salida");
    await expect(page.getByTestId("hud-tiempo-vuelta")).toHaveText("—");
  });

  test("reinicio conserva las vueltas ya cerradas", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/jugar.html?factor=30");
    await expect(page.locator("body")).toHaveAttribute("data-estado", "listo");
    await page.keyboard.down("w");
    await expect(page.getByTestId("hud-ultima-vuelta")).not.toHaveText("—", { timeout: 90_000 });
    await page.keyboard.up("w");
    const { antes, despues } = await page.evaluate(() => {
      const contador = document.querySelector("[data-testid='hud-vueltas-cerradas']");
      const antes = contador?.textContent ?? "0";
      const boton = document.querySelector<HTMLButtonElement>("[data-testid='reiniciar-tanda']");
      boton?.click();
      return { antes, despues: contador?.textContent ?? "0" };
    });
    expect(Number(antes)).toBeGreaterThanOrEqual(1);
    expect(despues).toBe(antes);
    await expect(page.locator("#hud-fase")).toHaveText("Vuelta de salida");
    await expect(page.getByTestId("hud-ultima-vuelta")).toContainText("corregido");
  });

  test("puede cerrar una vuelta cronometrada sin cuenta", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/jugar.html?factor=30");
    await expect(page.locator("body")).toHaveAttribute("data-estado", "listo");
    await page.keyboard.down("w");
    await expect(page.getByTestId("hud-ultima-vuelta")).not.toHaveText("—", { timeout: 90_000 });
    await page.keyboard.up("w");
    await expect(page.getByTestId("rol-visitante")).toHaveText("visitante");
  });

  test("controles de teclado aceleran sin error de consola", async ({ page }) => {
    const errores: string[] = [];
    page.on("pageerror", (e) => errores.push(e.message));
    await abrirJuego(page);
    await page.keyboard.down("w");
    await page.waitForTimeout(400);
    await page.keyboard.up("w");
    expect(errores).toEqual([]);
  });
});