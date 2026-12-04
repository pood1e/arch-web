import clsx from "clsx";
import {
  type IconDefinition,
  iconNeedsDarkBacking,
  iconNeedsLightBacking,
  isBrandIcon,
  isDarkBrand,
  isLightBrand,
  resolveIcon,
} from "@/lib/icons";
import { NodeKind } from "@/model/diagram";

/** 为带外框底板的图标块返回与品牌明暗度匹配的背景与描边样式。 */
export function iconTileClass(definition: IconDefinition, glyphFallback: string): string {
  if (!isBrandIcon(definition)) return glyphFallback;
  if (iconNeedsDarkBacking(definition)) {
    return "bg-[#23201c] ring-1 ring-black/15 dark:bg-muted/85 dark:ring-border/80";
  }
  if (iconNeedsLightBacking(definition)) {
    return "bg-card ring-1 ring-border/75 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:bg-[#f0ece6] dark:ring-white/15";
  }
  return "bg-card ring-1 ring-border/75 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:bg-muted/80 dark:ring-border/80";
}

export function NodeIcon({
  icon,
  kind = NodeKind.UNSPECIFIED,
  className = "size-5",
  framed = false,
}: {
  icon?: string;
  kind?: NodeKind;
  className?: string;
  framed?: boolean;
}) {
  const definition = resolveIcon(icon, kind);
  if ("asset" in definition) {
    const { asset } = definition;
    return (
      <img
        src={asset.src}
        alt=""
        className={clsx(
          "object-contain",
          !framed && asset.lightBackground && "rounded-sm dark:bg-[#f0ece6] dark:p-[1.5px]",
          className,
        )}
      />
    );
  }
  if ("glyph" in definition) {
    const Glyph = definition.glyph;
    return <Glyph className={className} strokeWidth={1.9} aria-hidden />;
  }
  const { brand } = definition;
  return (
    <svg
      viewBox="0 0 24 24"
      className={clsx(
        !framed &&
          isLightBrand(brand) &&
          "rounded-sm bg-[#23201c] p-[2px] dark:bg-transparent dark:p-0",
        className,
      )}
      aria-hidden
    >
      <path
        d={brand.path}
        fill={`#${brand.hex}`}
        className={isDarkBrand(brand) ? "dark:fill-current" : undefined}
      />
    </svg>
  );
}
