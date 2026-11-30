import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CognitiveStageId,
  ConceptNode,
  DimensionKey,
  OverworldView,
  PlayerProgressState,
  StrandId,
} from '../types/curriculum';
import { ALL_CONCEPTS, getConceptById, GRAPH_INDEX } from '../data/curriculumIndex';
import { audioEngine } from '../utils/audioEngine';
import { findConceptualPath } from '../utils/dependencyGraph';

const STORAGE_KEY = 'numina_k12_save_v1';

const DEFAULT_PROGRESS: PlayerProgressState = {
  starsByConcept: {},
  xp: 0,
  insightShards: 0,
  currentStreak: 0,
  bestStreak: 0,
  exploredDimensions: {},
  bossClearedByStage: {},
  unlockAllMode: true,
  soundEnabled: true,
  hasSeenWelcome: false,
};

function loadProgress(): PlayerProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgressState>;
    return { ...DEFAULT_PROGRESS, ...parsed };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

interface GameContextValue {
  progress: PlayerProgressState;
  activeConcept: ConceptNode | null;
  activeChamberTab: DimensionKey;
  overworldView: OverworldView;
  stageFilter: CognitiveStageId | 'all';
  strandFilter: StrandId | 'all';
  hoveredNodeId: string | null;
  pinnedLineageId: string | null;
  pathStartId: string;
  pathTargetId: string;
  activeBossStage: CognitiveStageId | null;
  showWelcomeModal: boolean;
  totalStars: number;
  maxStars: number;
  architectLevel: number;
  architectRank: string;
  nextRecommendedConcept: ConceptNode;
  isConceptUnlocked: (conceptId: string) => boolean;
  setActiveConceptId: (id: string | null, initialTab?: DimensionKey) => void;
  setActiveChamberTab: (tab: DimensionKey) => void;
  setOverworldView: (view: OverworldView) => void;
  setStageFilter: (stage: CognitiveStageId | 'all') => void;
  setStrandFilter: (strand: StrandId | 'all') => void;
  setHoveredNodeId: (id: string | null) => void;
  setPinnedLineageId: (id: string | null) => void;
  setPathStartId: (id: string) => void;
  setPathTargetId: (id: string) => void;
  setActiveBossStage: (stage: CognitiveStageId | null) => void;
  setShowWelcomeModal: (open: boolean) => void;
  recordDimensionExplored: (conceptId: string, dim: DimensionKey) => void;
  recordQuestComplete: (conceptId: string, starsEarned: number, xpEarned: number) => void;
  recordBossCleared: (stageId: CognitiveStageId, xpEarned: number) => void;
  incrementStreak: (correct: boolean) => void;
  toggleUnlockAllMode: () => void;
  toggleSound: () => void;
  resetProgress: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

const RANKS = [
  'Starlight Initiate',
  'Meadow Counter',
  'Clockwork Tinkerer',
  'Vector Navigator',
  'Conic Sculptor',
  'Calculus Voyager',
  'Grand Astral Architect',
];

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgress] = useState<PlayerProgressState>(loadProgress);
  const [activeConceptId, setActiveConceptIdState] = useState<string | null>(null);
  const [activeChamberTab, setActiveChamberTab] = useState<DimensionKey>('lens');
  const [overworldView, setOverworldView] = useState<OverworldView>('atlas3d');
  const [stageFilter, setStageFilter] = useState<CognitiveStageId | 'all'>('all');
  const [strandFilter, setStrandFilter] = useState<StrandId | 'all'>('all');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [pinnedLineageId, setPinnedLineageId] = useState<string | null>(null);
  const [pathStartId, setPathStartId] = useState<string>('k-counting');
  const [pathTargetId, setPathTargetId] = useState<string>('g12-integrals');
  const [activeBossStage, setActiveBossStage] = useState<CognitiveStageId | null>(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(() => !loadProgress().hasSeenWelcome);

  useEffect(() => {
    audioEngine.setEnabled(progress.soundEnabled);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore quota errors
    }
  }, [progress]);

  const activeConcept = useMemo(
    () => (activeConceptId ? getConceptById(activeConceptId) ?? null : null),
    [activeConceptId]
  );

  const isConceptUnlocked = useCallback(
    (conceptId: string) => {
      if (progress.unlockAllMode) return true;
      const node = getConceptById(conceptId);
      if (!node) return false;
      if (node.prerequisites.length === 0) return true;
      return node.prerequisites.every((p) => (progress.starsByConcept[p.fromId] ?? 0) > 0);
    },
    [progress.unlockAllMode, progress.starsByConcept]
  );

  const setActiveConceptId = useCallback((id: string | null, initialTab: DimensionKey = 'lens') => {
    setActiveConceptIdState(id);
    if (id) {
      setActiveChamberTab(initialTab);
      audioEngine.playClick();
    }
  }, []);

  const recordDimensionExplored = useCallback((conceptId: string, dim: DimensionKey) => {
    setProgress((prev) => {
      const existing = prev.exploredDimensions[conceptId] ?? [];
      if (existing.includes(dim)) return prev;
      audioEngine.playDiscovery();
      return {
        ...prev,
        xp: prev.xp + 25,
        insightShards: prev.insightShards + 1,
        exploredDimensions: {
          ...prev.exploredDimensions,
          [conceptId]: [...existing, dim],
        },
      };
    });
  }, []);

  const recordQuestComplete = useCallback(
    (conceptId: string, starsEarned: number, xpEarned: number) => {
      setProgress((prev) => {
        const prevStars = prev.starsByConcept[conceptId] ?? 0;
        const bestStars = Math.max(prevStars, starsEarned);
        const dims = prev.exploredDimensions[conceptId] ?? [];
        const updatedDims = dims.includes('quest') ? dims : [...dims, 'quest' as DimensionKey];
        return {
          ...prev,
          starsByConcept: {
            ...prev.starsByConcept,
            [conceptId]: bestStars,
          },
          xp: prev.xp + xpEarned,
          insightShards: prev.insightShards + starsEarned * 2,
          exploredDimensions: {
            ...prev.exploredDimensions,
            [conceptId]: updatedDims,
          },
        };
      });
    },
    []
  );

  const recordBossCleared = useCallback((stageId: CognitiveStageId, xpEarned: number) => {
    setProgress((prev) => ({
      ...prev,
      xp: prev.xp + xpEarned,
      insightShards: prev.insightShards + 10,
      bossClearedByStage: {
        ...prev.bossClearedByStage,
        [stageId]: true,
      },
    }));
  }, []);

  const incrementStreak = useCallback((correct: boolean) => {
    setProgress((prev) => {
      const nextStreak = correct ? prev.currentStreak + 1 : 0;
      return {
        ...prev,
        currentStreak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
      };
    });
  }, []);

  const toggleUnlockAllMode = useCallback(() => {
    audioEngine.playClick();
    setProgress((prev) => ({ ...prev, unlockAllMode: !prev.unlockAllMode }));
  }, []);

  const toggleSound = useCallback(() => {
    setProgress((prev) => {
      const next = !prev.soundEnabled;
      audioEngine.setEnabled(next);
      if (next) audioEngine.playClick();
      return { ...prev, soundEnabled: next };
    });
  }, []);

  const dismissWelcome = useCallback((open: boolean) => {
    setShowWelcomeModal(open);
    if (!open) {
      setProgress((prev) => (prev.hasSeenWelcome ? prev : { ...prev, hasSeenWelcome: true }));
    }
  }, []);

  const resetProgress = useCallback(() => {
    setProgress({ ...DEFAULT_PROGRESS, hasSeenWelcome: true });
  }, []);

  const totalStars = useMemo(
    () => Object.values(progress.starsByConcept).reduce((acc, s) => acc + s, 0),
    [progress.starsByConcept]
  );
  const maxStars = ALL_CONCEPTS.length * 3;
  const architectLevel = Math.floor(progress.xp / 250) + 1;
  const architectRank = RANKS[Math.min(RANKS.length - 1, Math.floor((architectLevel - 1) / 2))];

  const nextRecommendedConcept = useMemo(() => {
    const unplayed = ALL_CONCEPTS.find(
      (c) => (progress.starsByConcept[c.id] ?? 0) === 0 && isConceptUnlocked(c.id)
    );
    return unplayed ?? ALL_CONCEPTS[0];
  }, [progress.starsByConcept, isConceptUnlocked]);

  // Keep pathStart/Target valid
  useEffect(() => {
    const path = findConceptualPath(pathStartId, pathTargetId, GRAPH_INDEX);
    if (path.length === 0 && pathStartId !== pathTargetId) {
      setPathStartId('k-counting');
    }
  }, [pathStartId, pathTargetId]);

  return (
    <GameContext.Provider
      value={{
        progress,
        activeConcept,
        activeChamberTab,
        overworldView,
        stageFilter,
        strandFilter,
        hoveredNodeId,
        pinnedLineageId,
        pathStartId,
        pathTargetId,
        activeBossStage,
        showWelcomeModal,
        totalStars,
        maxStars,
        architectLevel,
        architectRank,
        nextRecommendedConcept,
        isConceptUnlocked,
        setActiveConceptId,
        setActiveChamberTab,
        setOverworldView,
        setStageFilter,
        setStrandFilter,
        setHoveredNodeId,
        setPinnedLineageId,
        setPathStartId,
        setPathTargetId,
        setActiveBossStage,
        setShowWelcomeModal: dismissWelcome,
        recordDimensionExplored,
        recordQuestComplete,
        recordBossCleared,
        incrementStreak,
        toggleUnlockAllMode,
        toggleSound,
        resetProgress,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
