import clsx from "clsx";
import type { ReactNode } from "react";
import { DocumentPage, SectionNav } from "@/components/DocumentPage";
import { CHIP_TONES, type MigrationSide, PhaseCard } from "@/components/PhaseCard";
import { useTheme } from "@/hooks/useTheme";
import { Change } from "@/model/diagram";
import type { MigrationModel } from "@/model/migration";

const LEGEND = [
  { label: "新增", className: CHIP_TONES[Change.ADDED] },
  { label: "改造", className: CHIP_TONES[Change.REWORKED] },
  { label: "下线", className: "border-border text-muted-foreground line-through" },
];

export function MigrationView({
  migration,
  nav,
  phase,
  phaseHref,
  onOpen,
}: {
  migration: MigrationModel;
  nav: ReactNode;
  phase: number;
  phaseHref: (phase: number) => string;
  onOpen: (side: MigrationSide, id: string) => void;
}) {
  const theme = useTheme();
  const summary = `${migration.phases.length} 个阶段 · 交付 ${migration.delivered.size} 个节点 · 下线 ${migration.retired.size} 个节点`;
  return (
    <DocumentPage
      title={migration.title}
      summary={summary}
      nav={nav}
      theme={theme}
      anchor={phase ? `phase-${phase}` : ""}
    >
      <SectionNav
        label="演进阶段"
        sequential
        items={migration.phases.map((item, index) => ({
          title: item.title,
          href: phaseHref(index + 1),
          current: phase === index + 1,
        }))}
      />
      <p className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        {LEGEND.map((item) => (
          <span
            key={item.label}
            className={clsx("rounded-md border bg-card px-2 py-0.5", item.className)}
          >
            {item.label}
          </span>
        ))}
        <span>点击节点可直达对应结构图定位</span>
      </p>
      <ol className="mt-4 space-y-4">
        {migration.phases.map((item, index) => (
          <PhaseCard
            key={item.title}
            migration={migration}
            index={index}
            active={phase === index + 1}
            onOpen={onOpen}
          />
        ))}
      </ol>
    </DocumentPage>
  );
}
