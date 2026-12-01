import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, GitBranch, Layers, Lock, Search, Sparkles, Star, Waypoints } from 'lucide-react';
import { ALL_CONCEPTS, getConceptById, GRAPH_INDEX } from '../../data/curriculumIndex';
import { STAGES_META, STRAND_ORDER, STRANDS_META } from '../../data/stagesMetadata';
import { useGame } from '../../state/GameContext';
import { ALL_GRADES } from '../../types/curriculum';
import { findConceptualPath, getAncestors, getDescendants } from '../../utils/dependencyGraph';
import { evaluateCurriculumEntry } from '../../utils/curriculumGate';

const COL_W = 154;
const ROW_H = 240;
const PAD_X = 128;
const PAD_Y = 54;

export const KnowledgeGraph2D: React.FC<{ initialTab?: 'matrix' | 'pathfinder' }> = ({
  initialTab = 'matrix',
}) => {
  const {
    progress,
    stageFilter,
    strandFilter,
    selectedConceptId,
    pathStartId,
    pathTargetId,
    isConceptUnlocked,
    setSelectedConceptId,
    setPathStartId,
    setPathTargetId,
    setActiveConceptId,
  } = useGame();

  const [mode, setMode] = useState<'matrix' | 'pathfinder'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBridges, setShowBridges] = useState(true);

  const selectedId = selectedConceptId;
  const setSelectedId = setSelectedConceptId;

  const matchingConcepts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_CONCEPTS.filter((c) => {
      const matchesFilter =
        (stageFilter === 'all' || c.stage === stageFilter) &&
        (strandFilter === 'all' || c.strand === strandFilter);
      const matchesSearch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [searchQuery, stageFilter, strandFilter]);

  const matchingSet = useMemo(
    () => new Set(matchingConcepts.map((c) => c.id)),
    [matchingConcepts]
  );

  // Keep selectedId synchronized with active search/filters so Title & Launch button always agree
  useEffect(() => {
    if (matchingConcepts.length > 0 && !matchingSet.has(selectedId)) {
      setSelectedId(matchingConcepts[0].id);
    }
  }, [matchingConcepts, matchingSet, selectedId, setSelectedId]);

  const nodeCoords = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const cellCounts = new Map<string, number>();

    for (const c of ALL_CONCEPTS) {
      const col = c.gradeNum;
      const row = STRAND_ORDER.indexOf(c.strand);
      const cellKey = `${col}-${row}`;
      const slot = cellCounts.get(cellKey) ?? 0;
      cellCounts.set(cellKey, slot + 1);

      const x = PAD_X + col * COL_W;
      const y = PAD_Y + row * ROW_H + (slot > 0 ? slot * 78 : 0);
      map.set(c.id, { x, y });
    }
    return map;
  }, []);

  const conceptualPath = useMemo(
    () => findConceptualPath(pathStartId, pathTargetId, GRAPH_INDEX),
    [pathStartId, pathTargetId]
  );

  const pathNodeSet = useMemo(() => new Set(conceptualPath.map((s) => s.node.id)), [conceptualPath]);
  const pathEdgeSet = useMemo(() => {
    const s = new Set<string>();
    conceptualPath.forEach((step, idx) => {
      if (idx > 0) {
        const prev = conceptualPath[idx - 1].node.id;
        s.add(`${prev}->${step.node.id}`);
        s.add(`${step.node.id}->${prev}`);
      }
    });
    return s;
  }, [conceptualPath]);

  const lineage = useMemo(() => {
    const ancestors = getAncestors(selectedId, GRAPH_INDEX);
    const descendants = getDescendants(selectedId, GRAPH_INDEX);
    return {
      ancestors,
      descendants,
      ancSet: new Set(ancestors.map((a) => a.node.id)),
      descSet: new Set(descendants.map((d) => d.node.id)),
    };
  }, [selectedId]);

  const selectedConcept = getConceptById(selectedId) ?? ALL_CONCEPTS[0];
  const selectedEntryDecision = useMemo(
    () => evaluateCurriculumEntry(selectedConcept.id, progress),
    [selectedConcept.id, progress]
  );

  const svgWidth = PAD_X + ALL_GRADES.length * COL_W + 60;
  const svgHeight = PAD_Y + STRAND_ORDER.length * ROW_H + 50;

  const PATH_PRESETS = [
    { label: 'Counting (K) → Integrals (G12)', from: 'k-counting', to: 'g12-integrals' },
    { label: 'Arrays (G2) → Quadratics (G9)', from: 'g2-arrays', to: 'g9-quadratics' },
    { label: 'Shapes (K) → 3D Conics (G10)', from: 'k-shapes', to: 'g10-conic-sections' },
    { label: 'Fractions (G3) → Bayes (G12)', from: 'g3-fractions-intro', to: 'g12-probability-bayes' },
  ];

  return (
    <div className="w-full h-full pt-2 pb-3 px-2 sm:px-4 flex flex-col gap-2.5 bg-[#050814] overflow-hidden">
      {/* Top Sub-bar */}
      <div className="glass-panel rounded-2xl px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-pressed={mode === 'matrix'}
            onClick={() => setMode('matrix')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              mode === 'matrix'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            K–12 Dependency Matrix
          </button>
          <button
            type="button"
            aria-pressed={mode === 'pathfinder'}
            onClick={() => setMode('pathfinder')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              mode === 'pathfinder'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Waypoints className="w-3.5 h-3.5" />
            Concept Bridge Pathfinder
          </button>
          <label className="ml-1 hidden sm:flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showBridges}
              onChange={(e) => setShowBridges(e.target.checked)}
              className="accent-cyan-400"
            />
            Show Cross-Strand Bridges
          </label>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Filter concepts"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter concepts..."
              className="bg-slate-900/90 border border-slate-700/70 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 w-full sm:w-48"
            />
          </div>
        </div>
      </div>

      {/* Matching Concepts Quick Strip (ensures filtered & keyboard selection at 390x844 and desktop) */}
      {mode === 'matrix' && (
        <div
          aria-label="Matching Topics"
          className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5 shrink-0"
        >
          <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap shrink-0">
            Matches ({matchingConcepts.length}):
          </span>
          {matchingConcepts.map((c) => {
            const active = selectedId === c.id;
            return (
              <button
                key={`match-${c.id}`}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(c.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 transition ${
                  active
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold'
                    : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-cyan-400/50'
                }`}
              >
                {c.grade === 'K' ? 'K' : `G${c.grade}`} · {c.title}
              </button>
            );
          })}
        </div>
      )}

      {/* Pathfinder Controls Bar */}
      {mode === 'pathfinder' && (
        <div className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 border-amber-400/30">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-amber-300 flex items-center gap-1">
              <Waypoints className="w-4 h-4" /> Trace Logical Chain:
            </span>
            <select
              value={pathStartId}
              onChange={(e) => setPathStartId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100"
            >
              {ALL_CONCEPTS.map((c) => (
                <option key={c.id} value={c.id}>
                  G{c.grade} · {c.title.split(':')[0]}
                </option>
              ))}
            </select>
            <ArrowRight className="w-4 h-4 text-amber-300" />
            <select
              value={pathTargetId}
              onChange={(e) => setPathTargetId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100"
            >
              {ALL_CONCEPTS.map((c) => (
                <option key={c.id} value={c.id}>
                  G{c.grade} · {c.title.split(':')[0]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PATH_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setPathStartId(p.from);
                  setPathTargetId(p.to);
                }}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-500/20 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Split: Scrollable Matrix Canvas + Inspector Sidebar */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
        <div className="flex-1 min-h-[160px] glass-panel rounded-2xl overflow-auto custom-scrollbar relative">
          <div style={{ width: svgWidth, height: svgHeight }} className="relative">
            {/* Grade Header Columns */}
            {ALL_GRADES.map((g, colIdx) => (
              <div
                key={g}
                style={{ left: PAD_X + colIdx * COL_W - 48, top: 10, width: 100 }}
                className="absolute text-center text-[11px] font-bold tracking-wide text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg py-1"
              >
                {g === 'K' ? 'Kindergarten' : `Grade ${g}`}
              </div>
            ))}

            {/* Strand Row Headers */}
            {STRAND_ORDER.map((sId, rowIdx) => {
              const meta = STRANDS_META[sId];
              return (
                <div
                  key={sId}
                  style={{ left: 10, top: PAD_Y + rowIdx * ROW_H - 18, width: 106 }}
                  className="sticky left-2 z-20 glass-card rounded-xl p-2 border-l-4"
                >
                  <div className="text-[11px] font-bold" style={{ color: meta.color }}>
                    {meta.shortName}
                  </div>
                  <div className="text-[9px] text-slate-400 leading-tight mt-0.5 line-clamp-2">
                    {meta.description}
                  </div>
                </div>
              );
            })}

            {/* SVG Dependency Curves */}
            <svg width={svgWidth} height={svgHeight} className="absolute inset-0 pointer-events-none">
              <defs>
                <marker id="arrow-core" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#38bdf8" />
                </marker>
                <marker id="arrow-gold" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                  <path d="M0,0 L7,3.5 L0,7 Z" fill="#fbbf24" />
                </marker>
              </defs>

              {/* Horizontal subtle row guides */}
              {STRAND_ORDER.map((sId, rIdx) => (
                <line
                  key={`row-${sId}`}
                  x1={PAD_X - 20}
                  y1={PAD_Y + rIdx * ROW_H + 14}
                  x2={svgWidth - 30}
                  y2={PAD_Y + rIdx * ROW_H + 14}
                  stroke="rgba(148,163,184,0.08)"
                  strokeDasharray="4 6"
                />
              ))}

              {/* Cross-strand Bridges */}
              {showBridges &&
                ALL_CONCEPTS.map((c) =>
                  c.bridges.map((b) => {
                    const p1 = nodeCoords.get(c.id);
                    const p2 = nodeCoords.get(b.targetId);
                    if (!p1 || !p2) return null;
                    const highlighted =
                      mode === 'pathfinder'
                        ? pathEdgeSet.has(`${c.id}->${b.targetId}`)
                        : c.id === selectedId || b.targetId === selectedId;
                    const cx = (p1.x + p2.x) / 2;
                    const cy = (p1.y + p2.y) / 2 - 42;
                    return (
                      <path
                        key={`br-${c.id}-${b.targetId}`}
                        d={`M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`}
                        fill="none"
                        stroke={highlighted ? '#f472b6' : 'rgba(244,114,182,0.14)'}
                        strokeWidth={highlighted ? 2.2 : 1}
                        strokeDasharray="5 4"
                      />
                    );
                  })
                )}

              {/* Prerequisite DAG Edges */}
              {ALL_CONCEPTS.map((c) =>
                c.prerequisites.map((p) => {
                  const p1 = nodeCoords.get(p.fromId);
                  const p2 = nodeCoords.get(c.id);
                  if (!p1 || !p2) return null;
                  const isPath = mode === 'pathfinder' && pathEdgeSet.has(`${p.fromId}->${c.id}`);
                  const isAncEdge =
                    mode === 'matrix' &&
                    (c.id === selectedId || lineage.ancSet.has(c.id)) &&
                    (lineage.ancSet.has(p.fromId) || p.fromId === selectedId);
                  const isDescEdge =
                    mode === 'matrix' &&
                    (p.fromId === selectedId || lineage.descSet.has(p.fromId)) &&
                    lineage.descSet.has(c.id);

                  const active = isPath || isAncEdge || isDescEdge;
                  const dx = (p2.x - p1.x) * 0.45;
                  const d = `M ${p1.x + 48} ${p1.y + 16} C ${p1.x + 48 + dx} ${p1.y + 16}, ${p2.x - dx} ${p2.y + 16}, ${p2.x - 4} ${p2.y + 16}`;

                  return (
                    <path
                      key={`pr-${p.fromId}-${c.id}`}
                      d={d}
                      fill="none"
                      stroke={
                        isPath
                          ? '#fbbf24'
                          : isAncEdge
                          ? '#38bdf8'
                          : isDescEdge
                          ? '#34d399'
                          : 'rgba(148,163,184,0.18)'
                      }
                      strokeWidth={active ? 2.6 : 1.1}
                      markerEnd={isPath ? 'url(#arrow-gold)' : active ? 'url(#arrow-core)' : undefined}
                    />
                  );
                })
              )}
            </svg>

            {/* Concept Cards */}
            {ALL_CONCEPTS.map((c) => {
              const pos = nodeCoords.get(c.id);
              if (!pos) return null;
              const isMatch = matchingSet.has(c.id);

              const isSelected = selectedId === c.id;
              const inPath = mode === 'pathfinder' && pathNodeSet.has(c.id);
              const isAnc = mode === 'matrix' && lineage.ancSet.has(c.id);
              const isDesc = mode === 'matrix' && lineage.descSet.has(c.id);
              const stars = progress.starsByConcept[c.id] ?? 0;
              const stageColor = STAGES_META[c.stage].primaryColor;

              const dimmed =
                !isMatch ||
                (mode === 'pathfinder' && !inPath);

              return (
                <button
                  key={c.id}
                  type="button"
                  tabIndex={dimmed ? -1 : 0}
                  aria-hidden={dimmed}
                  onClick={() => setSelectedId(c.id)}
                  onDoubleClick={() => setActiveConceptId(c.id)}
                  style={{
                    left: pos.x - 56,
                    top: pos.y - 10,
                    width: 122,
                    borderColor: isSelected
                      ? '#ffffff'
                      : inPath
                      ? '#fbbf24'
                      : isAnc
                      ? '#38bdf8'
                      : isDesc
                      ? '#34d399'
                      : `${stageColor}55`,
                  }}
                  className={`absolute rounded-xl px-2.5 py-2 glass-card border text-left transition-all cursor-pointer hover:scale-105 ${
                    dimmed ? 'opacity-25 pointer-events-none' : 'opacity-100'
                  } ${isSelected ? 'ring-2 ring-cyan-400 shadow-lg shadow-cyan-500/20 z-20' : 'z-10'}`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-sm">{c.iconEmoji}</span>
                    <div className="flex items-center gap-1">
                      {!isConceptUnlocked(c.id) && (
                        <Lock className="w-2.5 h-2.5 text-amber-300" aria-label="Campaign Locked" />
                      )}
                      {stars > 0 && (
                        <span className="text-[10px] text-amber-300 font-bold flex items-center">
                          <Star className="w-2.5 h-2.5 fill-amber-300 mr-0.5" />
                          {stars}
                        </span>
                      )}
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.2 rounded-full text-slate-950"
                        style={{ backgroundColor: stageColor }}
                      >
                        {c.grade === 'K' ? 'K' : `G${c.grade}`}
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-100 leading-tight line-clamp-2">
                    {c.title.split(':')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Logical Lineage / Pathfinder Inspector */}
        <div className="w-full lg:w-96 max-h-[48vh] lg:max-h-none glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col overflow-y-auto custom-scrollbar shrink-0">
          {mode === 'pathfinder' ? (
            <>
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm mb-1">
                <Waypoints className="w-4 h-4" />
                <span>Logical Progression Chain ({conceptualPath.length} Steps)</span>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                Every mathematical topic builds logically from earlier foundations. Click any step below to enter its chamber.
              </p>
              <div className="space-y-2.5">
                {conceptualPath.map((step, i) => (
                  <div
                    key={step.node.id}
                    className="rounded-xl bg-slate-900/80 border border-slate-700/70 p-3 hover:border-amber-400/60 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-bold flex items-center justify-center">
                          {i + 1}
                        </span>
                        <span className="text-base">{step.node.iconEmoji}</span>
                        <div>
                          <div className="text-[10px] text-slate-400">
                            Grade {step.node.grade} · {STRANDS_META[step.node.strand].shortName}
                          </div>
                          <div className="text-xs font-bold text-white">{step.node.title}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`pathfinder-open-${step.node.id}`}
                        onClick={() => setActiveConceptId(step.node.id)}
                        className="px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 text-[10px] font-bold cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                    {step.transitionReason && (
                      <p className="mt-2 text-[11px] text-amber-100/85 pl-7 border-l border-amber-400/30">
                        {step.transitionReason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-3xl">{selectedConcept.iconEmoji}</span>
                  <div>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full text-slate-950"
                      style={{ backgroundColor: STAGES_META[selectedConcept.stage].primaryColor }}
                    >
                      Grade {selectedConcept.grade} · {STAGES_META[selectedConcept.stage].name}
                    </span>
                    <h3 className="text-sm font-bold text-white mt-1">{selectedConcept.title}</h3>
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">{selectedConcept.summary}</p>

              {!selectedEntryDecision.allowed && (
                <div
                  data-testid="matrix-locked-badge"
                  className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold"
                >
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>
                    Campaign Locked · {selectedEntryDecision.unmetPrerequisites.length} Prereq
                    {selectedEntryDecision.unmetPrerequisites.length === 1 ? '' : 's'} Needed
                  </span>
                </div>
              )}

              <button
                type="button"
                data-testid="matrix-launch-chamber"
                onClick={() => setActiveConceptId(selectedConcept.id)}
                className="w-full py-2.5 mb-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Launch Chamber: {selectedConcept.title}</span>
              </button>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-bold text-cyan-300 flex items-center gap-1.5 mb-1.5">
                    <GitBranch className="w-3.5 h-3.5" />
                    Upstream Foundations ({lineage.ancestors.length})
                  </div>
                  {lineage.ancestors.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic">Root Kindergarten axiom — no prior prerequisites!</div>
                  ) : (
                    <div className="space-y-1.5">
                      {lineage.ancestors.map((a) => (
                        <button
                          key={a.node.id}
                          type="button"
                          onClick={() => setSelectedId(a.node.id)}
                          className="w-full text-left rounded-lg bg-slate-900/75 border border-cyan-500/20 hover:border-cyan-400 p-2 cursor-pointer"
                        >
                          <div className="font-semibold text-cyan-200 text-[11px]">
                            G{a.node.grade} {a.node.iconEmoji} {a.node.title}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{a.whyNeeded}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="font-bold text-emerald-300 flex items-center gap-1.5 mb-1.5">
                    <ArrowRight className="w-3.5 h-3.5" />
                    Downstream Horizons ({lineage.descendants.length})
                  </div>
                  {lineage.descendants.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic">Grade 12 Apex Summit concept!</div>
                  ) : (
                    <div className="space-y-1.5">
                      {lineage.descendants.slice(0, 6).map((d) => (
                        <button
                          key={d.node.id}
                          type="button"
                          onClick={() => setSelectedId(d.node.id)}
                          className="w-full text-left rounded-lg bg-slate-900/75 border border-emerald-500/20 hover:border-emerald-400 p-2 cursor-pointer"
                        >
                          <div className="font-semibold text-emerald-200 text-[11px]">
                            G{d.node.grade} {d.node.iconEmoji} {d.node.title}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{d.whyNeeded}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selectedConcept.bridges.length > 0 && (
                  <div>
                    <div className="font-bold text-pink-300 mb-1.5">Cross-Strand Bridges</div>
                    <div className="space-y-1.5">
                      {selectedConcept.bridges.map((b) => {
                        const t = getConceptById(b.targetId);
                        if (!t) return null;
                        return (
                          <button
                            key={b.targetId}
                            type="button"
                            onClick={() => setSelectedId(t.id)}
                            className="w-full text-left rounded-lg bg-slate-900/75 border border-pink-500/25 hover:border-pink-400 p-2 cursor-pointer"
                          >
                            <div className="font-semibold text-pink-200 text-[11px]">
                              G{t.grade} {t.iconEmoji} {t.title}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{b.relationship}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
