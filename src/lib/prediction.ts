import { EnergyDataPoint } from '@/hooks/useEnergyData';

/**
 * Simple linear regression: y = slope * x + intercept
 */
interface RegressionResult {
  slope: number;
  intercept: number;
  r2: number; // coefficient of determination
}

export function linearRegression(xs: number[], ys: number[]): RegressionResult {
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

  // R² calculation
  const meanY = sumY / n;
  const ssTotal = sumY2 - n * meanY * meanY;
  const ssRes = ys.reduce((sum, y, i) => {
    const predicted = slope * xs[i] + intercept;
    return sum + (y - predicted) ** 2;
  }, 0);
  const r2 = ssTotal === 0 ? 0 : 1 - ssRes / ssTotal;

  return { slope, intercept, r2 };
}

export interface ForecastPoint {
  timestamp: Date;
  voltage: number;
  current: number;
  power: number;
  energy: number;
  isPrediction: true;
}

/**
 * Generate forecast points using linear regression on recent data.
 * @param data Historical data points
 * @param forecastHours How many hours to forecast
 * @param sampleSize How many recent points to use for regression (default: 30)
 */
export function generateForecast(
  data: EnergyDataPoint[],
  forecastHours: number,
  sampleSize = 30
): ForecastPoint[] {
  if (data.length < 3) return [];

  const recent = data.slice(-sampleSize);
  const baseTime = recent[0].timestamp.getTime();

  // Normalize timestamps to hours from base
  const xs = recent.map((d) => (d.timestamp.getTime() - baseTime) / 3600000);

  const metrics = ['voltage', 'current', 'power', 'energy'] as const;
  const regressions = {} as Record<(typeof metrics)[number], RegressionResult>;

  for (const key of metrics) {
    const ys = recent.map((d) => d[key]);
    regressions[key] = linearRegression(xs, ys);
  }

  // Generate prediction points every 5 minutes
  const lastTime = data[data.length - 1].timestamp.getTime();
  const intervalMs = 5 * 60 * 1000;
  const totalPoints = Math.floor((forecastHours * 3600000) / intervalMs);

  const forecast: ForecastPoint[] = [];

  for (let i = 1; i <= totalPoints; i++) {
    const ts = lastTime + i * intervalMs;
    const xVal = (ts - baseTime) / 3600000;

    forecast.push({
      timestamp: new Date(ts),
      voltage: Math.max(0, regressions.voltage.slope * xVal + regressions.voltage.intercept),
      current: Math.max(0, regressions.current.slope * xVal + regressions.current.intercept),
      power: Math.max(0, regressions.power.slope * xVal + regressions.power.intercept),
      energy: Math.max(0, regressions.energy.slope * xVal + regressions.energy.intercept),
      isPrediction: true,
    });
  }

  return forecast;
}

/**
 * Get trend direction and confidence for a metric
 */
export function getTrend(data: EnergyDataPoint[], key: keyof Omit<EnergyDataPoint, 'timestamp'>, sampleSize = 30) {
  if (data.length < 3) return { direction: 'stable' as const, confidence: 0, changePerHour: 0 };

  const recent = data.slice(-sampleSize);
  const baseTime = recent[0].timestamp.getTime();
  const xs = recent.map((d) => (d.timestamp.getTime() - baseTime) / 3600000);
  const ys = recent.map((d) => d[key]);
  const reg = linearRegression(xs, ys);

  const direction = reg.slope > 0.01 ? 'up' as const : reg.slope < -0.01 ? 'down' as const : 'stable' as const;

  return { direction, confidence: Math.max(0, reg.r2), changePerHour: reg.slope };
}
