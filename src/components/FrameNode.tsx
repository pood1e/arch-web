import type { NodeProps } from "@xyflow/react";
import clsx from "clsx";
import { memo } from "react";
import { ChangeBadge } from "@/components/ChangeBadge";
import { NodeIcon } from "@/components/NodeIcon";
import type { FrameFlowNode } from "@/graph/elements";
import { NodeKind, Tone } from "@/model/diagram";

const DEFAULT_STYLE = {
  box: "border-info/35 bg-info/[0.035]",
  pill: "border-info/25 bg-card text-info",
  radius: "rounded-xl border-dashed",
};

const KIND_STYLES: Partial<Record<NodeKind, { box: string; pill: string; radius: string }>> = {
  [NodeKind.ZONE]: {
    box: "border-primary/30 bg-primary/[0.03]",
    pill: "border-primary/25 bg-card text-primary",
    radius: "rounded-2xl border-solid",
  },
  [NodeKind.LAYER]: {
    box: "border-violet/35 bg-violet/[0.035]",
    pill: "border-violet/25 bg-card text-violet",
    radius: "rounded-xl border-dashed",
  },
  [NodeKind.GROUP]: DEFAULT_STYLE,
};

const TONE_BOX: Partial<Record<Tone, { box: string; pill: string }>> = {
  [Tone.PRIMARY]: {
    box: "border-primary/35 bg-primary/[0.035]",
    pill: "border-primary/30 bg-card text-primary",
  },
  [Tone.INFO]: { box: "border-info/35 bg-info/[0.035]", pill: "border-info/30 bg-card text-info" },
  [Tone.SUCCESS]: {
    box: "border-success/35 bg-success/[0.035]",
    pill: "border-success/30 bg-card text-success",
  },
  [Tone.WARNING]: {
    box: "border-warning/40 bg-warning/[0.04]",
    pill: "border-warning/30 bg-card text-warning",
  },
  [Tone.VIOLET]: {
    box: "border-violet/35 bg-violet/[0.035]",
    pill: "border-violet/30 bg-card text-violet",
  },
  [Tone.DANGER]: {
    box: "border-danger/35 bg-danger/[0.035]",
    pill: "border-danger/30 bg-card text-danger",
  },
};

function FrameNodeView({ data, selected }: NodeProps<FrameFlowNode>) {
  const { node, repository } = data;
  const base = KIND_STYLES[node.kind] ?? DEFAULT_STYLE;
  const toneOverride = node.tone !== Tone.UNSPECIFIED ? TONE_BOX[node.tone] : undefined;
  const meta = [node.subtitle, repository?.id].filter(Boolean).join(" · ");

  return (
    <div
      className={clsx(
        "size-full border transition-colors duration-150",
        base.radius,
        toneOverride ? toneOverride.box : base.box,
        selected && "border-primary/80! border-solid! ring-2 ring-primary/20",
      )}
    >
      <div
        className="pointer-events-auto absolute top-2.5 left-3.5 flex max-w-[calc(100%-1.75rem)] cursor-pointer items-center gap-2"
        title={node.description}
      >
        <span
          className={clsx(
            "inline-flex max-w-full items-center gap-2 rounded-lg border px-2.5 py-1 font-semibold text-[12.5px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
            toneOverride ? toneOverride.pill : base.pill,
          )}
        >
          <NodeIcon icon={node.icon} kind={node.kind} className="size-[18px] shrink-0" />
          <span className="truncate">{node.title}</span>
          <ChangeBadge change={node.change} />
        </span>
        {meta && <span className="truncate text-[11px] text-muted-foreground">{meta}</span>}
      </div>
    </div>
  );
}

export const FrameNode = memo(FrameNodeView);
