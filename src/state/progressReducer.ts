import {
  CognitiveStageId,
  ConceptEvidence,
  DimensionKey,
  PlayerProgressState,
  RewardGrant,
  TransferOutcomeStatus,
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
  rewardLedger: {},
  untrackedXp: 0,
  untrackedShards: 0,
  campaignGoal: null,
  goalUpdatedAt: 0,
  modeUpdatedAt: 0,
  soundUpdatedAt: 0,
  unlockAllMode: true,
  soundEnabled: true,
  hasSeenWelcome: false,
};

const EVIDENCE_STATUS_RANK: Record<TransferOutcomeStatus, number> = {
  unstarted: 0,
  misconception_flagged: 1,
  assisted_practice: 2,
  transfer_verified: 3,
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

function sumRewardLedger(ledger: Record<string, RewardGrant>): RewardGrant {
  let xp = 0;
  let shards = 0;
  for (const grant of Object.values(ledger)) {
    if (!grant) continue;
    xp += grant.xp;
    shards += grant.shards;
  }
  return { xp, shards };
}

function inferLedgerFromLegacy(raw: Partial<PlayerProgressState>): Record<string, RewardGrant> {
  const inferred: Record<string, RewardGrant> = {};
  for (const [conceptId, dims] of Object.entries(raw.exploredDimensions ?? {})) {
    for (const dim of dims ?? []) {
      if (dim !== 'quest') {
        inferred[`dim:${conceptId}:${dim}`] = { xp: 25, shards: 1 };
      }
    }
  }
  for (const [conceptId, ev] of Object.entries(raw.conceptEvidence ?? {})) {
    if (ev?.transferVerified) {
      inferred[`transfer:${conceptId}`] = { xp: 50, shards: 2 };
    }
  }
  for (const [conceptId, stars] of Object.entries(raw.starsByConcept ?? {})) {
    if ((stars ?? 0) > 0) {
      inferred[`quest:${conceptId}`] = { xp: 100 + stars * 35, shards: stars * 2 };
    }
  }
  return inferred;
}

export function normalizeProgressState(
  raw: Partial<PlayerProgressState> | null | undefined
): PlayerProgressState {
  if (!raw) return DEFAULT_PROGRESS;
  const starsByConcept = { ...(raw.starsByConcept ?? {}) };
  const exploredDimensions: Record<string, DimensionKey[]> = {};
  for (const [cid, dims] of Object.entries(raw.exploredDimensions ?? {})) {
    exploredDimensions[cid] = Array.from(new Set(dims ?? []));
  }
  const conceptEvidence = { ...(raw.conceptEvidence ?? {}) };
  const bossClearedByStage = { ...(raw.bossClearedByStage ?? {}) };

  let rewardLedger: Record<string, RewardGrant>;
  let untrackedXp = raw.untrackedXp ?? 0;
  let untrackedShards = raw.untrackedShards ?? 0;

  if (raw.rewardLedger) {
    rewardLedger = { ...raw.rewardLedger };
  } else {
    rewardLedger = inferLedgerFromLegacy({
      exploredDimensions,
      conceptEvidence,
      starsByConcept,
    });
    const ledgerTotals = sumRewardLedger(rewardLedger);
    untrackedXp = Math.max(0, (raw.xp ?? 0) - ledgerTotals.xp);
    untrackedShards = Math.max(0, (raw.insightShards ?? 0) - ledgerTotals.shards);
  }

  const totals = sumRewardLedger(rewardLedger);

  return {
    ...DEFAULT_PROGRESS,
    ...raw,
    starsByConcept,
    exploredDimensions,
    conceptEvidence,
    bossClearedByStage,
    rewardLedger,
    untrackedXp,
    untrackedShards,
    campaignGoal: raw.campaignGoal ?? null,
    goalUpdatedAt: raw.goalUpdatedAt ?? raw.campaignGoal?.updatedAt ?? 0,
    modeUpdatedAt: raw.modeUpdatedAt ?? 0,
    soundUpdatedAt: raw.soundUpdatedAt ?? 0,
    xp: totals.xp + untrackedXp,
    insightShards: totals.shards + untrackedShards,
  };
}

export function readRawProgressFromStorage(): PlayerProgressState | null {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    return normalizeProgressState(JSON.parse(raw) as Partial<PlayerProgressState>);
  } catch {
    return null;
  }
}

