import type { Geometry } from "@/layout/geometry";
import { renderSvgIconTile, renderSvgInlineIcon } from "@/lib/svgIcon";
import {
  ancestors,
  Change,
  type DiagramEdge,
  type DiagramNode,
  domainLeaves,
  EdgeKind,
  isContainer,
  NodeKind,
  Tone,
} from "@/model/diagram";
import { type DiagramView, isDomainBox } from "@/model/views";

export interface SvgThemeTokens {
  canvas: string;
  card: string;
  surface: string;
  foreground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryForeground: string;
  info: string;
  success: string;
  warning: string;
  violet: string;
  danger: string;
  accent: string;
  dots: string;
}

export const LIGHT_TOKENS: SvgThemeTokens = {
  canvas: "#faf8f4",
  card: "#ffffff",
  surface: "#ffffff",
  foreground: "#1e1b18",
  muted: "#eee9df",
  mutedForeground: "#6a6258",
  border: "#e0d9ce",
  primary: "#b54a32",
  primaryForeground: "#ffffff",
  info: "#2d6699",
  success: "#1f7a53",
  warning: "#b36a0d",
  violet: "#6d4ca5",
  danger: "#c43c3c",
  accent: "#f7e4da",
  dots: "#d6cec1",
};

export const DARK_TOKENS: SvgThemeTokens = {
  canvas: "#181614",
  card: "#201e1b",
  surface: "#25221e",
  foreground: "#f2ede6",
  muted: "#2c2823",
  mutedForeground: "#a89f94",
  border: "#3d3730",
  primary: "#e59374",
  primaryForeground: "#1f1410",
  info: "#7bb3e6",
  success: "#6fd1a0",
  warning: "#efb868",
  violet: "#bca2eb",
  danger: "#f08078",
  accent: "#3f2b23",
  dots: "#3e3830",
};

export function themeTokens(theme: "light" | "dark"): SvgThemeTokens {
  return theme === "dark" ? DARK_TOKENS : LIGHT_TOKENS;
}

function edgeHex(kind: EdgeKind, t: SvgThemeTokens): string {
  switch (kind) {
    case EdgeKind.DATA:
      return t.primary;
    case EdgeKind.EVENT:
      return t.success;
    case EdgeKind.CONFIG:
      return t.violet;
    case EdgeKind.FEEDBACK:
      return t.warning;
    default:
      return t.info;
  }
}

function edgeDash(kind: EdgeKind): string {
  if (kind === EdgeKind.EVENT) return ' stroke-dasharray="7 4"';
  if (kind === EdgeKind.CONFIG) return ' stroke-dasharray="2.5 3.5"';
  if (kind === EdgeKind.FEEDBACK) return ' stroke-dasharray="4 3"';
  return "";
}

function accentHex(node: DiagramNode, domain: boolean, t: SvgThemeTokens): string {
  if (domain) return t.info;
  switch (node.tone) {
    case Tone.PRIMARY:
      return t.primary;
    case Tone.INFO:
      return t.info;
    case Tone.SUCCESS:
      return t.success;
    case Tone.WARNING:
      return t.warning;
    case Tone.VIOLET:
      return t.violet;
    case Tone.DANGER:
      return t.danger;
    default:
      break;
  }
  switch (node.kind) {
    case NodeKind.STORE:
      return t.info;
    case NodeKind.QUEUE:
      return t.success;
    case NodeKind.ARTIFACT:
      return t.violet;
    case NodeKind.EXTERNAL:
    case NodeKind.STEP:
      return t.primary;
    case NodeKind.DECISION:
      return t.warning;
    default:
      return t.info;
  }
}

export function escXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function estimateTextWidth(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code > 0x2e80) units += 1.04;
    else if (code >= 65 && code <= 90) units += 0.72;
    else units += 0.58;
  }
  return units * fontSize;
}

