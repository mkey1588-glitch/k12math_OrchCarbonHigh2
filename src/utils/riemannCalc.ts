export type IntegrationMethod = 'left' | 'midpoint' | 'right' | 'trapezoid';

export const INTEGRAL_METHODS: IntegrationMethod[] = [
  'left',
  'midpoint',
  'right',
  'trapezoid',
];

export const INTEGRAL_METHOD_LABELS: Record<IntegrationMethod, string> = {
  left: 'Left',
  midpoint: 'Midpoint',
  right: 'Right',
  trapezoid: 'Trapezoid',
};

export const INTEGRAL_MIN_RECTS = 4;
export const INTEGRAL_MAX_RECTS = 120;
export const INTEGRAL_MIN_B = 0;
export const INTEGRAL_MAX_B = 3.8;
export const INTEGRAL_FORMULA_TEXT = '0.35x² + 0.5';

export function evaluateIntegrand(x: number): number {
  return 0.35 * x * x + 0.5;
}

export function evaluateAntiderivative(b: number): number {
  return (0.35 / 3) * b * b * b + 0.5 * b;
}

export function formatFixed4(n: number): string {
  // Round half-up to 4 decimal places while avoiding IEEE-754 -1e-15 underflow on exact .xxx25/.xxx75 halves
  const scaled = Math.round((n + Math.sign(n || 1) * 1e-11) * 10000) / 10000;
  return (Math.abs(scaled) < 1e-12 ? 0 : scaled).toFixed(4);
}

export function clampRectCount(n: number): number {
  if (!Number.isFinite(n)) return INTEGRAL_MIN_RECTS;
  return Math.min(INTEGRAL_MAX_RECTS, Math.max(INTEGRAL_MIN_RECTS, Math.round(n)));
}

export function clampUpperLimit(b: number): number {
  if (!Number.isFinite(b)) return INTEGRAL_MIN_B;
  const clamped = Math.min(INTEGRAL_MAX_B, Math.max(INTEGRAL_MIN_B, b));
  return Math.round(clamped * 1000) / 1000;
}

export function formatUpperLimit(b: number): string {
  const clean = clampUpperLimit(b);
  if (clean === 0) return '0';
  if (Number.isInteger(clean)) return String(clean);
  return String(Number(clean.toFixed(2)));
}

export interface RiemannSlice {
  index: number;
  xLeft: number;
  xRight: number;
  yLeft: number;
  yRight: number;
  sampleX: number;
  sampleY: number;
  area: number;
}

export interface RiemannExperimentResult {
  nRects: number;
  upperB: number;
  method: IntegrationMethod;
  methodLabel: string;
  formulaText: string;
  intervalText: string;
  dx: number;
  slices: RiemannSlice[];
  approximation: number;
  exact: number;
  absoluteError: number;
  approxFormatted: string;
  exactFormatted: string;
  errorFormatted: string;
  explanationText: string;
  liveSummary: string;
}

export function computeRiemannExperiment(params: {
  nRects: number;
  upperB: number;
  method: IntegrationMethod;
}): RiemannExperimentResult {
  const nRects = clampRectCount(params.nRects);
  const upperB = clampUpperLimit(params.upperB);
  const method = params.method;
  const methodLabel = INTEGRAL_METHOD_LABELS[method];
  const intervalText = `[0, ${formatUpperLimit(upperB)}]`;

  if (upperB === 0) {
    return {
      nRects,
      upperB: 0,
      method,
      methodLabel,
      formulaText: INTEGRAL_FORMULA_TEXT,
      intervalText: '[0, 0]',
      dx: 0,
      slices: [],
      approximation: 0,
      exact: 0,
      absoluteError: 0,
      approxFormatted: '0.0000',
      exactFormatted: '0.0000',
      errorFormatted: '0.0000',
      explanationText:
        'At upper limit b = 0, the interval [0, 0] has zero width (Δx = 0), so Left, Midpoint, Right, and Trapezoid all yield 0.0000 area with 0.0000 error.',
      liveSummary: `${methodLabel} approximation of ${INTEGRAL_FORMULA_TEXT} on [0, 0] with ${nRects} slices is 0.0000, exact value is 0.0000, absolute error is 0.0000.`,
    };
  }

  const dx = upperB / nRects;
  const slices: RiemannSlice[] = [];
  let approximation = 0;

  for (let i = 0; i < nRects; i++) {
    const xLeft = i * dx;
    const xRight = (i + 1) * dx;
    const yLeft = evaluateIntegrand(xLeft);
    const yRight = evaluateIntegrand(xRight);

    let sampleX = xLeft;
    let sampleY = yLeft;
    let area = 0;

    if (method === 'left') {
      sampleX = xLeft;
      sampleY = yLeft;
      area = yLeft * dx;
    } else if (method === 'right') {
      sampleX = xRight;
      sampleY = yRight;
      area = yRight * dx;
    } else if (method === 'midpoint') {
      sampleX = (xLeft + xRight) * 0.5;
      sampleY = evaluateIntegrand(sampleX);
      area = sampleY * dx;
    } else {
      sampleX = (xLeft + xRight) * 0.5;
      sampleY = (yLeft + yRight) * 0.5;
      area = 0.5 * (yLeft + yRight) * dx;
    }

    approximation += area;
    slices.push({
      index: i,
      xLeft,
      xRight,
      yLeft,
      yRight,
      sampleX,
      sampleY,
      area,
    });
  }

  const exact = evaluateAntiderivative(upperB);
  const absoluteError = Math.abs(exact - approximation);
  const approxFormatted = formatFixed4(approximation);
  const exactFormatted = formatFixed4(exact);
  const errorFormatted = formatFixed4(absoluteError);

  const methodExplanationMap: Record<IntegrationMethod, string> = {
    left: `Left rectangles sample f(xᵢ) on the lower edge of each ${dx.toFixed(4)}-wide strip; because ${INTEGRAL_FORMULA_TEXT} is increasing, Left underestimates the exact integral (${approxFormatted} vs ${exactFormatted}).`,
    midpoint: `Midpoint rectangles sample f((xᵢ + xᵢ₊₁)/2) at the center of each ${dx.toFixed(4)}-wide strip, balancing over/under corners on convex ${INTEGRAL_FORMULA_TEXT} for a tight estimate (${approxFormatted}, error ${errorFormatted}).`,
    right: `Right rectangles sample f(xᵢ₊₁) on the upper edge of each ${dx.toFixed(4)}-wide strip; because ${INTEGRAL_FORMULA_TEXT} is increasing, Right overestimates the exact integral (${approxFormatted} vs ${exactFormatted}).`,
    trapezoid: `Trapezoids connect (xᵢ, f(xᵢ)) to (xᵢ₊₁, f(xᵢ₊₁)) with straight secant chords of average height (f(xᵢ)+f(xᵢ₊₁))/2 across ${nRects} strips (${approxFormatted}, error ${errorFormatted}).`,
  };

  return {
    nRects,
    upperB,
    method,
    methodLabel,
    formulaText: INTEGRAL_FORMULA_TEXT,
    intervalText,
    dx,
    slices,
    approximation,
    exact,
    absoluteError,
    approxFormatted,
    exactFormatted,
    errorFormatted,
    explanationText: methodExplanationMap[method],
    liveSummary: `${methodLabel} approximation of ${INTEGRAL_FORMULA_TEXT} on ${intervalText} with ${nRects} slices is ${approxFormatted}, exact value is ${exactFormatted}, absolute error is ${errorFormatted}.`,
  };
}
