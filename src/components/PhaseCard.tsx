import clsx from "clsx";
import type { ReactNode } from "react";
import { NodeIcon } from "@/components/NodeIcon";
import { Change, type DiagramNode } from "@/model/diagram";
import { deliveredLeaves, type MigrationModel, type Phase } from "@/model/migration";

export type MigrationSide = "baseline" | "target";

export const CHIP_TONES: Partial<Record<Change, string>> = {
  [Change.ADDED]: "border-success/55 bg-success/[0.06]",
  [Change.REWORKED]: "border-info/55 bg-info/[0.06]",
};

function deliveryGroups(migration: MigrationModel, phase: Phase) {
  const { target } = migration;
  const leaves = deliveredLeaves(target, phase);
  return [...target.domains.values(), { id: "", title: "外部系统" }]
    .map(({ id, title }) => ({
      title,
      ids: leaves.filter((leaf) => (target.domainOf.get(leaf) ?? "") === id),
    }))
    .filter((group) => group.ids.length);
}

export function NodeChip({
  node,
  retired,
  onClick,
}: {
  node: DiagramNode;
  retired?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={node.subtitle}
      onClick={onClick}
      className={clsx(
        "inline-flex max-w-full items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-[12px] transition-colors hover:bg-muted",
        (!retired && CHIP_TONES[node.change]) || "border-border",
      )}
    >
      <NodeIcon icon={node.icon} kind={node.kind} className="size-3.5 shrink-0" />
      <span
        className={clsx(
          "truncate font-medium",
          retired && "font-normal text-muted-foreground line-through",
        )}
      >
        {node.title}
      </span>
    </button>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-1.5 font-medium text-[11.5px] text-muted-foreground uppercase tracking-wide">
      {children}
    </h3>
  );
}

export function PhaseCard({
  migration,
  index,
  active,
  onOpen,
}: {
  migration: MigrationModel;
  index: number;
  active: boolean;
  onOpen: (side: MigrationSide, id: string) => void;
}) {
  const phase = migration.phases[index];
  const groups = deliveryGroups(migration, phase);
  const delivered = groups.reduce((sum, group) => sum + group.ids.length, 0);
  const headingId = `phase-${index + 1}-title`;
  return (
    <li id={`phase-${index + 1}`} className="scroll-mt-5">
      <article
        aria-labelledby={headingId}
        aria-current={active ? "step" : undefined}
        className={clsx(
          "rounded-2xl border bg-card p-5 shadow-xs transition-shadow",
          active ? "border-primary/60 ring-2 ring-primary/15" : "border-border",
        )}
      >
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-border/70 border-b pb-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary font-semibold text-[13px] text-primary-foreground shadow-xs">
            {index + 1}
          </span>
          <h2 id={headingId} className="font-semibold text-[16px]">
            {phase.title}
          </h2>
          <span className="ml-auto rounded-full bg-muted px-2.5 py-0.5 text-[11.5px] text-muted-foreground">
            交付 {delivered} · 下线 {phase.retires.length}
          </span>
        </header>
        <div className="mt-4 grid gap-5 text-[13px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.5fr)_minmax(0,0.7fr)]">
          <section className="space-y-3">
            <div>
              <Label>阶段目标</Label>
              <p className="text-foreground/90 leading-relaxed">{phase.description}</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
              <Label>验收标准</Label>
              <p className="text-foreground/90 leading-relaxed">{phase.exitCriteria}</p>
            </div>
          </section>
          <section>
            <Label>交付节点</Label>
            <dl className="space-y-2">
              {groups.map((group) => (
                <div key={group.title} className="flex items-start gap-2">
                  <dt className="w-20 shrink-0 pt-1 text-[12px] text-muted-foreground">
                    {group.title}
                  </dt>
                  <dd className="flex min-w-0 flex-wrap gap-1.5">
                    {group.ids.flatMap((id) => {
                      const node = migration.target.nodes.get(id);
                      return node ? (
                        <NodeChip key={id} node={node} onClick={() => onOpen("target", id)} />
                      ) : (
                        []
                      );
                    })}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <Label>下线节点</Label>
            {phase.retires.length ? (
              <div className="flex flex-wrap gap-1.5">
                {phase.retires.flatMap((id) => {
                  const node = migration.baseline.nodes.get(id);
                  return node ? (
                    <NodeChip key={id} node={node} retired onClick={() => onOpen("baseline", id)} />
                  ) : (
                    []
                  );
                })}
              </div>
            ) : (
              <p className="text-muted-foreground">无</p>
            )}
          </section>
        </div>
      </article>
    </li>
  );
}