export function loadProgressFromStorage(): PlayerProgressState {
  return readRawProgressFromStorage() ?? DEFAULT_PROGRESS;
}

function mergeSingleConceptEvidence(
  a: ConceptEvidence | undefined,
  b: ConceptEvidence | undefined
): ConceptEvidence {
  const ea = a ?? createEmptyConceptEvidence();
  const eb = b ?? createEmptyConceptEvidence();
  const transferVerified = Boolean(ea.transferVerified || eb.transferVerified);
  const rankA = EVIDENCE_STATUS_RANK[ea.status] ?? 0;
  const rankB = EVIDENCE_STATUS_RANK[eb.status] ?? 0;
  const status: TransferOutcomeStatus = transferVerified
    ? 'transfer_verified'
    : rankB >= rankA
    ? eb.status
    : ea.status;

  return {
    status,
    misconceptionCount: Math.max(ea.misconceptionCount ?? 0, eb.misconceptionCount ?? 0),
    assistedCorrectionCount: Math.max(
      ea.assistedCorrectionCount ?? 0,
      eb.assistedCorrectionCount ?? 0
    ),
    transferVerified,
    transferItemId: eb.transferItemId ?? ea.transferItemId,
    pendingTransferIndex: transferVerified
      ? null
      : eb.pendingTransferIndex ?? ea.pendingTransferIndex ?? null,
    lastFeedbackSummary: eb.lastFeedbackSummary ?? ea.lastFeedbackSummary,
  };
}

/**
 * Deterministically merges two progress snapshots from different tabs or storage:
 * - Preserves independent discoveries, stars, boss clears, and fraction evidence from both tabs
 * - De-duplicates identical dimension, transfer, quest, and boss rewards via rewardLedger
 * - Resolves explicit toggles (Campaign/Open mode, sound) by latest timestamp
 */
