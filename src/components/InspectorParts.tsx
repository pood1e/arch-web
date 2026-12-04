import clsx from "clsx";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { NodeIcon } from "@/components/NodeIcon";
import { edgeColor } from "@/graph/elements";
import type { Focus } from "@/graph/highlight";
import { type DiagramEdge, NodeKind } from "@/model/diagram";
import { type DiagramView, scopeOf } from "@/model/views";

export function nodeOf(view: DiagramView, id: string) {
  return view.model.nodes.get(id) ?? view.source.nodes.get(id);
}

export function Heading({
  icon,
  kind = NodeKind.UNSPECIFIED,
  title,
  subtitle,
  children,
}: {
  icon?: string;
  kind?: NodeKind;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="pr-8">
      {children && <div className="flex flex-wrap gap-1.5">{children}</div>}
      <h2 className="mt-2 flex items-center gap-2 font-semibold text-[16px] leading-snug">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-foreground/85">
          <NodeIcon icon={icon} kind={kind} className="size-4" />
        </span>
        <span>{title}</span>
      </h2>
      {subtitle && <p className="mt-1 text-[12.5px] text-muted-foreground">{subtitle}</p>}
    </header>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 border-border/70 border-t pt-3">
      <h3 className="mb-1.5 font-medium text-[11.5px] text-muted-foreground uppercase tracking-wide">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function Badge({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="rounded-full border border-border bg-muted/60 px-2 py-px text-[11px] text-foreground/85"
      style={color ? { borderColor: color, color, backgroundColor: "transparent" } : undefined}
    >
      {children}
    </span>
  );
}

export function OptionalLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  if (!href) return <span className={clsx("text-foreground/80", className)}>{children}</span>;
  return (
    <a className={clsx("link", className)} href={href} target="_blank" rel="noreferrer">
      {children}
      <ExternalLink className="ml-1 inline size-3" />
    </a>
  );
}

export function NodeButton({
  view,
  id,
  onFocus,
  hideScope,
}: {
  view: DiagramView;
  id: string;
  onFocus: (focus: Focus) => void;
  hideScope?: boolean;
}) {
  const node = nodeOf(view, id);
  if (!node) return null;
  const elsewhere =
    !hideScope &&
    !view.model.nodes.has(id) &&
    (view.source.domains.get(scopeOf(view.source, id))?.title ?? "领域总览");
  return (
    <button
      type="button"
      onClick={() => onFocus({ type: "node", id })}
      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted"
    >
      <NodeIcon icon={node.icon} kind={node.kind} className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{node.title}</span>
        {node.subtitle && (
          <span className="block truncate text-[12px] text-muted-foreground">{node.subtitle}</span>
        )}
      </span>
      {elsewhere && (
        <span className="shrink-0 text-[11px] text-info">
          <ArrowRight className="mr-0.5 inline size-3" />
          {elsewhere}
        </span>
      )}
    </button>
  );
}

export function EdgeList({
  title,
  view,
  edges,
  peer,
  onFocus,
}: {
  title: string;
  view: DiagramView;
  edges: [string, DiagramEdge][];
  peer: "source" | "target";
  onFocus: (focus: Focus) => void;
}) {
  if (!edges.length) return null;
  const Arrow = peer === "target" ? ArrowRight : ArrowLeft;
  return (
    <Section title={`${title} · ${edges.length}`}>
      {edges.map(([id, edge]) => (
        <button
          key={id}
          type="button"
          onClick={() => onFocus({ type: "edge", id })}
          className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted"
        >
          <Arrow className="mt-0.5 size-3.5 shrink-0" style={{ color: edgeColor(edge.kind) }} />
          <span className="min-w-0">
            <span className="block font-medium">{nodeOf(view, edge[peer])?.title}</span>
            {edge.label && (
              <span className="block text-[12px] text-muted-foreground">{edge.label}</span>
            )}
          </span>
        </button>
      ))}
    </Section>
  );
}
