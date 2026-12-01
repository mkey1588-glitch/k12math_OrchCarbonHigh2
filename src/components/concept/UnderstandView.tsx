import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Compass,
  GitBranch,
  Lightbulb,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { ConceptNode } from '../../types/curriculum';
import { STAGES_META, STRANDS_META } from '../../data/stagesMetadata';
import { getConceptById, GRAPH_INDEX } from '../../data/curriculumIndex';
import { MathFormula } from '../common/MathFormula';
import { computeRealWorldScenario } from '../../utils/realWorldCalc';
import { getDescendants } from '../../utils/dependencyGraph';
import { useGame } from '../../state/GameContext';
import { audioEngine } from '../../utils/audioEngine';

interface UnderstandViewProps {
  concept: ConceptNode;
  onSwitchTab: (tab: 'sim2d' | 'model3d' | 'quest') => void;
}

const LensMiniDiagram: React.FC<{ concept: ConceptNode; lensIndex: number }> = ({
  concept,
  lensIndex,
}) => {
  const lens = concept.lenses[lensIndex];
  const hint = lens.diagramHint;
  const stageColor = STAGES_META[concept.stage].primaryColor;

  if (hint.type === 'tenframe') {
    const a = hint.values?.[0] ?? 7;
    const b = hint.values?.[1] ?? 0;
    return (
      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
        <div className="grid grid-cols-5 gap-1.5 max-w-[200px] mx-auto">
          {Array.from({ length: 10 }).map((_, idx) => {
            const filledA = idx < Math.min(10, a);
            const filledB = !filledA && idx < Math.min(10, a + b);
            return (
              <div
                key={idx}
                className={`h-7 rounded-lg border flex items-center justify-center text-xs font-bold ${
                  filledA
                    ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                    : filledB
                    ? 'bg-amber-400/30 border-amber-300 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-600'
                }`}
              >
                {filledA ? '✦' : filledB ? '★' : '·'}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-center text-slate-400 mt-2">{hint.caption}</p>
      </div>
    );
  }

  if (hint.type === 'array') {
    const rows = Math.min(4, Math.max(2, hint.values?.[0] ?? 3));
    const cols = Math.min(6, Math.max(2, hint.values?.[1] ?? 4));
    return (
      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
        <div
          className="grid gap-1 mx-auto w-fit"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: rows * cols }).map((_, i) => (
            <div
              key={i}
              className="w-5 h-5 rounded-md border"
              style={{
                backgroundColor: `${stageColor}33`,
                borderColor: `${stageColor}99`,
              }}
            />
          ))}
        </div>
        <p className="text-[11px] text-center text-slate-400 mt-2">{hint.caption}</p>
      </div>
    );
  }

  if (hint.type === 'fraction_bar') {
    const num = Math.min(6, hint.values?.[0] ?? 2);
    const den = Math.min(8, Math.max(2, hint.values?.[1] ?? 4));
    return (
      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
        <div className="flex h-7 rounded-lg overflow-hidden border border-slate-700 max-w-[260px] mx-auto">
          {Array.from({ length: den }).map((_, i) => (
            <div
              key={i}
              className="flex-1 border-r last:border-r-0 border-slate-700 flex items-center justify-center text-[10px] font-bold"
              style={{
                backgroundColor: i < num ? `${stageColor}55` : 'rgba(15,23,42,0.8)',
                color: i < num ? '#ffffff' : '#64748b',
              }}
            >
              1/{den}
            </div>
          ))}
        </div>
        <p className="text-[11px] text-center text-slate-400 mt-2">{hint.caption}</p>
      </div>
    );
  }

  // Clean SVG geometric / functional schematic for numberline, triangle, parabola, wave, cone, matrix, series, bayes, calculus
  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
      <svg viewBox="0 0 240 84" className="w-full max-w-[260px] h-20 mx-auto">
        {hint.type === 'numberline' && (
          <>
            <line x1="16" y1="54" x2="224" y2="54" stroke="#64748b" strokeWidth="2" />
            {[24, 68, 112, 156, 200].map((x, idx) => (
              <g key={x}>
                <line x1={x} y1="48" x2={x} y2="60" stroke="#94a3b8" strokeWidth="2" />
                <circle cx={x} cy="54" r={idx === 2 ? 4 : 2.5} fill={idx === 2 ? stageColor : '#38bdf8'} />
              </g>
            ))}
            <path d="M 68 50 Q 112 10 156 50" fill="none" stroke={stageColor} strokeWidth="2.5" strokeDasharray="4 3" />
          </>
        )}
        {hint.type === 'balance' && (
          <>
            <polygon points="120,44 110,72 130,72" fill="#64748b" />
            <line x1="40" y1="42" x2="200" y2="42" stroke={stageColor} strokeWidth="3" />
            <rect x="48" y="20" width="24" height="20" rx="4" fill="#38bdf844" stroke="#38bdf8" />
            <rect x="78" y="24" width="16" height="16" rx="3" fill="#fbbf2444" stroke="#fbbf24" />
            <rect x="160" y="18" width="32" height="22" rx="4" fill="#10b98144" stroke="#10b981" />
          </>
        )}
        {hint.type === 'triangle' && (
          <>
            <polygon points="48,68 168,68 48,18" fill={`${stageColor}25`} stroke={stageColor} strokeWidth="2.5" />
            <rect x="48" y="56" width="12" height="12" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
            <text x="108" y="80" fill="#94a3b8" fontSize="10" textAnchor="middle">Adj (a)</text>
            <text x="32" y="46" fill="#94a3b8" fontSize="10" textAnchor="middle">Opp (b)</text>
          </>
        )}
        {(hint.type === 'parabola' || hint.type === 'calculus') && (
          <>
            <line x1="20" y1="70" x2="220" y2="70" stroke="#475569" strokeWidth="1.5" />
            <line x1="120" y1="10" x2="120" y2="76" stroke="#475569" strokeWidth="1.5" />
            <path d="M 38 66 Q 120 4 202 66" fill="none" stroke={stageColor} strokeWidth="2.5" />
            <line x1="76" y1="16" x2="164" y2="44" stroke="#38bdf8" strokeWidth="2" strokeDasharray="3 2" />
            <circle cx="120" cy="35" r="4" fill="#fbbf24" />
          </>
        )}
        {hint.type === 'wave' && (
          <>
            <line x1="16" y1="42" x2="224" y2="42" stroke="#475569" strokeWidth="1.5" />
            <path
              d="M 20 42 Q 45 8 70 42 T 120 42 T 170 42 T 220 42"
              fill="none"
              stroke={stageColor}
              strokeWidth="2.5"
            />
          </>
        )}
        {hint.type === 'cone' && (
          <>
            <polygon points="120,42 84,10 156,10" fill="#38bdf822" stroke="#38bdf8" strokeWidth="1.8" />
            <polygon points="120,42 84,74 156,74" fill="#8b5cf622" stroke="#8b5cf6" strokeWidth="1.8" />
            <ellipse cx="120" cy="24" rx="22" ry="6" fill={`${stageColor}44`} stroke={stageColor} strokeWidth="2" />
          </>
        )}
        {hint.type === 'matrix' && (
          <>
            <polygon points="70,66 140,66 168,20 98,20" fill={`${stageColor}33`} stroke={stageColor} strokeWidth="2" />
            <line x1="70" y1="66" x2="140" y2="66" stroke="#34d399" strokeWidth="2.5" />
            <line x1="70" y1="66" x2="98" y2="20" stroke="#f472b6" strokeWidth="2.5" />
          </>
        )}
        {hint.type === 'series' && (
          <>
            <rect x="40" y="12" width="60" height="60" fill="#38bdf833" stroke="#38bdf8" />
            <rect x="100" y="12" width="60" height="30" fill="#a78bfa33" stroke="#a78bfa" />
            <rect x="100" y="42" width="30" height="30" fill="#fbbf2433" stroke="#fbbf24" />
            <rect x="130" y="42" width="30" height="15" fill="#34d39933" stroke="#34d399" />
          </>
        )}
        {hint.type === 'bayes' && (
          <>
            <path d="M 24 68 C 70 68, 86 12, 120 12 C 154 12, 170 68, 216 68" fill={`${stageColor}33`} stroke={stageColor} strokeWidth="2.5" />
            <line x1="120" y1="12" x2="120" y2="70" stroke="#fbbf24" strokeDasharray="3 3" />
          </>
        )}
      </svg>
      <p className="text-[11px] text-center text-slate-400 mt-1">{hint.caption}</p>
    </div>
  );
};

