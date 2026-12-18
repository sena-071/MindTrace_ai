'use client';

import '@xyflow/react/dist/style.css';
import { MarkerType, ReactFlow, ReactFlowProvider, type Edge as FlowEdge } from '@xyflow/react';
import { useMemo } from 'react';
import { layoutConcepts, type Direction } from '@/lib/client/graph-layout';
import type { Concept, Edge } from '@/lib/client/types';
import { canvasHeight, fitPadding, nodeTypes, useContainerWidth, type ConceptNodeType } from './LearningMap';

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

const EDGE_ON_DARK = { base: '#8FB5A4', gap: '#F2B544' };

export function PreviewMap() {
  const [wrapRef, width] = useContainerWidth<HTMLDivElement>();
  const direction: Direction = width > 0 && width < 520 ? 'TB' : 'LR';
  const positions = useMemo(() => layoutConcepts(CONCEPTS, EDGES, direction), [direction]);
  const nodes = useMemo<ConceptNodeType[]>(
    () =>
      positions.map((p) => ({
        id: p.id,
        type: 'concept',
        position: { x: p.x, y: p.y },
        data: {
          concept: CONCEPTS.find((c) => c.id === p.id)!,
          focused: p.id === 'distribution',
          isTarget: p.id === 'solving',
          direction,
        },
        draggable: false,
        selectable: false,
        focusable: false,
      })),
    [positions, direction],
  );
  const edges = useMemo<FlowEdge[]>(
    () =>
      EDGES.map((e) => {
        const gap = e.from === 'distribution';
        const color = gap ? EDGE_ON_DARK.gap : EDGE_ON_DARK.base;
        return {
          id: `${e.from}->${e.to}`,
          source: e.from,
          target: e.to,
          selectable: false,
          focusable: false,
          style: { stroke: color, strokeWidth: gap ? 2.2 : 1.6 },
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
            key={direction}
            defaultNodes={nodes}
            defaultEdges={edges}
            nodeTypes={nodeTypes}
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
        <span className="preview__tag">Example map</span>
        The algebra demo’s map with example states: a missed equation traced back to distribution. Your
        own map starts unchecked and changes only with your answers.
      </figcaption>
    </figure>
  );
}
