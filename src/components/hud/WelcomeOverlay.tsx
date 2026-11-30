import React, { useEffect } from 'react';
import { BookOpen, Box, Compass, PlayCircle, Swords, Waypoints, X } from 'lucide-react';
import { useGame } from '../../state/GameContext';
import { STAGE_ORDER, STAGES_META } from '../../data/stagesMetadata';

export const WelcomeOverlay: React.FC = () => {
  const {
    showWelcomeModal,
    setShowWelcomeModal,
    setActiveConceptId,
    setOverworldView,
    setStageFilter,
  } = useGame();

  useEffect(() => {
    if (!showWelcomeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowWelcomeModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showWelcomeModal, setShowWelcomeModal]);

  if (!showWelcomeModal) return null;

  const launchPreset = (conceptId: string) => {
    setShowWelcomeModal(false);
    setActiveConceptId(conceptId);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="glass-panel rounded-3xl max-w-3xl w-full p-6 md:p-7 space-y-5 relative border border-cyan-400/30">
        <button
          type="button"
          onClick={() => setShowWelcomeModal(false)}
          className="absolute right-4 top-4 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          aria-label="Close guide"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-bold mb-2">
            <Compass className="w-3.5 h-3.5" />
            NUMINA · The Complete K–12 Mathematical Odyssey
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            Explore Every Grade From Kindergarten Counting to Calculus
          </h1>
          <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
            Every concept across all 13 grades (K–12) adapts to the child’s cognitive development stage through four interactive dimensions and maps its exact logical dependencies.
          </p>
        </div>

        {/* 4 Dimensions */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <BookOpen className="w-4 h-4 text-emerald-300 mb-1.5" />
            <div className="font-bold text-white">3 Lenses & Real Life</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Concrete, visual & symbolic approaches + live calculators</div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <PlayCircle className="w-4 h-4 text-cyan-300 mb-1.5" />
            <div className="font-bold text-white">2D Animation Labs</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Ten-frames, balance scales, waves, matrices & Riemann sums</div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <Box className="w-4 h-4 text-violet-300 mb-1.5" />
            <div className="font-bold text-white">3D WebGL Models</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Orbitable cubes, double-cone conics, helices & 3D disks</div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <Swords className="w-4 h-4 text-amber-300 mb-1.5" />
            <div className="font-bold text-white">Mastery Quests</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Interactive trials, prerequisite rescue & Boss Challenges</div>
          </div>
        </div>

        {/* 4 Cognitive Realms */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {STAGE_ORDER.map((sId) => {
            const m = STAGES_META[sId];
            return (
              <button
                key={sId}
                type="button"
                onClick={() => {
                  setStageFilter(sId);
                  setShowWelcomeModal(false);
                }}
                className="text-left rounded-xl p-2.5 bg-slate-900/80 hover:bg-slate-800 border transition cursor-pointer"
                style={{ borderColor: `${m.primaryColor}45` }}
              >
                <div className="text-[11px] font-bold" style={{ color: m.primaryColor }}>
                  {m.gradesLabel}
                </div>
                <div className="text-xs font-bold text-white">{m.realmTitle}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{m.agesLabel}</div>
              </button>
            );
          })}
        </div>

        {/* Quick-Start Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => launchPreset('k-counting')}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
            >
              🐞 Start at Kindergarten
            </button>
            <button
              type="button"
              onClick={() => launchPreset('g8-pythagoras')}
              className="px-3.5 py-2 rounded-xl bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/50 text-violet-100 font-bold text-xs cursor-pointer"
            >
              📐 Jump to Grade 8 Pythagoras
            </button>
            <button
              type="button"
              onClick={() => launchPreset('g10-conic-sections')}
              className="px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 font-bold text-xs cursor-pointer"
            >
              🪐 Explore 3D Conics (G10)
            </button>
            <button
              type="button"
              onClick={() => {
                setOverworldView('pathfinder');
                setShowWelcomeModal(false);
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Waypoints className="w-3.5 h-3.5" /> Trace K → 12 Path
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowWelcomeModal(false)}
            className="px-4 py-2 rounded-xl bg-white text-slate-950 font-bold text-xs cursor-pointer"
          >
            Enter 3D Astral Atlas
          </button>
        </div>
      </div>
    </div>
  );
};
