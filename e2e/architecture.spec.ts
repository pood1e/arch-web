import { expect, type Page, test } from "@playwright/test";

async function open(page: Page, hash: string, leaves: number) {
  await page.goto(`/#${hash}`);
  await expect(page.locator(".react-flow__node-leaf")).toHaveCount(leaves);
}

const viewport = (page: Page) =>
  page.locator(".react-flow__viewport").evaluate((element) => element.style.transform);
const details = (page: Page) => page.getByRole("complementary", { name: "详情" });
const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
const select = (page: Page, id: string) => node(page, id).dispatchEvent("click");

test("renders an architecture without domains", async ({ page }) => {
  await open(page, "current", 13);
  await expect(page).toHaveTitle("现状架构");
  await expect(page.locator(".react-flow__node-frame")).toHaveCount(4);
  await expect(page.locator(".react-flow__edge")).toHaveCount(12);
  await expect(page.getByRole("navigation", { name: "领域视图" })).toHaveCount(0);
});

test("switches to the domain overview and drills into domains via scope bar", async ({ page }) => {
  await open(page, "current", 13);
  await page.getByRole("button", { name: "目标架构" }).click();
  await expect(page).toHaveURL(/#target$/);
  await expect(page).toHaveTitle("领域总览 · 目标架构");
  await expect(page.locator(".react-flow__node-leaf")).toHaveCount(10);

  const scopeBar = page.getByRole("navigation", { name: "领域视图" });
  await expect(scopeBar).toBeVisible();
  await select(page, "order");
  await expect(details(page).getByRole("heading", { name: "订单" })).toBeVisible();
  await details(page).getByRole("button", { name: "进入领域" }).click();
  await expect(page).toHaveURL(/#target\/order$/);
  await expect(page).toHaveTitle("订单 · 目标架构");
  await expect(page.locator(".react-flow__node-leaf")).toHaveCount(9);

  await scopeBar.getByRole("button", { name: "领域总览" }).click();
  await expect(page).toHaveURL(/#target$/);
  await expect(page.locator(".react-flow__node-leaf")).toHaveCount(10);
});

test("renders horizontal principle diagram with interactive flow walkthrough", async ({ page }) => {
  await open(page, "llm-serving", 9);
  await expect(page).toHaveTitle("LLM 推理原理");

  // 启动核心链路分步演示
  await page.getByRole("button", { name: "核心链路" }).click();
  const flows = page.getByRole("region", { name: "核心链路" });
  await flows.getByRole("button", { name: /冷启动完整 Prefill/ }).click();

  const bar = page.getByRole("region", { name: "链路演示" });
  await expect(bar).toBeVisible();
  await expect(bar.getByText("步骤 1 / 4")).toBeVisible();
  await bar.getByRole("button", { name: "下一步" }).click();
  await expect(bar.getByText("步骤 2 / 4")).toBeVisible();
  await bar.getByRole("button", { name: "退出链路演示" }).click();
  await expect(bar).toBeHidden();
});

test("exports standalone interactive HTML and SVG from toolbar", async ({ page }) => {
  await open(page, "llm-serving", 9);

  await page.getByRole("button", { name: "导出" }).click();
  const htmlDownload = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /导出静态 HTML/ }).click();
  const dlHtml = await htmlDownload;
  expect(dlHtml.suggestedFilename()).toMatch(/\.html$/);

  await page.getByRole("button", { name: "导出" }).click();
  const svgDownload = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /导出矢量 SVG/ }).click();
  const dlSvg = await svgDownload;
  expect(dlSvg.suggestedFilename()).toMatch(/\.svg$/);
});

test("focuses search results, notes, repositories and fits canvas", async ({ page }) => {
  await open(page, "current", 13);
  await page.keyboard.press("/");
  await page.keyboard.type("redis");
  await page.keyboard.press("Enter");
  await expect(details(page).getByRole("heading", { name: "Redis" })).toBeVisible();

  await page.getByRole("button", { name: "仓库", exact: true }).click();
  const repositories = page.getByRole("region", { name: "仓库" });
  await repositories.getByRole("button", { name: /shop-server/ }).click();
  await expect(details(page).getByText("商城单体后端")).toBeVisible();

  const before = await viewport(page);
  await page.getByRole("button", { name: "放大" }).click();
  await expect.poll(() => viewport(page)).not.toBe(before);
});

test("keeps scrolled viewport position stable while hovering nodes", async ({ page }) => {
  await open(page, "current", 13);
  const initial = await viewport(page);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 240);
  await expect.poll(() => viewport(page)).not.toBe(initial);
  const afterScroll = await viewport(page);

  await node(page, "monolith").dispatchEvent("mouseenter");
  await page.waitForTimeout(200);
  expect(await viewport(page)).toBe(afterScroll);
});
