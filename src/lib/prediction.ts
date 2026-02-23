import { EnergyDataPoint } from '@/hooks/useEnergyData';

// ============================================================
// PHYSICAL CONSTRAINTS for electrical systems
// ============================================================
const CONSTRAINTS = {
  voltage: { min: 210, max: 240 },  // Pakistan standard: 220-230V nominal
  current: { min: 0, max: Infinity },
  power: { min: 0, max: Infinity },
  energy: { min: 0, max: Infinity }, // must also be monotonic
} as const;

// Validity thresholds for raw data cleaning
const VALID_RANGES = {
  voltage: { min: 100, max: 300 },
  current: { min: 0, max: 200 },
  power: { min: 0, max: 50000 },
  energy: { min: 0, max: Infinity },
};

type Metric = 'voltage' | 'current' | 'power' | 'energy';
const METRICS: Metric[] = ['voltage', 'current', 'power', 'energy'];

// ============================================================
// 1. DATA CLEANING — remove invalid / garbage readings
// ============================================================

function isValidReading(point: EnergyDataPoint): boolean {
  return (
    point.voltage >= VALID_RANGES.voltage.min &&
    point.voltage <= VALID_RANGES.voltage.max &&
    point.current >= VALID_RANGES.current.min &&
    point.power >= VALID_RANGES.power.min &&
    point.energy >= VALID_RANGES.energy.min
  );
}

/**
 * Clean data: remove invalid readings, enforce energy monotonicity
 */
export function cleanData(data: EnergyDataPoint[]): EnergyDataPoint[] {
  const cleaned = data.filter(isValidReading);

  // Enforce energy monotonicity — remove points where energy decreases
  // (except near-zero resets which indicate a new day)
  const result: EnergyDataPoint[] = [];
  let lastEnergy = -1;

  for (const point of cleaned) {
    if (point.energy >= lastEnergy || point.energy < 0.1) {
      result.push(point);
      lastEnergy = point.energy;
    }
  }

  return result;
}

// ============================================================
// 2. OUTLIER REMOVAL — IQR-based filtering per metric
// ============================================================

function getQuartiles(values: number[]): { q1: number; q3: number; iqr: number } {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const q1 = sorted[Math.floor(n * 0.25)];
  const q3 = sorted[Math.floor(n * 0.75)];
  return { q1, q3, iqr: q3 - q1 };
}

function removeOutliersIQR(values: number[], factor = 1.5): { cleaned: number[]; indices: number[] } {
  if (values.length < 5) return { cleaned: values, indices: values.map((_, i) => i) };

  const { q1, q3, iqr } = getQuartiles(values);
  const lowerBound = q1 - factor * iqr;
  const upperBound = q3 + factor * iqr;

  const cleaned: number[] = [];
  const indices: number[] = [];

  values.forEach((v, i) => {
    if (v >= lowerBound && v <= upperBound) {
      cleaned.push(v);
      indices.push(i);
    }
  });

  return { cleaned, indices };
}

/**
 * Remove outlier data points — a point is removed if ANY metric is an outlier
 */
export function removeOutliers(data: EnergyDataPoint[]): EnergyDataPoint[] {
  if (data.length < 5) return data;

  // Find outlier indices for each metric, then intersect valid indices
  let validIndices = new Set(data.map((_, i) => i));

  for (const key of METRICS) {
    const values = data.map((d) => d[key]);
    const { indices } = removeOutliersIQR(values);
    const indexSet = new Set(indices);
    validIndices = new Set([...validIndices].filter((i) => indexSet.has(i)));
  }

  return data.filter((_, i) => validIndices.has(i));
}

// ============================================================
// 3. STABILITY CHECK — decide which algorithm to use
// ============================================================

function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (Math.abs(mean) < 0.001) return 0;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / Math.abs(mean);
}

interface StabilityResult {
  isStable: boolean;
  cv: number; // coefficient of variation (lower = more stable)
}

function checkStability(values: number[]): StabilityResult {
  const cv = coefficientOfVariation(values);
  // CV < 0.05 = very stable, 0.05-0.15 = moderate, > 0.15 = unstable
  return { isStable: cv < 0.15, cv };
}

// ============================================================
// 4. LINEAR REGRESSION (used only when data is stable)
// ============================================================

interface RegressionResult {
  slope: number;
  intercept: number;
  r2: number;
}

function linearRegression(xs: number[], ys: number[]): RegressionResult {
  const n = xs.length;
  if (n < 2) return { slope: 0, intercept: ys[0] ?? 0, r2: 0 };

  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = ys.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((a, x, i) => a + x * ys[i], 0);
  const sumX2 = xs.reduce((a, x) => a + x * x, 0);
  const sumY2 = ys.reduce((a, y) => a + y * y, 0);

  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return { slope: 0, intercept: sumY / n, r2: 0 };

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  const ssTotal = sumY2 - n * meanY * meanY;
  const ssRes = ys.reduce((sum, y, i) => {
    const predicted = slope * xs[i] + intercept;
    return sum + (y - predicted) ** 2;
  }, 0);
  const r2 = ssTotal === 0 ? 1 : Math.max(0, 1 - ssRes / ssTotal);

  return { slope, intercept, r2 };
}

