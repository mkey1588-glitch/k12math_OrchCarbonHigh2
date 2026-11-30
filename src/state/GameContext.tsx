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
import {
  applyBossCleared,
  applyDimensionExplored,
  applyQuestComplete,
  applyQuestionAttempt,
  applyStreakUpdate,
  DEFAULT_PROGRESS,
  loadProgressFromStorage,
  normalizeProgressState,
  PROGRESS_STORAGE_KEY,
  QuestionAttemptInput,
} from './progressReducer';

function readInitialRouteState(): {
  view: OverworldView;
  conceptId: string | null;
  tab: DimensionKey;
  selectedId: string;
} {
  if (typeof window === 'undefined') {
    return { view: 'atlas3d', conceptId: null, tab: 'lens', selectedId: 'g3-fractions-intro' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const view: OverworldView =
    rawView === 'matrix2d' || rawView === 'pathfinder' || rawView === 'atlas3d'
      ? rawView
      : 'atlas3d';

  const rawConcept = params.get('concept');
  const validConcept = rawConcept && getConceptById(rawConcept) ? rawConcept : null;

  const rawTab = params.get('tab');
  const tab: DimensionKey =
    rawTab === 'lens' || rawTab === 'sim2d' || rawTab === 'model3d' || rawTab === 'quest'
      ? rawTab
      : 'lens';

  const rawSelected = params.get('selected');
  const selectedId =
    rawSelected && getConceptById(rawSelected)
      ? rawSelected
      : validConcept ?? 'g3-fractions-intro';

  return { view, conceptId: validConcept, tab, selectedId };
}

interface GameContextValue {
  progress: PlayerProgressState;
  activeConcept: ConceptNode | null;
  selectedConceptId: string;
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
  setSelectedConceptId: (id: string) => void;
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
  recordDimensionExplored: (conceptId: string, dim: DimensionKey) => boolean;
  recordQuestionAttempt: (input: QuestionAttemptInput) => {
    outcome: 'misconception' | 'assisted_practice' | 'transfer_verified' | 'standard_correct';
    newlyVerifiedTransfer: boolean;
  };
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
  const initialRoute = useMemo(() => readInitialRouteState(), []);

  const [progress, setProgress] = useState<PlayerProgressState>(loadProgressFromStorage);
  const [activeConceptId, setActiveConceptIdState] = useState<string | null>(initialRoute.conceptId);
  const [selectedConceptId, setSelectedConceptIdState] = useState<string>(initialRoute.selectedId);
  const [activeChamberTab, setActiveChamberTab] = useState<DimensionKey>(initialRoute.tab);
  const [overworldView, setOverworldView] = useState<OverworldView>(initialRoute.view);
  const [stageFilter, setStageFilter] = useState<CognitiveStageId | 'all'>('all');
  const [strandFilter, setStrandFilter] = useState<StrandId | 'all'>('all');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [pinnedLineageId, setPinnedLineageId] = useState<string | null>(null);
  const [pathStartId, setPathStartId] = useState<string>('k-counting');
  const [pathTargetId, setPathTargetId] = useState<string>('g12-integrals');
  const [activeBossStage, setActiveBossStage] = useState<CognitiveStageId | null>(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(
    () => !loadProgressFromStorage().hasSeenWelcome && !initialRoute.conceptId
  );

  // Persist progress atomically & keep audio synced
  const updateProgress = useCallback(
    (updater: (prev: PlayerProgressState) => PlayerProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        try {
          localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore quota errors
        }
        return next;
      });
    },
    []
  );

  useEffect(() => {
    audioEngine.setEnabled(progress.soundEnabled);
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore
    }
  }, [progress]);

  // Multi-tab live sync via storage & window focus events
  useEffect(() => {
    const syncFromStorage = () => {
      const latest = loadProgressFromStorage();
      setProgress((prev) => {
        const prevJson = JSON.stringify(prev);
        const nextJson = JSON.stringify(latest);
        return prevJson === nextJson ? prev : normalizeProgressState(latest);
      });
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROGRESS_STORAGE_KEY) {
        syncFromStorage();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', syncFromStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', syncFromStorage);
    };
  }, []);

  // Sync URL query params for reproducible reload across views & chambers
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (overworldView !== 'atlas3d') {
      params.set('view', overworldView);
    }
    if (activeConceptId) {
      params.set('concept', activeConceptId);
      params.set('tab', activeChamberTab);
    } else if (selectedConceptId && selectedConceptId !== 'g3-fractions-intro') {
      params.set('selected', selectedConceptId);
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [overworldView, activeConceptId, activeChamberTab, selectedConceptId]);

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

  const setSelectedConceptId = useCallback((id: string) => {
    if (getConceptById(id)) {
      setSelectedConceptIdState(id);
    }
  }, []);

  const setActiveConceptId = useCallback((id: string | null, initialTab: DimensionKey = 'lens') => {
    setActiveConceptIdState(id);
    if (id) {
      setSelectedConceptIdState(id);
      setActiveChamberTab(initialTab);
      audioEngine.playClick();
    }
  }, []);

  const recordDimensionExplored = useCallback(
    (conceptId: string, dim: DimensionKey): boolean => {
      let wasAdded = false;
      updateProgress((prev) => {
        const res = applyDimensionExplored(prev, conceptId, dim);
        wasAdded = res.added;
        if (res.added) audioEngine.playDiscovery();
        return res.nextState;
      });
      return wasAdded;
    },
    [updateProgress]
  );

  const recordQuestionAttempt = useCallback(
    (input: QuestionAttemptInput) => {
      let result: {
        outcome: 'misconception' | 'assisted_practice' | 'transfer_verified' | 'standard_correct';
        newlyVerifiedTransfer: boolean;
      } = { outcome: 'standard_correct', newlyVerifiedTransfer: false };

      updateProgress((prev) => {
        const res = applyQuestionAttempt(prev, input);
        result = {
          outcome: res.outcome,
          newlyVerifiedTransfer: res.newlyVerifiedTransfer,
        };
        return res.nextState;
      });
      return result;
    },
    [updateProgress]
  );

  const recordQuestComplete = useCallback(
    (conceptId: string, starsEarned: number, xpEarned: number) => {
      updateProgress((prev) => applyQuestComplete(prev, conceptId, starsEarned, xpEarned));
    },
    [updateProgress]
  );

  const recordBossCleared = useCallback(
    (stageId: CognitiveStageId, xpEarned: number) => {
      updateProgress((prev) => applyBossCleared(prev, stageId, xpEarned));
    },
    [updateProgress]
  );

  const incrementStreak = useCallback(
    (correct: boolean) => {
      updateProgress((prev) => applyStreakUpdate(prev, correct));
    },
    [updateProgress]
  );

  const toggleUnlockAllMode = useCallback(() => {
    audioEngine.playClick();
    updateProgress((prev) => ({ ...prev, unlockAllMode: !prev.unlockAllMode }));
  }, [updateProgress]);

  const toggleSound = useCallback(() => {
    updateProgress((prev) => {
      const next = !prev.soundEnabled;
      audioEngine.setEnabled(next);
      if (next) audioEngine.playClick();
      return { ...prev, soundEnabled: next };
    });
  }, [updateProgress]);

  const dismissWelcome = useCallback(
    (open: boolean) => {
      setShowWelcomeModal(open);
      if (!open) {
        updateProgress((prev) => (prev.hasSeenWelcome ? prev : { ...prev, hasSeenWelcome: true }));
      }
    },
    [updateProgress]
  );

  const resetProgress = useCallback(() => {
    updateProgress(() => ({ ...DEFAULT_PROGRESS, hasSeenWelcome: true }));
  }, [updateProgress]);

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
        selectedConceptId,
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
        setSelectedConceptId,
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
        recordQuestionAttempt,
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
