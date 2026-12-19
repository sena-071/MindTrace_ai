'use client';

import '@xyflow/react/dist/style.css';
import { MarkerType, ReactFlow, ReactFlowProvider, type Edge as FlowEdge } from '@xyflow/react';
import { useMemo } from 'react';
import { layoutConcepts, type Direction } from '@/lib/client/graph-layout';
import type { Concept, Edge } from '@/lib/client/types';
import { useT } from '@/lib/client/i18n';
import {
  canvasHeight,
  edgeTypes,
  fitPadding,
  mirrorPositions,
  nodeTypes,
  useContainerWidth,
  type ConceptNodeType,
} from './LearningMap';

// The algebra demo's real concept graph, shown with example states to explain how a map
// reads. It is static: no learner data, and the caption says so.
const CONCEPTS: Concept[] = [
  { id: 'arithmetic', label: 'Arithmetic', description: '', status: 'mastered' },
  { id: 'distribution', label: 'Distribution', description: '', status: 'suspected_gap' },
  { id: 'inverse', label: 'Inverse operations', description: '', status: 'mastered' },
  { id: 'solving', label: 'Solving equations', description: '', status: 'learning' },
];
const EDGES: Edge[] = [
  { from: 'arithmetic', to: 'distribution' },
  { from: 'arithmetic', to: 'inverse' },
  { from: 'distribution', to: 'solving' },
  { from: 'inverse', to: 'solving' },
];

const EDGE_ON_DARK = { base: '#5CCB9F', gap: '#F4B740' };

export function PreviewMap() {
  const t = useT();
  const rtl = t.dir === 'rtl';
  const [wrapRef, width] = useContainerWidth<HTMLDivElement>();
  const direction: Direction = width > 0 && width < 520 ? 'TB' : 'LR';
  const positions = useMemo(
    () => mirrorPositions(layoutConcepts(CONCEPTS, EDGES, direction), rtl),
    [direction, rtl],
  );
  const nodes = useMemo<ConceptNodeType[]>(
    () =>
      positions.map((p) => ({
        id: p.id,
        type: 'concept',
        position: { x: p.x, y: p.y },
        data: {
          concept: (() => {
            const c = CONCEPTS.find((x) => x.id === p.id)!;
            return { ...c, label: t.landing.previewConcepts[c.id] ?? c.label };
          })(),
          focused: p.id === 'distribution',
          isTarget: p.id === 'solving',
          direction,
          rtl,
        },
        draggable: false,
        selectable: false,
        focusable: false,
      })),
    [positions, direction, rtl, t],
  );
  const edges = useMemo<FlowEdge[]>(
    () =>
      EDGES.map((e) => {
        const gap = e.from === 'distribution';
        const color = gap ? EDGE_ON_DARK.gap : e.to === 'distribution' ? '#B4AEFA' : EDGE_ON_DARK.base;
        return {
          id: `${e.from}->${e.to}`,
          source: e.from,
          target: e.to,
          type: 'beam',
          selectable: false,
          focusable: false,
          data: { pulse: gap ? 'back' : e.to === 'distribution' ? 'forward' : undefined, color },
          style: { stroke: color, strokeWidth: gap || e.to === 'distribution' ? 2.4 : 1.8 },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
        };
      }),
    [],
  );

  return (
    <figure className="preview">
      <div
        className="preview__canvas"
        aria-hidden="true"
        inert
        ref={wrapRef}
        style={{ height: direction === 'TB' ? canvasHeight(positions, 'TB') : 260 }}
      >
        {width > 0 ? (
        <ReactFlowProvider>
          <ReactFlow
            key={`${direction}-${t.locale}`}
            defaultNodes={nodes}
            defaultEdges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            fitViewOptions={{ padding: direction === 'TB' ? fitPadding('TB') : 0.08, maxZoom: 1 }}
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            panOnDrag={false}
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}
            panOnScroll={false}
            preventScrolling={false}
          />
        </ReactFlowProvider>
        ) : null}
      </div>
      <figcaption className="preview__caption">
        <span className="preview__tag">{t.landing.previewTag}</span>
        {t.landing.previewCaption}
      </figcaption>
    </figure>
  );
}
