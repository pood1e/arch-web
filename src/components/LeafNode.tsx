import type { NodeProps } from "@xyflow/react";
import clsx from "clsx";
import { memo } from "react";
import { ChangeBadge } from "@/components/ChangeBadge";
import { NodeHandles } from "@/components/NodeHandles";
import { iconTileClass, NodeIcon } from "@/components/NodeIcon";
import type { LeafFlowNode } from "@/graph/elements";
import { isBrandIcon, resolveIcon } from "@/lib/icons";
import { Change, NodeKind, Tone } from "@/model/diagram";

interface VisualAccent {
  bar: string;
  badgeBg: string;
  border: string;
}

const TONE_ACCENTS: Partial<Record<Tone, VisualAccent>> = {
  [Tone.PRIMARY]: {
    bar: "bg-primary",
    badgeBg: "bg-primary/12 text-primary ring-1 ring-inset ring-primary/20",
    border: "border-primary/45",
  },
  [Tone.INFO]: {
    bar: "bg-info",
    badgeBg: "bg-info/12 text-info ring-1 ring-inset ring-info/20",
    border: "border-info/45",
  },
  [Tone.SUCCESS]: {
    bar: "bg-success",
    badgeBg: "bg-success/12 text-success ring-1 ring-inset ring-success/20",
    border: "border-success/45",
  },
  [Tone.WARNING]: {
    bar: "bg-warning",
    badgeBg: "bg-warning/14 text-warning ring-1 ring-inset ring-warning/25",
    border: "border-warning/45",
  },
  [Tone.VIOLET]: {
    bar: "bg-violet",
    badgeBg: "bg-violet/12 text-violet ring-1 ring-inset ring-violet/20",
    border: "border-violet/45",
  },
  [Tone.DANGER]: {
    bar: "bg-danger",
    badgeBg: "bg-danger/12 text-danger ring-1 ring-inset ring-danger/20",
    border: "border-danger/45",
  },
};

const KIND_ACCENTS: Partial<Record<NodeKind, VisualAccent>> = {
  [NodeKind.SERVICE]: {
    bar: "bg-info/80",
    badgeBg: "bg-muted text-foreground/85 ring-1 ring-inset ring-border/70",
    border: "border-border",
  },
  [NodeKind.STORE]: {
    bar: "bg-info",
    badgeBg: "bg-info/12 text-info ring-1 ring-inset ring-info/20",
    border: "border-info/40",
  },
  [NodeKind.QUEUE]: {
    bar: "bg-success",
    badgeBg: "bg-success/12 text-success ring-1 ring-inset ring-success/20",
    border: "border-success/45",
  },
  [NodeKind.ARTIFACT]: {
    bar: "bg-violet",
    badgeBg: "bg-violet/12 text-violet ring-1 ring-inset ring-violet/20",
    border: "border-dashed border-violet/55",
  },
  [NodeKind.EXTERNAL]: {
    bar: "bg-primary",
    badgeBg: "bg-accent text-accent-foreground ring-1 ring-inset ring-primary/20",
    border: "border-primary/50",
  },
  [NodeKind.STEP]: {
    bar: "bg-primary/80",
    badgeBg: "bg-primary/10 text-primary ring-1 ring-inset ring-primary/20",
    border: "border-border",
  },
  [NodeKind.DECISION]: {
    bar: "bg-warning",
    badgeBg: "bg-warning/14 text-warning ring-1 ring-inset ring-warning/25",
    border: "border-warning/60",
  },
};

const DEFAULT_ACCENT: VisualAccent = {
  bar: "bg-muted-foreground/50",
  badgeBg: "bg-muted text-foreground/80 ring-1 ring-inset ring-border/70",
  border: "border-border",
};

