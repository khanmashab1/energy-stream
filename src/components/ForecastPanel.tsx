import { useMemo, useState, useEffect } from 'react';
import {
  TrendingUp, TrendingDown, Minus, Clock, Zap, Activity, AlertTriangle,
  CheckCircle2, Info, ChevronDown, ChevronUp, ArrowRight, BarChart3,
  Brain, Target, Calendar, ShieldCheck
} from 'lucide-react';
import { format, subDays } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import {
  forecastDailyConsumption,
  detectVoltageAnomaly,
  DailyForecast,
  VoltageAnomaly,
} from '@/lib/prediction';
import { cn } from '@/lib/utils';

interface ForecastPanelProps {
  data: EnergyDataPoint[];
  latestVoltage: number | null;
  electricityRate: number;
  currencySymbol: string;
  isLoading?: boolean;
}

const getConfidenceInfo = (c: DailyForecast['confidence']) => {
  if (c === 'high') return { label: 'High', emoji: '🟢', color: 'text-emerald-500' };
  if (c === 'medium') return { label: 'Medium', emoji: '🟡', color: 'text-amber-500' };
  return { label: 'Low', emoji: '🔴', color: 'text-destructive' };
};

export const ForecastPanel = ({ data, latestVoltage, electricityRate, currencySymbol, isLoading }: ForecastPanelProps) => {
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const forecast = useMemo(
    () => forecastDailyConsumption(data, electricityRate),
    [data, electricityRate]
  );

  const voltageAnomaly = useMemo(
    () => detectVoltageAnomaly(latestVoltage),
    [latestVoltage]
  );

  const confInfo = getConfidenceInfo(forecast.confidence);
  const now = new Date();
  const elapsedHours = now.getHours() + now.getMinutes() / 60;
  const progressPercent = (elapsedHours / 24) * 100;

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardHeader><div className="h-6 w-48 bg-muted rounded" /></CardHeader>
        <CardContent><div className="h-40 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  if (data.length < 3) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">🔮 Daily Energy Forecast</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center py-8 text-center">
            <BarChart3 className="w-12 h-12 text-muted-foreground/20 mb-3" />
            <p className="text-sm font-medium">Not enough data yet</p>
            <p className="text-xs text-muted-foreground">Keep your device connected to build history for predictions</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              🔮 Daily Energy Forecast
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Based on {forecast.daysUsed}-day moving average •
              <span className={cn('ml-1 font-medium', confInfo.color)}>
                {confInfo.emoji} {confInfo.label} Confidence
              </span>
            </p>
          </div>
          <Badge variant="outline" className="text-[10px] gap-1 self-start">
            <Brain className="w-2.5 h-2.5" />
            7-Day Moving Avg
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Overconsumption Alert */}
        {forecast.isOverConsuming && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20 animate-in fade-in">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
            <div>
              <p className="text-sm font-semibold text-destructive">⚠ Consumption Exceeding Estimated Usage</p>
              <p className="text-xs text-muted-foreground">
                You've used {forecast.todayActualKwh.toFixed(3)} Units so far — that's {forecast.percentageDiff.toFixed(0)}% above
                the expected {forecast.todayExpectedAtThisTime.toFixed(3)} Units at this time of day
              </p>
            </div>
          </div>
        )}

        {/* Voltage Anomaly Alert */}
        {voltageAnomaly.type !== 'normal' && (
          <div className={cn(
            'flex items-center gap-3 p-3 rounded-lg border',
            voltageAnomaly.type === 'high'
              ? 'bg-destructive/10 border-destructive/20'
              : 'bg-amber-500/10 border-amber-500/20'
          )}>
            <Zap className={cn('w-5 h-5 shrink-0', voltageAnomaly.type === 'high' ? 'text-destructive' : 'text-amber-500')} />
            <div>
              <p className={cn('text-sm font-semibold', voltageAnomaly.type === 'high' ? 'text-destructive' : 'text-amber-600 dark:text-amber-400')}>
                {voltageAnomaly.type === 'high' ? '⚡ High Voltage Alert' : '⚡ Low Voltage Alert'}
              </p>
              <p className="text-xs text-muted-foreground">{voltageAnomaly.message}</p>
            </div>
          </div>
        )}

        {/* Main Forecast Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Predicted Tomorrow */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <Target className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Predicted (Daily)</p>
                <p className="text-sm font-semibold">Expected Units</p>
              </div>
            </div>
            <p className="text-2xl font-bold tabular-nums">
              {forecast.predictedKwh.toFixed(3)}
              <span className="text-sm font-normal text-muted-foreground ml-1">Units</span>
            </p>
            <p className="text-xs text-muted-foreground">
              ≈ {currencySymbol} {forecast.predictedCost.toFixed(1)}/day
            </p>
          </div>

          {/* Today's Actual */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Activity className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Today So Far</p>
                <p className="text-sm font-semibold">Actual Units</p>
              </div>
            </div>
            <p className="text-2xl font-bold tabular-nums">
              {forecast.todayActualKwh.toFixed(3)}
              <span className="text-sm font-normal text-muted-foreground ml-1">Units</span>
            </p>
            <p className="text-xs text-muted-foreground">
              ≈ {currencySymbol} {forecast.todayCost.toFixed(1)} so far
            </p>
          </div>

          {/* Difference */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-2">
            <div className="flex items-center gap-2">
              <div className={cn(
                'p-2 rounded-lg',
                forecast.isOverConsuming ? 'bg-destructive/10' : 'bg-emerald-500/10'
              )}>
                {forecast.isOverConsuming
                  ? <TrendingUp className="w-4 h-4 text-destructive" />
                  : <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                }
              </div>
              <div>
                <p className="text-xs text-muted-foreground">vs Expected</p>
                <p className="text-sm font-semibold">Status</p>
              </div>
            </div>
            <p className={cn(
              'text-2xl font-bold tabular-nums',
              forecast.isOverConsuming ? 'text-destructive' : 'text-emerald-500'
            )}>
              {forecast.percentageDiff > 0 ? '+' : ''}{forecast.percentageDiff.toFixed(1)}%
            </p>
            <p className="text-xs text-muted-foreground">
              {forecast.isOverConsuming
                ? 'Over expected rate'
                : 'Within normal range'
              }
            </p>
          </div>
        </div>

        {/* Day Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
              Day Progress ({elapsedHours.toFixed(1)}h / 24h)
            </span>
            <span className="text-muted-foreground">
              Expected at this time: {forecast.todayExpectedAtThisTime.toFixed(3)} Units
            </span>
          </div>
          <div className="relative">
            <Progress value={progressPercent} className="h-2.5" />
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>12 AM</span>
            <span>6 AM</span>
            <span>12 PM</span>
            <span>6 PM</span>
            <span>12 AM</span>
          </div>
        </div>

        {/* Voltage Status (Normal) */}
        {voltageAnomaly.type === 'normal' && latestVoltage && latestVoltage > 0 && (
          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>
              <span className="font-medium">Voltage Normal:</span>{' '}
              {latestVoltage.toFixed(1)}V (safe range: {190}–{245}V)
            </span>
          </div>
        )}

        {/* 7-Day History Mini Table */}
        {forecast.daysUsed > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Last {forecast.daysUsed} Days History
            </p>
            <div className="grid grid-cols-7 gap-1">
              {forecast.dailyHistory.slice(0, -1).map((day, i) => (
                <div
                  key={day.date}
                  className={cn(
                    'text-center p-2 rounded-lg text-[10px]',
                    day.readingCount > 0 ? 'bg-primary/10' : 'bg-muted/50'
                  )}
                >
                  <p className="text-muted-foreground">{format(subDays(new Date(), forecast.dailyHistory.length - 2 - i), 'EEE')}</p>
                  <p className="font-bold text-xs tabular-nums mt-0.5">
                    {day.readingCount > 0 ? day.totalKwh.toFixed(2) : '—'}
                  </p>
                  <p className="text-muted-foreground">Units</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* How It Works */}
        <div className="border border-border/50 rounded-xl overflow-hidden">
          <button
            onClick={() => setShowHowItWorks(!showHowItWorks)}
            className="w-full flex items-center justify-between p-3 text-left hover:bg-muted/30 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">How does this prediction work?</span>
            </div>
            {showHowItWorks ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showHowItWorks && (
            <div className="px-4 pb-4 space-y-3 border-t border-border/50 mt-0">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-sm font-bold text-primary">1</div>
                  <p className="text-xs font-semibold mb-1">Calculate Daily Units</p>
                  <p className="text-[10px] text-muted-foreground">
                    Units = Energy at end of day − Energy at start of day (after cleaning invalid readings)
                  </p>
                </div>
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-sm font-bold text-primary">2</div>
                  <p className="text-xs font-semibold mb-1">7-Day Average</p>
                  <p className="text-[10px] text-muted-foreground">
                    Predicted = Average of the last 7 daily consumptions. More days = higher confidence.
                  </p>
                </div>
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-sm font-bold text-primary">3</div>
                  <p className="text-xs font-semibold mb-1">Real-Time Check</p>
                  <p className="text-[10px] text-muted-foreground">
                    Expected at time T = Predicted × (hours elapsed / 24). Alert if actual exceeds by 10%.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-muted/30 space-y-1">
                  <p className="text-xs font-semibold">🔌 Voltage Monitoring</p>
                  <p className="text-[10px] text-muted-foreground">
                    Voltage is <strong>not forecasted</strong> — instead we monitor it in real-time.
                    Alert if above 245V or below 190V. Readings below 100V are ignored as sensor glitches.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-muted/30 space-y-1">
                  <p className="text-xs font-semibold">🧹 Data Cleaning</p>
                  <p className="text-[10px] text-muted-foreground">
                    Zero/negative readings removed. Energy must always increase. Outliers beyond 3 standard deviations filtered out.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
