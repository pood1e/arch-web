import { FolderGit2, Lightbulb, Play } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { DiagramCanvas } from "@/components/DiagramCanvas";
import { FlowBar } from "@/components/FlowBar";
import { FlowsPanel } from "@/components/FlowsPanel";
import { Inspector, type MigrationLink } from "@/components/Inspector";
import { NotesPanel, scopedNotes } from "@/components/NotesPanel";
import { RepositoryPanel } from "@/components/RepositoryPanel";
import { ScopeBar } from "@/components/ScopeBar";
import { ExportMenu, SearchBox, ThemeButton, ToolButton, Toolbar } from "@/components/Toolbar";
import { buildElements, decorateElements } from "@/graph/elements";
import { type Focus, focusHighlight, matchesQuery } from "@/graph/highlight";
import { useCanvasActions } from "@/hooks/useCanvasActions";
import { useDiagramLayout } from "@/hooks/useDiagramLayout";
import { useTheme } from "@/hooks/useTheme";
import { EdgeLabelMode, isContainer, LayoutDirection } from "@/model/diagram";
import { type DiagramView, isDomainBox, scopeOf } from "@/model/views";

export function Status({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="grid h-full place-items-center px-6 text-center text-sm text-muted-foreground"
    >
      {message}
    </div>
  );
}

type PanelKey = "flows" | "notes" | "repositories";

/** 跨视图保留的界面设置。 */
export function useViewSettings() {
  const [panel, setPanel] = useState<PanelKey | null>(null);
  const [showAllEdges, setShowAllEdges] = useState(true);
  const [query, setQuery] = useState("");
  return { panel, setPanel, showAllEdges, setShowAllEdges, query, setQuery };
}

function defaultShowLabels(view: DiagramView): boolean {
  if (view.source.edgeLabels === EdgeLabelMode.ALWAYS) return true;
  if (view.source.edgeLabels === EdgeLabelMode.FOCUS) return false;
  return view.model.edges.size <= 24;
}

