import type { NodeProps } from "@xyflow/react";
import clsx from "clsx";
import { FolderGit2 } from "lucide-react";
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
  const { node, repository, members, stepBadges } = data;
  const domain = members !== undefined;
  const accent =
    (node.tone !== Tone.UNSPECIFIED ? TONE_ACCENTS[node.tone] : undefined) ??
    KIND_ACCENTS[node.kind] ??
    DEFAULT_ACCENT;
  const isDecision = !domain && node.kind === NodeKind.DECISION;
  const isQueue = !domain && node.kind === NodeKind.QUEUE;
  const isStore = !domain && node.kind === NodeKind.STORE;
  const isExternal = !domain && node.kind === NodeKind.EXTERNAL;
  const hasBottomMeta = node.tags.length > 0 || !!repository;
  const iconDef = resolveIcon(node.icon, node.kind);
  const brand = isBrandIcon(iconDef);
  const tileTone = iconTileClass(
    iconDef,
    domain ? "bg-info/14 text-info ring-1 ring-inset ring-info/20" : accent.badgeBg,
  );

  return (
    <div
      className={clsx(
        "group relative size-full transition-all duration-200",
        data.dimmed && "opacity-15",
        !data.dimmed && data.trailed && "opacity-70",
      )}
      title={node.description}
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
          "pointer-events-auto relative flex size-full cursor-pointer items-center gap-3 overflow-hidden rounded-xl border bg-surface px-3 py-2 shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition-all duration-150 group-hover:border-primary/50 group-hover:shadow-[0_4px_12px_rgba(0,0,0,0.08)]",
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
            className={clsx("absolute inset-y-2 left-0 w-[3px] rounded-r-full", accent.bar)}
          />
        )}
        <span
          className={clsx(
            "grid shrink-0 place-items-center transition-transform duration-150 group-hover:scale-105",
            isDecision ? "size-9 rotate-45 rounded-lg" : "size-11 rounded-xl",
            tileTone,
          )}
        >
          <span className={clsx("grid place-items-center", isDecision && "-rotate-45")}>
            <NodeIcon
              icon={node.icon}
              kind={node.kind}
              framed
              className={isDecision ? "size-5" : brand ? "size-[30px]" : "size-6"}
            />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-semibold text-[13px] text-foreground leading-tight">
              {node.title}
            </span>
            <ChangeBadge change={node.change} />
            {domain && (
              <span className="ml-auto shrink-0 rounded-full bg-info/12 px-1.5 py-px font-medium text-[10px] text-info">
                {members}
              </span>
            )}
          </div>
          {node.subtitle && (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground leading-tight">
              {node.subtitle}
            </p>
          )}
          {hasBottomMeta && (
            <div className="mt-1.5 flex items-center gap-1 overflow-hidden">
              {node.tags.map((tag) => (
                <span
                  key={tag}
                  className="shrink-0 rounded bg-muted px-1.5 py-px font-medium text-[10px] text-foreground/75 leading-tight"
                >
                  {tag}
                </span>
              ))}
              {repository && (
                <span className="ml-auto inline-flex min-w-0 items-center gap-0.5 truncate rounded bg-muted/80 px-1.5 py-px text-[10px] text-muted-foreground leading-tight">
                  <FolderGit2 className="size-2.5 shrink-0" />
                  <span className="truncate">{repository.id}</span>
                </span>
              )}
            </div>
          )}
        </div>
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
