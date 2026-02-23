import { EnergyDataPoint } from '@/hooks/useEnergyData';

// ============================================================
// PHYSICAL CONSTRAINTS
// ============================================================
const VOLTAGE_RANGE = { min: 180, max: 260 } as const;
const VOLTAGE_VALID = { min: 100, max: 300 } as const;
const VOLTAGE_ALERT_HIGH = 245;
const VOLTAGE_ALERT_LOW = 190;

// ============================================================
// DATA CLEANING
// ============================================================

/** Remove invalid readings: voltage < 100, negative current/power */
function cleanReadings(data: EnergyDataPoint[]): EnergyDataPoint[] {
  return data.filter(d =>
    d.voltage >= VOLTAGE_VALID.min &&
    d.voltage <= VOLTAGE_VALID.max &&
    d.current >= 0 &&
    d.power >= 0
  );
}

/** Remove outliers beyond 3 standard deviations for a given metric */
function removeOutliers3SD(data: EnergyDataPoint[], key: keyof Omit<EnergyDataPoint, 'timestamp'>): EnergyDataPoint[] {
  if (data.length < 5) return data;

  const values = data.map(d => d[key]);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const std = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length);

  if (std === 0) return data;

  return data.filter(d => Math.abs(d[key] - mean) <= 3 * std);
}

/** Enforce energy monotonicity (energy should only increase within a day) */
function enforceEnergyMonotonic(data: EnergyDataPoint[]): EnergyDataPoint[] {
  if (data.length < 2) return data;

  const result: EnergyDataPoint[] = [data[0]];
  let lastEnergy = data[0].energy;

  for (let i = 1; i < data.length; i++) {
    if (data[i].energy >= lastEnergy || data[i].energy < 0.01) {
      result.push(data[i]);
      lastEnergy = data[i].energy;
    }
  }

  return result;
}

/** Full cleaning pipeline */
export function fullClean(data: EnergyDataPoint[]): EnergyDataPoint[] {
  let cleaned = cleanReadings(data);
  cleaned = removeOutliers3SD(cleaned, 'power');
  cleaned = removeOutliers3SD(cleaned, 'voltage');
  cleaned = enforceEnergyMonotonic(cleaned);
  return cleaned;
}

// ============================================================
// DAILY CONSUMPTION CALCULATION (from raw readings)
// ============================================================

export interface DailyStats {
  date: string;
  totalKwh: number;
  peakPower: number;
  avgPower: number;
  avgVoltage: number;
  minVoltage: number;
  maxVoltage: number;
  readingCount: number;
}

/** Calculate daily stats from readings for a specific date */
export function calcDailyStatsFromReadings(data: EnergyDataPoint[], targetDate: Date): DailyStats {
  const dateStr = targetDate.toISOString().split('T')[0];
  const dayStart = new Date(dateStr + 'T00:00:00');
  const dayEnd = new Date(dateStr + 'T23:59:59.999');

  const dayData = data.filter(d => {
    const t = d.timestamp.getTime();
    return t >= dayStart.getTime() && t <= dayEnd.getTime();
  });

  const cleaned = fullClean(dayData);

  if (cleaned.length === 0) {
    return {
      date: dateStr,
      totalKwh: 0,
      peakPower: 0,
      avgPower: 0,
      avgVoltage: 0,
      minVoltage: 0,
      maxVoltage: 0,
      readingCount: 0,
    };
  }

  const voltages = cleaned.map(d => d.voltage);
  const powers = cleaned.map(d => d.power);
  const energies = cleaned.map(d => d.energy);

  // Daily kWh = last energy - first energy (cumulative meter)
  let totalKwh = energies[energies.length - 1] - energies[0];

  // If energy didn't increase, estimate from avg power × hours
  if (totalKwh <= 0) {
    const hoursSpan = (cleaned[cleaned.length - 1].timestamp.getTime() -
      cleaned[0].timestamp.getTime()) / 3600000;
    const avgP = powers.reduce((a, b) => a + b, 0) / powers.length;
    totalKwh = (avgP * Math.max(0.01, hoursSpan)) / 1000;
  }

  return {
    date: dateStr,
    totalKwh: Math.max(0, totalKwh),
    peakPower: Math.max(...powers),
    avgPower: powers.reduce((a, b) => a + b, 0) / powers.length,
    avgVoltage: voltages.reduce((a, b) => a + b, 0) / voltages.length,
    minVoltage: Math.min(...voltages),
    maxVoltage: Math.max(...voltages),
    readingCount: cleaned.length,
  };
}

