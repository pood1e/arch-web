import clsx from "clsx";
import { LayoutGrid } from "lucide-react";
import { NodeIcon } from "@/components/NodeIcon";
import type { Domain } from "@/model/diagram";

/** 领域视图胶囊切换条：替代原生下拉框，清晰展示总览与各职责领域。 */
export function ScopeBar({
  domains,
  active,
  onChange,
}: {
  domains: Domain[];
  active: string;
  onChange: (scope: string) => void;
}) {
  if (!domains.length) return null;
  return (
    <div className="pointer-events-none absolute inset-x-4 top-3 z-20 flex justify-center">
      <nav
        aria-label="领域视图"
        className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border/90 bg-card/92 p-1 text-[12px] shadow-sm backdrop-blur"
      >
        <button
          type="button"
          aria-pressed={active === ""}
          onClick={() => onChange("")}
          className={clsx(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 transition-colors",
            active === ""
              ? "bg-primary/12 font-semibold text-primary ring-1 ring-inset ring-primary/35 dark:bg-primary/20 dark:ring-primary/45"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <LayoutGrid className="size-4" />
          <span>领域总览</span>
        </button>
        {domains.map((domain) => {
          const current = active === domain.id;
          return (
            <button
              key={domain.id}
              type="button"
              aria-pressed={current}
              onClick={() => onChange(domain.id)}
              className={clsx(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 transition-colors",
                current
                  ? "bg-primary/12 font-semibold text-primary ring-1 ring-inset ring-primary/35 dark:bg-primary/20 dark:ring-primary/45"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <NodeIcon icon={domain.icon} className="size-4 shrink-0" />
              <span>{domain.title}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
