import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"]) {
  test(`loads and exports upstream icons in the ${theme} theme`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((value) => localStorage.setItem("arch-web-theme", value), theme);
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.hostname === "127.0.0.1" || url.protocol === "data:"
        ? route.continue()
        : route.abort();
    });

    await page.goto("/#current");
    const loki = page.locator('.react-flow__node[data-id="loki"] img');
    await expect(loki).toHaveAttribute("alt", "");
    await expect(loki).toHaveCSS("color-scheme", theme);

    await page.goto("/#target/observability");
    await expect(page.locator(".react-flow__node-leaf")).toHaveCount(7);
    for (const id of ["loki", "tempo"]) {
      const icon = page.locator(`.react-flow__node[data-id="${id}"] img`);
      await expect(icon).toBeVisible();
      await expect(icon).toHaveJSProperty("complete", true);
      expect(
        await icon.evaluate((element) => (element as HTMLImageElement).naturalWidth),
      ).toBeGreaterThan(0);
    }

    await page.getByRole("button", { name: "导出" }).click();
    const downloaded = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: /导出高清 PNG/ }).click();
    const download = await downloaded;
    expect(await download.failure()).toBeNull();
    const path = await download.path();
    if (!path) throw new Error("Missing PNG download");
    const bytes = await readFile(path);
    expect(bytes.length).toBeGreaterThan(5000);

    await page.goto("/#target/platform");
    const valkey = page.locator('.react-flow__node[data-id="valkey"] img');
    await expect(valkey).toBeVisible();
    await expect(valkey).toHaveJSProperty("complete", true);
    expect(errors).toEqual([]);
  });
}
