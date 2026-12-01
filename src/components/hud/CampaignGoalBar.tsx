import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Target, X } from 'lucide-react';
import { getConceptById } from '../../data/curriculumIndex';
import { useGame } from '../../state/GameContext';
import { DimensionKey } from '../../types/curriculum';
import { evaluateCurriculumEntry } from '../../utils/curriculumGate';

const TAB_LABELS: Record<DimensionKey, string> = {
  lens: 'Lenses & Real-Life',
  sim2d: '2D Animation Lab',
  model3d: '3D Model Studio',
  quest: 'Play Quest',
};

export const CampaignGoalBar: React.FC = () => {
  const {
    progress,
    activeConcept,
    resumeCampaignGoal,
    clearCampaignGoal,
  } = useGame();

  const goal = progress.campaignGoal;
  const goalConcept = goal ? getConceptById(goal.targetConceptId) ?? null : null;

  const goalDecision = useMemo(
    () => (goalConcept ? evaluateCurriculumEntry(goalConcept.id, progress) : null),
    [goalConcept, progress]
  );

  if (!goal || !goalConcept || !goalDecision) return null;

  const isInsideGoalChamber = activeConcept?.id === goalConcept.id;
  const tabLabel = TAB_LABELS[goal.requestedTab] ?? 'Lenses & Real-Life';
  const metDirect = goalDecision.metDeclaredPrerequisites.length;
  const totalDirect = goalDecision.declaredPrerequisites.length;
  const metUpstream = goalDecision.completedFoundations.length;
  const totalUpstream = goalDecision.totalFoundationCount;

  return (
    <div
      data-testid="goal-bar"
      className={`shrink-0 px-2.5 sm:px-4 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs ${
        isInsideGoalChamber
          ? 'bg-emerald-950/75 border-emerald-400/40 text-emerald-100'
          : goalDecision.allowed
          ? 'bg-cyan-950/75 border-cyan-400/40 text-cyan-100'
          : 'bg-amber-950/55 border-amber-400/35 text-amber-100'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
        {isInsideGoalChamber ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
        ) : (
          <Target className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        )}
        <span
          data-testid={isInsideGoalChamber ? 'goal-bar-reached' : 'goal-bar-label'}
          className="font-bold truncate max-w-[240px] sm:max-w-none"
        >
          {isInsideGoalChamber
            ? `Campaign Goal Reached: G${goalConcept.grade} · ${goalConcept.title}`
            : `Campaign Goal: G${goalConcept.grade} · ${goalConcept.title}`}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-slate-900/80 border border-slate-700 text-[10px] font-semibold text-slate-200 whitespace-nowrap">
          Target Tab: {tabLabel}
        </span>
        {!isInsideGoalChamber && (
          <span
            data-testid="goal-bar-progress"
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
              goalDecision.allowed
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
            }`}
          >
            {goalDecision.allowed
              ? 'Unlocked — Ready!'
              : `${metDirect}/${totalDirect} Direct · ${metUpstream}/${totalUpstream} Foundations`}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {!isInsideGoalChamber && (
          <button
            type="button"
            data-testid="goal-bar-resume"
            onClick={resumeCampaignGoal}
            className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-300 to-cyan-300 hover:from-amber-200 hover:to-cyan-200 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
          >
            <span>{goalDecision.allowed ? 'Open Unlocked Goal' : 'Resume Goal'}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
        <button
          type="button"
          data-testid="goal-bar-clear"
          aria-label="Exit Campaign Goal"
          onClick={clearCampaignGoal}
          className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3 h-3" />
          <span>{isInsideGoalChamber ? 'Clear Goal' : 'Exit Goal'}</span>
        </button>
      </div>
    </div>
  );
};
