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
  applyQuestionAttempt,
  DEFAULT_PROGRESS,
} from '../../src/state/progressReducer';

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
});
