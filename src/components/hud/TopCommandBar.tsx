import React from 'react';
import {
  Compass,
  Crown,
  HelpCircle,
  Lock,
  Network,
  Play,
  Sparkles,
  Star,
  Unlock,
  Volume2,
  VolumeX,
  Waypoints,
} from 'lucide-react';
import { STAGE_ORDER, STAGES_META, STRAND_ORDER, STRANDS_META } from '../../data/stagesMetadata';
import { useGame } from '../../state/GameContext';
import { StrandId } from '../../types/curriculum';

export const TopCommandBar: React.FC = () => {
  const {
    progress,
    overworldView,
    stageFilter,
    strandFilter,
    totalStars,
    maxStars,
    architectLevel,
    architectRank,
    nextRecommendedConcept,
    setOverworldView,
    setStageFilter,
    setStrandFilter,
    setActiveConceptId,
    setActiveBossStage,
    setShowWelcomeModal,
    toggleUnlockAllMode,
    toggleSound,
  } = useGame();

  const bossStageToLaunch = stageFilter === 'all' ? 'sprout_k2' : stageFilter;

  return (
    <header className="shrink-0 z-30 px-2 sm:px-3 pt-2 sm:pt-3 pb-1.5 flex flex-col gap-1.5 bg-[#050814]/95 border-b border-slate-800/60">
      <div className="glass-panel rounded-2xl px-2.5 sm:px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Brand & Level */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-amber-400 flex items-center justify-center text-slate-950 font-black text-sm shadow-lg shadow-cyan-500/20">
              N
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold tracking-wide text-white leading-none">NUMINA</div>
              <div className="text-[10px] text-cyan-300 font-semibold hidden sm:block">K–12 Mathematical Odyssey</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:pl-3 sm:border-l sm:border-slate-700/70 text-[11px] sm:text-xs">
            <span
              data-testid="hud-stars"
              className="px-2 py-0.5 rounded-lg bg-amber-400/15 text-amber-300 font-bold flex items-center gap-1"
            >
              <Star className="w-3 h-3 fill-amber-300" />
              {totalStars}/{maxStars}
            </span>
            <span data-testid="hud-xp" className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-200 font-mono font-bold">
              {progress.xp} XP
            </span>
            <span className="text-slate-300 font-semibold hidden md:inline">
              Lv.{architectLevel} <span className="text-slate-400 hidden lg:inline">· {architectRank}</span>
            </span>
          </div>
        </div>

        {/* Overworld View Switcher */}
        <nav aria-label="Overworld Views" className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            aria-pressed={overworldView === 'atlas3d'}
            onClick={() => setOverworldView('atlas3d')}
            className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
              overworldView === 'atlas3d'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>3D Galaxy</span>
          </button>
          <button
            type="button"
            aria-pressed={overworldView === 'matrix2d'}
            onClick={() => setOverworldView('matrix2d')}
            className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
              overworldView === 'matrix2d'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>2D Dependency Map</span>
          </button>
          <button
            type="button"
            aria-pressed={overworldView === 'pathfinder'}
            onClick={() => setOverworldView('pathfinder')}
            className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
              overworldView === 'pathfinder'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Waypoints className="w-3.5 h-3.5" />
            <span>Pathfinder</span>
          </button>
        </nav>

        {/* Utility Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Boss Trial"
            onClick={() => setActiveBossStage(bossStageToLaunch)}
            className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Boss Trial</span>
          </button>

          <button
            type="button"
            aria-label={`Play Recommended Quest: Grade ${nextRecommendedConcept.grade} ${nextRecommendedConcept.title}`}
            onClick={() => setActiveConceptId(nextRecommendedConcept.id)}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-[11px] sm:text-xs flex items-center gap-1 cursor-pointer shadow-md"
          >
            <Play className="w-3.5 h-3.5 fill-slate-950" />
            <span className="hidden sm:inline">Play G{nextRecommendedConcept.grade}</span>
          </button>

          <button
            type="button"
            data-testid="progression-mode-toggle"
            aria-label={progress.unlockAllMode ? 'Progression Mode: Open K–12' : 'Progression Mode: Campaign'}
            onClick={toggleUnlockAllMode}
            className={`px-2 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer border ${
              progress.unlockAllMode
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            {progress.unlockAllMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className="inline whitespace-nowrap">
              {progress.unlockAllMode ? 'Open K–12' : 'Campaign'}
            </span>
          </button>

          <button
            type="button"
            aria-label={progress.soundEnabled ? 'Mute Synth Audio' : 'Enable Synth Audio'}
            onClick={toggleSound}
            className="p-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 cursor-pointer border border-slate-700"
          >
            {progress.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label="Curriculum & Game Guide"
            onClick={() => setShowWelcomeModal(true)}
            className="p-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-cyan-300 cursor-pointer border border-slate-700"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Strip: Cognitive Realms + Strands */}
      <div className="flex items-center justify-between gap-2 px-0.5 overflow-x-auto custom-scrollbar">
        <div role="group" aria-label="Cognitive Realm Filters" className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-pressed={stageFilter === 'all'}
            onClick={() => setStageFilter('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer border whitespace-nowrap transition ${
              stageFilter === 'all'
                ? 'bg-white text-slate-950 border-white'
                : 'glass-card text-slate-300 hover:text-white'
            }`}
          >
            All K–12 (29)
          </button>
          {STAGE_ORDER.map((sId) => {
            const meta = STAGES_META[sId];
            const active = stageFilter === sId;
            return (
              <button
                key={sId}
                type="button"
                aria-pressed={active}
                onClick={() => setStageFilter(sId)}
                style={
                  active
                    ? { backgroundColor: meta.primaryColor, borderColor: meta.primaryColor, color: '#020617' }
                    : { borderColor: `${meta.primaryColor}45` }
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer border whitespace-nowrap transition ${
                  active ? '' : 'glass-card text-slate-200 hover:bg-slate-800/90'
                }`}
              >
                {meta.gradesLabel} · {meta.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-slate-400 hidden sm:inline" />
          <select
            aria-label="Filter by Math Strand"
            value={strandFilter}
            onChange={(e) => setStrandFilter(e.target.value as StrandId | 'all')}
            className="glass-card rounded-full px-2.5 py-1 text-[11px] text-slate-200 font-semibold focus:outline-none cursor-pointer"
          >
            <option value="all">All 6 Math Strands</option>
            {STRAND_ORDER.map((st) => (
              <option key={st} value={st}>
                {STRANDS_META[st].name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
};