/** Get daily stats for the last N days */
export function getDailyHistory(data: EnergyDataPoint[], days: number): DailyStats[] {
  const result: DailyStats[] = [];
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    result.push(calcDailyStatsFromReadings(data, date));
  }

  return result;
}

// ============================================================
// 7-DAY MOVING AVERAGE FORECAST
// ============================================================

export interface DailyForecast {
  predictedKwh: number;
  todayActualKwh: number;
  todayExpectedAtThisTime: number;
  percentageDiff: number;
  isOverConsuming: boolean;
  daysUsed: number;
  dailyHistory: DailyStats[];
  confidence: 'high' | 'medium' | 'low';
  predictedCost: number;
  todayCost: number;
}

/**
 * Forecast tomorrow's consumption using 7-day moving average.
 * Also detect real-time overconsumption.
 */
export function forecastDailyConsumption(
  data: EnergyDataPoint[],
  electricityRate: number
): DailyForecast {
  const history = getDailyHistory(data, 8); // 7 past days + today
  const today = history[history.length - 1];
  const pastDays = history.slice(0, -1).filter(d => d.readingCount > 0 && d.totalKwh > 0);

  // 7-day moving average (or however many days we have)
  const daysUsed = pastDays.length;
  const predictedKwh = daysUsed > 0
    ? pastDays.reduce((sum, d) => sum + d.totalKwh, 0) / daysUsed
    : today.totalKwh > 0 ? today.totalKwh : 0;

  // Expected consumption at current time of day
  const now = new Date();
  const elapsedHours = now.getHours() + now.getMinutes() / 60;
  const todayExpectedAtThisTime = predictedKwh * (elapsedHours / 24);

  // Overconsumption: actual > expected + 10%
  const isOverConsuming = today.totalKwh > todayExpectedAtThisTime * 1.1 && today.totalKwh > 0.01;

  const percentageDiff = todayExpectedAtThisTime > 0
    ? ((today.totalKwh - todayExpectedAtThisTime) / todayExpectedAtThisTime) * 100
    : 0;

  // Confidence based on data availability
  const confidence: DailyForecast['confidence'] =
    daysUsed >= 5 ? 'high' : daysUsed >= 3 ? 'medium' : 'low';

  return {
    predictedKwh,
    todayActualKwh: today.totalKwh,
    todayExpectedAtThisTime,
    percentageDiff,
    isOverConsuming,
    daysUsed,
    dailyHistory: history,
    confidence,
    predictedCost: predictedKwh * electricityRate,
    todayCost: today.totalKwh * electricityRate,
  };
}

// ============================================================
// VOLTAGE ANOMALY DETECTION (replaces voltage forecasting)
// ============================================================

export interface VoltageAnomaly {
  type: 'high' | 'low' | 'normal';
  currentVoltage: number;
  message: string;
  threshold: number;
}

export function detectVoltageAnomaly(latestVoltage: number | null): VoltageAnomaly {
  if (latestVoltage === null || latestVoltage < VOLTAGE_VALID.min) {
    return { type: 'normal', currentVoltage: 0, message: 'No reading', threshold: 0 };
  }

  if (latestVoltage > VOLTAGE_ALERT_HIGH) {
    return {
      type: 'high',
      currentVoltage: latestVoltage,
      message: `High Voltage: ${latestVoltage.toFixed(1)}V exceeds ${VOLTAGE_ALERT_HIGH}V`,
      threshold: VOLTAGE_ALERT_HIGH,
    };
  }

  if (latestVoltage < VOLTAGE_ALERT_LOW) {
    return {
      type: 'low',
      currentVoltage: latestVoltage,
      message: `Low Voltage: ${latestVoltage.toFixed(1)}V below ${VOLTAGE_ALERT_LOW}V`,
      threshold: VOLTAGE_ALERT_LOW,
    };
  }

  return {
    type: 'normal',
    currentVoltage: latestVoltage,
    message: `Voltage normal: ${latestVoltage.toFixed(1)}V`,
    threshold: 0,
  };
}

// ============================================================
// SIMPLE CHART FORECAST (for power/current charts only — NOT voltage)
// ============================================================

export interface ForecastPoint {
  timestamp: Date;
  voltage: number;
  current: number;
  power: number;
  energy: number;
  isPrediction: true;
}

/**
 * Generate short-term chart forecast using weighted moving average.
 * Voltage is held constant (no forecasting), only power/current/energy are projected.
 */
