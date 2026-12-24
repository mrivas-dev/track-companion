import { expect, test } from "@playwright/test";

test.describe("Guardar y validar vueltas (spec 004)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ page }) => {
    await page.goto("/vueltas.html");
    await expect(page.getByRole("heading", { name: "Guardar y validar vueltas" })).toBeVisible();
    await expect(page.locator("#pista-resumen")).not.toHaveText("Cargando pista…", { timeout: 15_000 });
    await expect(page.locator("#pista-resumen")).toContainText("versión vigente");
  });

  test("el visitante no persiste vueltas (401)", async ({ page, request }) => {
    const antes = await request.get("/api/pilotos/demo-piloto/laps");
    const { filas: filasAntes } = (await antes.json()) as { filas: unknown[] };

    await page.getByLabel("Visitante (no persiste)").check();
    await page.getByRole("button", { name: "Vuelta limpia" }).click();
    await expect(page.getByText(/Visitante: el servidor rechazó/)).toBeVisible();

    const despues = await request.get("/api/pilotos/demo-piloto/laps");
    const { filas: filasDespues } = (await despues.json()) as { filas: unknown[] };
    expect(filasDespues.length).toBe(filasAntes.length);
  });

  test("el piloto guarda una vuelta limpia y aparece en el ranking", async ({ page }) => {
    await page.getByLabel("Piloto (guarda vueltas)").check();
    await page.getByRole("button", { name: "Vuelta limpia" }).click();
    await expect(page.getByText(/Guardada/)).toBeVisible();
    await expect(page.getByText("¿Limpia?")).toBeVisible();
    await expect(page.locator("#res-limpia")).toHaveText("Sí");
    const ranking = page.locator("#ranking-lista li");
    await expect(ranking.first()).not.toHaveText("Sin vueltas competitivas.");
  });

  test("versión vieja no entra al ranking", async ({ page }) => {
    await page.getByLabel("Piloto (guarda vueltas)").check();
    await page.getByRole("button", { name: "Vuelta limpia" }).click();
    await expect(page.getByText(/Guardada/)).toBeVisible();

    await page.getByRole("button", { name: "Versión de trazado vieja" }).click();
    await expect(page.getByText(/Rechazada \(422\)/)).toBeVisible();

    const idsRanking = await page.locator("#ranking-lista li").allTextContents();
    expect(idsRanking.some((t) => t.includes("demo-version-vieja"))).toBe(false);
  });

  test("salidas oficiales usan max(servidor, cliente)", async ({ page }) => {
    await page.getByLabel("Piloto (guarda vueltas)").check();
    await page.getByRole("button", { name: /Cliente 0 salidas/ }).click();
    await expect(page.getByText(/Guardada/)).toBeVisible();
    const salidas = page.locator("#res-salidas");
    await expect(salidas).not.toHaveText("0");
    await expect(page.locator("#res-limpia")).toHaveText("No");
  });
});