import { test, expect } from "@playwright/test";

test.describe("OctagonPick UFC Predictions E2E", () => {
  test("renders Fight Night home, toggles ES/EN and Dark/Light theme", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("OCTAGONPICK")).toBeVisible();

    // Switch ES -> EN
    await page.getByTestId("locale-toggle").click();
    await expect(page.getByText("P4P Rankings")).toBeVisible();

    // Switch back EN -> ES
    await page.getByTestId("locale-toggle").click();
    await expect(page.getByText("Ranking P4P")).toBeVisible();

    // Toggle Dark -> Light -> Dark
    const html = page.locator("html");
    await page.getByTestId("theme-toggle").click();
    await expect(html).not.toHaveClass(/dark/);
    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveClass(/dark/);
  });

  test("logs in as personal Admin, saves a pick on upcoming card, checks rankings & admin panel", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByTestId("auth-identifier").fill("victor@octagonpick.app");
    await page.getByTestId("auth-password").fill("AdminUFC2026!");
    await page.getByTestId("auth-submit").click();

    await page.waitForURL("/");
    await expect(page.getByTestId("bout-card-1")).toBeVisible();

    // Pick Red Corner on Main Event and save
    await page.getByTestId("pick-red-1").click();
    await page.getByTestId("save-pick-1").click();
    await expect(page.getByTestId("save-pick-1")).toContainText(/Guardado|Saved/);

    // Verify P4P Rankings page loads
    await page.goto("/rankings");
    await expect(page.getByText("Víctor González")).toBeVisible();

    // Verify Admin Panel is accessible to ADMIN
    await page.goto("/admin");
    await expect(page.getByText(/Panel de Administración UFC|UFC Admin Control Center/)).toBeVisible();
  });
});