// ============================================================
// 5. WEIGHTED MOVING AVERAGE (used when data is unstable)
// ============================================================

/**
 * Weighted Moving Average — more weight on recent values.
 * Returns the WMA value and the estimated slope per step.
 */
function weightedMovingAverage(values: number[]): { wma: number; slopePerStep: number } {
  const n = values.length;
  if (n === 0) return { wma: 0, slopePerStep: 0 };
  if (n === 1) return { wma: values[0], slopePerStep: 0 };

  // Weights: 1, 2, 3, ..., n (most recent gets highest weight)
  const totalWeight = (n * (n + 1)) / 2;
  let wma = 0;
  for (let i = 0; i < n; i++) {
    wma += values[i] * (i + 1);
  }
  wma /= totalWeight;

  // Calculate weighted slope from recent half vs older half
  const halfN = Math.floor(n / 2);
  const recentHalf = values.slice(-halfN);
  const olderHalf = values.slice(0, halfN);

  const recentMean = recentHalf.reduce((a, b) => a + b, 0) / recentHalf.length;
  const olderMean = olderHalf.reduce((a, b) => a + b, 0) / olderHalf.length;

  const slopePerStep = (recentMean - olderMean) / halfN;

  return { wma, slopePerStep };
}

// ============================================================
// 6. PHYSICAL CONSTRAINT CLAMPING
// ============================================================

function clampMetric(key: Metric, value: number): number {
  const c = CONSTRAINTS[key];
  return Math.max(c.min, Math.min(c.max, value));
}

// ============================================================
// PUBLIC API
// ============================================================

export interface ForecastPoint {
  timestamp: Date;
  voltage: number;
  current: number;
  power: number;
  energy: number;
  isPrediction: true;
}

export type ForecastMethod = 'linear_regression' | 'weighted_moving_average';

export interface ForecastResult {
  points: ForecastPoint[];
  method: ForecastMethod;
  confidence: Record<Metric, number>;
  cleanedCount: number;
  originalCount: number;
}

/**
 * Generate forecast with full pipeline:
 * clean → remove outliers → check stability → choose method → predict → clamp
 */
