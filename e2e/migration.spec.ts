import { expect, test } from "@playwright/test";

test("navigates migration phases and their nodes in both diagrams", async ({ page }) => {
  await page.goto("/#current");
  await expect(page.locator(".react-flow__node-leaf")).toHaveCount(13);
  const tabs = page.getByRole("navigation", { name: "页面导航" });
  await expect(tabs.getByRole("button")).toHaveText([
    "现状架构",
    "迁移路线",
    "目标架构",
    "LLM 推理原理",
    "下单链路",
    "订单生命周期",
  ]);
  await tabs.getByRole("button", { name: "迁移路线" }).click();
  await expect(page).toHaveURL(/#migration$/);
  await expect(page).toHaveTitle("迁移路线");
  await expect(page.getByText("3 个阶段 · 交付 12 个节点 · 下线 5 个节点")).toBeVisible();
  const phaseNav = page.getByRole("navigation", { name: "演进阶段" });
  await expect(phaseNav.getByRole("link")).toHaveCount(3);
  await expect(page.getByRole("article")).toHaveCount(3);

  const first = page.getByRole("article", { name: "入口与数据底座" });
  await expect(first.getByText("验收标准")).toBeVisible();
  await first.getByRole("button", { name: "Traefik" }).click();
  await expect(page).toHaveURL(/#target\/access$/);
  const details = page.getByRole("complementary", { name: "详情" });
  await expect(details.getByRole("heading", { name: "Traefik" })).toBeVisible();
  await details.getByRole("button", { name: /^阶段 1 · 入口与数据底座/ }).click();
  await expect(page).toHaveURL(/#migration\/1$/);
  await expect(first).toHaveAttribute("aria-current", "step");
});