function fitTextWidth(text: string, maxWidth: number, fontSize: number): string {
  if (estimateTextWidth(text, fontSize) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && estimateTextWidth(`${out}…`, fontSize) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function truncateText(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
}

/** 按最大视觉宽度将标题折成最多两行，超出时末尾省略。 */
function wrapTitleLines(text: string, maxWidth: number, fontSize: number): string[] {
  if (estimateTextWidth(text, fontSize) <= maxWidth) return [text];
  let split = 0;
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    const chW = (text.charCodeAt(i) > 0x2e80 ? 1.0 : 0.58) * fontSize;
    if (w + chW > maxWidth && i > 0) {
      split = i;
      break;
    }
    w += chW;
  }
  if (!split) return [text];
  // 尽量在空格或分隔符处换行
  const breakAt = Math.max(text.lastIndexOf(" ", split), text.lastIndexOf("·", split));
  const idx = breakAt > 2 ? breakAt + 1 : split;
  const first = text.slice(0, idx).trim();
  let second = text.slice(idx).trim();
  while (second.length > 2 && estimateTextWidth(`${second}…`, fontSize) > maxWidth) {
    second = second.slice(0, -1);
  }
  if (second.length < text.slice(idx).trim().length) second = `${second}…`;
  return second ? [first, second] : [first];
}

export interface SvgResult {
  svg: string;
  width: number;
  height: number;
  minX: number;
  minY: number;
}

/** 由布局结果生成独立矢量 SVG，可无缝用于 SVG 下载或静态 HTML 内嵌。 */
export function buildSvgMarkup(
  view: DiagramView,
  geometry: Geometry,
  options: { theme: "light" | "dark"; showEdgeLabels: boolean; interactive?: boolean },
): SvgResult {
  const { model } = view;
  const t = themeTokens(options.theme);
  const pad = 40;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const box of geometry.boxes.values()) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 800;
    maxY = 500;
  }
  minX -= pad;
  minY -= pad;
  const width = Math.ceil(maxX - minX + pad);
  const height = Math.ceil(maxY - minY + pad);

  const font =
    "'Geist Variable', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";

  const frames: { node: DiagramNode; depth: number }[] = [];
  const leaves: DiagramNode[] = [];
  for (const node of model.nodes.values()) {
    if (isContainer(node)) frames.push({ node, depth: ancestors(model, node.id).length });
    else leaves.push(node);
  }
  frames.sort((a, b) => a.depth - b.depth);

  const kinds = [EdgeKind.CALL, EdgeKind.DATA, EdgeKind.EVENT, EdgeKind.CONFIG, EdgeKind.FEEDBACK];
  const markers = kinds
    .map((k) => {
      const color = edgeHex(k, t);
      return `<marker id="arrow-${k}" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M 1 1.5 L 11 6 L 1 10.5 z" fill="${color}"/></marker>`;
    })
    .join("");

  const frameSvg = frames
    .map(({ node }) => {
      const box = geometry.boxes.get(node.id);
      if (!box) return "";
      const color =
        node.kind === NodeKind.ZONE ? t.primary : node.kind === NodeKind.LAYER ? t.violet : t.info;
      const dash = node.kind === NodeKind.ZONE ? "" : ' stroke-dasharray="6 4"';
      const rx = node.kind === NodeKind.ZONE ? 16 : 12;
      const maxPillW = Math.max(88, box.width - 28);
      const pillW = Math.min(
        maxPillW,
        Math.max(96, Math.ceil(estimateTextWidth(node.title, 12.2)) + 40),
      );
      const frameTitle = fitTextWidth(node.title, pillW - 36, 12.2);
      const remainW = box.width - pillW - 36;
      const meta =
        node.subtitle && remainW > 56 ? escXml(fitTextWidth(node.subtitle, remainW, 11)) : "";
      const frameIcon = renderSvgInlineIcon(
        node.icon,
        node.kind,
        box.x + 22,
        box.y + 14,
        16,
        color,
        options.theme,
        t.foreground,
      );
      return `<g class="arch-frame" data-node-id="${escXml(node.id)}">
        <rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${rx}" fill="${color}" fill-opacity="0.045" stroke="${color}" stroke-opacity="0.45" stroke-width="1.25"${dash}/>
        <rect x="${box.x + 14}" y="${box.y + 9}" width="${pillW}" height="26" rx="8" fill="${t.card}" stroke="${color}" stroke-opacity="0.35" stroke-width="1"/>
        ${frameIcon}
        <text x="${box.x + 44}" y="${box.y + 26.5}" font-size="12" font-weight="600" fill="${color}">${escXml(frameTitle)}</text>
        ${meta ? `<text x="${box.x + 22 + pillW}" y="${box.y + 26.5}" font-size="11" fill="${t.mutedForeground}">${meta}</text>` : ""}
      </g>`;
    })
    .join("");

  const edgeSvg = [...model.edges]
    .map(([id, edge]: [string, DiagramEdge]) => {
      const route = geometry.routes.get(id);
      if (!route) return "";
      const color = edgeHex(edge.kind, t);
      const startMarker = edge.bidirectional ? ` marker-start="url(#arrow-${edge.kind})"` : "";
      const labelText = edge.label ? truncateText(edge.label, 24) : "";
      const labelW = labelText ? Math.max(40, labelText.length * 9 + 16) : 0;
      const labelGroup = labelText
        ? `<g class="arch-edge-label" data-label-visible="${options.showEdgeLabels ? "1" : "0"}"${options.showEdgeLabels ? "" : ' opacity="0"'}>
            <rect x="${route.label.x - labelW / 2}" y="${route.label.y - 10}" width="${labelW}" height="20" rx="5" fill="${t.card}" stroke="${t.border}" stroke-width="1"/>
            <text x="${route.label.x}" y="${route.label.y + 3.5}" text-anchor="middle" font-size="10.5" font-weight="500" fill="${t.foreground}">${escXml(labelText)}</text>
          </g>`
        : "";
      return `<g class="arch-edge" data-edge-id="${escXml(id)}" data-source="${escXml(edge.source)}" data-target="${escXml(edge.target)}">
        <path class="arch-edge-hit" d="${route.path}" fill="none" stroke="transparent" stroke-width="14"/>
        <path class="arch-edge-path" d="${route.path}" fill="none" stroke="${color}" stroke-width="1.6" stroke-opacity="0.78"${edgeDash(edge.kind)} marker-end="url(#arrow-${edge.kind})"${startMarker}/>
        ${labelGroup}
      </g>`;
    })
    .join("");

  const leafSvg = leaves
    .map((node) => {
      const box = geometry.boxes.get(node.id);
      if (!box) return "";
      const domain = isDomainBox(view, node.id);
      const accent = accentHex(node, domain, t);
      const fill = node.kind === NodeKind.EXTERNAL && !domain ? t.accent : t.surface;
      const dash =
        node.kind === NodeKind.ARTIFACT || node.change === Change.ADDED
          ? ' stroke-dasharray="5 3"'
          : "";
      const stroke = node.change === Change.ADDED ? t.success : domain ? t.info : t.border;
      const stackShadow = domain
        ? `<rect x="${box.x + 4}" y="${box.y + 4}" width="${box.width}" height="${box.height}" rx="12" fill="${t.info}" fill-opacity="0.08" stroke="${t.info}" stroke-opacity="0.35" stroke-width="1"/>`
        : "";
      const sideBar = !domain
        ? `<rect x="${box.x + 16}" y="${box.y + 1}" width="${box.width - 32}" height="3" rx="1.5" fill="${accent}"/>`
        : "";
      const tileSize = 50;
      const tileX = box.x + (box.width - tileSize) / 2;
      const tags = node.tags.slice(0, 3);
      const maxLineW = box.width - 20;
      const lines = wrapTitleLines(node.title, maxLineW, 12.5);
      const blockH = tileSize + 8 + lines.length * 16 + (tags.length ? 20 : 0);
      const tileY = box.y + (box.height - blockH) / 2;
      const iconTile = renderSvgIconTile({
        icon: node.icon,
        kind: node.kind,
        x: tileX,
        y: tileY,
        tileSize,
        accent,
        theme: options.theme,
        cardFill: t.card,
        mutedFill: t.muted,
        borderColor: t.border,
        foreground: t.foreground,
      });
      const countText = domain ? `${domainLeaves(view.source, node.id).length}` : "";
      const centerX = box.x + box.width / 2;
      const firstLineY = tileY + tileSize + 20;
      const titleMarkup = lines
        .map(
          (line, idx) =>
            `<text x="${centerX}" y="${firstLineY + idx * 16}" text-anchor="middle" font-size="12.5" font-weight="600" fill="${t.foreground}">${escXml(line)}</text>`,
        )
        .join("");

      const tagWidths = tags.map((tag) => {
        const text = truncateText(tag, 14);
        return { text, w: Math.round(estimateTextWidth(text, 9.5) + 12) };
      });
      const totalTagsW =
        tagWidths.reduce((sum, item) => sum + item.w, 0) + Math.max(0, tagWidths.length - 1) * 4;
      let tagX = centerX - totalTagsW / 2;
      const tagY = tileY + tileSize + 8 + lines.length * 16 + 4;
      const tagsMarkup = tagWidths
        .map(({ text, w }) => {
          const tx = tagX;
          tagX += w + 4;
          return `<rect x="${tx}" y="${tagY}" width="${w}" height="15" rx="4" fill="${t.muted}"/><text x="${tx + w / 2}" y="${tagY + 10.5}" text-anchor="middle" font-size="9.5" font-weight="500" fill="${t.mutedForeground}">${escXml(text)}</text>`;
        })
        .join("");

      return `<g class="arch-node" data-node-id="${escXml(node.id)}">
        ${stackShadow}
        <rect class="arch-node-bg" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>
        ${sideBar}
        ${iconTile}
        ${countText ? `<rect x="${box.x + box.width - 28}" y="${box.y + 7}" width="21" height="16" rx="8" fill="${t.info}" fill-opacity="0.14"/><text x="${box.x + box.width - 17.5}" y="${box.y + 18.5}" text-anchor="middle" font-size="10" font-weight="600" fill="${t.info}">${countText}</text>` : ""}
        ${titleMarkup}
        ${tagsMarkup}
      </g>`;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}" style="font-family:${font}">
  <defs>
    <pattern id="arch-dots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.1" fill="${t.dots}"/>
    </pattern>
    ${markers}
  </defs>
  <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${t.canvas}"/>
  <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="url(#arch-dots)"/>
  ${frameSvg}
  ${edgeSvg}
  ${leafSvg}
</svg>`;

  return { svg, width, height, minX, minY };
}

export function downloadSvg(
  view: DiagramView,
  geometry: Geometry,
  options: { name: string; theme: "light" | "dark"; showEdgeLabels: boolean },
) {
  const { svg } = buildSvgMarkup(view, geometry, options);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${options.name}-${new Date().toISOString().slice(0, 10)}.svg`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
