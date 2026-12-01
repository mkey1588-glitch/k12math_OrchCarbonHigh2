import React, { useEffect } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Play, Sparkles } from 'lucide-react';
import { STAGES_META, STRANDS_META } from '../../data/stagesMetadata';
import { useGame } from '../../state/GameContext';
import { CurriculumEntryDecision } from '../../utils/curriculumGate';

interface CampaignGateModalProps {
  decision: CurriculumEntryDecision;
}

export const CampaignGateModal: React.FC<CampaignGateModalProps> = ({ decision }) => {
  const { overworldView, isConceptUnlocked, setActiveConceptId } = useGame();
  const concept = decision.concept;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveConceptId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveConceptId]);

  if (!concept) return null;

  const stageMeta = STAGES_META[concept.stage];
  const strandMeta = STRANDS_META[concept.strand];
  const returnLabel =
    overworldView === 'matrix2d'
      ? 'Return to 2D Dependency Map'
      : overworldView === 'pathfinder'
      ? 'Return to Pathfinder'
      : 'Return to 3D Astral Atlas';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-gate-title"
      data-testid="campaign-gate"
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="glass-panel rounded-3xl max-w-2xl w-full p-5 sm:p-7 space-y-5 border border-amber-400/40 shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Campaign Mode — Prerequisites Required</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-2xl sm:text-3xl shrink-0">{concept.iconEmoji}</span>
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full text-slate-950"
                    style={{ backgroundColor: stageMeta.primaryColor }}
                  >
                    Grade {concept.grade} · {stageMeta.name}
                  </span>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 border"
                    style={{ borderColor: `${strandMeta.color}55`, color: strandMeta.color }}
                  >
                    {strandMeta.name}
                  </span>
                </div>
                <h2
                  id="campaign-gate-title"
                  className="text-lg sm:text-xl font-bold text-white leading-tight"
                >
                  {concept.title}
                </h2>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          In <strong className="text-amber-200">Campaign</strong> progression mode, each chamber unlocks after earning at least 1 star on all of its declared prerequisites. Complete every prerequisite listed below—or switch to <strong className="text-emerald-300">Open K–12</strong> in the top bar for free exploration.
        </p>

        {/* All Unmet Declared Prerequisites */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Missing Prerequisites ({decision.unmetPrerequisites.length} / {decision.declaredPrerequisites.length})
            </span>
          </div>
          <div data-testid="gate-unmet-prereqs" className="space-y-2">
            {decision.unmetPrerequisites.map((item) => {
              const readyNow = isConceptUnlocked(item.node.id);
              return (
                <div
                  key={item.node.id}
                  data-testid={`gate-unmet-${item.node.id}`}
                  className="rounded-xl bg-slate-900/90 border border-amber-500/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white flex flex-wrap items-center gap-1.5">
                      <span>{item.node.iconEmoji}</span>
                      <span>
                        {item.node.grade === 'K' ? 'Kindergarten' : `Grade ${item.node.grade}`} · {item.node.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {item.whyNeeded}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 self-start sm:self-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      readyNow
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    {readyNow ? (
                      'Ready Now'
                    ) : (
                      'Locked Foundation'
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Already Met Declared Prerequisites (if partial) */}
        {decision.declaredPrerequisites.some((d) => d.met) && (
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {decision.declaredPrerequisites
              .filter((d) => d.met)
              .map((d) => (
                <span
                  key={d.node.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-semibold"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  G{d.node.grade} {d.node.title.split(':')[0]} ({d.stars}★)
                </span>
              ))}
          </div>
        )}

        {/* Available Next Prerequisite Action(s) */}
        {decision.availableToStart.length > 0 && (
          <div data-testid="gate-available-actions" className="space-y-2 pt-1">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Start an Available Prerequisite
            </div>
            <div className="flex flex-col gap-2">
              {decision.availableToStart.slice(0, 3).map((avail) => (
                <button
                  key={avail.id}
                  type="button"
                  data-testid={`gate-start-${avail.id}`}
                  onClick={() => setActiveConceptId(avail.id, 'lens')}
                  className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-bold text-xs flex items-center justify-between gap-2 cursor-pointer shadow-lg shadow-emerald-500/15"
                >
                  <span className="flex items-center gap-2 text-left">
                    <Play className="w-3.5 h-3.5 fill-slate-950 shrink-0" />
                    <span>
                      Start Available Prerequisite:{' '}
                      {avail.grade === 'K' ? 'Kindergarten' : `Grade ${avail.grade}`} · {avail.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px]">Launch →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <button
            type="button"
            data-testid="gate-return-btn"
            onClick={() => setActiveConceptId(null)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{returnLabel}</span>
          </button>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Topic remains inspectable in Atlas &amp; 2D Map
          </span>
        </div>
      </div>
    </div>
  );
};
