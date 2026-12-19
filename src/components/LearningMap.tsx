'use client';

import '@xyflow/react/dist/style.css';
import {
  BaseEdge,
  ControlButton,
  Controls,
  getBezierPath,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge as FlowEdge,
  type EdgeProps,
  type Node,
  type NodeChange,
  type NodeProps,
} from '@xyflow/react';
import { Check, Crosshair, Maximize2, Minimize2, Target, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  chooseLayout,
  dependentsOf,
  layoutConcepts,
  prerequisitesOf,
  type Direction,
} from '@/lib/client/graph-layout';
import type { Concept, ConceptStatus, Session } from '@/lib/client/types';
import { useT } from '@/lib/client/i18n';
import { attemptsFor, evidenceDetail } from '@/lib/client/vocabulary';
import { MathText } from './MathText';
import { Burst } from './fx';
import { StatusChip, StatusIcon } from './ui';

type ConceptNodeData = {
  concept: Concept;
  focused: boolean;
  isTarget: boolean;
  direction: Direction;
  /** Right-to-left page: prerequisites sit on the right and arrows run leftwards. */
  rtl?: boolean;
  /** Off the path being investigated right now: shown quietly. */
  dim?: boolean;
  /** A state change that just happened, shown once. */
  flash?: { kind: 'gap' | 'learning'; key: number };
};

/** Mirror a layout horizontally for right-to-left reading. */
export function mirrorPositions<T extends { x: number }>(positions: T[], rtl: boolean): T[] {
  if (!rtl || positions.length === 0) return positions;
  const maxX = Math.max(...positions.map((p) => p.x));
  return positions.map((p) => ({ ...p, x: maxX - p.x }));
}

function handleSides(direction: Direction, rtl?: boolean) {
  if (direction === 'TB') return { target: Position.Top, source: Position.Bottom };
  return rtl ? { target: Position.Right, source: Position.Left } : { target: Position.Left, source: Position.Right };
}
export type ConceptNodeType = Node<ConceptNodeData, 'concept'>;

// Hex values mirror the CSS tokens (SVG markers need literal colors).
// Edges sit on the navy canvas: a quiet slate line by default, lavender into the
// concept being checked, amber out of a suspected gap, emerald out of a mastered one.
export const EDGE_COLOR = {
  base: '#5C6294',
  focus: '#B4AEFA',
  gap: '#F4B740',
  mastered: '#5CCB9F',
};