function LeafNodeView({ data, selected }: NodeProps<LeafFlowNode>) {
  const { node, members, stepBadges } = data;
  const domain = members !== undefined;
  const accent =
    (node.tone !== Tone.UNSPECIFIED ? TONE_ACCENTS[node.tone] : undefined) ??
    KIND_ACCENTS[node.kind] ??
    DEFAULT_ACCENT;
  const isDecision = !domain && node.kind === NodeKind.DECISION;
  const isQueue = !domain && node.kind === NodeKind.QUEUE;
  const isStore = !domain && node.kind === NodeKind.STORE;
  const isExternal = !domain && node.kind === NodeKind.EXTERNAL;
  const iconDef = resolveIcon(node.icon, node.kind);
  const brand = isBrandIcon(iconDef);
  const tileTone = iconTileClass(
    iconDef,
    domain ? "bg-info/14 text-info ring-1 ring-inset ring-info/20" : accent.badgeBg,
  );
  const tooltip = [node.subtitle, node.description].filter(Boolean).join("\n");
  const hasCornerMeta = node.change !== Change.UNSPECIFIED || domain;

  return (
    <div
      className={clsx(
        "group relative size-full transition-all duration-200",
        data.dimmed && "opacity-15",
        !data.dimmed && data.trailed && "opacity-70",
      )}
      title={tooltip || undefined}
    >
      <NodeHandles handles={data.handles} />
      {domain && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 translate-x-1 translate-y-1 rounded-xl border border-info/35 bg-info/[0.06]"
        />
      )}
      <div
        className={clsx(
          "pointer-events-auto relative flex size-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border bg-surface px-2.5 py-2.5 text-center shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition-all duration-150 group-hover:border-primary/50 group-hover:shadow-[0_4px_12px_rgba(0,0,0,0.08)]",
          domain ? "border-info/55 bg-card" : accent.border,
          isExternal && "bg-accent/25",
          isQueue && "border-x-[3px]",
          isStore && "border-t-[3px]",
          node.change === Change.ADDED && "!border-success/65 border-dashed",
          selected && "border-primary! ring-2 ring-primary/40 ring-offset-2 ring-offset-canvas",
        )}
      >
        {!domain && !isQueue && !isStore && (
          <span
            aria-hidden
            className={clsx("absolute inset-x-4 top-0 h-[3px] rounded-b-full", accent.bar)}
          />
        )}
        {hasCornerMeta && (
          <span className="pointer-events-none absolute top-1.5 right-1.5 flex items-center gap-1">
            <ChangeBadge change={node.change} />
            {domain && (
              <span className="rounded-full bg-info/12 px-1.5 py-px font-medium text-[10px] text-info">
                {members}
              </span>
            )}
          </span>
        )}
        <span
          className={clsx(
            "grid shrink-0 place-items-center transition-transform duration-150 group-hover:scale-105",
            isDecision ? "my-1 size-10 rotate-45 rounded-lg" : "size-[52px] rounded-2xl",
            tileTone,
          )}
        >
          <span className={clsx("grid place-items-center", isDecision && "-rotate-45")}>
            <NodeIcon
              icon={node.icon}
              kind={node.kind}
              framed
              className={isDecision ? "size-5" : brand ? "size-9" : "size-7"}
            />
          </span>
        </span>
        <span className="mt-2 line-clamp-2 w-full break-words font-semibold text-[12.5px] text-foreground leading-snug">
          {node.title}
        </span>
        {node.tags.length > 0 && (
          <div className="mt-1.5 flex max-w-full flex-wrap items-center justify-center gap-1 overflow-hidden">
            {node.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="shrink-0 rounded bg-muted px-1.5 py-px font-medium text-[10px] text-foreground/75 leading-tight"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
      {stepBadges && stepBadges.length > 0 && (
        <span className="pointer-events-none absolute -top-2 -left-2 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-bold text-[10px] text-primary-foreground shadow-sm ring-2 ring-canvas">
          {stepBadges.join("·")}
        </span>
      )}
    </div>
  );
}

export const LeafNode = memo(LeafNodeView);
