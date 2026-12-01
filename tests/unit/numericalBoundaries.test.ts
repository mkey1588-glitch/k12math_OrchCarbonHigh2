import { describe, expect, it } from 'vitest';
import {
  clampRectCount,
  clampUpperLimit,
  computeRiemannExperiment,
  INTEGRAL_MAX_B,
  INTEGRAL_MAX_RECTS,
  INTEGRAL_MIN_B,
  INTEGRAL_MIN_RECTS,
} from '../../src/utils/riemannCalc';
import {
  applyDimensionExplored,
  applyQuestComplete,
  applyQuestionAttempt,
  DEFAULT_PROGRESS,
  mergeProgressStates,
  normalizeProgressState,
} from '../../src/state/progressReducer';
import {
  evaluateCurriculumEntry,
  simulateCampaignReachability,
} from '../../src/utils/curriculumGate';
import { ALL_CONCEPTS } from '../../src/data/curriculumIndex';

describe('Riemann Integration Numerical Boundaries', () => {
  it('computes exact Left, Midpoint, Right, Trapezoid, and Exact values for b=3, N=6 within 0.0001', () => {
    const left = computeRiemannExperiment({ upperB: 3, nRects: 6, method: 'left' });
    const mid = computeRiemannExperiment({ upperB: 3, nRects: 6, method: 'midpoint' });
    const right = computeRiemannExperiment({ upperB: 3, nRects: 6, method: 'right' });
    const trap = computeRiemannExperiment({ upperB: 3, nRects: 6, method: 'trapezoid' });

    expect(Math.abs(left.exact - 4.65)).toBeLessThanOrEqual(0.0001);
    expect(Math.abs(left.approximation - 3.9063)).toBeLessThanOrEqual(0.0001);
    expect(Math.abs(mid.approximation - 4.6281)).toBeLessThanOrEqual(0.0001);
    expect(Math.abs(right.approximation - 5.4813)).toBeLessThanOrEqual(0.0001);
    expect(Math.abs(trap.approximation - 4.6938)).toBeLessThanOrEqual(0.0001);

    expect(left.exactFormatted).toBe('4.6500');
    expect(left.approxFormatted).toBe('3.9063');
    expect(mid.approxFormatted).toBe('4.6281');
    expect(right.approxFormatted).toBe('5.4813');
    expect(trap.approxFormatted).toBe('4.6938');
    expect(trap.slices).toHaveLength(6);
  });

  it('computes b=3.8, N=8 midpoint, exact, and error accurately', () => {
    const res = computeRiemannExperiment({ upperB: 3.8, nRects: 8, method: 'midpoint' });
    expect(res.approxFormatted).toBe('8.2767');
    expect(res.exactFormatted).toBe('8.3017');
    expect(res.errorFormatted).toBe('0.0250');
    expect(res.intervalText).toBe('[0, 3.8]');
    expect(res.formulaText).toBe('0.35x² + 0.5');
  });

  it('returns zero approximation, exact value, and error for all methods at b=0', () => {
    for (const method of ['left', 'midpoint', 'right', 'trapezoid'] as const) {
      const res = computeRiemannExperiment({ upperB: 0, nRects: 8, method });
      expect(res.approximation).toBe(0);
      expect(res.exact).toBe(0);
      expect(res.absoluteError).toBe(0);
      expect(res.approxFormatted).toBe('0.0000');
      expect(res.exactFormatted).toBe('0.0000');
      expect(res.errorFormatted).toBe('0.0000');
      expect(res.intervalText).toBe('[0, 0]');
      expect(res.slices).toHaveLength(0);
    }
  });

  it('enforces documented N=4..120 and b=0..3.8 boundaries', () => {
    expect(clampRectCount(1)).toBe(INTEGRAL_MIN_RECTS);
    expect(clampRectCount(4)).toBe(4);
    expect(clampRectCount(120)).toBe(120);
    expect(clampRectCount(500)).toBe(INTEGRAL_MAX_RECTS);

    expect(clampUpperLimit(-2)).toBe(INTEGRAL_MIN_B);
    expect(clampUpperLimit(0)).toBe(0);
    expect(clampUpperLimit(3.8)).toBe(3.8);
    expect(clampUpperLimit(9)).toBe(INTEGRAL_MAX_B);
  });
});