export function generateChartForecast(
  rawData: EnergyDataPoint[],
  forecastMinutes = 30
): ForecastPoint[] {
  const cleaned = fullClean(rawData);
  if (cleaned.length < 5) return [];

  const recent = cleaned.slice(-30);

  // Calculate WMA for power and current
  const powers = recent.map(d => d.power);
  const currents = recent.map(d => d.current);
  const lastVoltage = recent[recent.length - 1].voltage;
  const lastEnergy = recent[recent.length - 1].energy;

  const powerWMA = weightedMovingAvg(powers);
  const currentWMA = weightedMovingAvg(currents);

  // Calculate gentle slope
  const powerSlope = gentleSlope(powers);
  const currentSlope = gentleSlope(currents);

  const lastTime = recent[recent.length - 1].timestamp.getTime();
  const intervalMs = 5 * 60 * 1000;
  const totalPoints = Math.max(1, Math.floor((forecastMinutes * 60000) / intervalMs));

  const forecast: ForecastPoint[] = [];
  let runningEnergy = lastEnergy;

  for (let i = 1; i <= totalPoints; i++) {
    const damping = Math.exp(-0.3 * i / totalPoints);
    const blendFactor = Math.min(1, i / 3);

    let power = powerWMA + powerSlope * i * damping;
    let current = currentWMA + currentSlope * i * damping;

    // Blend from last known value
    power = recent[recent.length - 1].power * (1 - blendFactor) + power * blendFactor;
    current = recent[recent.length - 1].current * (1 - blendFactor) + current * blendFactor;

    // Physical constraints
    power = Math.max(0, power);
    current = Math.max(0, current);

    // Energy increases by power × time
    runningEnergy += (power * 5 / 60) / 1000; // 5 min intervals, kWh

    forecast.push({
      timestamp: new Date(lastTime + i * intervalMs),
      voltage: Math.max(VOLTAGE_RANGE.min, Math.min(VOLTAGE_RANGE.max, lastVoltage)), // Hold constant
      current,
      power,
      energy: runningEnergy,
      isPrediction: true,
    });
  }

  return forecast;
}

function weightedMovingAvg(values: number[]): number {
  const n = values.length;
  if (n === 0) return 0;
  const totalWeight = (n * (n + 1)) / 2;
  let wma = 0;
  for (let i = 0; i < n; i++) {
    wma += values[i] * (i + 1);
  }
  return wma / totalWeight;
}

function gentleSlope(values: number[]): number {
  const n = values.length;
  if (n < 4) return 0;
  const half = Math.floor(n / 2);
  const recent = values.slice(-half);
  const older = values.slice(0, half);
  const recentMean = recent.reduce((a, b) => a + b, 0) / recent.length;
  const olderMean = older.reduce((a, b) => a + b, 0) / older.length;
  return (recentMean - olderMean) / half;
}

// ============================================================
// TREND (simplified — for metric cards)
// ============================================================

export type ForecastMethod = 'moving_average' | 'anomaly_detection';

export interface TrendResult {
  direction: 'up' | 'down' | 'stable';
  confidence: number;
  changePerHour: number;
  method: ForecastMethod;
}

export function getTrend(
  rawData: EnergyDataPoint[],
  key: keyof Omit<EnergyDataPoint, 'timestamp'>,
  sampleSize = 30
): TrendResult {
  const stable: TrendResult = { direction: 'stable', confidence: 0.5, changePerHour: 0, method: 'moving_average' };
  if (rawData.length < 5) return stable;

  const cleaned = fullClean(rawData.slice(-sampleSize));
  if (cleaned.length < 5) return stable;

  const values = cleaned.map(d => d[key]);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const relThreshold = Math.abs(mean) * 0.005;

  const slope = gentleSlope(values);
  const direction = slope > relThreshold ? 'up' : slope < -relThreshold ? 'down' : 'stable';

  // Simple confidence from consistency
  const cv = coefficientOfVariation(values);
  const confidence = Math.max(0.2, Math.min(0.95, 1 - cv));

  return { direction: direction as TrendResult['direction'], confidence, changePerHour: slope, method: 'moving_average' };
}

function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (Math.abs(mean) < 0.001) return 0;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / Math.abs(mean);
}

// Legacy exports for backward compat
export type { DailyForecast as ForecastResult };
export function generateForecast(data: EnergyDataPoint[], _hours: number) {
  return {
    points: generateChartForecast(data, Math.min(60, _hours * 60)),
    method: 'moving_average' as ForecastMethod,
    confidence: { voltage: 0.8, current: 0.5, power: 0.5, energy: 0.5 },
    cleanedCount: fullClean(data).length,
    originalCount: data.length,
  };
}
