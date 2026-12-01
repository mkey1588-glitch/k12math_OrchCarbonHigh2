import React from 'react';
import { GameProvider, useGame } from './state/GameContext';
import { TopCommandBar } from './components/hud/TopCommandBar';
import { CampaignGoalBar } from './components/hud/CampaignGoalBar';
import { WelcomeOverlay } from './components/hud/WelcomeOverlay';
import { RealmBossModal } from './components/hud/RealmBossModal';
import { AstralAtlas3D } from './components/overworld/AstralAtlas3D';
import { KnowledgeGraph2D } from './components/overworld/KnowledgeGraph2D';
import { ConceptChamber } from './components/concept/ConceptChamber';
import { CampaignGateModal } from './components/concept/CampaignGateModal';

const NuminaShell: React.FC = () => {
  const {
    activeConcept,
    blockedEntry,
    overworldView,
    activeBossStage,
    setActiveBossStage,
  } = useGame();

  return (
    <div className="relative flex flex-col w-screen h-screen overflow-hidden bg-[#050814] text-slate-100 select-none">
      {/* Overworld View (TopCommandBar sits in flow above main so nothing occludes at any viewport) */}
      {!activeConcept && (
        <>
          <TopCommandBar />
          <CampaignGoalBar />
          <main className="flex-1 min-h-0 relative overflow-hidden">
            {overworldView === 'atlas3d' ? (
              <AstralAtlas3D />
            ) : (
              <KnowledgeGraph2D
                key={overworldView}
                initialTab={overworldView === 'pathfinder' ? 'pathfinder' : 'matrix'}
              />
            )}
          </main>
        </>
      )}

      {/* 4-Dimensional Concept Odyssey Chamber (only mounts when curriculum entry gate allows) */}
      {activeConcept && <ConceptChamber concept={activeConcept} />}

      {/* Unified Campaign Prerequisite Gate across Atlas, 2D Map, in-lesson links, deep links & live mode switch */}
      {blockedEntry && <CampaignGateModal decision={blockedEntry} />}

      {/* Welcome & Quick-Start Guide */}
      <WelcomeOverlay />

      {/* Realm Boss Synthesis Trial */}
      {activeBossStage && (
        <RealmBossModal
          stageId={activeBossStage}
          onClose={() => setActiveBossStage(null)}
        />
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <GameProvider>
      <NuminaShell />
    </GameProvider>
  );
};

export default App;