export function mergeProgressStates(
  first: PlayerProgressState,
  second: PlayerProgressState
): PlayerProgressState {
  const a = normalizeProgressState(first);
  const b = normalizeProgressState(second);

  const starsByConcept: Record<string, number> = { ...a.starsByConcept };
  for (const [cid, stars] of Object.entries(b.starsByConcept)) {
    starsByConcept[cid] = Math.max(starsByConcept[cid] ?? 0, stars ?? 0);
  }

  const exploredDimensions: Record<string, DimensionKey[]> = {};
  const dimKeys = new Set([
    ...Object.keys(a.exploredDimensions),
    ...Object.keys(b.exploredDimensions),
  ]);
  for (const cid of dimKeys) {
    exploredDimensions[cid] = Array.from(
      new Set([
        ...(a.exploredDimensions[cid] ?? []),
        ...(b.exploredDimensions[cid] ?? []),
      ])
    );
  }

  const bossClearedByStage: Record<string, boolean> = { ...a.bossClearedByStage };
  for (const [stageId, cleared] of Object.entries(b.bossClearedByStage)) {
    bossClearedByStage[stageId] = Boolean(bossClearedByStage[stageId] || cleared);
  }

  const conceptEvidence: Record<string, ConceptEvidence> = {};
  const evKeys = new Set([
    ...Object.keys(a.conceptEvidence),
    ...Object.keys(b.conceptEvidence),
  ]);
  for (const cid of evKeys) {
    conceptEvidence[cid] = mergeSingleConceptEvidence(
      a.conceptEvidence[cid],
      b.conceptEvidence[cid]
    );
  }

  const ledgerA = a.rewardLedger ?? {};
  const ledgerB = b.rewardLedger ?? {};
  const rewardLedger: Record<string, RewardGrant> = {};
  const ledgerKeys = new Set([...Object.keys(ledgerA), ...Object.keys(ledgerB)]);
  for (const key of ledgerKeys) {
    const ga = ledgerA[key];
    const gb = ledgerB[key];
    rewardLedger[key] = {
      xp: Math.max(ga?.xp ?? 0, gb?.xp ?? 0),
      shards: Math.max(ga?.shards ?? 0, gb?.shards ?? 0),
    };
  }

  const untrackedXp = Math.max(a.untrackedXp ?? 0, b.untrackedXp ?? 0);
  const untrackedShards = Math.max(a.untrackedShards ?? 0, b.untrackedShards ?? 0);
  const totals = sumRewardLedger(rewardLedger);

  const goalAtA = a.goalUpdatedAt ?? a.campaignGoal?.updatedAt ?? 0;
  const goalAtB = b.goalUpdatedAt ?? b.campaignGoal?.updatedAt ?? 0;
  const useBGoal = goalAtB >= goalAtA;

  const modeAtA = a.modeUpdatedAt ?? 0;
  const modeAtB = b.modeUpdatedAt ?? 0;
  const useBMode = modeAtB >= modeAtA;

  const soundAtA = a.soundUpdatedAt ?? 0;
  const soundAtB = b.soundUpdatedAt ?? 0;
  const useBSound = soundAtB >= soundAtA;

  return {
    starsByConcept,
    xp: totals.xp + untrackedXp,
    insightShards: totals.shards + untrackedShards,
    currentStreak: b.currentStreak,
    bestStreak: Math.max(a.bestStreak, b.bestStreak),
    exploredDimensions,
    conceptEvidence,
    bossClearedByStage,
    rewardLedger,
    untrackedXp,
    untrackedShards,
    campaignGoal: useBGoal ? (b.campaignGoal ?? null) : (a.campaignGoal ?? null),
    goalUpdatedAt: Math.max(goalAtA, goalAtB),
    unlockAllMode: useBMode ? b.unlockAllMode : a.unlockAllMode,
    modeUpdatedAt: Math.max(modeAtA, modeAtB),
    soundEnabled: useBSound ? b.soundEnabled : a.soundEnabled,
    soundUpdatedAt: Math.max(soundAtA, soundAtB),
    hasSeenWelcome: Boolean(a.hasSeenWelcome || b.hasSeenWelcome),
  };
}

