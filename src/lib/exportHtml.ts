import { EDGE_KIND_LABELS } from "@/graph/elements";
import type { Geometry } from "@/layout/geometry";
import { buildSvgMarkup, escXml } from "@/lib/exportSvg";
import { isContainer, leavesOf, NodeKind, sourceUrl } from "@/model/diagram";
import { type DiagramView, represent } from "@/model/views";

const KIND_LABELS: Partial<Record<NodeKind, string>> = {
  [NodeKind.ZONE]: "边界 / 环境",
  [NodeKind.LAYER]: "子系统 / 分层",
  [NodeKind.GROUP]: "逻辑分组",
  [NodeKind.SERVICE]: "服务 / 组件",
  [NodeKind.STORE]: "存储 / 数据",
  [NodeKind.QUEUE]: "队列 / 总线",
  [NodeKind.ARTIFACT]: "配置 / 制品",
  [NodeKind.EXTERNAL]: "外部系统",
  [NodeKind.STEP]: "处理步骤",
  [NodeKind.DECISION]: "条件分支",
};

/**
 * 构建完全离线、零外部依赖的轻量交互式单文件 HTML：
 * 内嵌矢量 SVG 与结构化元数据，支持缩放平移、节点搜索、详情查看、链路步骤漫游与亮暗主题切换。
 */
