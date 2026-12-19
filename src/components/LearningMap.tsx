'use client';

import '@xyflow/react/dist/style.css';
import {
  BaseEdge,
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
import { Check, Crosshair, Target, X } from 'lucide-react';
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
  const { concept, focused, isTarget, direction, rtl } = data;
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
      }${selected ? ' is-selected' : ''}`}
    >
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
        {isTarget ? (
          <span className="cnode__goal">
            <Target size={12} aria-hidden="true" />
            {t.map.goal}
          </span>
        ) : null}
      </span>
      <span className="cnode__label" dir="auto">
        {concept.label}
      </span>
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

type BeamData = { pulse?: 'forward' | 'back'; color?: string };

/**
 * An edge with a light travelling along it. Into the concept being checked it runs forwards;
 * out of a suspected gap it runs backwards, from the wrong answer to the missing prerequisite.
 */
const BeamEdge = memo(function BeamEdge(props: EdgeProps<FlowEdge<BeamData>>) {
  const [path] = getBezierPath(props);
  const pulse = props.data?.pulse;
  return (
    <>
      <BaseEdge id={props.id} path={path} markerEnd={props.markerEnd} style={props.style} />
      {pulse ? (
        <g className="cedge__beam" aria-hidden="true">
          <circle r="7" fill={props.data?.color} opacity="0.22">
            <animateMotion
              dur="2.2s"
              repeatCount="indefinite"
              path={path}
              {...(pulse === 'back' ? { keyPoints: '1;0', keyTimes: '0;1', calcMode: 'linear' } : {})}
            />
          </circle>
          <circle r="3.2" fill={props.data?.color}>
            <animateMotion
              dur="2.2s"
              repeatCount="indefinite"
              path={path}
              {...(pulse === 'back' ? { keyPoints: '1;0', keyTimes: '0;1', calcMode: 'linear' } : {})}
            />
          </circle>
        </g>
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

  const nodes = useMemo<ConceptNodeType[]>(() => {
    const byId = new Map(lesson.concepts.map((c) => [c.id, c]));
    return positions.map((p) => {
      const concept = byId.get(p.id)!;
      const focused = p.id === focusId;
      return {
        id: p.id,
        type: 'concept',
        position: { x: p.x, y: p.y },
        data: { concept, focused, isTarget: p.id === lesson.targetConceptId, direction, rtl },
        selected: p.id === selectedId,
        draggable: false,
        connectable: false,
        ariaLabel: t.map.nodeAria(concept.label, t.status[concept.status], focused, p.id === lesson.targetConceptId),
      };
    });
  }, [positions, lesson.concepts, lesson.targetConceptId, focusId, selectedId, direction, rtl, t]);

  const edges = useMemo<FlowEdge[]>(() => {
    const status = new Map(lesson.concepts.map((c) => [c.id, c.status]));
    return lesson.edges
      .filter((e) => status.has(e.from) && status.has(e.to))
      .map((e) => {
        const touchesFocus = e.from === focusId || e.to === focusId;
        const fromGap = status.get(e.from) === 'suspected_gap';
        const fromMastered = status.get(e.from) === 'mastered';
        const color = fromGap
          ? EDGE_COLOR.gap
          : touchesFocus
            ? EDGE_COLOR.focus
            : fromMastered
              ? EDGE_COLOR.mastered
              : EDGE_COLOR.base;
        return {
          id: `${e.from}->${e.to}`,
          source: e.from,
          target: e.to,
          type: 'beam',
          selectable: false,
          focusable: false,
          // A travelling light shows where the evidence is flowing right now.
          data: { pulse: fromGap ? 'back' : touchesFocus ? 'forward' : undefined, color } satisfies BeamData,
          className: fromGap ? 'cedge cedge--gap' : touchesFocus ? 'cedge cedge--focus' : 'cedge',
          style: { stroke: color, strokeWidth: fromGap || touchesFocus ? 2.4 : 1.8 },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
        };
      });
  }, [lesson.edges, lesson.concepts, focusId]);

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
    <div className="map">
      <div className="map__canvas" ref={wrapRef} style={{ height }}>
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
              />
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
