import type { Concept, Edge } from './types';

export type Direction = 'LR' | 'TB';

export type PositionedConcept = {
  id: string;
  layer: number;
  x: number;
  y: number;
};

export const NODE_WIDTH = 180;
export const NODE_WIDTH_COMPACT = 156;
export const NODE_HEIGHT = 76;

/**
 * Layered (Sugiyama-style) layout for a small prerequisite DAG.
 * Layer = longest path from any root, so every prerequisite sits before
 * everything that depends on it. Within a layer, nodes are ordered by the
 * average position of their prerequisites to reduce edge crossings.
 * Cycles (which a well-formed lesson should not contain) are tolerated by
 * capping the relaxation passes.
 */
export function layoutConcepts(
  concepts: Concept[],
  edges: Edge[],
  direction: Direction,
  nodeWidth: number = direction === 'TB' ? NODE_WIDTH_COMPACT : NODE_WIDTH,
): PositionedConcept[] {
  const ids = concepts.map((c) => c.id);
  const known = new Set(ids);
  const valid = edges.filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);

  const layer = new Map<string, number>(ids.map((id) => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    let changed = false;
    for (const e of valid) {
      const next = (layer.get(e.from) ?? 0) + 1;
      if (next > (layer.get(e.to) ?? 0) && next < ids.length) {
        layer.set(e.to, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const layers: string[][] = [];
  for (const id of ids) {
    const l = layer.get(id) ?? 0;
    (layers[l] ??= []).push(id);
  }
  const compact = layers.filter((l) => l && l.length);

  // Barycentric ordering against the previous layer (one downward sweep is
  // plenty for 3–7 nodes).
  const order = new Map<string, number>();
  compact.forEach((nodes, li) => {
    if (li > 0) {
      const bary = (id: string) => {
        const parents = valid.filter((e) => e.to === id).map((e) => order.get(e.from));
        const known = parents.filter((p): p is number => p !== undefined);
        return known.length ? known.reduce((a, b) => a + b, 0) / known.length : Infinity;
      };
      nodes.sort((a, b) => {
        const d = bary(a) - bary(b);
        return Number.isFinite(d) ? d : ids.indexOf(a) - ids.indexOf(b);
      });
    }
    nodes.forEach((id, i) => order.set(id, i));
  });

  const mainGap = direction === 'LR' ? 64 : 52; // between layers
  const crossGap = direction === 'LR' ? 30 : 18; // between siblings
  const mainSize = direction === 'LR' ? nodeWidth : NODE_HEIGHT;
  const crossSize = direction === 'LR' ? NODE_HEIGHT : nodeWidth;
  const widest = Math.max(...compact.map((l) => l.length));
  const fullCross = widest * crossSize + (widest - 1) * crossGap;

  const out: PositionedConcept[] = [];
  compact.forEach((nodes, li) => {
    const span = nodes.length * crossSize + (nodes.length - 1) * crossGap;
    const start = (fullCross - span) / 2;
    nodes.forEach((id, i) => {
      const main = li * (mainSize + mainGap);
      const cross = start + i * (crossSize + crossGap);
      out.push({
        id,
        layer: li,
        x: direction === 'LR' ? main : cross,
        y: direction === 'LR' ? cross : main,
      });
    });
  });
  return out;
}

export type ChosenLayout = {
  direction: Direction;
  positions: PositionedConcept[];
  zoom: number;
  height: number;
};

function extent(positions: PositionedConcept[], nodeWidth: number) {
  return {
    w: Math.max(0, ...positions.map((p) => p.x)) + nodeWidth,
    h: Math.max(0, ...positions.map((p) => p.y)) + NODE_HEIGHT,
  };
}

/**
 * Picks the orientation that keeps labels largest for this container width:
 * left-to-right for shallow maps on wide panels, top-to-bottom for deep maps or
 * narrow screens. Returns the canvas height that fits the graph at that zoom.
 */
export function chooseLayout(concepts: Concept[], edges: Edge[], width: number): ChosenLayout {
  const avail = Math.max(240, width - 32);
  const lr = layoutConcepts(concepts, edges, 'LR');
  const tb = layoutConcepts(concepts, edges, 'TB');
  const lrSize = extent(lr, NODE_WIDTH);
  const tbSize = extent(tb, NODE_WIDTH_COMPACT);
  const zLR = Math.min(1.1, avail / lrSize.w, 440 / lrSize.h);
  const zTB = Math.min(1.1, avail / tbSize.w, 600 / tbSize.h);
  const useTB = zTB > zLR + 0.08;
  const zoom = useTB ? zTB : zLR;
  const size = useTB ? tbSize : lrSize;
  return {
    direction: useTB ? 'TB' : 'LR',
    positions: useTB ? tb : lr,
    zoom,
    // Room above for the "Checking now" flag and below for the zoom controls.
    height: Math.round(Math.min(680, Math.max(260, size.h * zoom + 120))),
  };
}

export function prerequisitesOf(id: string, edges: Edge[]): string[] {
  return edges.filter((e) => e.to === id).map((e) => e.from);
}

export function dependentsOf(id: string, edges: Edge[]): string[] {
  return edges.filter((e) => e.from === id).map((e) => e.to);
}