export function generateForecast(
  rawData: EnergyDataPoint[],
  forecastHours: number,
  sampleSize = 50
): ForecastResult {
  const empty: ForecastResult = {
    points: [],
    method: 'weighted_moving_average',
    confidence: { voltage: 0, current: 0, power: 0, energy: 0 },
    cleanedCount: 0,
    originalCount: rawData.length,
  };

  if (rawData.length < 3) return empty;

  // Cap forecast to 1 hour max for realism
  const cappedHours = Math.min(forecastHours, 1);

  // Step 1: Take recent sample & clean
  const sample = rawData.slice(-sampleSize);
  const cleaned = removeOutliers(cleanData(sample));

  if (cleaned.length < 3) return { ...empty, cleanedCount: 0 };

  const baseTime = cleaned[0].timestamp.getTime();
  const xs = cleaned.map((d) => (d.timestamp.getTime() - baseTime) / 3600000);

  // Step 2: Check stability per metric & choose method
  const stability: Record<Metric, StabilityResult> = {} as any;
  const methods: Record<Metric, ForecastMethod> = {} as any;
  const regressions: Record<Metric, RegressionResult> = {} as any;
  const wmas: Record<Metric, { wma: number; slopePerStep: number }> = {} as any;
  const confidence: Record<Metric, number> = {} as any;

  for (const key of METRICS) {
    const ys = cleaned.map((d) => d[key]);
    stability[key] = checkStability(ys);

    if (stability[key].isStable) {
      // Stable data → use linear regression
      const reg = linearRegression(xs, ys);

      // But verify regression makes physical sense
      const lastX = xs[xs.length - 1];
      const futureX = lastX + cappedHours;
      const futureVal = reg.slope * futureX + reg.intercept;
      const currentVal = ys[ys.length - 1];

      // If regression predicts absurd change (>30% in 1 hour for voltage), fall back to WMA
      if (key === 'voltage' && Math.abs(futureVal - currentVal) / currentVal > 0.3) {
        methods[key] = 'weighted_moving_average';
        wmas[key] = weightedMovingAverage(ys);
        confidence[key] = Math.max(0.3, 1 - stability[key].cv);
      } else {
        methods[key] = 'linear_regression';
        regressions[key] = reg;
        confidence[key] = Math.max(0, reg.r2);
      }
    } else {
      // Unstable data → use WMA
      methods[key] = 'weighted_moving_average';
      wmas[key] = weightedMovingAverage(ys);
      // Confidence based on inverse of CV, scaled
      confidence[key] = Math.max(0.1, Math.min(0.7, 1 - stability[key].cv));
    }
  }

  // Step 3: Determine overall method (majority wins)
  const overallMethod = Object.values(methods).filter((m) => m === 'linear_regression').length >= 2
    ? 'linear_regression' as const
    : 'weighted_moving_average' as const;

  // Step 4: Generate prediction points
  const lastTime = cleaned[cleaned.length - 1].timestamp.getTime();
  const lastValues = {
    voltage: cleaned[cleaned.length - 1].voltage,
    current: cleaned[cleaned.length - 1].current,
    power: cleaned[cleaned.length - 1].power,
    energy: cleaned[cleaned.length - 1].energy,
  };

  const intervalMs = 5 * 60 * 1000;
  const totalPoints = Math.max(1, Math.floor((cappedHours * 3600000) / intervalMs));
  const forecast: ForecastPoint[] = [];

  let prevEnergy = lastValues.energy;

  for (let i = 1; i <= totalPoints; i++) {
    const ts = lastTime + i * intervalMs;
    const xVal = (ts - baseTime) / 3600000;

    const predicted: Record<Metric, number> = {} as any;

    for (const key of METRICS) {
      if (methods[key] === 'linear_regression') {
        const reg = regressions[key];
        predicted[key] = reg.slope * xVal + reg.intercept;
      } else {
        const { wma, slopePerStep } = wmas[key];
        // Gentle projection: dampen slope over time to prevent runaway
        const damping = Math.exp(-0.5 * i / totalPoints);
        predicted[key] = wma + slopePerStep * i * damping;
      }

      // Apply physical constraints
      predicted[key] = clampMetric(key, predicted[key]);
    }

    // Energy must be monotonically increasing
    if (predicted.energy < prevEnergy) {
      predicted.energy = prevEnergy;
    }
    prevEnergy = predicted.energy;

    // Smooth: blend prediction toward last known value at start
    const blendFactor = Math.min(1, i / 3); // first 3 points blend in
    for (const key of METRICS) {
      if (key !== 'energy') {
        predicted[key] = lastValues[key] * (1 - blendFactor) + predicted[key] * blendFactor;
        predicted[key] = clampMetric(key, predicted[key]);
      }
    }

    forecast.push({
      timestamp: new Date(ts),
      voltage: predicted.voltage,
      current: predicted.current,
      power: predicted.power,
      energy: predicted.energy,
      isPrediction: true,
    });
  }

  return {
    points: forecast,
    method: overallMethod,
    confidence,
    cleanedCount: cleaned.length,
    originalCount: sample.length,
  };
}

// ============================================================
// TREND ANALYSIS (for UI indicators)
// ============================================================

export interface TrendResult {
  direction: 'up' | 'down' | 'stable';
  confidence: number;
  changePerHour: number;
  method: ForecastMethod;
}

export function getTrend(
  rawData: EnergyDataPoint[],
  key: Metric,
  sampleSize = 30
): TrendResult {
  const stable: TrendResult = { direction: 'stable', confidence: 0, changePerHour: 0, method: 'weighted_moving_average' };
  if (rawData.length < 3) return stable;

  const sample = rawData.slice(-sampleSize);
  const cleaned = removeOutliers(cleanData(sample));
  if (cleaned.length < 3) return stable;

  const ys = cleaned.map((d) => d[key]);
  const stab = checkStability(ys);

  if (stab.isStable) {
    const baseTime = cleaned[0].timestamp.getTime();
    const xs = cleaned.map((d) => (d.timestamp.getTime() - baseTime) / 3600000);
    const reg = linearRegression(xs, ys);

    // Use relative slope threshold based on mean value
    const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
    const relativeThreshold = Math.abs(mean) * 0.005; // 0.5% change per hour

    const direction = reg.slope > relativeThreshold ? 'up' as const
      : reg.slope < -relativeThreshold ? 'down' as const
      : 'stable' as const;

    return { direction, confidence: Math.max(0, reg.r2), changePerHour: reg.slope, method: 'linear_regression' };
  } else {
    // Unstable: use WMA trend
    const { slopePerStep } = weightedMovingAverage(ys);
    const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
    const relativeThreshold = Math.abs(mean) * 0.005;

    const direction = slopePerStep > relativeThreshold ? 'up' as const
      : slopePerStep < -relativeThreshold ? 'down' as const
      : 'stable' as const;

    const conf = Math.max(0.1, Math.min(0.7, 1 - stab.cv));
    return { direction, confidence: conf, changePerHour: slopePerStep, method: 'weighted_moving_average' };
  }
}
