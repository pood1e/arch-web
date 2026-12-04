import clsx from "clsx";
import { isDarkBrand, resolveIcon } from "@/lib/icons";
import { NodeKind } from "@/model/diagram";

export function NodeIcon({
  icon,
  kind = NodeKind.UNSPECIFIED,
  className = "size-5",
}: {
  icon?: string;
  kind?: NodeKind;
  className?: string;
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
          asset.lightBackground && "rounded-sm dark:bg-white dark:[color-scheme:light]",
          className,
        )}
      />
    );
  }
  if ("glyph" in definition) {
    const Glyph = definition.glyph;
    return <Glyph className={className} strokeWidth={1.85} aria-hidden />;
  }
  const { brand } = definition;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d={brand.path}
        fill={`#${brand.hex}`}
        className={isDarkBrand(brand) ? "dark:fill-current" : undefined}
      />
    </svg>
  );
}