const ConceptNode = memo(function ConceptNode({ data, selected }: NodeProps<ConceptNodeType>) {
  const { concept, focused, isTarget, direction, rtl, dim, flash } = data;
  const t = useT();
  const reduce = useReducedMotion();
  const sides = handleSides(direction, rtl);
  const status = concept.status;
  // A concept that becomes mastered while you watch gets one small celebration.
  const [prevStatus, setPrevStatus] = useState(status);
  const [celebrate, setCelebrate] = useState(0);
  if (prevStatus !== status) {
    setPrevStatus(status);
    if (status === 'mastered') setCelebrate((n) => n + 1);
  }
  return (
    <div
      className={`cnode cnode--${status}${direction === 'TB' ? ' cnode--compact' : ''}${
        focused ? ' is-focused' : ''
      }${selected ? ' is-selected' : ''}${dim ? ' is-dim' : ''}${isTarget ? ' is-goal' : ''}`}
    >
      {flash && !reduce ? (
        <motion.span
          key={flash.key}
          className={`cnode__flash cnode__flash--${flash.kind}`}
          aria-hidden="true"
          initial={{ opacity: 0.9, scale: 1 }}
          animate={{ opacity: 0, scale: 1.14 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      ) : null}
      <Handle
        type="target"
        position={sides.target}
        isConnectable={false}
        className="cnode__handle"
      />
      {focused ? (
        <motion.span
          key={concept.id}
          className="cnode__ring"
          aria-hidden="true"
          initial={reduce ? false : { opacity: 0, scale: 1.12 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      ) : null}
      {focused ? (
        <span className="cnode__flag">
          <Crosshair size={12} aria-hidden="true" />
          {t.map.checkingNow}
        </span>
      ) : null}
      {celebrate > 0 ? (
        <span key={celebrate} className="cnode__celebrate" aria-hidden="true">
          <motion.span
            className="cnode__halo"
            initial={{ opacity: 0.7, scale: 1 }}
            animate={{ opacity: 0, scale: 1.25 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
          <Burst />
        </span>
      ) : null}
      <span className="cnode__status">
        <motion.span
          key={status}
          className="cnode__icon"
          initial={reduce ? false : { scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <StatusIcon status={status} size={14} />
        </motion.span>
        {t.status[status]}
      </span>
      <span className="cnode__label" dir="auto">
        {concept.label}
      </span>
      {isTarget ? (
        <span className="cnode__goalmark" title={t.map.goal}>
          <Target size={13} aria-hidden="true" />
          <span className="sr-only">{t.map.goal}</span>
        </span>
      ) : null}
      <Handle
        type="source"
        position={sides.source}
        isConnectable={false}
        className="cnode__handle"
      />
    </div>
  );
});

export const nodeTypes = { concept: ConceptNode };

type BeamData = { trace?: { dir: 'back' | 'forward'; color: string; delay: number; key: number } };

/**
 * A prerequisite edge. When the evidence moves along it (a missed goal traced back to a
 * prerequisite, or a mastered concept passing forward to what depends on it), a light runs
 * along the edge once, in the direction of that step. Nothing loops.
 */
const BeamEdge = memo(function BeamEdge(props: EdgeProps<FlowEdge<BeamData>>) {
  const [path] = getBezierPath(props);
  const trace = props.data?.trace;
  const d =
    trace?.dir === 'back'
      ? getBezierPath({
          sourceX: props.targetX,
          sourceY: props.targetY,
          sourcePosition: props.targetPosition,
          targetX: props.sourceX,
          targetY: props.sourceY,
          targetPosition: props.sourcePosition,
        })[0]
      : path;
  return (
    <>
      <BaseEdge id={props.id} path={path} markerEnd={props.markerEnd} style={props.style} />
      {trace ? (
        <motion.path
          key={trace.key}
          d={d}
          fill="none"
          stroke={trace.color}
          strokeWidth={5}
          strokeLinecap="round"
          className="cedge__trace"
          style={{ filter: `drop-shadow(0 0 6px ${trace.color})` }}
          initial={{ pathLength: 0, opacity: 1 }}
          animate={{ pathLength: 1, opacity: 0 }}
          transition={{
            pathLength: { duration: 0.6, delay: trace.delay, ease: [0.22, 1, 0.36, 1] },
            opacity: { duration: 0.4, delay: trace.delay + 0.7 },
          }}
        />
      ) : null}
    </>
  );
});

export const edgeTypes = { beam: BeamEdge };

export function fitPadding(direction: Direction) {
  return direction === 'TB' ? 0.05 : 0.06;
}

export function AutoFit({ signature, direction }: { signature: string; direction: Direction }) {
  const { fitView } = useReactFlow();
  const reduce = useReducedMotion();
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void fitView({ padding: fitPadding(direction), duration: reduce ? 0 : 280, maxZoom: 1.15 });
    });
    return () => cancelAnimationFrame(raf);
  }, [signature, direction, fitView, reduce]);
  return null;
}

/** Canvas height that fits the laid-out graph without shrinking labels. */
export function canvasHeight(positions: { y: number }[], direction: Direction) {
  if (direction === 'LR') return 400;
  const contentH = Math.max(...positions.map((p) => p.y), 0) + 76;
  return Math.min(620, Math.max(300, Math.round(contentH * 0.92 + 48)));
}

export function useContainerWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      setWidth((prev) => (Math.abs(prev - w) > 24 ? w : prev));
    });
    ro.observe(el);
    setWidth(Math.round(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Every concept reachable from id along edges (forward) or against them (back). */
function reach(id: string, edges: { from: string; to: string }[], forward: boolean): Set<string> {
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const e of edges) {
      const [a, b] = forward ? [e.from, e.to] : [e.to, e.from];
      if (a === cur && !out.has(b)) {
        out.add(b);
        stack.push(b);
      }
    }
  }
  return out;
}

/** Concepts on some path from an earlier concept to a later one, with steps from the start. */
function pathBetween(from: string, to: string, edges: { from: string; to: string }[]) {
  const down = reach(from, edges, true);
  const up = reach(to, edges, false);
  const nodes = new Set([from, to, ...[...down].filter((x) => up.has(x))]);
  const onPath = edges.filter((e) => nodes.has(e.from) && nodes.has(e.to));
  // Steps from `from`, for lighting edges one after another.
  const depth = new Map<string, number>([[from, 0]]);
  for (let i = 0; i < nodes.size; i++) {
    for (const e of onPath) {
      const d = depth.get(e.from);
      if (d !== undefined && (depth.get(e.to) ?? Infinity) > d + 1) depth.set(e.to, d + 1);
    }
  }
  return { nodes, edges: onPath, depth };
}

type TraceState = {
  key: number;
  edges: Record<string, { dir: 'back' | 'forward'; color: string; delay: number }>;
  nodes: Record<string, 'gap' | 'learning'>;
};
type Snapshot = { answered: number; focus: string | null; statuses: Record<string, ConceptStatus> };

const TRACE = { back: '#5FD4F0', forward: '#5CCB9F' };

/**
 * What the last real step changed, as one short animation: a missed goal traced back to the
 * prerequisite now being checked, a concept turning into a suspected gap or learning, or a
 * mastered concept passing forward toward the goal. Unrelated concepts are left alone.
 */
function traceFor(prev: Snapshot, next: Snapshot, lesson: Session['lesson'], key: number): TraceState | null {
  const edges: TraceState['edges'] = {};
  const nodes: TraceState['nodes'] = {};
  const goal = lesson.targetConceptId;
  // Focus moved to a prerequisite of the concept just checked: trace backwards.
  if (prev.focus && next.focus && prev.focus !== next.focus) {
    if (reach(next.focus, lesson.edges, true).has(prev.focus)) {
      const p = pathBetween(next.focus, prev.focus, lesson.edges);
      const longest = Math.max(...p.depth.values());
      for (const e of p.edges) {
        edges[`${e.from}->${e.to}`] = { dir: 'back', color: TRACE.back, delay: 0.28 * (longest - (p.depth.get(e.to) ?? 0)) };
      }
    }
  }
  if (next.answered > prev.answered) {
    for (const [id, st] of Object.entries(next.statuses)) {
      const was = prev.statuses[id];
      if (st === was) continue;
      if (st === 'suspected_gap') nodes[id] = 'gap';
      else if (st === 'learning') nodes[id] = 'learning';
      else if (st === 'mastered' && goal && id !== goal) {
        const p = pathBetween(id, goal, lesson.edges);
        for (const e of p.edges) {
          edges[`${e.from}->${e.to}`] = { dir: 'forward', color: TRACE.forward, delay: 0.3 + 0.28 * (p.depth.get(e.from) ?? 0) };
        }
      }
    }
  }
  return Object.keys(edges).length || Object.keys(nodes).length ? { key, edges, nodes } : null;
}

export function LearningMap({
  session,
  focusId,
  selectedId,
  onSelect,
  caption,
}: {
  session: Session;
  focusId: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  caption?: string;
}) {
  const { lesson } = session;
  const t = useT();
  const rtl = t.dir === 'rtl';
  const [wrapRef, width] = useContainerWidth<HTMLDivElement>();
  const layout = useMemo(
    () => chooseLayout(lesson.concepts, lesson.edges, width || 720),
    [lesson.concepts, lesson.edges, width],
  );
  const { direction } = layout;
  const positions = useMemo(() => mirrorPositions(layout.positions, rtl), [layout.positions, rtl]);
  const reduce = useReducedMotion();

  // Concepts that matter for the current question: the concept being checked, what it
  // depends on, and the path from it to the goal. Everything else is shown quietly.
  const relevant = useMemo(() => {
    const goal = lesson.targetConceptId;
    if (!focusId || !goal || focusId === goal) return null;
    const up = reach(focusId, lesson.edges, false);
    const path = pathBetween(focusId, goal, lesson.edges).nodes;
    return new Set([focusId, ...up, ...path]);
  }, [focusId, lesson.edges, lesson.targetConceptId]);

  // Animate only real transitions, compared with what this map showed last.
  const snapshot: Snapshot = {
    answered: session.attempts.length,
    focus: focusId,
    statuses: Object.fromEntries(lesson.concepts.map((c) => [c.id, c.status])),
  };
  const [prevSnap, setPrevSnap] = useState<Snapshot>(snapshot);
  const [trace, setTrace] = useState<TraceState | null>(null);
  if (prevSnap.answered !== snapshot.answered || prevSnap.focus !== snapshot.focus) {
    setPrevSnap(snapshot);
    const next = reduce || snapshot.answered < prevSnap.answered ? null : traceFor(prevSnap, snapshot, lesson, (trace?.key ?? 0) + 1);
    if (next || snapshot.answered < prevSnap.answered) setTrace(next);
  }

  const shellRef = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === shellRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const canFull = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shellRef.current?.requestFullscreen?.();
  };

  const nodes = useMemo<ConceptNodeType[]>(() => {
    const byId = new Map(lesson.concepts.map((c) => [c.id, c]));
    return positions.map((p) => {
      const concept = byId.get(p.id)!;
      const focused = p.id === focusId;
      return {
        id: p.id,
        type: 'concept',
        position: { x: p.x, y: p.y },
        data: {
          concept,
          focused,
          isTarget: p.id === lesson.targetConceptId,
          direction,
          rtl,
          dim: relevant ? !relevant.has(p.id) : false,
          flash: trace?.nodes[p.id] ? { kind: trace.nodes[p.id], key: trace.key } : undefined,
        },
        selected: p.id === selectedId,
        draggable: false,
        connectable: false,
        ariaLabel: t.map.nodeAria(concept.label, t.status[concept.status], focused, p.id === lesson.targetConceptId),
      };
    });
  }, [positions, lesson.concepts, lesson.targetConceptId, focusId, selectedId, direction, rtl, t, relevant, trace]);

  const edges = useMemo<FlowEdge[]>(() => {
    const status = new Map(lesson.concepts.map((c) => [c.id, c.status]));
    return lesson.edges
      .filter((e) => status.has(e.from) && status.has(e.to))
      .map((e) => {
        const touchesFocus = e.from === focusId || e.to === focusId;
        const fromGap = status.get(e.from) === 'suspected_gap';
        const fromMastered = status.get(e.from) === 'mastered';
        const quiet = relevant ? !(relevant.has(e.from) && relevant.has(e.to)) : false;
        const color = quiet
          ? EDGE_COLOR.base
          : fromGap
            ? EDGE_COLOR.gap
            : touchesFocus
              ? EDGE_COLOR.focus
              : fromMastered
                ? EDGE_COLOR.mastered
                : EDGE_COLOR.base;
        const id = `${e.from}->${e.to}`;
        const lit = trace?.edges[id];
        return {
          id,
          source: e.from,
          target: e.to,
          type: 'beam',
          selectable: false,
          focusable: false,
          data: { trace: lit ? { ...lit, key: trace!.key } : undefined } satisfies BeamData,
          className: `cedge${fromGap && !quiet ? ' cedge--gap' : touchesFocus ? ' cedge--focus' : ''}${quiet ? ' is-dim' : ''}`,
          style: { stroke: color, strokeWidth: !quiet && (fromGap || touchesFocus) ? 2.6 : 1.8, opacity: quiet ? 0.4 : 1 },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
        };
      });
  }, [lesson.edges, lesson.concepts, focusId, relevant, trace]);

  // React Flow measures nodes and reports sizes through onNodesChange. Keep those
  // measurements; everything else about a node is derived from server state.
  const [measured, setMeasured] = useState<Record<string, { width: number; height: number }>>({});
  const flowNodes = useMemo(
    () => nodes.map((n) => (measured[n.id] ? { ...n, measured: measured[n.id] } : n)),
    [nodes, measured],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<ConceptNodeType>[]) => {
      const sizes: Record<string, { width: number; height: number }> = {};
      for (const ch of changes) {
        if (ch.type === 'dimensions' && ch.dimensions) sizes[ch.id] = ch.dimensions;
        if (ch.type === 'select' && ch.selected) onSelect(ch.id);
      }
      if (Object.keys(sizes).length) setMeasured((prev) => ({ ...prev, ...sizes }));
    },
    [onSelect],
  );

  const height = layout.height;
  const signature = `${direction}:${positions.length}:${width}:${rtl ? 'rtl' : 'ltr'}`;

  return (
    <div className={`map${full ? ' is-full' : ''}`} ref={shellRef}>
      <div className="map__canvas" ref={wrapRef} style={{ height: full ? undefined : height }}>
        {width > 0 ? (
          <ReactFlowProvider>
            <ReactFlow<ConceptNodeType, FlowEdge>
              nodes={flowNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              fitView
              fitViewOptions={{ padding: fitPadding(direction), maxZoom: 1.15 }}
              minZoom={0.35}
              maxZoom={1.8}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable
              zoomOnScroll={false}
              panOnScroll={false}
              zoomOnPinch
              panOnDrag
              preventScrolling={false}
              zoomOnDoubleClick={false}
              aria-label={t.map.aria}
              ariaLabelConfig={{
                'controls.zoomIn.ariaLabel': t.map.zoomIn,
                'controls.zoomOut.ariaLabel': t.map.zoomOut,
                'controls.fitView.ariaLabel': t.map.fit,
              }}
            >
              <Controls
                showInteractive={false}
                position={rtl ? 'bottom-right' : 'bottom-left'}
                orientation="horizontal"
              >
                {canFull ? (
                  <ControlButton onClick={toggleFull} aria-label={full ? t.map.exitFullscreen : t.map.fullscreen} title={full ? t.map.exitFullscreen : t.map.fullscreen}>
                    {full ? <Minimize2 size={14} aria-hidden="true" /> : <Maximize2 size={14} aria-hidden="true" />}
                  </ControlButton>
                ) : null}
              </Controls>
              <AutoFit signature={signature} direction={direction} />
            </ReactFlow>
          </ReactFlowProvider>
        ) : null}
      </div>
      <MapLegend caption={caption} />
    </div>
  );
}

export function MapLegend({ caption }: { caption?: string }) {
  const t = useT();
  const states: ConceptStatus[] = ['unassessed', 'learning', 'suspected_gap', 'mastered'];
  return (
    <div className="legend">
      <ul className="legend__states" aria-label={t.map.key}>
        {states.map((s) => (
          <li key={s} className={`legend__item legend__item--${s}`}>
            <StatusIcon status={s} size={15} />
            {t.status[s]}
          </li>
        ))}
      </ul>
      <p className="legend__direction">
        <svg width="30" height="10" viewBox="0 0 30 10" aria-hidden="true">
          <path d="M1 5h24" stroke="currentColor" strokeWidth="1.6" />
          <path d="M23 1.5 29 5l-6 3.5z" fill="currentColor" />
        </svg>
        {caption ?? t.map.direction}
      </p>
    </div>
  );
}

/** Selected concept: real description, relationships and the evidence collected for it. */
export function ConceptDetails({
  session,
  conceptId,
  focusId,
  onSelect,
}: {
  session: Session;
  conceptId: string | null;
  focusId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const concept = session.lesson.concepts.find((c) => c.id === conceptId);
  if (!concept) {
    return (
      <div className="details details--empty">
        <p>{t.map.detailsEmpty}</p>
      </div>
    );
  }
  const label = (id: string) => session.lesson.concepts.find((c) => c.id === id)?.label ?? id;
  const prereqs = prerequisitesOf(concept.id, session.lesson.edges);
  const dependents = dependentsOf(concept.id, session.lesson.edges);
  const evidence = attemptsFor(session.attempts, concept.id);

  return (
    <section className="details" aria-labelledby="details-title" aria-live="polite">
      <div className="details__head">
        <h3 id="details-title" className="details__title" dir="auto">
          {concept.label}
        </h3>
        <StatusChip status={concept.status} size="sm" />
      </div>
      <p className="details__desc" dir="auto">
        <MathText text={concept.description} />
      </p>
      <p className="details__hint">
        {t.statusHint[concept.status]}
        {concept.id === focusId ? ` ${t.map.detailsChecking}` : ''}
      </p>
      {(prereqs.length > 0 || dependents.length > 0) && (
        <dl className="details__rel">
          {prereqs.length > 0 && (
            <div>
              <dt>{t.map.buildsOn}</dt>
              <dd>
                {prereqs.map((id) => (
                  <button key={id} type="button" className="linkchip" dir="auto" onClick={() => onSelect(id)}>
                    {label(id)}
                  </button>
                ))}
              </dd>
            </div>
          )}
          {dependents.length > 0 && (
            <div>
              <dt>{t.map.neededFor}</dt>
              <dd>
                {dependents.map((id) => (
                  <button key={id} type="button" className="linkchip" dir="auto" onClick={() => onSelect(id)}>
                    {label(id)}
                  </button>
                ))}
              </dd>
            </div>
          )}
        </dl>
      )}
      <div className="details__evidence">
        <h4>{t.map.evidence}</h4>
        {evidence.length === 0 ? (
          <p className="muted">{t.map.noAnswers}</p>
        ) : (
          <ul>
            {evidence.map((a, i) => (
              <li key={`${a.questionId}-${i}`} className={a.isCorrect ? 'ev ev--ok' : 'ev ev--miss'}>
                <span className="ev__mark">
                  {a.isCorrect ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                  {a.isCorrect ? t.common.correct : t.common.notCorrect}
                  <span className="ev__kind">{t.kind[a.kind]}</span>
                </span>
                <span className="ev__text">
                  <MathText text={evidenceDetail(session, a)} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Text alternative to the canvas: every concept, its state and its prerequisites. */
export function ConceptList({
  session,
  focusId,
  selectedId,
  onSelect,
  defaultOpen = false,
}: {
  session: Session;
  focusId: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  defaultOpen?: boolean;
}) {
  const t = useT();
  const { concepts, edges } = session.lesson;
  const ordered = useMemo(() => {
    const pos = layoutConcepts(concepts, edges, 'LR');
    const layer = new Map(pos.map((p) => [p.id, p.layer]));
    return [...concepts].sort((a, b) => (layer.get(a.id) ?? 0) - (layer.get(b.id) ?? 0));
  }, [concepts, edges]);
  const label = (id: string) => concepts.find((c) => c.id === id)?.label ?? id;

  return (
    <details className="clist" open={defaultOpen}>
      <summary>{t.map.list}</summary>
      <ol>
        {ordered.map((c) => {
          const pre = prerequisitesOf(c.id, edges);
          return (
            <li key={c.id}>
              <button
                type="button"
                className={`clist__item${c.id === selectedId ? ' is-selected' : ''}`}
                aria-pressed={c.id === selectedId}
                onClick={() => onSelect(c.id)}
              >
                <span className={`clist__icon clist__icon--${c.status}`}>
                  <StatusIcon status={c.status} size={16} />
                </span>
                <span className="clist__main">
                  <span className="clist__label">
                    <span dir="auto">{c.label}</span>
                    {c.id === focusId ? <span className="clist__tag">{t.map.checkingNow}</span> : null}
                    {c.id === session.lesson.targetConceptId ? <span className="clist__tag">{t.map.goal}</span> : null}
                  </span>
                  <span className="clist__meta">
                    {t.status[c.status]}.{' '}
                    {pre.length ? t.map.listBuildsOn(pre.map(label)) : t.map.listStart}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
