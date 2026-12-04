import clsx from "clsx";
import {
  Download,
  FileCode2,
  FileText,
  ImageDown,
  Monitor,
  Moon,
  Network,
  Route,
  Search,
  Sun,
  X,
} from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import type { ThemePreference } from "@/hooks/useTheme";
import type { Page } from "@/model/catalog";

const THEMES: Record<ThemePreference, { next: ThemePreference; label: string; icon: ReactNode }> = {
  system: { next: "light", label: "跟随系统", icon: <Monitor className="size-4" /> },
  light: { next: "dark", label: "浅色", icon: <Sun className="size-4" /> },
  dark: { next: "system", label: "深色", icon: <Moon className="size-4" /> },
};

const PAGE_ICONS: Record<Page["kind"], ReactNode> = {
  diagram: <Network className="size-3.5 shrink-0 opacity-75" />,
  explainer: <FileText className="size-3.5 shrink-0 opacity-75" />,
  migration: <Route className="size-3.5 shrink-0 opacity-75" />,
};

export function Toolbar({
  subtitle,
  tabs,
  children,
}: {
  subtitle?: string;
  tabs: ReactNode;
  children: ReactNode;
}) {
  return (
    <header className="z-30 flex flex-wrap items-center gap-x-4 gap-y-2 border-border border-b bg-card/90 px-3.5 py-2 backdrop-blur-md lg:flex-nowrap">
      <div className="mr-auto flex min-w-0 items-center gap-3">
        {tabs}
        {subtitle && (
          <p className="truncate border-border border-l pl-3 text-[12px] text-muted-foreground max-xl:hidden">
            {subtitle}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 max-sm:w-full">{children}</div>
    </header>
  );
}

export function DiagramTabs({
  items,
  active,
  onChange,
}: {
  items: { id: string; label: string; kind: Page["kind"] }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <nav
      aria-label="页面导航"
      className="flex max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-lg border border-border/70 bg-muted/75 p-0.5 text-[12px]"
    >
      {items.map((item) => {
        const current = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={current ? "page" : undefined}
            onClick={() => onChange(item.id)}
            className={clsx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 transition-all duration-150",
              current
                ? "bg-card font-semibold text-foreground shadow-xs"
                : "text-muted-foreground hover:bg-card/50 hover:text-foreground",
            )}
          >
            {PAGE_ICONS[item.kind]}
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function SearchBox({
  query,
  onQueryChange,
  onSubmit,
  inputRef,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  onSubmit: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <search className="max-sm:flex-1">
      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="搜索节点、标签、仓库"
          aria-label="搜索节点或仓库"
          className="h-8 w-full rounded-lg border border-input bg-canvas/70 pr-7 pl-8 text-[12.5px] outline-none transition-colors focus:border-ring focus:bg-card sm:w-52"
        />
        {query ? (
          <button
            type="button"
            aria-label="清除搜索"
            onClick={() => onQueryChange("")}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-border bg-card px-1 font-mono text-[10px] text-muted-foreground max-sm:hidden">
            /
          </kbd>
        )}
      </form>
    </search>
  );
}

export function ToolButton({
  label,
  badge,
  onClick,
  pressed,
  disabled,
  children,
}: {
  label: string;
  badge?: number;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "relative inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-2 text-[12px] text-foreground/85 transition-colors hover:bg-muted disabled:opacity-40",
        pressed && "border-primary/60 bg-accent text-accent-foreground",
      )}
    >
      {children}
      {badge !== undefined && badge > 0 && (
        <span className="rounded-full bg-primary/15 px-1.5 font-semibold text-[10px] text-primary leading-4">
          {badge}
        </span>
      )}
    </button>
  );
}

export function ExportMenu({
  disabled,
  onHtml,
  onSvg,
  onPng,
}: {
  disabled?: boolean;
  onHtml: () => void;
  onSvg: () => void;
  onPng: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={ref} className="relative">
      <ToolButton
        label="导出"
        pressed={open}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
      >
        <Download className="size-4" />
        <span className="max-md:hidden">导出</span>
      </ToolButton>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-48 rounded-xl border border-border bg-card p-1 text-[12.5px] shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onHtml)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-muted"
          >
            <FileCode2 className="size-4 text-primary" />
            <span>
              <span className="block font-medium">导出静态 HTML</span>
              <span className="block text-[11px] text-muted-foreground">离线单文件 · 可交互</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onSvg)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-muted"
          >
            <FileText className="size-4 text-info" />
            <span>
              <span className="block font-medium">导出矢量 SVG</span>
              <span className="block text-[11px] text-muted-foreground">无损缩放 · 适合文档</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onPng)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-muted"
          >
            <ImageDown className="size-4 text-success" />
            <span>
              <span className="block font-medium">导出高清 PNG</span>
              <span className="block text-[11px] text-muted-foreground">高分位图 · 直接分享</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export function ThemeButton({
  theme,
  onChange,
}: {
  theme: ThemePreference;
  onChange: (theme: ThemePreference) => void;
}) {
  const { next, label, icon } = THEMES[theme];
  return (
    <ToolButton label={`主题：${label}`} onClick={() => onChange(next)}>
      {icon}
    </ToolButton>
  );
}
