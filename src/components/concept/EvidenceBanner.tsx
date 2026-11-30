import React from 'react';
import { Award, CheckCircle2, Sparkles, TriangleAlert } from 'lucide-react';
import { ConceptNode } from '../../types/curriculum';
import { useGame } from '../../state/GameContext';
import { getConceptEvidence } from '../../state/progressReducer';

export const EvidenceBanner: React.FC<{ concept: ConceptNode }> = ({ concept }) => {
  const { progress } = useGame();
  const explored = progress.exploredDimensions[concept.id] ?? [];
  const evidence = getConceptEvidence(progress, concept.id);
  const stars = progress.starsByConcept[concept.id] ?? 0;

  const outcomeConfig = (() => {
    if (evidence.transferVerified) {
      return {
        label: 'Verified Transfer (Independent First Attempt)',
        classes: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
        icon: <Award className="w-3.5 h-3.5 text-emerald-300 shrink-0" />,
      };
    }
    if (evidence.status === 'assisted_practice') {
      return {
        label: 'Assisted Correction (Practice — Fresh Transfer Pending)',
        classes: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
        icon: <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />,
      };
    }
    if (evidence.status === 'misconception_flagged') {
      return {
        label: 'Misconception Flagged (Practice Needed)',
        classes: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
        icon: <TriangleAlert className="w-3.5 h-3.5 text-rose-300 shrink-0" />,
      };
    }
    return {
      label: 'Not Yet Assessed',
      classes: 'bg-slate-800/80 border-slate-700 text-slate-300',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
    };
  })();

  return (
    <div
      data-testid="concept-evidence-banner"
      className="glass-panel rounded-2xl px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-slate-300 uppercase tracking-wider text-[10px]">
          Practice Evidence:
        </span>
        <span
          data-testid="practice-explored-badge"
          className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 font-semibold"
        >
          Explored {explored.length}/4 ({explored.join(', ') || 'none'})
        </span>
        {evidence.assistedCorrectionCount > 0 && (
          <span
            data-testid="practice-assisted-badge"
            className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200 font-semibold"
          >
            Assisted Corrections (Practice): {evidence.assistedCorrectionCount}
          </span>
        )}
        {evidence.misconceptionCount > 0 && (
          <span
            data-testid="practice-misconception-count"
            className="px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-200 font-semibold"
          >
            Misconceptions Logged: {evidence.misconceptionCount}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          data-testid="assessment-outcome-status"
          className={`px-3 py-1 rounded-full border font-bold flex items-center gap-1.5 ${outcomeConfig.classes}`}
        >
          {outcomeConfig.icon}
          <span>{outcomeConfig.label}</span>
        </span>
        {stars > 0 && (
          <span className="px-2 py-1 rounded-full bg-amber-400/15 text-amber-200 font-bold">
            ★ {stars}/3
          </span>
        )}
      </div>
    </div>
  );
};
