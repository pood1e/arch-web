import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { ThemeButton, Toolbar } from "@/components/Toolbar";
import type { Theme } from "@/hooks/useTheme";

export function DocumentPage({
  title,
  summary = "",
  nav,
  theme,
  anchor,
  children,
}: {
  title: string;
  summary?: string;
  nav: ReactNode;
  theme: Theme;
  anchor: string;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => {
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ block: "start" });
  }, [anchor]);

  return (
    <div className="flex h-dvh flex-col">
      <Toolbar subtitle={summary} tabs={nav}>
        <ThemeButton theme={theme.preference} onChange={theme.setPreference} />
      </Toolbar>
      <main className="min-h-0 flex-1 overflow-y-auto bg-canvas">
        <div className="mx-auto max-w-[1360px] px-5 py-5">{children}</div>
      </main>
    </div>
  );
}

export function SectionNav({
  label,
  items,
  sequential = false,
}: {
  label: string;
  items: { title: string; href: string; current: boolean }[];
  sequential?: boolean;
}) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-1.5 text-[12px]">
        {items.map((item, index) => (
          <li key={item.href} className="flex items-center gap-1.5">
            {sequential && index > 0 && (
              <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
            )}
            <a
              href={item.href}
              aria-current={item.current ? (sequential ? "step" : "location") : undefined}
              className={clsx(
                "flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors",
                item.current
                  ? "border-primary/60 bg-accent font-medium text-accent-foreground"
                  : "border-border bg-card hover:bg-muted",
              )}
            >
              <span className="font-semibold">{index + 1}</span>
              {item.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