export function buildInteractiveHtml(
  view: DiagramView,
  geometry: Geometry,
  options: { theme: "light" | "dark"; showEdgeLabels: boolean },
): string {
  const { source, model } = view;
  const lightSvg = buildSvgMarkup(view, geometry, {
    ...options,
    theme: "light",
    interactive: true,
  });
  const darkSvg = buildSvgMarkup(view, geometry, { ...options, theme: "dark", interactive: true });

  const nodesMeta: Record<string, unknown> = {};
  for (const node of model.nodes.values()) {
    const repo = source.repositories.get(node.repository);
    nodesMeta[node.id] = {
      id: node.id,
      title: node.title,
      subtitle: node.subtitle,
      kind: KIND_LABELS[node.kind] ?? "节点",
      container: isContainer(node),
      tags: node.tags,
      description: node.description,
      repo: repo ? { id: repo.id, url: sourceUrl(repo, node.source), path: node.source } : null,
      out: [...model.edges.values()]
        .filter((e) => e.source === node.id)
        .map((e) => ({
          id: e.id,
          peer: model.nodes.get(e.target)?.title ?? e.target,
          label: e.label,
        })),
      in: [...model.edges.values()]
        .filter((e) => e.target === node.id)
        .map((e) => ({
          id: e.id,
          peer: model.nodes.get(e.source)?.title ?? e.source,
          label: e.label,
        })),
    };
  }

  const edgesMeta: Record<string, unknown> = {};
  for (const [id, edge] of model.edges) {
    edgesMeta[id] = {
      id,
      source: edge.source,
      target: edge.target,
      sourceTitle: model.nodes.get(edge.source)?.title ?? edge.source,
      targetTitle: model.nodes.get(edge.target)?.title ?? edge.target,
      kind: EDGE_KIND_LABELS[edge.kind],
      label: edge.label,
      description: edge.description,
    };
  }

  const flowsMeta = source.flows.map((flow) => ({
    id: flow.id,
    title: flow.title,
    description: flow.description,
    steps: flow.steps.map((step) => {
      const nodes = new Set<string>();
      const edges = new Set<string>();
      for (const n of step.nodes) {
        for (const leaf of leavesOf(source, n)) {
          const rep = represent(view, leaf);
          if (rep) nodes.add(rep);
        }
      }
      for (const e of step.edges) {
        const mapped = model.edges.has(e) ? e : view.bundleOf.get(e);
        if (mapped && model.edges.has(mapped)) {
          edges.add(mapped);
          const edge = model.edges.get(mapped);
          if (edge) {
            nodes.add(edge.source);
            nodes.add(edge.target);
          }
        }
      }
      return {
        title: step.title,
        description: step.description,
        nodes: [...nodes],
        edges: [...edges],
      };
    }),
  }));

  const payload = JSON.stringify({
    title: source.title,
    subtitle: source.subtitle,
    defaultTheme: options.theme,
    defaultLabels: options.showEdgeLabels,
    nodes: nodesMeta,
    edges: edgesMeta,
    flows: flowsMeta,
    svgLight: lightSvg.svg,
    svgDark: darkSvg.svg,
    bounds: { width: lightSvg.width, height: lightSvg.height },
  }).replaceAll("</script>", "<\\/script>");

  return `<!doctype html>
<html lang="zh-CN" class="${options.theme === "dark" ? "dark" : ""}">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${escXml(source.title || "结构图")}</title>
<style>
:root{--bg:#f5f2eb;--canvas:#faf8f4;--card:#fff;--fg:#1e1b18;--muted:#eee9df;--muted-fg:#6a6258;--border:#e0d9ce;--primary:#b54a32;--primary-fg:#fff;--accent:#f7e4da}
.dark{--bg:#141311;--canvas:#181614;--card:#201e1b;--fg:#f2ede6;--muted:#2c2823;--muted-fg:#a89f94;--border:#3d3730;--primary:#e59374;--primary-fg:#1f1410;--accent:#3f2b23}
*{box-sizing:border-box}html,body{margin:0;height:100%;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;background:var(--bg);color:var(--fg);overflow:hidden}
.app{display:flex;flex-direction:column;height:100%}
header{display:flex;align-items:center;gap:10px;padding:8px 14px;background:var(--card);border-bottom:1px solid var(--border);z-index:20;flex-wrap:wrap}
.title{font-weight:600;font-size:14px}.sub{font-size:12px;color:var(--muted-fg);margin-right:auto}
input[type=search]{height:30px;padding:0 10px;border:1px solid var(--border);border-radius:8px;background:var(--canvas);color:var(--fg);font-size:12.5px;width:190px;outline:none}
button,select{height:30px;padding:0 10px;border:1px solid var(--border);border-radius:8px;background:var(--card);color:var(--fg);font-size:12px;cursor:pointer}
button:hover{background:var(--muted)}button.active{background:var(--primary);color:var(--primary-fg);border-color:var(--primary)}
main{position:relative;flex:1;overflow:hidden;background:var(--canvas);cursor:grab}
main.grabbing{cursor:grabbing}
#stage{position:absolute;inset:0;transform-origin:0 0}
#stage svg{display:block}
.arch-node,.arch-edge,.arch-frame{cursor:pointer;transition:opacity .15s}
.dim{opacity:.14!important}
.hi .arch-node-bg{stroke:var(--primary)!important;stroke-width:2.4!important}
.hi .arch-edge-path{stroke-opacity:1!important;stroke-width:2.6!important}
aside{position:absolute;top:12px;right:12px;bottom:12px;width:340px;max-width:calc(100% - 24px);background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.14);padding:16px;overflow:auto;display:none;z-index:30;font-size:13px}
aside.open{display:block}
.badge{display:inline-block;font-size:11px;padding:2px 8px;border-radius:99px;background:var(--muted);color:var(--muted-fg);margin-right:6px}
.sec{margin-top:14px;padding-top:12px;border-top:1px solid var(--border)}
.sec h4{margin:0 0 6px;font-size:11.5px;color:var(--muted-fg)}
.item{display:block;width:100%;text-align:left;height:auto;padding:6px 8px;margin-bottom:4px;border:0;background:transparent;border-radius:8px}
.item:hover{background:var(--muted)}
.dock{position:absolute;left:12px;bottom:12px;display:flex;gap:4px;padding:4px;background:var(--card);border:1px solid var(--border);border-radius:12px;z-index:20;box-shadow:0 4px 16px rgba(0,0,0,.08)}
.flowbar{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);width:min(560px,calc(100% - 24px));background:var(--card);border:1px solid var(--primary);border-radius:14px;padding:12px 14px;box-shadow:0 12px 32px rgba(0,0,0,.16);display:none;z-index:25}
.flowbar.open{display:block}
.flowhead{display:flex;align-items:center;justify-content:space-between;gap:8px}
.flowdesc{margin:6px 0 0;font-size:12.5px;color:var(--muted-fg);line-height:1.5}
</style>
</head>
<body>
<div class="app">
  <header>
    <span class="title" id="h-title"></span>
    <span class="sub" id="h-sub"></span>
    <select id="flow-select" style="display:none"></select>
    <input id="q" type="search" placeholder="搜索节点 (/)" />
    <button id="btn-labels">标签</button>
    <button id="btn-theme">主题</button>
  </header>
  <main id="viewport">
    <div id="stage"></div>
    <div class="dock">
      <button id="z-out">−</button>
      <button id="z-fit">适应</button>
      <button id="z-in">+</button>
    </div>
    <div class="flowbar" id="flowbar">
      <div class="flowhead">
        <div><span class="badge" id="f-step"></span><strong id="f-title"></strong></div>
        <div>
          <button id="f-prev">上一步</button>
          <button id="f-next">下一步</button>
          <button id="f-close">退出</button>
        </div>
      </div>
      <p class="flowdesc" id="f-desc"></p>
    </div>
    <aside id="inspector"></aside>
  </main>
</div>
<script id="arch-data" type="application/json">${payload}</script>
<script>
(()=>{
const D=JSON.parse(document.getElementById("arch-data").textContent);
const vp=document.getElementById("viewport"),stage=document.getElementById("stage"),ins=document.getElementById("inspector");
const qEl=document.getElementById("q"),fSel=document.getElementById("flow-select"),fBar=document.getElementById("flowbar");
document.getElementById("h-title").textContent=D.title||"结构图";
document.getElementById("h-sub").textContent=D.subtitle||"";
let dark=D.defaultTheme==="dark",labels=D.defaultLabels,tx=0,ty=0,scale=1,drag=null,activeFlow=null,flowStep=0;
function applyTx(){stage.style.transform="translate("+tx+"px,"+ty+"px) scale("+scale+")";}
function fit(){const r=vp.getBoundingClientRect();const s=Math.min(1,(r.width-48)/D.bounds.width,(r.height-48)/D.bounds.height);scale=Math.max(0.15,s);tx=(r.width-D.bounds.width*scale)/2;ty=(r.height-D.bounds.height*scale)/2;applyTx();}
function renderSvg(){stage.innerHTML=dark?D.svgDark:D.svgLight;syncLabels();bindSvg();}
function syncLabels(){document.getElementById("btn-labels").classList.toggle("active",labels);stage.querySelectorAll(".arch-edge-label").forEach(el=>{el.style.opacity=labels?"1":"0";});}
function clearHi(){stage.querySelectorAll(".dim,.hi").forEach(el=>{el.classList.remove("dim","hi");});syncLabels();}
function applyHi(nodeSet,edgeSet){
  stage.querySelectorAll(".arch-node").forEach(el=>{const id=el.dataset.nodeId;el.classList.toggle("hi",nodeSet.has(id));el.classList.toggle("dim",!nodeSet.has(id));});
  stage.querySelectorAll(".arch-edge").forEach(el=>{const id=el.dataset.edgeId;const ok=edgeSet.has(id);el.classList.toggle("hi",ok);el.classList.toggle("dim",!ok);const lb=el.querySelector(".arch-edge-label");if(lb)lb.style.opacity=ok?"1":"0";});
}
function showNode(id){
  const n=D.nodes[id];if(!n)return;
  const ns=new Set([id]),es=new Set();
  Object.values(D.edges).forEach(e=>{if(e.source===id||e.target===id){es.add(e.id);ns.add(e.source);ns.add(e.target);}});
  applyHi(ns,es);
  const esc=s=>String(s||"").replaceAll("&","&amp;").replaceAll("<","&lt;");
  let html='<div style="display:flex;justify-content:space-between;align-items:center"><span class="badge">'+esc(n.kind)+'</span><button id="x-ins">关闭</button></div>';
  html+='<h3 style="margin:10px 0 4px">'+esc(n.title)+'</h3>';
  if(n.subtitle)html+='<div style="color:var(--muted-fg);font-size:12px">'+esc(n.subtitle)+'</div>';
  if(n.tags&&n.tags.length)html+='<div style="margin-top:8px">'+n.tags.map(t=>'<span class="badge">'+esc(t)+'</span>').join("")+'</div>';
  if(n.description)html+='<p style="line-height:1.6">'+esc(n.description)+'</p>';
  if(n.repo&&n.repo.url)html+='<div class="sec"><h4>来源</h4><a target="_blank" rel="noreferrer" href="'+esc(n.repo.url)+'" style="color:var(--primary)">'+esc(n.repo.id+(n.repo.path?" / "+n.repo.path:""))+'</a></div>';
  if(n.out.length)html+='<div class="sec"><h4>下游输出 ('+n.out.length+')</h4>'+n.out.map(e=>'<button class="item" data-e="'+esc(e.id)+'">→ <strong>'+esc(e.peer)+'</strong><div style="font-size:11.5px;color:var(--muted-fg)">'+esc(e.label)+'</div></button>').join("")+'</div>';
  if(n.in.length)html+='<div class="sec"><h4>上游输入 ('+n.in.length+')</h4>'+n.in.map(e=>'<button class="item" data-e="'+esc(e.id)+'">← <strong>'+esc(e.peer)+'</strong><div style="font-size:11.5px;color:var(--muted-fg)">'+esc(e.label)+'</div></button>').join("")+'</div>';
  ins.innerHTML=html;ins.classList.add("open");
  ins.querySelector("#x-ins").onclick=closeIns;
  ins.querySelectorAll("[data-e]").forEach(b=>b.onclick=()=>showEdge(b.dataset.e));
}
function showEdge(id){
  const e=D.edges[id];if(!e)return;
  applyHi(new Set([e.source,e.target]),new Set([id]));
  const esc=s=>String(s||"").replaceAll("&","&amp;").replaceAll("<","&lt;");
  let html='<div style="display:flex;justify-content:space-between;align-items:center"><span class="badge">'+esc(e.kind)+'</span><button id="x-ins">关闭</button></div>';
  html+='<h3 style="margin:10px 0 4px">'+esc(e.label||(e.sourceTitle+" → "+e.targetTitle))+'</h3>';
  if(e.description)html+='<p style="line-height:1.6">'+esc(e.description)+'</p>';
  html+='<div class="sec"><h4>连接</h4><button class="item" data-n="'+esc(e.source)+'">发起方：<strong>'+esc(e.sourceTitle)+'</strong></button><button class="item" data-n="'+esc(e.target)+'">目标方：<strong>'+esc(e.targetTitle)+'</strong></button></div>';
  ins.innerHTML=html;ins.classList.add("open");
  ins.querySelector("#x-ins").onclick=closeIns;
  ins.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>showNode(b.dataset.n));
}
function closeIns(){ins.classList.remove("open");if(!activeFlow)clearHi();}
function bindSvg(){
  stage.querySelectorAll(".arch-node,.arch-frame").forEach(el=>el.addEventListener("click",ev=>{ev.stopPropagation();activeFlow=null;fBar.classList.remove("open");showNode(el.dataset.nodeId);}));
  stage.querySelectorAll(".arch-edge").forEach(el=>el.addEventListener("click",ev=>{ev.stopPropagation();activeFlow=null;fBar.classList.remove("open");showEdge(el.dataset.edgeId);}));
}
if(D.flows.length){
  fSel.style.display="inline-block";
  fSel.innerHTML='<option value="">选择核心链路…</option>'+D.flows.map(f=>'<option value="'+f.id+'">▶ '+f.title+' ('+f.steps.length+'步)</option>').join("");
  fSel.onchange=()=>{if(!fSel.value){exitFlow();return;}activeFlow=D.flows.find(f=>f.id===fSel.value);flowStep=0;renderFlow();};
}
function renderFlow(){
  if(!activeFlow)return;
  ins.classList.remove("open");
  const st=activeFlow.steps[flowStep];
  document.getElementById("f-step").textContent="步骤 "+(flowStep+1)+" / "+activeFlow.steps.length;
  document.getElementById("f-title").textContent=st.title;
  document.getElementById("f-desc").textContent=st.description||"";
  fBar.classList.add("open");
  applyHi(new Set(st.nodes),new Set(st.edges));
}
function exitFlow(){activeFlow=null;fSel.value="";fBar.classList.remove("open");clearHi();}
document.getElementById("f-prev").onclick=()=>{if(activeFlow&&flowStep>0){flowStep--;renderFlow();}};
document.getElementById("f-next").onclick=()=>{if(activeFlow&&flowStep<activeFlow.steps.length-1){flowStep++;renderFlow();}};
document.getElementById("f-close").onclick=exitFlow;
vp.addEventListener("click",()=>{if(!activeFlow)closeIns();});
vp.addEventListener("wheel",e=>{e.preventDefault();const r=vp.getBoundingClientRect();const mx=e.clientX-r.left,my=e.clientY-r.top;const f=e.deltaY<0?1.12:0.89;const ns=Math.min(3,Math.max(0.15,scale*f));tx=mx-(mx-tx)*(ns/scale);ty=my-(my-ty)*(ns/scale);scale=ns;applyTx();},{passive:false});
vp.addEventListener("mousedown",e=>{if(e.target.closest("aside,.dock,.flowbar"))return;drag={x:e.clientX-tx,y:e.clientY-ty};vp.classList.add("grabbing");});
window.addEventListener("mousemove",e=>{if(!drag)return;tx=e.clientX-drag.x;ty=e.clientY-drag.y;applyTx();});
window.addEventListener("mouseup",()=>{drag=null;vp.classList.remove("grabbing");});
document.getElementById("z-in").onclick=()=>{scale=Math.min(3,scale*1.2);applyTx();};
document.getElementById("z-out").onclick=()=>{scale=Math.max(0.15,scale/1.2);applyTx();};
document.getElementById("z-fit").onclick=fit;
document.getElementById("btn-labels").onclick=()=>{labels=!labels;syncLabels();};
document.getElementById("btn-theme").onclick=()=>{dark=!dark;document.documentElement.classList.toggle("dark",dark);renderSvg();if(activeFlow)renderFlow();};
qEl.addEventListener("input",()=>{const v=qEl.value.trim().toLowerCase();if(!v){clearHi();return;}const ns=new Set(Object.values(D.nodes).filter(n=>[n.id,n.title,n.subtitle,...(n.tags||[])].join(" ").toLowerCase().includes(v)).map(n=>n.id));applyHi(ns,new Set());});
window.addEventListener("keydown",e=>{if(e.key==="/"&&document.activeElement!==qEl){e.preventDefault();qEl.focus();}else if(e.key==="Escape"){exitFlow();closeIns();qEl.value="";clearHi();}else if(activeFlow&&e.key==="ArrowRight"&&flowStep<activeFlow.steps.length-1){flowStep++;renderFlow();}else if(activeFlow&&e.key==="ArrowLeft"&&flowStep>0){flowStep--;renderFlow();}});
renderSvg();fit();window.addEventListener("resize",fit);
})();
</script>
</body>
</html>`;
}

export function downloadInteractiveHtml(
  view: DiagramView,
  geometry: Geometry,
  options: { name: string; theme: "light" | "dark"; showEdgeLabels: boolean },
) {
  const html = buildInteractiveHtml(view, geometry, options);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${options.name}-${new Date().toISOString().slice(0, 10)}.html`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
