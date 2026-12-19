'use client';

import '@xyflow/react/dist/style.css';
import { MarkerType, ReactFlow, ReactFlowProvider, type Edge as FlowEdge } from '@xyflow/react';
import { RotateCcw } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { layoutConcepts, type Direction } from '@/lib/client/graph-layout';
import type { Concept, ConceptStatus, Edge } from '@/lib/client/types';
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

// The algebra demo's real concept graph, told as one illustrative trace. It is a sample, not
// learner data, and the caption says so.
const IDS = ['arithmetic', 'distribution', 'inverse', 'solving'] as const;
const EDGES: Edge[] = [
  { from: 'arithmetic', to: 'distribution' },
  { from: 'arithmetic', to: 'inverse' },
  { from: 'distribution', to: 'solving' },
  { from: 'inverse', to: 'solving' },
];

type Step = {
  status: Record<(typeof IDS)[number], ConceptStatus>;
  focus: string;
  trace?: { dir: 'back' | 'forward'; color: string };
  flash?: 'gap' | 'learning';
};
// Missed goal → traced back to distribution → gap confirmed → two retests: mastered → back to the goal.
const STEPS: Step[] = [
  { status: { arithmetic: 'unassessed', distribution: 'unassessed', inverse: 'unassessed', solving: 'learning' }, focus: 'solving' },
  { status: { arithmetic: 'unassessed', distribution: 'unassessed', inverse: 'unassessed', solving: 'learning' }, focus: 'distribution', trace: { dir: 'back', color: '#5FD4F0' } },
  { status: { arithmetic: 'unassessed', distribution: 'suspected_gap', inverse: 'unassessed', solving: 'learning' }, focus: 'distribution', flash: 'gap' },
  { status: { arithmetic: 'unassessed', distribution: 'mastered', inverse: 'unassessed', solving: 'learning' }, focus: 'distribution', trace: { dir: 'forward', color: '#5CCB9F' } },
  { status: { arithmetic: 'unassessed', distribution: 'mastered', inverse: 'unassessed', solving: 'learning' }, focus: 'solving' },
];
const STEP_MS = 1700;

export function PreviewMap() {
  const t = useT();
  const rtl = t.dir === 'rtl';
  const reduce = useReducedMotion();
  const [wrapRef, width] = useContainerWidth<HTMLDivElement>();
  const direction: Direction = width > 0 && width < 520 ? 'TB' : 'LR';
  const [run, setRun] = useState(0);
  const [step, setStep] = useState(0);
  const shown = reduce ? STEPS.length - 1 : step;

  // One pass through the story, then it rests on the last step until replayed.
  useEffect(() => {
    if (reduce) return;
    const timers = STEPS.slice(1).map((_, i) => window.setTimeout(() => setStep(i + 1), 900 + STEP_MS * i));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [run, reduce]);

  const current = STEPS[shown];
  const concepts = useMemo<Concept[]>(
    () => IDS.map((id) => ({ id, label: t.landing.previewConcepts[id] ?? id, description: '', status: current.status[id] })),
    [current, t],
  );
  const positions = useMemo(
    () => mirrorPositions(layoutConcepts(concepts, EDGES, direction), rtl),
    [concepts, direction, rtl],
  );
  const key = run * 10 + shown;
  const nodes = useMemo<ConceptNodeType[]>(
    () =>
      positions.map((p) => ({
        id: p.id,
        type: 'concept',
        position: { x: p.x, y: p.y },
        data: {
          concept: concepts.find((c) => c.id === p.id)!,
          focused: p.id === current.focus,
          isTarget: p.id === 'solving',
          direction,
          rtl,
          dim: current.focus === 'distribution' ? p.id === 'inverse' : false,
          flash: current.flash && p.id === 'distribution' ? { kind: current.flash, key } : undefined,
        },
        draggable: false,
        selectable: false,
        focusable: false,
      })),
    [positions, concepts, current, direction, rtl, key],
  );
  const edges = useMemo<FlowEdge[]>(
    () =>
      EDGES.map((e) => {
        const onPath = e.from === 'distribution' && e.to === 'solving';
        const fromMastered = current.status[e.from as (typeof IDS)[number]] === 'mastered';
        const fromGap = current.status[e.from as (typeof IDS)[number]] === 'suspected_gap';
        const color = fromGap ? '#F4B740' : onPath && current.focus === 'distribution' ? '#B4AEFA' : fromMastered ? '#5CCB9F' : '#7C7FA8';
        return {
          id: `${e.from}->${e.to}`,
          source: e.from,
          target: e.to,
          type: 'beam',
          selectable: false,
          focusable: false,
          data: { trace: onPath && current.trace ? { ...current.trace, delay: 0.15, key } : undefined },
          style: { stroke: color, strokeWidth: onPath ? 2.6 : 1.8, opacity: current.focus === 'distribution' && e.to === 'inverse' ? 0.4 : 1 },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
        };
      }),
    [current, key],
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
              nodes={nodes}
              edges={edges}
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
      <div className="story">
        <ol className="story__steps">
          {t.landing.story.steps.map((label, i) => (
            <li key={label} className={`story__step${i === shown ? ' is-current' : i < shown ? ' is-done' : ''}`} aria-current={i === shown ? 'step' : undefined}>
              <span className="story__dot" aria-hidden="true">
                {i + 1}
              </span>
              <span className="story__label">{label}</span>
            </li>
          ))}
        </ol>
        {!reduce ? (
          <button
            type="button"
            className="story__replay"
            onClick={() => {
              setStep(0);
              setRun((n) => n + 1);
            }}
            disabled={shown < STEPS.length - 1}
          >
            <RotateCcw size={14} aria-hidden="true" />
            {t.landing.story.replay}
          </button>
        ) : null}
      </div>
      <figcaption className="preview__caption">
        <span className="preview__tag">{t.landing.previewTag}</span>
        {t.landing.previewCaption}
      </figcaption>
    </figure>
  );
}
