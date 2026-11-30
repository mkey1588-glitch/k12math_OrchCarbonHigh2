import React from 'react';
import { GameProvider, useGame } from './state/GameContext';
import { TopCommandBar } from './components/hud/TopCommandBar';
import { WelcomeOverlay } from './components/hud/WelcomeOverlay';
import { RealmBossModal } from './components/hud/RealmBossModal';
import { AstralAtlas3D } from './components/overworld/AstralAtlas3D';
import { KnowledgeGraph2D } from './components/overworld/KnowledgeGraph2D';
import { ConceptChamber } from './components/concept/ConceptChamber';

const NuminaShell: React.FC = () => {
  const {
    activeConcept,
    overworldView,
    activeBossStage,
    setActiveBossStage,
  } = useGame();

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050814] text-slate-100 select-none">
      {/* Overworld View (unmounted when ConceptChamber is open to keep only 1 WebGL context active) */}
      {!activeConcept && (
        <>
          <TopCommandBar />
          <main className="w-full h-full">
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

      {/* 4-Dimensional Concept Odyssey Chamber */}
      {activeConcept && <ConceptChamber concept={activeConcept} />}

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
