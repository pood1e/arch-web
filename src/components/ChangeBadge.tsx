import clsx from "clsx";
import { Change } from "@/model/diagram";

export const CHANGES: Partial<Record<Change, { label: string; className: string }>> = {
  [Change.ADDED]: {
    label: "新增",
    className: "border-success/50 bg-success/10 text-success",
  },
  [Change.REWORKED]: {
    label: "改造",
    className: "border-info/50 bg-info/10 text-info",
  },
};

export function ChangeBadge({ change, className }: { change: Change; className?: string }) {
  const item = CHANGES[change];
  if (!item) return null;
  return (
    <span
      className={clsx(
        "inline-flex shrink-0 items-center rounded-full border px-1.5 py-px font-medium text-[10px] leading-tight",
        item.className,
        className,
      )}
    >
      {item.label}
    </span>
  );
}
