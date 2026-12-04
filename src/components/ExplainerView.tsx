import clsx from "clsx";
import { Check, Code2, Copy, Download, Maximize2, Minus, Plus, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { DocumentPage, SectionNav } from "@/components/DocumentPage";
import { useTheme } from "@/hooks/useTheme";
import { type Rendered, renderMermaid } from "@/lib/mermaid";
import type { ExplainerModel, FigureModel } from "@/model/explainer";

/** 示意图页：图目录、导语与 Mermaid 示意图卡片，支持源码查看、SVG 导出与全屏缩放。 */
export function ExplainerView({
  explainer,
  nav,
  figure,
  figureHref,
}: {
  explainer: ExplainerModel;
  nav: ReactNode;
  figure: string;
  figureHref: (id: string) => string;
}) {
  const theme = useTheme();
  const [rendered, setRendered] = useState<Rendered[]>();
  const [lightbox, setLightbox] = useState<{ title: string; svg: string } | null>(null);

  useEffect(() => {
    let current = true;
    renderMermaid(
      explainer.figures.map((item) => item.code),
      theme.resolved,
    ).then((results) => {
      if (current) setRendered(results);
    });
    return () => {
      current = false;
    };
  }, [explainer, theme.resolved]);

  return (
    <DocumentPage
      title={explainer.title}
      summary={`${explainer.figures.length} 张示意图`}
      nav={nav}
      theme={theme}
      anchor={rendered && figure ? `figure-${figure}` : ""}
    >
      <SectionNav
        label="示意图"
        items={explainer.figures.map((item) => ({
          title: item.title,
          href: figureHref(item.id),
          current: item.id === figure,
        }))}
      />
      {explainer.description && (
        <p className="mt-3 max-w-4xl text-[13.5px] text-muted-foreground leading-relaxed">
          {explainer.description}
        </p>
      )}
      <ol className="mt-5 space-y-5">
        {explainer.figures.map((item, index) => (
          <FigureCard
            key={item.id}
            item={item}
            index={index}
            active={item.id === figure}
            result={rendered?.[index]}
            onPreview={(svg) => setLightbox({ title: item.title, svg })}
          />
        ))}
      </ol>
      {lightbox && (
        <FigureLightbox
          title={lightbox.title}
          svg={lightbox.svg}
          onClose={() => setLightbox(null)}
        />
      )}
    </DocumentPage>
  );
}

function FigureCard({
  item,
  index,
  active,
  result,
  onPreview,
}: {
  item: FigureModel;
  index: number;
  active: boolean;
  result?: Rendered;
  onPreview: (svg: string) => void;
}) {
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);

  const downloadSvg = () => {
    if (!result?.svg) return;
    const blob = new Blob([result.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.id}.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // 剪贴板不可用时静默忽略
    }
  };

  return (
    <li id={`figure-${item.id}`} className="scroll-mt-5">
      <figure
        aria-current={active ? "location" : undefined}
        className={clsx(
          "overflow-hidden rounded-2xl border bg-card shadow-xs transition-shadow",
          active ? "border-primary/60 ring-2 ring-primary/15" : "border-border",
        )}
      >
        <figcaption className="flex flex-wrap items-start justify-between gap-3 border-border/70 border-b px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 font-semibold text-[15px]">
              <span className="grid size-5 shrink-0 place-items-center rounded-md bg-muted font-semibold text-[11px] text-muted-foreground">
                {index + 1}
              </span>
              <span>{item.title}</span>
            </h2>
            {item.description && (
              <p className="mt-1 max-w-4xl text-[13px] text-muted-foreground leading-relaxed">
                {item.description}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <ActionBtn
              label={showCode ? "隐藏源码" : "查看 Mermaid 源码"}
              active={showCode}
              onClick={() => setShowCode((v) => !v)}
            >
              <Code2 className="size-3.5" />
            </ActionBtn>
            <ActionBtn label="下载 SVG" disabled={!result?.svg} onClick={downloadSvg}>
              <Download className="size-3.5" />
            </ActionBtn>
            <ActionBtn
              label="全屏查看"
              disabled={!result?.svg}
              onClick={() => result?.svg && onPreview(result.svg)}
            >
              <Maximize2 className="size-3.5" />
            </ActionBtn>
          </div>
        </figcaption>
        {showCode && (
          <div className="relative border-border/70 border-b bg-muted/50 px-5 py-3">
            <button
              type="button"
              onClick={copyCode}
              className="absolute top-2.5 right-3 inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {copied ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
              <span>{copied ? "已复制" : "复制"}</span>
            </button>
            <pre className="overflow-x-auto pr-20 font-mono text-[12px] text-foreground/85 leading-relaxed">
              <code>{item.code}</code>
            </pre>
          </div>
        )}
        <div className="p-5">
          {result?.error ? (
            <p role="alert" className="text-[13px] text-warning">
              示意图渲染失败：{result.error}
            </p>
          ) : (
            <div
              className="flex min-h-28 justify-center overflow-x-auto"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: Mermaid 以 strict 安全级别渲染，输出经 DOMPurify 净化。
              dangerouslySetInnerHTML={{ __html: result?.svg ?? "" }}
            />
          )}
        </div>
      </figure>
    </li>
  );
}

function ActionBtn({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "grid size-7 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40",
        active && "border-primary/50 bg-accent text-accent-foreground",
      )}
    >
      {children}
    </button>
  );
}

function FigureLightbox({
  title,
  svg,
  onClose,
}: {
  title: string;
  svg: string;
  onClose: () => void;
}) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-md"
    >
      <header className="flex items-center justify-between border-border border-b bg-card px-4 py-2.5">
        <h3 className="font-semibold text-[14px]">{title}</h3>
        <div className="flex items-center gap-1.5">
          <ActionBtn label="缩小" onClick={() => setScale((s) => Math.max(0.4, s - 0.2))}>
            <Minus className="size-3.5" />
          </ActionBtn>
          <button
            type="button"
            onClick={() => setScale(1)}
            className="h-7 rounded-lg border border-border bg-card px-2 font-mono text-[11.5px] text-muted-foreground hover:bg-muted"
          >
            {Math.round(scale * 100)}%
          </button>
          <ActionBtn label="放大" onClick={() => setScale((s) => Math.min(3, s + 0.2))}>
            <Plus className="size-3.5" />
          </ActionBtn>
          <ActionBtn label="关闭全屏" onClick={onClose}>
            <X className="size-4" />
          </ActionBtn>
        </div>
      </header>
      <div className="flex flex-1 items-center justify-center overflow-auto p-8">
        <div
          style={{ transform: `scale(${scale})`, transformOrigin: "center" }}
          className="transition-transform duration-150"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Mermaid strict 输出
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
    </div>
  );
}
