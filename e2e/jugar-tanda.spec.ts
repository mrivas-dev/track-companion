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

  test("reinicio conserva el texto de la última vuelta cerrada", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/jugar.html?factor=30");
    await expect(page.locator("body")).toHaveAttribute("data-estado", "listo");
    await page.keyboard.down("w");
    await expect(page.getByTestId("hud-ultima-vuelta")).not.toHaveText("—", { timeout: 90_000 });
    const antes = await page.getByTestId("hud-ultima-vuelta").textContent();
    await page.keyboard.up("w");
    await page.getByTestId("reiniciar-tanda").click();
    await expect(page.locator("#hud-fase")).toHaveText("Vuelta de salida");
    await expect(page.getByTestId("hud-ultima-vuelta")).toHaveText(antes ?? "");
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