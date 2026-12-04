import { describe, expect, it } from "vitest";
import { iconNeedsDarkBacking, iconNeedsLightBacking, isBrandIcon, resolveIcon } from "@/lib/icons";
import { NodeKind } from "@/model/diagram";

describe("icon registry and contrast helpers", () => {
  it("resolves official color brand assets ahead of monochrome fallbacks", () => {
    for (const key of [
      "argocd",
      "dynamo",
      "gnmic",
      "headlamp",
      "keycloak",
      "mooncake",
      "prometheus",
      "sglang",
      "vllm",
    ]) {
      const def = resolveIcon(key);
      expect("asset" in def, key).toBe(true);
      expect(isBrandIcon(def), key).toBe(true);
    }
  });

  it("flags dark-ink assets for dark-mode light backing and bright brands for light-mode dark backing", () => {
    expect(iconNeedsLightBacking(resolveIcon("headlamp"))).toBe(true);
    expect(iconNeedsLightBacking(resolveIcon("mooncake"))).toBe(true);
    expect(iconNeedsLightBacking(resolveIcon("gnmic"))).toBe(true);
    expect(iconNeedsDarkBacking(resolveIcon("k3s"))).toBe(true);
    expect(iconNeedsDarkBacking(resolveIcon("javascript"))).toBe(true);
    expect(iconNeedsDarkBacking(resolveIcon("nvidia"))).toBe(false);
  });

  it("falls back to semantic kind defaults when icon is missing or unknown", () => {
    const def = resolveIcon("nonexistent-icon", NodeKind.STORE);
    expect("glyph" in def).toBe(true);
    expect(isBrandIcon(def)).toBe(false);
  });
});
