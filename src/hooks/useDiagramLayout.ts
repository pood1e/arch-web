import { useEffect, useState } from "react";
import type { Geometry } from "@/layout/geometry";
import { layoutHints } from "@/layout/hints";
import { layoutDiagram } from "@/layout/layout";
import type { LayoutDirection } from "@/model/diagram";
import type { DiagramView } from "@/model/views";

type LayoutState = { geometry: Geometry | null; error: string };

const pending = new WeakMap<DiagramView, Map<LayoutDirection, Promise<Geometry>>>();
const settled = new WeakMap<DiagramView, Map<LayoutDirection, Geometry>>();

function getCached(view: DiagramView, direction: LayoutDirection): Geometry | null {
  return settled.get(view)?.get(direction) ?? null;
}

/** 每个视图按布局方向只计算一次，切换回来直接复用缓存。 */
function layoutOnce(view: DiagramView, direction: LayoutDirection): Promise<Geometry> {
  let map = pending.get(view);
  if (!map) {
    map = new Map();
    pending.set(view, map);
  }
  let promise = map.get(direction);
  if (!promise) {
    promise = layoutDiagram(view, layoutHints(view), direction).then((geometry) => {
      const done = settled.get(view) ?? new Map();
      done.set(direction, geometry);
      settled.set(view, done);
      return geometry;
    });
    promise.catch(() => map?.delete(direction));
    map.set(direction, promise);
  }
  return promise;
}

export function useDiagramLayout(view: DiagramView, direction: LayoutDirection): LayoutState {
  const [state, setState] = useState<LayoutState>(() => ({
    geometry: getCached(view, direction),
    error: "",
  }));

  useEffect(() => {
    const cached = getCached(view, direction);
    if (cached) {
      setState({ geometry: cached, error: "" });
      return;
    }
    let active = true;
    setState({ geometry: null, error: "" });
    layoutOnce(view, direction).then(
      (geometry) => active && setState({ geometry, error: "" }),
      (error: unknown) =>
        active &&
        setState({ geometry: null, error: error instanceof Error ? error.message : "布局失败" }),
    );
    return () => {
      active = false;
    };
  }, [view, direction]);

  return state;
}
