import clsx from "clsx";
import { ChevronLeft, ChevronRight, Layers, X } from "lucide-react";
import type { Flow } from "@/model/diagram";

/** 核心链路 / 原理步骤交互漫游条：悬浮于画布底部，支持逐步高亮与键盘切换。 */
export function FlowBar({
  flow,
  step,
  onStep,
  onClose,
}: {
  flow: Flow;
  step: number;
  onStep: (next: number) => void;
  onClose: () => void;
}) {
  const total = flow.steps.length;
  const current = step >= 0 ? flow.steps[step] : undefined;
  const overview = step < 0;

  return (
    <section
      aria-label="链路演示"
      className="pointer-events-auto absolute bottom-14 left-1/2 z-30 w-[min(640px,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-primary/40 bg-card/96 px-4 py-3 shadow-xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded-md bg-primary px-2 py-0.5 font-semibold text-[11px] text-primary-foreground">
            {overview ? "全链路" : `步骤 ${step + 1} / ${total}`}
          </span>
          <h3 className="truncate font-semibold text-[13.5px] text-foreground">
            {overview ? flow.title : current?.title}
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            title="全链路高亮"
            aria-pressed={overview}
            onClick={() => onStep(overview ? 0 : -1)}
            className={clsx(
              "inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11.5px] transition-colors",
              overview
                ? "border-primary/50 bg-accent text-accent-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Layers className="size-3.5" />
            <span>全景</span>
          </button>
          <button
            type="button"
            aria-label="上一步"
            disabled={step <= 0}
            onClick={() => onStep(Math.max(0, step - 1))}
            className="grid size-7 place-items-center rounded-lg border border-border bg-card hover:bg-muted disabled:opacity-35"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="下一步"
            disabled={step >= total - 1}
            onClick={() => onStep(step < 0 ? 0 : Math.min(total - 1, step + 1))}
            className="grid size-7 place-items-center rounded-lg border border-border bg-card hover:bg-muted disabled:opacity-35"
          >
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            aria-label="退出链路演示"
            onClick={onClose}
            className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      {(overview ? flow.description : current?.description) && (
        <p className="mt-1.5 text-[12.5px] text-muted-foreground leading-relaxed">
          {overview ? flow.description : current?.description}
        </p>
      )}
      <div className="mt-2.5 flex items-center gap-1.5">
        {flow.steps.map((item, idx) => {
          const active = idx === step;
          const passed = step >= 0 && idx < step;
          return (
            <button
              key={item.title}
              type="button"
              title={`${idx + 1}. ${item.title}`}
              onClick={() => onStep(idx)}
              className={clsx(
                "h-1.5 flex-1 rounded-full transition-all",
                overview || active
                  ? "bg-primary"
                  : passed
                    ? "bg-primary/45"
                    : "bg-border hover:bg-muted-foreground/40",
              )}
            />
          );
        })}
      </div>
    </section>
  );
}