describe('Progress & Fraction Transfer Evidence Reducer', () => {
  it('prevents duplicate XP/shard rewards when revisiting an explored dimension', () => {
    const first = applyDimensionExplored(DEFAULT_PROGRESS, 'g3-fractions-intro', 'sim2d');
    expect(first.added).toBe(true);
    expect(first.nextState.xp).toBe(25);
    expect(first.nextState.insightShards).toBe(1);

    const revisit = applyDimensionExplored(first.nextState, 'g3-fractions-intro', 'sim2d');
    expect(revisit.added).toBe(false);
    expect(revisit.nextState.xp).toBe(25);
    expect(revisit.nextState.insightShards).toBe(1);
    expect(revisit.nextState).toBe(first.nextState);
  });

  it('distinguishes misconception, assisted correction practice, and single-award independent transfer', () => {
    // 1. Misconception flagged
    const step1 = applyQuestionAttempt(DEFAULT_PROGRESS, {
      conceptId: 'g3-fractions-intro',
      questionId: 'g3f-1',
      isCorrect: false,
      hadPriorErrorOrHintOnItem: false,
      isTransferItem: false,
      hasTransferBank: true,
      transferBankLength: 3,
      feedbackSummary: '1/6 < 1/3',
    });
    expect(step1.outcome).toBe('misconception');
    expect(step1.nextState.conceptEvidence['g3-fractions-intro'].status).toBe('misconception_flagged');
    expect(step1.nextState.conceptEvidence['g3-fractions-intro'].misconceptionCount).toBe(1);

    // 2. Assisted correction (Practice)
    const step2 = applyQuestionAttempt(step1.nextState, {
      conceptId: 'g3-fractions-intro',
      questionId: 'g3f-1',
      isCorrect: true,
      hadPriorErrorOrHintOnItem: true,
      isTransferItem: false,
      hasTransferBank: true,
      transferBankLength: 3,
      feedbackSummary: '1/3 > 1/6',
    });
    expect(step2.outcome).toBe('assisted_practice');
    expect(step2.nextState.conceptEvidence['g3-fractions-intro'].status).toBe('assisted_practice');
    expect(step2.nextState.conceptEvidence['g3-fractions-intro'].assistedCorrectionCount).toBe(1);
    expect(step2.nextState.conceptEvidence['g3-fractions-intro'].pendingTransferIndex).toBe(0);

    // 3. Independent first-attempt transfer recorded once
    const step3 = applyQuestionAttempt(step2.nextState, {
      conceptId: 'g3-fractions-intro',
      questionId: 'g3f-transfer-1',
      isCorrect: true,
      hadPriorErrorOrHintOnItem: false,
      isTransferItem: true,
      hasTransferBank: true,
      transferBankLength: 3,
      feedbackSummary: '1/4 > 1/8',
    });
    expect(step3.outcome).toBe('transfer_verified');
    expect(step3.newlyVerifiedTransfer).toBe(true);
    expect(step3.nextState.conceptEvidence['g3-fractions-intro'].transferVerified).toBe(true);
    expect(step3.nextState.xp).toBe(50);

    // 4. Re-answering transfer item does NOT duplicate reward
    const step4 = applyQuestionAttempt(step3.nextState, {
      conceptId: 'g3-fractions-intro',
      questionId: 'g3f-transfer-1',
      isCorrect: true,
      hadPriorErrorOrHintOnItem: false,
      isTransferItem: true,
      hasTransferBank: true,
      transferBankLength: 3,
      feedbackSummary: '1/4 > 1/8',
    });
    expect(step4.newlyVerifiedTransfer).toBe(false);
    expect(step4.nextState.xp).toBe(50);
  });

  it('enforces unified Campaign prerequisites and surfaces available foundations for g12-integrals', () => {
    const campaignFresh = { ...DEFAULT_PROGRESS, unlockAllMode: false };
    const blocked = evaluateCurriculumEntry('g12-integrals', campaignFresh);
    expect(blocked.allowed).toBe(false);
    expect(blocked.mode).toBe('campaign');
    expect(blocked.unmetPrerequisites.map((p) => p.node.id)).toEqual([
      'g12-derivatives',
      'g11-sequences-series',
      'g5-volume-coords',
    ]);
    expect(blocked.availableToStart.map((n) => n.id)).toContain('k-counting');
    expect(blocked.availableToStart.map((n) => n.id)).toContain('k-shapes');

    // Partial declared prerequisites still keep g12-integrals locked
    const partial = evaluateCurriculumEntry('g12-integrals', {
      ...campaignFresh,
      starsByConcept: {
        'g5-volume-coords': 2,
        'g11-sequences-series': 3,
      },
    });
    expect(partial.allowed).toBe(false);
    expect(partial.unmetPrerequisites.map((p) => p.node.id)).toEqual(['g12-derivatives']);

    // Completing all 3 declared prerequisites unlocks g12-integrals in Campaign mode
    const unlocked = evaluateCurriculumEntry('g12-integrals', {
      ...campaignFresh,
      starsByConcept: {
        'g5-volume-coords': 2,
        'g11-sequences-series': 3,
        'g12-derivatives': 3,
      },
    });
    expect(unlocked.allowed).toBe(true);
    expect(unlocked.unmetPrerequisites).toHaveLength(0);

    // Open K-12 always permits direct entry
    const open = evaluateCurriculumEntry('g12-integrals', {
      ...DEFAULT_PROGRESS,
      unlockAllMode: true,
    });
    expect(open.allowed).toBe(true);
  });

  it('merges concurrent two-tab progress without losing records or duplicating repeat rewards', () => {
    const tab1Explored = applyDimensionExplored(
      DEFAULT_PROGRESS,
      'g3-fractions-intro',
      'sim2d'
    ).nextState;
    const tab1Done = applyQuestionAttempt(tab1Explored, {
      conceptId: 'g3-fractions-intro',
      questionId: 'g3f-transfer-1',
      isCorrect: true,
      hadPriorErrorOrHintOnItem: false,
      isTransferItem: true,
      hasTransferBank: true,
      transferBankLength: 3,
      feedbackSummary: '1/4 > 1/8',
    }).nextState;

    // Tab 2 started before Tab 1 wrote: explores k-counting AND revisits g3-fractions-intro sim2d
    const tab2A = applyDimensionExplored(DEFAULT_PROGRESS, 'k-counting', 'sim2d').nextState;
    const tab2B = applyDimensionExplored(tab2A, 'g3-fractions-intro', 'sim2d').nextState;
    const tab2Done = applyQuestComplete(tab2B, 'k-counting', 3, 205);

    const merged = mergeProgressStates(tab1Done, tab2Done);
    expect(merged.exploredDimensions['g3-fractions-intro']).toEqual(['sim2d']);
    expect(merged.exploredDimensions['k-counting']).toEqual(['sim2d', 'quest']);
    expect(merged.conceptEvidence['g3-fractions-intro'].transferVerified).toBe(true);
    expect(merged.starsByConcept['k-counting']).toBe(3);
    // Exact de-duplicated total: 25 (g3 sim2d) + 50 (g3 transfer) + 25 (kc sim2d) + 205 (kc quest) = 305
    expect(merged.xp).toBe(305);

    // Mode switch timestamp resolves explicitly
    const openState = { ...merged, unlockAllMode: true, modeUpdatedAt: 100 };
    const campaignState = { ...merged, unlockAllMode: false, modeUpdatedAt: 200 };
    expect(mergeProgressStates(openState, campaignState).unlockAllMode).toBe(false);
    expect(mergeProgressStates(campaignState, openState).unlockAllMode).toBe(false);

    // Legacy save normalization preserves XP without inflation
    const legacy = normalizeProgressState({
      xp: 95,
      insightShards: 4,
      exploredDimensions: { 'g3-fractions-intro': ['sim2d'] },
      starsByConcept: {},
      conceptEvidence: {},
    });
    expect(legacy.xp).toBe(95);
    expect(legacy.insightShards).toBe(4);
  });

  it('deterministically reaches every K–12 concept from 0/87 in Campaign mode without deadlocks', () => {
    const freshCampaign = { ...DEFAULT_PROGRESS, unlockAllMode: false };
    for (const concept of ALL_CONCEPTS) {
      const sim = simulateCampaignReachability(concept.id, freshCampaign);
      expect(sim.reachable).toBe(true);
      expect(sim.finalDecision.allowed).toBe(true);
    }

    const integralSim = simulateCampaignReachability('g12-integrals', freshCampaign);
    expect(integralSim.reachable).toBe(true);
    expect(integralSim.steps).toHaveLength(24);
    expect(integralSim.steps).toContain('g5-volume-coords');
    expect(integralSim.steps).toContain('g11-sequences-series');
    expect(integralSim.steps).toContain('g12-derivatives');
    expect(integralSim.finalDecision.metDeclaredPrerequisites).toHaveLength(3);
    expect(integralSim.finalDecision.unmetPrerequisites).toHaveLength(0);
  });

  it('prevents exploration-only completions from satisfying the assessed Campaign gate', () => {
    let state = { ...DEFAULT_PROGRESS, unlockAllMode: false };
    for (const prereqId of ['g5-volume-coords', 'g11-sequences-series', 'g12-derivatives']) {
      state = applyDimensionExplored(state, prereqId, 'lens').nextState;
      state = applyDimensionExplored(state, prereqId, 'sim2d').nextState;
      state = applyDimensionExplored(state, prereqId, 'model3d').nextState;
      state = applyQuestionAttempt(state, {
        conceptId: prereqId,
        questionId: `${prereqId}-transfer`,
        isCorrect: true,
        hadPriorErrorOrHintOnItem: false,
        isTransferItem: true,
        hasTransferBank: true,
        transferBankLength: 1,
        feedbackSummary: 'Practice transfer without full quest mastery',
      }).nextState;
    }

    const decision = evaluateCurriculumEntry('g12-integrals', state);
    expect(decision.allowed).toBe(false);
    expect(decision.unmetPrerequisites.map((p) => p.node.id)).toEqual([
      'g12-derivatives',
      'g11-sequences-series',
      'g5-volume-coords',
    ]);
  });

  it('persists, replaces, and clears Campaign Goal state cleanly across merges', () => {
    const goalSet = normalizeProgressState({
      ...DEFAULT_PROGRESS,
      unlockAllMode: false,
      campaignGoal: {
        targetConceptId: 'g12-integrals',
        requestedTab: 'sim2d',
        originView: 'matrix2d',
        updatedAt: 100,
      },
      goalUpdatedAt: 100,
    });
    const otherTabProgress = applyDimensionExplored(DEFAULT_PROGRESS, 'k-counting', 'sim2d').nextState;
    const mergedWithGoal = mergeProgressStates(otherTabProgress, goalSet);
    expect(mergedWithGoal.campaignGoal?.targetConceptId).toBe('g12-integrals');
    expect(mergedWithGoal.campaignGoal?.requestedTab).toBe('sim2d');

    const cleared = {
      ...mergedWithGoal,
      campaignGoal: null,
      goalUpdatedAt: 200,
    };
    expect(mergeProgressStates(mergedWithGoal, cleared).campaignGoal).toBeNull();
    expect(mergeProgressStates(cleared, mergedWithGoal).campaignGoal).toBeNull();
  });
});
