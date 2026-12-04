import { Box, type LucideIcon } from "lucide-react";
import type { SimpleIcon } from "simple-icons";
import { NodeKind } from "@/gen/arch/v1/diagram_pb";
import { type AssetIcon, BRAND_ICONS } from "@/lib/brandAssets";
import { GLYPHS, KIND_DEFAULT_ICON } from "@/lib/glyphs";
import { SIMPLE_BRANDS } from "@/lib/simpleBrands";

export type IconDefinition = AssetIcon | { brand: SimpleIcon } | { glyph: LucideIcon };

/** 官方彩色资产优先于单色 SimpleIcon，均优先于通用语义图标。 */
export const ICONS: Record<string, IconDefinition> = {
  ...Object.fromEntries(Object.entries(GLYPHS).map(([k, glyph]) => [k, { glyph }])),
  ...Object.fromEntries(Object.entries(SIMPLE_BRANDS).map(([k, brand]) => [k, { brand }])),
  ...BRAND_ICONS,
};

/** 规范化图标键并解析定义；未指定或未命中时按节点类型提供语义默认图标。 */
export function resolveIcon(icon?: string, kind: NodeKind = NodeKind.UNSPECIFIED): IconDefinition {
  const key = icon
    ?.trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  if (key && key in ICONS) return ICONS[key];
  return { glyph: KIND_DEFAULT_ICON[kind] ?? Box };
}

export function isBrandIcon(definition: IconDefinition): boolean {
  return "asset" in definition || "brand" in definition;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 品牌色相对亮度过低时在深色主题下改用前景色以保证可读性。 */
export function isDarkBrand(icon: SimpleIcon): boolean {
  return relativeLuminance(icon.hex) < 0.14;
}

/** 品牌色相对亮度过高（如亮黄 / 浅青）时在浅色底面上需要深色底板衬托。 */
export function isLightBrand(icon: SimpleIcon): boolean {
  return relativeLuminance(icon.hex) > 0.55;
}

export function iconNeedsLightBacking(definition: IconDefinition): boolean {
  return "asset" in definition && Boolean(definition.asset.lightBackground);
}

export function iconNeedsDarkBacking(definition: IconDefinition): boolean {
  return "brand" in definition && isLightBrand(definition.brand);
}
