import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Flame,
  GitBranch,
  HelpCircle,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  XCircle,
} from 'lucide-react';
import { ChallengeQuestion, ConceptNode } from '../../types/curriculum';
import { STAGES_META } from '../../data/stagesMetadata';
import { getConceptById } from '../../data/curriculumIndex';
import { useGame } from '../../state/GameContext';
import { audioEngine } from '../../utils/audioEngine';
import { generateProceduralWave } from '../../utils/challengeGenerator';

interface ChallengeArenaProps {
  concept: ConceptNode;
  onExitToAtlas: () => void;
}

export const ChallengeArena: React.FC<ChallengeArenaProps> = ({
  concept,
  onExitToAtlas,
}) => {
  const {
    progress,
    recordQuestComplete,
    incrementStreak,
    setActiveConceptId,
  } = useGame();

  const [questions, setQuestions] = useState<ChallengeQuestion[]>(() =>
    generateProceduralWave(concept)
  );
  const [waveIndex, setWaveIndex] = useState(0);
  const [shields, setShields] = useState(3);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [sliderVal, setSliderVal] = useState<number>(0);
  const [selectedCells, setSelectedCells] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong';
    message: string;
  } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [questComplete, setQuestComplete] = useState(false);

  useEffect(() => {
    const wave = generateProceduralWave(concept);
    setQuestions(wave);
    setWaveIndex(0);
    setShields(3);
    setCorrectCount(0);
    setFeedback(null);
    setShowHint(false);
    setQuestComplete(false);
    setSelectedOption(null);
    setSelectedCells([]);
    if (wave[0]?.sliderConfig) {
      setSliderVal(wave[0].sliderConfig.min);
    }
  }, [concept]);

  const currentQ = questions[waveIndex];
  const stageMeta = STAGES_META[concept.stage];

  const resetInputsForQuestion = (q: ChallengeQuestion | undefined) => {
    setSelectedOption(null);
    setSelectedCells([]);
    setFeedback(null);
    setShowHint(false);
    if (q?.sliderConfig) {
      setSliderVal(Math.round(((q.sliderConfig.min + q.sliderConfig.max) / 2) * 100) / 100);
    }
  };

  const handleSubmit = () => {
    if (!currentQ || feedback?.status === 'correct') return;

    let isCorrect = false;
    if (currentQ.type === 'mission_choice') {
      if (selectedOption === null) return;
      isCorrect = selectedOption === currentQ.correctIndex;
    } else if (currentQ.type === 'interactive_slider' && currentQ.sliderConfig) {
      isCorrect =
        Math.abs(sliderVal - currentQ.sliderConfig.target) <=
        currentQ.sliderConfig.tolerance + 0.0001;
    } else if (currentQ.type === 'grid_builder' && currentQ.gridConfig) {
      const { cols, targetCount, exactShape, mode } = currentQ.gridConfig;
      if (mode === 'rectangle' && exactShape) {
        if (selectedCells.length === targetCount) {
          const rs = selectedCells.map((i) => Math.floor(i / cols));
          const cs = selectedCells.map((i) => i % cols);
          const height = Math.max(...rs) - Math.min(...rs) + 1;
          const width = Math.max(...cs) - Math.min(...cs) + 1;
          isCorrect =
            (height === exactShape.rows && width === exactShape.cols) ||
            (height === exactShape.cols && width === exactShape.rows);
        }
      } else {
        isCorrect = selectedCells.length === targetCount;
      }
    }

    incrementStreak(isCorrect);

    if (isCorrect) {
      audioEngine.playCorrect(progress.currentStreak + 1);
      setCorrectCount((c) => c + 1);
      setFeedback({ status: 'correct', message: currentQ.explanation });
    } else {
      audioEngine.playWrong();
      setShields((s) => Math.max(0, s - 1));
      setShowHint(true);
      setFeedback({
        status: 'wrong',
        message: 'Not quite! Check Lyra’s tailored hint below and try again.',
      });
    }
  };

  const handleNext = () => {
    if (waveIndex + 1 < questions.length) {
      const nextIdx = waveIndex + 1;
      setWaveIndex(nextIdx);
      resetInputsForQuestion(questions[nextIdx]);
    } else {
      // Quest Victory!
      const stars = shields >= 3 ? 3 : shields >= 2 ? 2 : 1;
      const xpEarned = 100 + stars * 35;
      recordQuestComplete(concept.id, stars, xpEarned);
      setQuestComplete(true);
      audioEngine.playVictory();
      try {
        void confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.65 },
        });
      } catch {
        // Ignore in headless environments
      }
    }
  };

  const handleReplayNewWave = () => {
    const wave = generateProceduralWave(concept);
    setQuestions(wave);
    setWaveIndex(0);
    setShields(3);
    setCorrectCount(0);
    setQuestComplete(false);
    resetInputsForQuestion(wave[0]);
  };

  if (questComplete) {
    const stars = shields >= 3 ? 3 : shields >= 2 ? 2 : 1;
    return (
      <div className="glass-panel rounded-2xl p-8 max-w-2xl mx-auto text-center space-y-5 my-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center mx-auto">
          <Trophy className="w-8 h-8 text-amber-300" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-300">
            Concept Quest Mastered!
          </span>
          <h3 className="text-2xl font-bold text-white mt-1">{concept.title}</h3>
          <p className="text-sm text-slate-300 mt-1">
            You conquered all {questions.length} waves with {shields}/3 shields intact!
          </p>
        </div>

        <div className="flex justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`w-10 h-10 ${
                s <= stars ? 'text-amber-300 fill-amber-300' : 'text-slate-700'
              }`}
            />
          ))}
        </div>

        <div className="text-sm font-mono text-cyan-300">
          +{100 + stars * 35} XP · +{stars * 2} Insight Shards Earned
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleReplayNewWave}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Generate New Procedural Wave
          </button>
          <button
            type="button"
            onClick={onExitToAtlas}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Return to K–12 Astral Atlas
          </button>
        </div>
      </div>
    );
  }

  const rescueConcept = currentQ?.prerequisiteRescueId
    ? getConceptById(currentQ.prerequisiteRescueId)
    : undefined;

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-8">
      {/* Arena Status Header */}
      <div className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="px-2.5 py-1 rounded-full text-xs font-bold text-slate-950"
            style={{ backgroundColor: stageMeta.primaryColor }}
          >
            Wave {waveIndex + 1} / {questions.length}
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3].map((i) => (
              <Shield
                key={i}
                className={`w-4 h-4 ${
                  i <= shields ? 'text-cyan-400 fill-cyan-400/30' : 'text-slate-700'
                }`}
              />
            ))}
          </div>
          <span className="text-xs text-amber-300 font-bold flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" /> Streak {progress.currentStreak}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowHint((h) => !h)}
          className="text-xs px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 flex items-center gap-1 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" /> {showHint ? 'Hide Hint' : 'Ask Lyra for Hint'}
        </button>
      </div>

      {/* Active Challenge Card */}
      {currentQ && (
        <div className="glass-panel rounded-2xl p-6 space-y-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              Mission Context: {currentQ.realWorldContext}
            </span>
            <h3 className="text-lg font-bold text-white mt-1 leading-snug">{currentQ.prompt}</h3>
          </div>

          {/* 1. Mission Multiple Choice */}
          {currentQ.type === 'mission_choice' && currentQ.options && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQ.options.map((opt, idx) => {
                const selected = selectedOption === idx;
                const isRight = feedback?.status === 'correct' && idx === currentQ.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={feedback?.status === 'correct'}
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedOption(idx);
                    }}
                    className={`p-3.5 rounded-xl border text-left text-sm font-medium transition cursor-pointer flex items-center gap-2.5 ${
                      isRight
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : selected
                        ? 'bg-cyan-500/25 border-cyan-400 text-white'
                        : 'bg-slate-900/80 border-slate-700/80 hover:border-slate-500 text-slate-200'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-lg bg-slate-800 text-xs font-bold flex items-center justify-center shrink-0">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2. Interactive Slider Calibration */}
          {currentQ.type === 'interactive_slider' && currentQ.sliderConfig && (
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  {currentQ.sliderConfig.label}
                </span>
                <span className="text-2xl font-bold font-mono text-amber-300">
                  {sliderVal} {currentQ.sliderConfig.unit}
                </span>
              </div>
              <input
                type="range"
                min={currentQ.sliderConfig.min}
                max={currentQ.sliderConfig.max}
                step={currentQ.sliderConfig.step}
                value={sliderVal}
                disabled={feedback?.status === 'correct'}
                onChange={(e) => {
                  audioEngine.playSliderTick();
                  setSliderVal(Number(e.target.value));
                }}
                className="w-full accent-amber-400 cursor-pointer"
              />
              {/* Visual Gauge Bar */}
              <div className="h-3 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-amber-400 transition-all"
                  style={{
                    width: `${
                      ((sliderVal - currentQ.sliderConfig.min) /
                        Math.max(
                          0.001,
                          currentQ.sliderConfig.max - currentQ.sliderConfig.min
                        )) *
                      100
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* 3. Visual Grid Builder */}
          {currentQ.type === 'grid_builder' && currentQ.gridConfig && (
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 flex flex-col items-center gap-3">
              <div className="text-xs text-slate-300">
                Selected: <strong className="text-emerald-300 font-mono">{selectedCells.length}</strong> cells
              </div>
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${currentQ.gridConfig.cols}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({
                  length: currentQ.gridConfig.rows * currentQ.gridConfig.cols,
                }).map((_, idx) => {
                  const active = selectedCells.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={feedback?.status === 'correct'}
                      onClick={() => {
                        audioEngine.playClick();
                        setSelectedCells((prev) =>
                          prev.includes(idx)
                            ? prev.filter((x) => x !== idx)
                            : [...prev, idx]
                        );
                      }}
                      className={`w-10 h-10 rounded-xl border-2 text-lg flex items-center justify-center transition cursor-pointer ${
                        active
                          ? 'bg-emerald-500/35 border-emerald-400 scale-105'
                          : 'bg-slate-900 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {active ? currentQ.gridConfig?.cellLabel ?? '✦' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lyra Hint */}
          {showHint && (
            <div className="rounded-xl bg-amber-950/35 border border-amber-400/30 p-3 text-xs text-amber-200 flex items-start justify-between gap-3">
              <div>
                <strong className="text-amber-300">Lyra’s Hint:</strong> {currentQ.hint}
              </div>
              {rescueConcept && (
                <button
                  type="button"
                  onClick={() => setActiveConceptId(rescueConcept.id)}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <GitBranch className="w-3 h-3" /> Review G{rescueConcept.grade} Foundation
                </button>
              )}
            </div>
          )}

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`rounded-xl p-3.5 border text-xs flex items-start gap-2.5 ${
                feedback.status === 'correct'
                  ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-100'
                  : 'bg-rose-950/45 border-rose-400/50 text-rose-100'
              }`}
            >
              {feedback.status === 'correct' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-3">
            {feedback?.status === 'correct' ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {waveIndex + 1 < questions.length ? 'Next Challenge Wave →' : 'Claim Mastery Stars →'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Verify Answer ({correctCount} cleared)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
