import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Award, CheckCircle2, Crown, Sparkles, X, XCircle } from 'lucide-react';
import { REALM_BOSS_TRIALS, STAGES_META } from '../../data/stagesMetadata';
import { CognitiveStageId } from '../../types/curriculum';
import { useGame } from '../../state/GameContext';
import { audioEngine } from '../../utils/audioEngine';

interface RealmBossModalProps {
  stageId: CognitiveStageId;
  onClose: () => void;
}

export const RealmBossModal: React.FC<RealmBossModalProps> = ({ stageId, onClose }) => {
  const { progress, recordBossCleared } = useGame();
  const boss = REALM_BOSS_TRIALS[stageId];
  const stageMeta = STAGES_META[stageId];

  const [idx, setIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [sliderVal, setSliderVal] = useState<number>(
    boss.questions[0]?.sliderConfig?.min ?? 0
  );
  const [cells, setCells] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [cleared, setCleared] = useState(false);

  const q = boss.questions[idx];

  const verify = () => {
    if (!q) return;
    let ok = false;
    if (q.type === 'mission_choice') {
      ok = selectedOpt === q.correctIndex;
    } else if (q.type === 'interactive_slider' && q.sliderConfig) {
      ok = Math.abs(sliderVal - q.sliderConfig.target) <= q.sliderConfig.tolerance + 0.001;
    } else if (q.type === 'grid_builder' && q.gridConfig) {
      ok = cells.length === q.gridConfig.targetCount;
      if (ok && q.gridConfig.mode === 'rectangle' && q.gridConfig.exactShape) {
        const rs = cells.map((c) => Math.floor(c / q.gridConfig!.cols));
        const cs = cells.map((c) => c % q.gridConfig!.cols);
        const h = Math.max(...rs) - Math.min(...rs) + 1;
        const w = Math.max(...cs) - Math.min(...cs) + 1;
        ok =
          (h === q.gridConfig.exactShape.rows && w === q.gridConfig.exactShape.cols) ||
          (h === q.gridConfig.exactShape.cols && w === q.gridConfig.exactShape.rows);
      }
    }

    if (ok) {
      audioEngine.playCorrect(idx + 1);
      setFeedback({ ok: true, msg: q.explanation });
    } else {
      audioEngine.playWrong();
      setFeedback({ ok: false, msg: `Hint: ${q.hint}` });
    }
  };

  const next = () => {
    if (idx + 1 < boss.questions.length) {
      const nextQ = boss.questions[idx + 1];
      setIdx(idx + 1);
      setSelectedOpt(null);
      setCells([]);
      setFeedback(null);
      if (nextQ?.sliderConfig) setSliderVal(nextQ.sliderConfig.min);
    } else {
      recordBossCleared(stageId, boss.rewardXP);
      setCleared(true);
      audioEngine.playVictory();
      try {
        void confetti({ particleCount: 110, spread: 85, origin: { y: 0.6 } });
      } catch {
        // Ignore
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl max-w-2xl w-full p-6 space-y-5 border border-amber-400/35 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-slate-950"
            style={{ backgroundColor: stageMeta.primaryColor }}
          >
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {boss.subtitle} {progress.bossClearedByStage[stageId] ? '· ✓ Cleared' : ''}
            </div>
            <h3 className="text-lg font-bold text-white">{boss.title}</h3>
          </div>
        </div>

        {cleared ? (
          <div className="text-center py-6 space-y-4">
            <Award className="w-14 h-14 text-amber-300 mx-auto" />
            <h4 className="text-2xl font-bold text-white">Title Unlocked: {boss.rewardTitle}!</h4>
            <p className="text-sm text-slate-300">{boss.storySetup}</p>
            <div className="text-sm font-mono font-bold text-emerald-300">
              +{boss.rewardXP} XP · +10 Insight Shards
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Return to Astral Atlas
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-300 bg-slate-900/80 rounded-xl p-3 border border-slate-800">
              {boss.storySetup}
            </p>

            <div className="space-y-4">
              <div className="text-xs font-bold text-cyan-300">
                Boss Stage {idx + 1} / {boss.questions.length} · {q.realWorldContext}
              </div>
              <h4 className="text-base font-bold text-white">{q.prompt}</h4>

              {q.type === 'mission_choice' && q.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => setSelectedOpt(oIdx)}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                        selectedOpt === oIdx
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {q.type === 'interactive_slider' && q.sliderConfig && (
                <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{q.sliderConfig.label}</span>
                    <span className="font-mono font-bold text-amber-300 text-base">
                      {sliderVal} {q.sliderConfig.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={q.sliderConfig.min}
                    max={q.sliderConfig.max}
                    step={q.sliderConfig.step}
                    value={sliderVal}
                    onChange={(e) => setSliderVal(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
              )}

              {q.type === 'grid_builder' && q.gridConfig && (
                <div className="flex flex-col items-center gap-2 bg-slate-900/90 p-4 rounded-xl border border-slate-800">
                  <div className="text-xs text-slate-300">Selected: {cells.length}</div>
                  <div
                    className="grid gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${q.gridConfig.cols}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: q.gridConfig.rows * q.gridConfig.cols }).map((_, cIdx) => {
                      const active = cells.includes(cIdx);
                      return (
                        <button
                          key={cIdx}
                          type="button"
                          onClick={() =>
                            setCells((p) => (p.includes(cIdx) ? p.filter((x) => x !== cIdx) : [...p, cIdx]))
                          }
                          className={`w-9 h-9 rounded-lg border text-sm cursor-pointer ${
                            active ? 'bg-emerald-500/35 border-emerald-400' : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          {active ? q.gridConfig?.cellLabel ?? '✦' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-xl p-3 text-xs border flex items-start gap-2 ${
                    feedback.ok
                      ? 'bg-emerald-950/50 border-emerald-400/50 text-emerald-100'
                      : 'bg-rose-950/50 border-rose-400/50 text-rose-100'
                  }`}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                {feedback?.ok ? (
                  <button
                    type="button"
                    onClick={next}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    {idx + 1 < boss.questions.length ? 'Next Stage →' : 'Claim Boss Title →'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={verify}
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Engage Synthesis!
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