export function applyDimensionExplored(
  state: PlayerProgressState,
  conceptId: string,
  dim: DimensionKey
): { nextState: PlayerProgressState; added: boolean } {
  const norm = normalizeProgressState(state);
  const existing = norm.exploredDimensions[conceptId] ?? [];
  const ledgerKey = `dim:${conceptId}:${dim}`;
  const alreadyRecorded =
    existing.includes(dim) || Boolean(norm.rewardLedger?.[ledgerKey]);

  if (alreadyRecorded) {
    if (existing.includes(dim)) {
      return { nextState: state, added: false };
    }
    return {
      added: false,
      nextState: {
        ...norm,
        exploredDimensions: {
          ...norm.exploredDimensions,
          [conceptId]: [...existing, dim],
        },
      },
    };
  }

  const nextLedger: Record<string, RewardGrant> = {
    ...(norm.rewardLedger ?? {}),
    [ledgerKey]: { xp: 25, shards: 1 },
  };
  const totals = sumRewardLedger(nextLedger);

  return {
    added: true,
    nextState: {
      ...norm,
      xp: totals.xp + (norm.untrackedXp ?? 0),
      insightShards: totals.shards + (norm.untrackedShards ?? 0),
      rewardLedger: nextLedger,
      exploredDimensions: {
        ...norm.exploredDimensions,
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
  const norm = normalizeProgressState(state);
  const prevEv = getConceptEvidence(norm, input.conceptId);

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
        ...norm,
        conceptEvidence: {
          ...norm.conceptEvidence,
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
        ...norm,
        conceptEvidence: {
          ...norm.conceptEvidence,
          [input.conceptId]: nextEv,
        },
      },
    };
  }

  // Independent first-attempt correct on a fresh transfer item -> Record Transfer Verified ONCE
  if (input.isTransferItem) {
    const ledgerKey = `transfer:${input.conceptId}`;
    const alreadyRewarded =
      prevEv.transferVerified || Boolean(norm.rewardLedger?.[ledgerKey]);

    if (alreadyRewarded) {
      const nextEv: ConceptEvidence = {
        ...prevEv,
        status: 'transfer_verified',
        transferVerified: true,
        pendingTransferIndex: null,
      };
      return {
        outcome: 'transfer_verified',
        newlyVerifiedTransfer: false,
        nextState: {
          ...norm,
          conceptEvidence: {
            ...norm.conceptEvidence,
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
    const nextLedger: Record<string, RewardGrant> = {
      ...(norm.rewardLedger ?? {}),
      [ledgerKey]: { xp: 50, shards: 2 },
    };
    const totals = sumRewardLedger(nextLedger);

    return {
      outcome: 'transfer_verified',
      newlyVerifiedTransfer: true,
      nextState: {
        ...norm,
        xp: totals.xp + (norm.untrackedXp ?? 0),
        insightShards: totals.shards + (norm.untrackedShards ?? 0),
        rewardLedger: nextLedger,
        conceptEvidence: {
          ...norm.conceptEvidence,
          [input.conceptId]: nextEv,
        },
      },
    };
  }

  return {
    outcome: 'standard_correct',
    newlyVerifiedTransfer: false,
    nextState: norm,
  };
}

export function applyQuestComplete(
  state: PlayerProgressState,
  conceptId: string,
  starsEarned: number,
  xpEarned: number
): PlayerProgressState {
  const norm = normalizeProgressState(state);
  const prevStars = norm.starsByConcept[conceptId] ?? 0;
  const bestStars = Math.max(prevStars, starsEarned);
  const dims = norm.exploredDimensions[conceptId] ?? [];
  const updatedDims = dims.includes('quest') ? dims : [...dims, 'quest' as DimensionKey];
  const prevEv = getConceptEvidence(norm, conceptId);
  const nextEv: ConceptEvidence = {
    ...prevEv,
    pendingTransferIndex: null,
  };

  const ledgerKey = `quest:${conceptId}`;
  const prevGrant = norm.rewardLedger?.[ledgerKey];
  const nextLedger: Record<string, RewardGrant> = {
    ...(norm.rewardLedger ?? {}),
    [ledgerKey]: {
      xp: Math.max(prevGrant?.xp ?? 0, xpEarned),
      shards: Math.max(prevGrant?.shards ?? 0, starsEarned * 2),
    },
  };
  const totals = sumRewardLedger(nextLedger);

  return {
    ...norm,
    starsByConcept: {
      ...norm.starsByConcept,
      [conceptId]: bestStars,
    },
    xp: totals.xp + (norm.untrackedXp ?? 0),
    insightShards: totals.shards + (norm.untrackedShards ?? 0),
    rewardLedger: nextLedger,
    exploredDimensions: {
      ...norm.exploredDimensions,
      [conceptId]: updatedDims,
    },
    conceptEvidence: {
      ...norm.conceptEvidence,
      [conceptId]: nextEv,
    },
  };
}

export function applyBossCleared(
  state: PlayerProgressState,
  stageId: CognitiveStageId,
  xpEarned: number
): PlayerProgressState {
  const norm = normalizeProgressState(state);
  const ledgerKey = `boss:${stageId}`;
  const prevGrant = norm.rewardLedger?.[ledgerKey];
  const nextLedger: Record<string, RewardGrant> = {
    ...(norm.rewardLedger ?? {}),
    [ledgerKey]: {
      xp: Math.max(prevGrant?.xp ?? 0, xpEarned),
      shards: Math.max(prevGrant?.shards ?? 0, 10),
    },
  };
  const totals = sumRewardLedger(nextLedger);

  return {
    ...norm,
    xp: totals.xp + (norm.untrackedXp ?? 0),
    insightShards: totals.shards + (norm.untrackedShards ?? 0),
    rewardLedger: nextLedger,
    bossClearedByStage: {
      ...norm.bossClearedByStage,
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