/** 交互式结构图视图：画布、领域胶囊、链路漫游、要点与仓库浮层、右侧详情栏与多格式导出。 */
export function DiagramViewComponent({
  view,
  nav,
  settings,
  initialFocus,
  onNavigate,
  migration,
}: {
  view: DiagramView;
  nav: ReactNode;
  settings: ReturnType<typeof useViewSettings>;
  initialFocus: Focus;
  onNavigate: (scope: string, focus?: Focus) => void;
  migration?: MigrationLink;
}) {
  const { model, source } = view;
  const { panel, setPanel, showAllEdges, setShowAllEdges, query, setQuery } = settings;
  const theme = useTheme();
  const [direction, setDirection] = useState<LayoutDirection>(source.direction);
  const [showEdgeLabels, setShowEdgeLabels] = useState(() => defaultShowLabels(view));
  const { geometry, error } = useDiagramLayout(view, direction);
  const [selection, setSelection] = useState<Focus>(initialFocus);
  const [hovered, setHovered] = useState<Focus>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const base = useMemo(() => geometry && buildElements(view, geometry), [view, geometry]);
  const activeFocus = selection?.type === "flow" ? selection : (hovered ?? selection);
  const elements = useMemo(
    () =>
      base &&
      decorateElements(base, view, {
        selectedId: selection?.type === "node" ? selection.id : undefined,
        highlight: focusHighlight(view, activeFocus),
        query,
        showAllEdges,
        showEdgeLabels,
      }),
    [base, view, selection, activeFocus, query, showAllEdges, showEdgeLabels],
  );
  const canvas = useCanvasActions(view, geometry, base, canvasRef, {
    theme: theme.resolved,
    showEdgeLabels,
  });

  const domains = useMemo(() => [...source.domains.values()], [source.domains]);
  const scopeTitle = domains.length ? (source.domains.get(view.scope)?.title ?? "领域总览") : "";
  const notes = scopedNotes(view);
  const hasRepos = source.repositories.size > 0;
  const hasFlows = source.flows.length > 0;
  const activeFlow =
    selection?.type === "flow" ? source.flows.find((f) => f.id === selection.id) : undefined;

  useEffect(() => {
    document.title = [scopeTitle, source.title].filter(Boolean).join(" · ");
  }, [scopeTitle, source]);

  // 仅当新布局几何结果生成（例如切换纵/横向）时适配一次视口，避免 hover/选中重渲染重置用户滚动位置。
  const initialFitDoneRef = useRef<typeof geometry>(null);
  const showInitialViewRef = useRef(canvas.showInitialView);
  showInitialViewRef.current = canvas.showInitialView;
  useEffect(() => {
    if (!geometry || !base) return;
    if (initialFitDoneRef.current === null) {
      initialFitDoneRef.current = geometry;
      return;
    }
    if (initialFitDoneRef.current !== geometry) {
      initialFitDoneRef.current = geometry;
      showInitialViewRef.current();
    }
  }, [geometry, base]);

  // 键盘快捷键：/ 搜索、Escape 关闭、左右方向键切换链路步骤
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key === "Escape") {
        setSelection(null);
        searchRef.current?.blur();
      } else if (!typing && selection?.type === "flow" && activeFlow) {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          const next =
            selection.step < 0 ? 0 : Math.min(activeFlow.steps.length - 1, selection.step + 1);
          setSelection({ ...selection, step: next });
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          const next = Math.max(0, selection.step - 1);
          setSelection({ ...selection, step: next });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selection, activeFlow]);

  const focus = (next: Focus) => {
    if (next?.type === "node" && !model.nodes.has(next.id)) {
      const scope = scopeOf(source, next.id);
      if (scope !== view.scope) return onNavigate(scope, next);
    }
    setSelection(next);
    if (next?.type === "node") canvas.reveal(next.id);
    else if (next?.type === "note" || next?.type === "repository" || next?.type === "flow")
      canvas.revealAll([...(focusHighlight(view, next)?.nodes ?? [])]);
  };

  const focusFirstMatch = () => {
    const matches = [...source.nodes.values()]
      .filter((node) => !isContainer(node) && matchesQuery(view, node.id, query))
      .map((node) => node.id);
    const match = matches.find((id) => model.nodes.has(id)) ?? matches[0];
    if (match) focus({ type: "node", id: match });
  };

  const togglePanel = (key: PanelKey) => setPanel(panel === key ? null : key);
  const toggleDirection = () =>
    setDirection((prev) =>
      prev === LayoutDirection.LEFT_RIGHT ? LayoutDirection.TOP_DOWN : LayoutDirection.LEFT_RIGHT,
    );

  return (
    <div className="flex h-dvh flex-col">
      <Toolbar subtitle={source.subtitle} tabs={nav}>
        <SearchBox
          query={query}
          onQueryChange={setQuery}
          onSubmit={focusFirstMatch}
          inputRef={searchRef}
        />
        <div className="flex items-center gap-1.5">
          {hasFlows && (
            <ToolButton
              label="核心链路"
              badge={source.flows.length}
              pressed={panel === "flows" || selection?.type === "flow"}
              onClick={() => togglePanel("flows")}
            >
              <Play className="size-3.5" />
              <span className="max-lg:hidden">链路</span>
            </ToolButton>
          )}
          {notes.length > 0 && (
            <ToolButton
              label="要点"
              badge={notes.length}
              pressed={panel === "notes"}
              onClick={() => togglePanel("notes")}
            >
              <Lightbulb className="size-4" />
            </ToolButton>
          )}
          {hasRepos && (
            <ToolButton
              label="仓库"
              pressed={panel === "repositories"}
              onClick={() => togglePanel("repositories")}
            >
              <FolderGit2 className="size-4" />
            </ToolButton>
          )}
          <ExportMenu
            disabled={!base}
            onHtml={canvas.exportHtml}
            onSvg={canvas.exportSvg}
            onPng={canvas.exportPng}
          />
          <ThemeButton theme={theme.preference} onChange={theme.setPreference} />
        </div>
      </Toolbar>
      {canvas.exportError && (
        <p
          role="alert"
          className="border-border border-b bg-warning/10 px-4 py-1.5 text-[12px] text-warning"
        >
          {canvas.exportError}
        </p>
      )}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={canvasRef} className="absolute inset-0 bg-canvas">
          {elements ? (
            <DiagramCanvas
              model={model}
              elements={elements}
              colorMode={theme.resolved}
              direction={direction}
              showAllEdges={showAllEdges}
              showEdgeLabels={showEdgeLabels}
              onInit={() => {
                canvas.showInitialView();
                if (initialFocus?.type === "node") canvas.reveal(initialFocus.id);
              }}
              onSelect={setSelection}
              onOpen={(id) => isDomainBox(view, id) && onNavigate(id)}
              onHover={setHovered}
              onZoomIn={canvas.zoomIn}
              onZoomOut={canvas.zoomOut}
              onResetZoom={canvas.resetZoom}
              onFitAll={canvas.fitAll}
              onToggleDirection={toggleDirection}
              onToggleEdges={() => setShowAllEdges(!showAllEdges)}
              onToggleLabels={() => setShowEdgeLabels((v) => !v)}
            />
          ) : (
            <Status message={error || "正在计算布局…"} />
          )}
        </div>
        <ScopeBar domains={domains} active={view.scope} onChange={(scope) => onNavigate(scope)} />
        {panel === "flows" && hasFlows && (
          <FlowsPanel
            view={view}
            focus={selection}
            onFocus={focus}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "notes" && notes.length > 0 && (
          <NotesPanel
            view={view}
            focus={selection}
            onFocus={focus}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "repositories" && hasRepos && (
          <RepositoryPanel
            view={view}
            focus={selection}
            onFocus={focus}
            onClose={() => setPanel(null)}
          />
        )}
        {activeFlow && selection?.type === "flow" && (
          <FlowBar
            flow={activeFlow}
            step={selection.step}
            onStep={(next) => focus({ type: "flow", id: activeFlow.id, step: next })}
            onClose={() => setSelection(null)}
          />
        )}
        {selection?.type !== "flow" && (
          <Inspector
            view={view}
            focus={selection}
            onFocus={focus}
            onOpen={onNavigate}
            migration={migration}
          />
        )}
      </main>
    </div>
  );
}
