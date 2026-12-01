import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
  CurriculumEntryDecision,
  evaluateCurriculumEntry,
  isNodeUnlocked,
} from '../utils/curriculumGate';
import {
  applyBossCleared,
  applyDimensionExplored,
  applyQuestComplete,
  applyQuestionAttempt,
  applyStreakUpdate,
  DEFAULT_PROGRESS,
  loadProgressFromStorage,
  mergeProgressStates,
  PROGRESS_STORAGE_KEY,
  QuestionAttemptInput,
  readRawProgressFromStorage,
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
  blockedEntry: CurriculumEntryDecision | null;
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
  setCampaignGoal: (targetConceptId: string, requestedTab?: DimensionKey) => void;
  clearCampaignGoal: () => void;
  startPrerequisiteForGoal: (targetConceptId: string, prereqConceptId: string) => void;
  resumeCampaignGoal: () => void;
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
  const progressRef = useRef<PlayerProgressState>(progress);
  progressRef.current = progress;
  const [requestedConceptId, setRequestedConceptId] = useState<string | null>(
    initialRoute.conceptId
  );
  const [selectedConceptId, setSelectedConceptIdState] = useState<string>(initialRoute.selectedId);
  const [activeChamberTab, setActiveChamberTab] = useState<DimensionKey>(initialRoute.tab);
  const activeChamberTabRef = useRef<DimensionKey>(activeChamberTab);
  activeChamberTabRef.current = activeChamberTab;
  const [overworldView, setOverworldView] = useState<OverworldView>(initialRoute.view);
  const overworldViewRef = useRef<OverworldView>(overworldView);
  overworldViewRef.current = overworldView;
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

  // Atomic read-merge-write outside React StrictMode updater callbacks
  // so mutations run strictly once and concurrent tabs never clobber each other
  const updateProgress = useCallback(
    (updater: (prev: PlayerProgressState) => PlayerProgressState) => {
      const storageSnap = readRawProgressFromStorage();
      const base = storageSnap
        ? mergeProgressStates(storageSnap, progressRef.current)
        : progressRef.current;
      const mutated = updater(base);
      const next = storageSnap ? mergeProgressStates(storageSnap, mutated) : mutated;
      progressRef.current = next;
      try {
        localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      setProgress(next);
    },
    []
  );

  useEffect(() => {
    audioEngine.setEnabled(progress.soundEnabled);
  }, [progress.soundEnabled]);

  // Multi-tab live sync via storage & window focus events (merges instead of clobbering)
  useEffect(() => {
    const syncFromStorage = () => {
      const storageSnap = readRawProgressFromStorage();
      if (!storageSnap) return;
      const merged = mergeProgressStates(progressRef.current, storageSnap);
      if (JSON.stringify(progressRef.current) !== JSON.stringify(merged)) {
        progressRef.current = merged;
        setProgress(merged);
      }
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

  // Sync URL query params for reproducible reload across views & chambers (never alters saved mode)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (overworldView !== 'atlas3d') {
      params.set('view', overworldView);
    }
    if (requestedConceptId) {
      params.set('concept', requestedConceptId);
      params.set('tab', activeChamberTab);
    } else if (selectedConceptId && selectedConceptId !== 'g3-fractions-intro') {
      params.set('selected', selectedConceptId);
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [overworldView, requestedConceptId, activeChamberTab, selectedConceptId]);

  const entryDecision = useMemo(
    () => evaluateCurriculumEntry(requestedConceptId, progress),
    [requestedConceptId, progress]
  );

  const activeConcept = entryDecision.allowed ? entryDecision.concept : null;
  const blockedEntry =
    requestedConceptId && !entryDecision.allowed && entryDecision.concept
      ? entryDecision
      : null;

  const isConceptUnlocked = useCallback(
    (conceptId: string) => isNodeUnlocked(conceptId, progress),
    [progress]
  );

  const setSelectedConceptId = useCallback((id: string) => {
    if (getConceptById(id)) {
      setSelectedConceptIdState(id);
    }
  }, []);

  const setActiveConceptId = useCallback((id: string | null, initialTab?: DimensionKey) => {
    if (id === null) {
      setRequestedConceptId(null);
      return;
    }
    if (!getConceptById(id)) return;
    const goal = progressRef.current.campaignGoal;
    const resolvedTab: DimensionKey =
      initialTab ?? (goal?.targetConceptId === id ? goal.requestedTab : 'lens');
    setSelectedConceptIdState(id);
    setActiveChamberTab(resolvedTab);
    setRequestedConceptId(id);
    audioEngine.playClick();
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

  const setCampaignGoal = useCallback(
    (targetConceptId: string, requestedTab?: DimensionKey) => {
      if (!getConceptById(targetConceptId)) return;
      audioEngine.playClick();
      const now = Date.now();
      const tabToSave = requestedTab ?? activeChamberTabRef.current;
      const originView = overworldViewRef.current;
      updateProgress((prev) => ({
        ...prev,
        campaignGoal: {
          targetConceptId,
          requestedTab: tabToSave,
          originView,
          updatedAt: now,
        },
        goalUpdatedAt: now,
      }));
    },
    [updateProgress]
  );

  const clearCampaignGoal = useCallback(() => {
    audioEngine.playClick();
    const now = Date.now();
    updateProgress((prev) => ({
      ...prev,
      campaignGoal: null,
      goalUpdatedAt: now,
    }));
  }, [updateProgress]);

  const startPrerequisiteForGoal = useCallback(
    (targetConceptId: string, prereqConceptId: string) => {
      if (!getConceptById(prereqConceptId)) return;
      const existing = progressRef.current.campaignGoal;
      if (!existing && getConceptById(targetConceptId)) {
        const now = Date.now();
        const tabToSave = activeChamberTabRef.current;
        const originView = overworldViewRef.current;
        updateProgress((prev) => ({
          ...prev,
          campaignGoal: {
            targetConceptId,
            requestedTab: tabToSave,
            originView,
            updatedAt: now,
          },
          goalUpdatedAt: now,
        }));
      }
      setActiveConceptId(prereqConceptId, 'lens');
    },
    [updateProgress, setActiveConceptId]
  );

  const resumeCampaignGoal = useCallback(() => {
    const goal = progressRef.current.campaignGoal;
    if (!goal || !getConceptById(goal.targetConceptId)) return;
    setOverworldView(goal.originView);
    setActiveConceptId(goal.targetConceptId, goal.requestedTab);
  }, [setActiveConceptId]);

  const toggleUnlockAllMode = useCallback(() => {
    audioEngine.playClick();
    updateProgress((prev) => ({
      ...prev,
      unlockAllMode: !prev.unlockAllMode,
      modeUpdatedAt: Date.now(),
    }));
  }, [updateProgress]);

  const toggleSound = useCallback(() => {
    updateProgress((prev) => {
      const next = !prev.soundEnabled;
      audioEngine.setEnabled(next);
      if (next) audioEngine.playClick();
      return { ...prev, soundEnabled: next, soundUpdatedAt: Date.now() };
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
    const fresh: PlayerProgressState = {
      ...DEFAULT_PROGRESS,
      hasSeenWelcome: true,
      modeUpdatedAt: Date.now(),
      soundUpdatedAt: Date.now(),
    };
    progressRef.current = fresh;
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
    setProgress(fresh);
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
        blockedEntry,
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
        setCampaignGoal,
        clearCampaignGoal,
        startPrerequisiteForGoal,
        resumeCampaignGoal,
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
