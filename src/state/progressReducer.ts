import {
  CognitiveStageId,
  ConceptEvidence,
  DimensionKey,
  PlayerProgressState,
} from '../types/curriculum';

export const PROGRESS_STORAGE_KEY = 'numina_k12_save_v1';

export const DEFAULT_PROGRESS: PlayerProgressState = {
  starsByConcept: {},
  xp: 0,
  insightShards: 0,
  currentStreak: 0,
  bestStreak: 0,
  exploredDimensions: {},
  conceptEvidence: {},
  bossClearedByStage: {},
  unlockAllMode: true,
  soundEnabled: true,
  hasSeenWelcome: false,
};

export function createEmptyConceptEvidence(): ConceptEvidence {
  return {
    status: 'unstarted',
    misconceptionCount: 0,
    assistedCorrectionCount: 0,
    transferVerified: false,
    pendingTransferIndex: null,
  };
}

export function getConceptEvidence(
  state: PlayerProgressState,
  conceptId: string
): ConceptEvidence {
  return state.conceptEvidence[conceptId] ?? createEmptyConceptEvidence();
}

export function normalizeProgressState(
  raw: Partial<PlayerProgressState> | null | undefined
): PlayerProgressState {
  if (!raw) return DEFAULT_PROGRESS;
  return {
    ...DEFAULT_PROGRESS,
    ...raw,
    starsByConcept: raw.starsByConcept ?? {},
    exploredDimensions: raw.exploredDimensions ?? {},
    conceptEvidence: raw.conceptEvidence ?? {},
    bossClearedByStage: raw.bossClearedByStage ?? {},
  };
}

export function loadProgressFromStorage(): PlayerProgressState {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    return normalizeProgressState(JSON.parse(raw) as Partial<PlayerProgressState>);
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function applyDimensionExplored(
  state: PlayerProgressState,
  conceptId: string,
  dim: DimensionKey
): { nextState: PlayerProgressState; added: boolean } {
  const existing = state.exploredDimensions[conceptId] ?? [];
  if (existing.includes(dim)) {
    return { nextState: state, added: false };
  }
  return {
    added: true,
    nextState: {
      ...state,
      xp: state.xp + 25,
      insightShards: state.insightShards + 1,
      exploredDimensions: {
        ...state.exploredDimensions,
        [conceptId]: [...existing, dim],
      },
    },
  };
}

export interface QuestionAttemptInput {
  conceptId: string;
  questionId: string;
  isCorrect: boolean;
  hadPriorErrorOrHintOnItem: boolean;
  isTransferItem: boolean;
  hasTransferBank: boolean;
  transferBankLength: number;
  feedbackSummary: string;
}

export function applyQuestionAttempt(
  state: PlayerProgressState,
  input: QuestionAttemptInput
): {
  nextState: PlayerProgressState;
  outcome: 'misconception' | 'assisted_practice' | 'transfer_verified' | 'standard_correct';
  newlyVerifiedTransfer: boolean;
} {
  const prevEv = getConceptEvidence(state, input.conceptId);

  if (!input.isCorrect) {
    const nextEv: ConceptEvidence = {
      ...prevEv,
      status: prevEv.transferVerified ? 'transfer_verified' : 'misconception_flagged',
      misconceptionCount: prevEv.misconceptionCount + 1,
      lastFeedbackSummary: input.feedbackSummary,
    };
    return {
      outcome: 'misconception',
      newlyVerifiedTransfer: false,
      nextState: {
        ...state,
        conceptEvidence: {
          ...state.conceptEvidence,
          [input.conceptId]: nextEv,
        },
      },
    };
  }

  // Correct after a prior error or hint -> Assisted Correction (Practice)
  if (input.hadPriorErrorOrHintOnItem) {
    const nextTransferIdx =
      input.hasTransferBank && input.transferBankLength > 0 && !prevEv.transferVerified
        ? input.isTransferItem
          ? ((prevEv.pendingTransferIndex ?? 0) + 1) % input.transferBankLength
          : prevEv.pendingTransferIndex ?? 0
        : null;

    const nextEv: ConceptEvidence = {
      ...prevEv,
      status: prevEv.transferVerified ? 'transfer_verified' : 'assisted_practice',
      assistedCorrectionCount: prevEv.assistedCorrectionCount + 1,
      pendingTransferIndex: nextTransferIdx,
      lastFeedbackSummary: input.feedbackSummary,
    };
    return {
      outcome: 'assisted_practice',
      newlyVerifiedTransfer: false,
      nextState: {
        ...state,
        conceptEvidence: {
          ...state.conceptEvidence,
          [input.conceptId]: nextEv,
        },
      },
    };
  }

  // Independent first-attempt correct on a fresh transfer item -> Record Transfer Verified ONCE
  if (input.isTransferItem) {
    if (prevEv.transferVerified) {
      const nextEv: ConceptEvidence = {
        ...prevEv,
        status: 'transfer_verified',
        pendingTransferIndex: null,
      };
      return {
        outcome: 'transfer_verified',
        newlyVerifiedTransfer: false,
        nextState: {
          ...state,
          conceptEvidence: {
            ...state.conceptEvidence,
            [input.conceptId]: nextEv,
          },
        },
      };
    }

    const nextEv: ConceptEvidence = {
      ...prevEv,
      status: 'transfer_verified',
      transferVerified: true,
      transferItemId: input.questionId,
      pendingTransferIndex: null,
      lastFeedbackSummary: input.feedbackSummary,
    };
    return {
      outcome: 'transfer_verified',
      newlyVerifiedTransfer: true,
      nextState: {
        ...state,
        xp: state.xp + 50,
        insightShards: state.insightShards + 2,
        conceptEvidence: {
          ...state.conceptEvidence,
          [input.conceptId]: nextEv,
        },
      },
    };
  }

  return {
    outcome: 'standard_correct',
    newlyVerifiedTransfer: false,
    nextState: state,
  };
}

export function applyQuestComplete(
  state: PlayerProgressState,
  conceptId: string,
  starsEarned: number,
  xpEarned: number
): PlayerProgressState {
  const prevStars = state.starsByConcept[conceptId] ?? 0;
  const bestStars = Math.max(prevStars, starsEarned);
  const dims = state.exploredDimensions[conceptId] ?? [];
  const updatedDims = dims.includes('quest') ? dims : [...dims, 'quest' as DimensionKey];
  const prevEv = getConceptEvidence(state, conceptId);
  const nextEv: ConceptEvidence = {
    ...prevEv,
    pendingTransferIndex: null,
  };
  return {
    ...state,
    starsByConcept: {
      ...state.starsByConcept,
      [conceptId]: bestStars,
    },
    xp: state.xp + xpEarned,
    insightShards: state.insightShards + starsEarned * 2,
    exploredDimensions: {
      ...state.exploredDimensions,
      [conceptId]: updatedDims,
    },
    conceptEvidence: {
      ...state.conceptEvidence,
      [conceptId]: nextEv,
    },
  };
}

export function applyBossCleared(
  state: PlayerProgressState,
  stageId: CognitiveStageId,
  xpEarned: number
): PlayerProgressState {
  return {
    ...state,
    xp: state.xp + xpEarned,
    insightShards: state.insightShards + 10,
    bossClearedByStage: {
      ...state.bossClearedByStage,
      [stageId]: true,
    },
  };
}

export function applyStreakUpdate(
  state: PlayerProgressState,
  correct: boolean
): PlayerProgressState {
  const nextStreak = correct ? state.currentStreak + 1 : 0;
  return {
    ...state,
    currentStreak: nextStreak,
    bestStreak: Math.max(state.bestStreak, nextStreak),
  };
}
