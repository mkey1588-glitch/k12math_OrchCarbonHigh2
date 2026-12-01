import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Box,
  CheckCircle2,
  GitBranch,
  PlayCircle,
  Star,
  Swords,
} from 'lucide-react';
import { ConceptNode, DimensionKey } from '../../types/curriculum';
import { STAGES_META, STRANDS_META } from '../../data/stagesMetadata';
import { getConceptById, GRAPH_INDEX } from '../../data/curriculumIndex';
import { useGame } from '../../state/GameContext';
import { UnderstandView } from './UnderstandView';
import { InteractiveLab2D } from './InteractiveLab2D';
import { InteractiveModel3D } from './InteractiveModel3D';
import { ChallengeArena } from './ChallengeArena';
import { EvidenceBanner } from './EvidenceBanner';
import { CampaignGoalBar } from '../hud/CampaignGoalBar';
import { audioEngine } from '../../utils/audioEngine';

interface ConceptChamberProps {
  concept: ConceptNode;
}

export const ConceptChamber: React.FC<ConceptChamberProps> = ({ concept }) => {
  const {
    progress,
    activeChamberTab,
    setActiveChamberTab,
    setActiveConceptId,
  } = useGame();

  const stageMeta = STAGES_META[concept.stage];
  const strandMeta = STRANDS_META[concept.strand];
  const explored = progress.exploredDimensions[concept.id] ?? [];
  const stars = progress.starsByConcept[concept.id] ?? 0;
  const children = GRAPH_INDEX.childrenById.get(concept.id) ?? [];

  const tabs: Array<{ key: DimensionKey; label: string; icon: React.ReactNode }> = [
    { key: 'lens', label: '1. Lenses & Real-Life', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'sim2d', label: '2. 2D Animation Lab', icon: <PlayCircle className="w-4 h-4" /> },
    { key: 'model3d', label: '3. 3D Model Studio', icon: <Box className="w-4 h-4" /> },
    { key: 'quest', label: '4. Play Quest', icon: <Swords className="w-4 h-4" /> },
  ];

  const switchTab = (tab: DimensionKey) => {
    audioEngine.playClick();
    setActiveChamberTab(tab);
  };

  return (
    <div className={`fixed inset-0 z-40 bg-gradient-to-br ${stageMeta.bgGradient} bg-[#050814] flex flex-col overflow-hidden`}>
      {/* Chamber Top Header */}
      <header className="glass-panel border-x-0 border-t-0 px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveConceptId(null)}
            className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer border border-slate-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Astral Atlas</span>
          </button>

          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{concept.iconEmoji}</span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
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
              <h2 className="text-base md:text-lg font-bold text-white leading-tight mt-0.5">
                {concept.title}
              </h2>
            </div>
          </div>
        </div>

        {/* 4D Mastery Pills & Stars */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-900/80 px-2.5 py-1 rounded-xl border border-slate-800">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-4 h-4 ${
                  s <= stars ? 'text-amber-300 fill-amber-300' : 'text-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="hidden xl:flex items-center gap-1.5 text-[11px] bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 mr-1">4D Mastery:</span>
            {tabs.map((t) => {
              const done = explored.includes(t.key);
              return (
                <span
                  key={t.key}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                    done ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  {done && <CheckCircle2 className="w-3 h-3" />}
                  {t.key.toUpperCase()}
                </span>
              );
            })}
          </div>
        </div>
      </header>

      {/* Dimension Switcher + Quick Lineage Teleport Strip */}
      <div className="px-4 md:px-6 py-2.5 border-b border-slate-800/80 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const active = activeChamberTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => switchTab(t.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 shadow-lg shadow-cyan-500/20'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Lineage Quick-Teleport */}
        <div className="hidden lg:flex items-center gap-2 text-[11px]">
          <GitBranch className="w-3.5 h-3.5 text-amber-300" />
          {concept.prerequisites.slice(0, 2).map((p) => {
            const parent = getConceptById(p.fromId);
            if (!parent) return null;
            return (
              <button
                key={p.fromId}
                type="button"
                onClick={() => setActiveConceptId(parent.id)}
                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/25 text-amber-200 cursor-pointer"
                title={`Prerequisite: ${p.whyNeeded}`}
              >
                ← G{parent.grade} {parent.title.split(':')[0]}
              </button>
            );
          })}
          {children.slice(0, 1).map((ch) => {
            const next = getConceptById(ch.toId);
            if (!next) return null;
            return (
              <button
                key={ch.toId}
                type="button"
                onClick={() => setActiveConceptId(next.id)}
                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/25 text-emerald-200 cursor-pointer"
                title={`Unlocks: ${ch.whyNeeded}`}
              >
                G{next.grade} {next.title.split(':')[0]} →
              </button>
            );
          })}
        </div>
      </div>

      {/* Persistent Campaign Goal Tracker (shows resume/exit controls while completing prerequisites) */}
      <CampaignGoalBar />

      {/* Main Scrollable Dimension Viewport */}
      <main className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3 sm:px-4 md:px-6 pt-4">
        <div className="max-w-6xl mx-auto">
          <EvidenceBanner concept={concept} />
          {activeChamberTab === 'lens' && (
            <UnderstandView concept={concept} onSwitchTab={(t) => switchTab(t)} />
          )}
          {activeChamberTab === 'sim2d' && (
            <InteractiveLab2D concept={concept} onGoTo3D={() => switchTab('model3d')} />
          )}
          {activeChamberTab === 'model3d' && (
            <InteractiveModel3D concept={concept} onGoToQuest={() => switchTab('quest')} />
          )}
          {activeChamberTab === 'quest' && (
            <ChallengeArena
              concept={concept}
              onExitToAtlas={() => setActiveConceptId(null)}
            />
          )}
        </div>
      </main>
    </div>
  );
};