export const UnderstandView: React.FC<UnderstandViewProps> = ({ concept, onSwitchTab }) => {
  const { setActiveConceptId, recordDimensionExplored } = useGame();
  const [activeLensIdx, setActiveLensIdx] = useState(0);
  const [val1, setVal1] = useState(concept.realWorld.calculatorConfig.defaultValue);
  const [val2, setVal2] = useState(concept.realWorld.calculatorConfig.secondDefaultValue ?? 0);

  useEffect(() => {
    setActiveLensIdx(0);
    setVal1(concept.realWorld.calculatorConfig.defaultValue);
    setVal2(concept.realWorld.calculatorConfig.secondDefaultValue ?? 0);
    recordDimensionExplored(concept.id, 'lens');
  }, [concept, recordDimensionExplored]);

  const stageMeta = STAGES_META[concept.stage];
  const activeLens = concept.lenses[activeLensIdx];
  const calc = concept.realWorld.calculatorConfig;
  const calcOut = computeRealWorldScenario(calc.computeId, val1, val2);
  const children = GRAPH_INDEX.childrenById.get(concept.id) ?? [];
  const summitIntegralTarget =
    concept.id !== 'g12-integrals' &&
    !children.some((ch) => ch.toId === 'g12-integrals') &&
    getDescendants(concept.id, GRAPH_INDEX).some((d) => d.node.id === 'g12-integrals')
      ? getConceptById('g12-integrals') ?? null
      : null;

  return (
    <div className="space-y-6 pb-8">
      {/* Cognitive Stage Mentor Banner */}
      <div
        className="rounded-2xl p-4 border flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{
          background: `linear-gradient(135deg, ${stageMeta.primaryColor}18, rgba(15, 23, 42, 0.85))`,
          borderColor: `${stageMeta.primaryColor}45`,
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 font-bold text-slate-950"
            style={{ backgroundColor: stageMeta.primaryColor }}
          >
            {concept.iconEmoji}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: stageMeta.primaryColor }}>
                {stageMeta.mentorPersona} · {stageMeta.piagetStage}
              </span>
            </div>
            <p className="text-sm text-slate-100 mt-1 leading-relaxed">{concept.summary}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSwitchTab('sim2d')}
            className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer"
          >
            Open 2D Animation Lab →
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('model3d')}
            className="px-3 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-200 text-xs font-bold cursor-pointer"
          >
            Open 3D Studio →
          </button>
        </div>
      </div>

      {/* 3 Explanatory Lenses Switcher */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-300" />
              3 Multi-Angle Explanatory Approaches
            </h3>
            <p className="text-xs text-slate-400">
              Tailored for {stageMeta.gradesLabel} ({stageMeta.agesLabel}): switch lenses from concrete story to visual model to algebraic structure.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {concept.lenses.map((lens, idx) => (
              <button
                key={lens.id}
                type="button"
                onClick={() => {
                  audioEngine.playLensSwitch();
                  setActiveLensIdx(idx);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  activeLensIdx === idx
                    ? 'text-slate-950 font-bold shadow-lg'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
                style={
                  activeLensIdx === idx
                    ? { backgroundColor: stageMeta.primaryColor }
                    : undefined
                }
              >
                {idx + 1}. {lens.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="lg:col-span-2 space-y-3">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-800 text-cyan-300 border border-slate-700">
              <Sparkles className="w-3 h-3" />
              {activeLens.cognitiveFit}
            </div>
            <h4 className="text-lg font-bold text-white">{activeLens.headline}</h4>
            <p className="text-sm text-slate-200 leading-relaxed">{activeLens.explanation}</p>

            <div className="rounded-xl bg-slate-900/90 border border-slate-700/70 p-3 flex items-start gap-2.5">
              <span className="text-base">💬</span>
              <p className="text-xs text-amber-200 italic leading-relaxed">
                &ldquo;{activeLens.mentorLine}&rdquo;
              </p>
            </div>

            {activeLens.mathLatex && (
              <div className="rounded-xl bg-slate-950/90 border border-indigo-500/30 px-4 py-3 text-cyan-100 overflow-x-auto">
                <MathFormula latex={activeLens.mathLatex} displayMode />
              </div>
            )}

            <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200">
              <strong className="text-emerald-300">Key Takeaway:</strong> {activeLens.keyTakeaway}
            </div>
          </div>

          <div>
            <LensMiniDiagram concept={concept} lensIndex={activeLensIdx} />
          </div>
        </div>
      </div>

      {/* Real-Life Scenario & Live Practical Calculator */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5" /> Real-Life Scenario · {concept.realWorld.professionOrContext}
            </span>
            <h3 className="text-base font-bold text-white mt-0.5">{concept.realWorld.title}</h3>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <p className="text-sm text-slate-200 leading-relaxed">{concept.realWorld.narrative}</p>
            <div className="space-y-2">
              {concept.realWorld.practicalSteps.map((step, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-xs text-slate-300 bg-slate-900/70 rounded-xl px-3 py-2 border border-slate-800"
                >
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950/80 border border-cyan-500/25 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                <Calculator className="w-4 h-4" />
                Live Practical Simulator
              </span>
              <span className="text-[10px] font-mono text-slate-400">{calc.formulaDescription}</span>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{calc.inputLabel}</span>
                  <span className="font-mono font-bold text-cyan-300">
                    {val1} {calc.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={calc.min}
                  max={calc.max}
                  step={calc.step}
                  value={val1}
                  onChange={(e) => {
                    audioEngine.playSliderTick();
                    setVal1(Number(e.target.value));
                  }}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              {calc.secondInputLabel && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">{calc.secondInputLabel}</span>
                    <span className="font-mono font-bold text-amber-300">
                      {val2} {calc.secondUnit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={calc.secondMin ?? 0}
                    max={calc.secondMax ?? 10}
                    step={calc.secondStep ?? 1}
                    value={val2}
                    onChange={(e) => {
                      audioEngine.playSliderTick();
                      setVal2(Number(e.target.value));
                    }}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-700/80 p-3">
              <div className="text-[11px] text-slate-400">{calc.outputLabel}</div>
              <div className="text-lg font-bold text-white font-mono mt-0.5">{calcOut.primaryResult}</div>
              <div className="text-xs text-slate-300 mt-1 leading-relaxed">{calcOut.breakdown}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Logical Dependencies & Cross-Strand Bridges */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5 mb-2.5">
            <GitBranch className="w-3.5 h-3.5" />
            Builds Upon ({concept.prerequisites.length})
          </h4>
          {concept.prerequisites.length === 0 ? (
            <p className="text-xs text-slate-400">Foundational Kindergarten starting node—no prior prerequisites needed!</p>
          ) : (
            <div className="space-y-2">
              {concept.prerequisites.map((p) => {
                const parent = getConceptById(p.fromId);
                if (!parent) return null;
                return (
                  <button
                    key={p.fromId}
                    type="button"
                    data-testid={`lesson-link-${parent.id}`}
                    onClick={() => setActiveConceptId(parent.id)}
                    className="w-full text-left rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-amber-500/25 p-2.5 transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-amber-200 flex items-center justify-between">
                      <span>
                        {parent.iconEmoji} G{parent.grade} · {parent.title.split(':')[0]}
                      </span>
                      <span className="text-[10px] text-amber-400">Jump →</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{p.whyNeeded}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-pink-300 flex items-center gap-1.5 mb-2.5">
            <Compass className="w-3.5 h-3.5" />
            Cross-Strand Bridges ({concept.bridges.length})
          </h4>
          {concept.bridges.length === 0 ? (
            <p className="text-xs text-slate-400">Focuses directly on its core vertical progression.</p>
          ) : (
            <div className="space-y-2">
              {concept.bridges.map((b) => {
                const target = getConceptById(b.targetId);
                if (!target) return null;
                return (
                  <button
                    key={b.targetId}
                    type="button"
                    data-testid={`lesson-link-${target.id}`}
                    onClick={() => setActiveConceptId(target.id)}
                    className="w-full text-left rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-pink-500/25 p-2.5 transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-pink-200 flex items-center justify-between">
                      <span>
                        {target.iconEmoji} G{target.grade} · {STRANDS_META[target.strand].shortName}
                      </span>
                      <span className="text-[10px] text-pink-400">Bridge →</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{b.relationship}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5 mb-2.5">
            <ArrowRight className="w-3.5 h-3.5" />
            Unlocks Next ({children.length})
          </h4>
          {children.length === 0 && !summitIntegralTarget ? (
            <p className="text-xs text-slate-400">Summit of the K–12 Astral Codex! Ready for the Architect Boss Trial.</p>
          ) : (
            <div className="space-y-2">
              {children.map((ch) => {
                const child = getConceptById(ch.toId);
                if (!child) return null;
                return (
                  <button
                    key={ch.toId}
                    type="button"
                    data-testid={`lesson-link-${child.id}`}
                    onClick={() => setActiveConceptId(child.id)}
                    className="w-full text-left rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-emerald-500/25 p-2.5 transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-emerald-200 flex items-center justify-between">
                      <span>
                        {child.iconEmoji} G{child.grade} · {child.title.split(':')[0]}
                      </span>
                      <span className="text-[10px] text-emerald-400">Explore →</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{ch.whyNeeded}</p>
                  </button>
                );
              })}
              {summitIntegralTarget && (
                <button
                  type="button"
                  data-testid="lesson-link-g12-integrals"
                  onClick={() => setActiveConceptId(summitIntegralTarget.id)}
                  className="w-full text-left rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-cyan-500/30 p-2.5 transition cursor-pointer"
                >
                  <div className="text-xs font-bold text-cyan-200 flex items-center justify-between">
                    <span>
                      {summitIntegralTarget.iconEmoji} G{summitIntegralTarget.grade} · {summitIntegralTarget.title}
                    </span>
                    <span className="text-[10px] text-cyan-400">Horizon →</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Long-range K–12 Horizon: builds up to Grade 12 Riemann Sums &amp; Definite Integrals.
                  </p>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
