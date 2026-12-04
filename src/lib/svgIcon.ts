import type { LucideIcon } from "lucide-react";
import {
  iconNeedsDarkBacking,
  iconNeedsLightBacking,
  isBrandIcon,
  isDarkBrand,
  isLightBrand,
  resolveIcon,
} from "@/lib/icons";
import type { NodeKind } from "@/model/diagram";

type LucideNode = [string, Record<string, string | number>];

function esc(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function lucideNodesOf(glyph: LucideIcon): LucideNode[] {
  const render = (glyph as unknown as { render?: (p: object, r: null) => unknown }).render;
  if (typeof render !== "function") return [];
  try {
    const el = render({}, null) as {
      props?: { icon?: { node?: LucideNode[] }; iconNode?: LucideNode[] };
    };
    return el?.props?.icon?.node ?? el?.props?.iconNode ?? [];
  } catch {
    return [];
  }
}

function renderLucideSvg(
  glyph: LucideIcon,
  x: number,
  y: number,
  size: number,
  color: string,
): string {
  const nodes = lucideNodesOf(glyph);
  if (!nodes.length) return "";
  const body = nodes
    .map(([tag, attrs]) => {
      const serialized = Object.entries(attrs)
        .filter(([k]) => k !== "key")
        .map(([k, v]) => `${k}="${esc(String(v))}"`)
        .join(" ");
      return `<${tag} ${serialized}/>`;
    })
    .join("");
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

export interface SvgIconTileOptions {
  icon?: string;
  kind: NodeKind;
  x: number;
  y: number;
  tileSize: number;
  accent: string;
  theme: "light" | "dark";
  cardFill: string;
  mutedFill: string;
  borderColor: string;
  foreground: string;
}

/** 在静态 SVG 节点卡片内绘制带适配底板的品牌/语义图标。 */
export function renderSvgIconTile(opt: SvgIconTileOptions): string {
  const def = resolveIcon(opt.icon, opt.kind);
  const brand = isBrandIcon(def);
  const iconSize = brand ? Math.round(opt.tileSize * 0.68) : Math.round(opt.tileSize * 0.54);
  const ix = opt.x + (opt.tileSize - iconSize) / 2;
  const iy = opt.y + (opt.tileSize - iconSize) / 2;

  let tileFill = opt.cardFill;
  let tileOpacity = 1;
  let tileStroke = opt.borderColor;
  if (!brand) {
    tileFill = opt.accent;
    tileOpacity = 0.13;
    tileStroke = opt.accent;
  } else if (iconNeedsDarkBacking(def) && opt.theme === "light") {
    tileFill = "#23201c";
    tileStroke = "#23201c";
  } else if (iconNeedsLightBacking(def) && opt.theme === "dark") {
    tileFill = "#f7f5f2";
    tileStroke = "#f7f5f2";
  } else if (opt.theme === "dark") {
    tileFill = opt.mutedFill;
  }

  const bg = `<rect x="${opt.x}" y="${opt.y}" width="${opt.tileSize}" height="${opt.tileSize}" rx="10" fill="${tileFill}" fill-opacity="${tileOpacity}" stroke="${tileStroke}" stroke-opacity="${brand ? 0.65 : 0.25}" stroke-width="1"/>`;
  return `${bg}${renderSvgIconGlyph(def, ix, iy, iconSize, opt.accent, opt.theme, opt.foreground, true)}`;
}

/** 在容器标题胶囊内绘制行内矢量图标。 */
export function renderSvgInlineIcon(
  icon: string | undefined,
  kind: NodeKind,
  x: number,
  y: number,
  size: number,
  color: string,
  theme: "light" | "dark",
  foreground: string,
): string {
  const def = resolveIcon(icon, kind);
  return renderSvgIconGlyph(def, x, y, size, color, theme, foreground, false);
}

function renderSvgIconGlyph(
  def: ReturnType<typeof resolveIcon>,
  x: number,
  y: number,
  size: number,
  accent: string,
  theme: "light" | "dark",
  foreground: string,
  framed: boolean,
): string {
  if ("asset" in def) {
    const pad = !framed && def.asset.lightBackground && theme === "dark" ? 1.5 : 0;
    const backing =
      pad > 0
        ? `<rect x="${x - pad}" y="${y - pad}" width="${size + pad * 2}" height="${size + pad * 2}" rx="3" fill="#f7f5f2"/>`
        : "";
    return `${backing}<image x="${x}" y="${y}" width="${size}" height="${size}" href="${esc(def.asset.src)}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  if ("glyph" in def) {
    return renderLucideSvg(def.glyph, x, y, size, accent);
  }
  const { brand } = def;
  const fill = theme === "dark" && isDarkBrand(brand) ? foreground : `#${brand.hex}`;
  const pad = !framed && isLightBrand(brand) && theme === "light" ? 2 : 0;
  const backing =
    pad > 0
      ? `<rect x="${x - pad}" y="${y - pad}" width="${size + pad * 2}" height="${size + pad * 2}" rx="3" fill="#23201c"/>`
      : "";
  return `${backing}<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${brand.path}" fill="${fill}"/></svg>`;
}
