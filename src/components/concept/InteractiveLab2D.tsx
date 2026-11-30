import React, { useEffect, useState } from 'react';
import { CheckCircle2, PlayCircle, Sparkles } from 'lucide-react';
import { ConceptNode } from '../../types/curriculum';
import { useGame } from '../../state/GameContext';
import {
  AreaArrayGridSim,
  CountingTenFrameSim,
  FractionVisualSim,
  GeometryBuilder2DSim,
  NumberLineJumpSim,
  RatioAndBalanceSim,
} from './labs2d/EarlyLabs2D';
import {
  CalculusLabSim,
  ConicAndTrigWaveSim,
  CoordinateGrapherSim,
  ProbabilityGaltonBayesSim,
  SequenceSeriesSim,
  VectorMatrix2DSim,
} from './labs2d/AdvancedLabs2D';

interface InteractiveLab2DProps {
  concept: ConceptNode;
  onGoTo3D: () => void;
}

export const InteractiveLab2D: React.FC<InteractiveLab2DProps> = ({ concept, onGoTo3D }) => {
  const { progress, recordDimensionExplored } = useGame();
  const [checkedPrompts, setCheckedPrompts] = useState<number[]>([]);
  const [rewardStatus, setRewardStatus] = useState<'idle' | 'new' | 'revisit'>('idle');

  const alreadyExplored = (progress.exploredDimensions[concept.id] ?? []).includes('sim2d');

  useEffect(() => {
    setCheckedPrompts([]);
    setRewardStatus(
      (progress.exploredDimensions[concept.id] ?? []).includes('sim2d') ? 'revisit' : 'idle'
    );
  }, [concept.id]);

  const handleInteract = () => {
    const added = recordDimensionExplored(concept.id, 'sim2d');
    if (added) {
      setRewardStatus('new');
    } else if (rewardStatus === 'idle') {
      setRewardStatus('revisit');
    }
  };

  const togglePrompt = (idx: number) => {
    handleInteract();
    setCheckedPrompts((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const renderEngine = () => {
    switch (concept.sim2d.engine) {
      case 'counting_tenframe':
        return <CountingTenFrameSim concept={concept} onInteract={handleInteract} />;
      case 'number_line_jump':
        return <NumberLineJumpSim concept={concept} onInteract={handleInteract} />;
      case 'area_array_grid':
        return <AreaArrayGridSim concept={concept} onInteract={handleInteract} />;
      case 'fraction_visual':
        return <FractionVisualSim concept={concept} onInteract={handleInteract} />;
      case 'geometry_builder_2d':
        return <GeometryBuilder2DSim concept={concept} onInteract={handleInteract} />;
      case 'ratio_and_balance':
        return <RatioAndBalanceSim concept={concept} onInteract={handleInteract} />;
      case 'coordinate_grapher':
        return <CoordinateGrapherSim concept={concept} onInteract={handleInteract} />;
      case 'conic_and_trig_wave':
        return <ConicAndTrigWaveSim concept={concept} onInteract={handleInteract} />;
      case 'vector_matrix_2d':
        return <VectorMatrix2DSim concept={concept} onInteract={handleInteract} />;
      case 'sequence_series':
        return <SequenceSeriesSim concept={concept} onInteract={handleInteract} />;
      case 'probability_galton_bayes':
        return <ProbabilityGaltonBayesSim concept={concept} onInteract={handleInteract} />;
      case 'calculus_lab':
        return <CalculusLabSim concept={concept} onInteract={handleInteract} />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <PlayCircle className="w-3.5 h-3.5" /> Interactive 2D Simulation Lab
            </span>
            <h3 className="text-lg font-bold text-white mt-0.5">{concept.sim2d.title}</h3>
            <p className="text-xs text-slate-400">{concept.sim2d.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onGoTo3D}
            className="px-3.5 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-200 text-xs font-bold cursor-pointer"
          >
            Inspect in 3D Model Studio →
          </button>
        </div>

        {renderEngine()}
      </div>

      {/* Guided Discovery Experiments */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Guided Discovery Experiments ({checkedPrompts.length}/{concept.sim2d.discoveryPrompts.length})
          </h4>
          {(alreadyExplored || rewardStatus !== 'idle') && (
            <span
              data-testid="sim2d-exploration-status"
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                rewardStatus === 'new'
                  ? 'text-emerald-300 bg-emerald-500/15'
                  : 'text-cyan-200 bg-cyan-500/15'
              }`}
            >
              {rewardStatus === 'new'
                ? '+25 XP Lab Exploration Recorded (Practice)!'
                : 'Lab Exploration Recorded (Practice — No Duplicate XP)'}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {concept.sim2d.discoveryPrompts.map((prompt, idx) => {
            const done = checkedPrompts.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => togglePrompt(idx)}
                className={`text-left rounded-xl p-3 border text-xs transition cursor-pointer flex items-start gap-2 ${
                  done
                    ? 'bg-emerald-950/40 border-emerald-400/50 text-emerald-100'
                    : 'bg-slate-900/75 border-slate-800 hover:border-cyan-400/40 text-slate-300'
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    done ? 'text-emerald-400' : 'text-slate-600'
                  }`}
                />
                <span>{prompt}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
