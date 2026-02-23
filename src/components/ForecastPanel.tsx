import { useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, Minus, Clock, Zap, Activity, Gauge, BatteryCharging, Info, ChevronDown, ChevronUp, ArrowRight, BarChart3, Brain } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { generateForecast, getTrend } from '@/lib/prediction';
import { cn } from '@/lib/utils';

interface ForecastPanelProps {
  data: EnergyDataPoint[];
  isLoading?: boolean;
}

const FORECAST_OPTIONS = [
  { value: '1', label: '1 Hour', description: 'Short-term, most accurate' },
  { value: '6', label: '6 Hours', description: 'Medium-term forecast' },
  { value: '12', label: '12 Hours', description: 'Half-day projection' },
  { value: '24', label: '24 Hours', description: 'Full day, less accurate' },
];

const metricConfig = [
  { key: 'voltage' as const, label: 'Voltage', unit: 'V', icon: Zap, description: 'Electrical pressure', bgClass: 'bg-amber-500/10', textClass: 'text-amber-500' },
  { key: 'current' as const, label: 'Current', unit: 'A', icon: Activity, description: 'Flow of electricity', bgClass: 'bg-sky-500/10', textClass: 'text-sky-500' },
  { key: 'power' as const, label: 'Power', unit: 'W', icon: Gauge, description: 'Rate of energy use', bgClass: 'bg-emerald-500/10', textClass: 'text-emerald-500' },
  { key: 'energy' as const, label: 'Energy', unit: 'kWh', icon: BatteryCharging, description: 'Total consumed', bgClass: 'bg-violet-500/10', textClass: 'text-violet-500' },
];

const getConfidenceLabel = (confidence: number): { label: string; colorClass: string; emoji: string } => {
  if (confidence >= 0.8) return { label: 'High Confidence', colorClass: 'text-emerald-500', emoji: '🟢' };
  if (confidence >= 0.5) return { label: 'Medium Confidence', colorClass: 'text-amber-500', emoji: '🟡' };
  return { label: 'Low Confidence', colorClass: 'text-destructive', emoji: '🔴' };
};

const getTrendLabel = (direction: 'up' | 'down' | 'stable'): { label: string; emoji: string } => {
  if (direction === 'up') return { label: 'Going Up', emoji: '📈' };
  if (direction === 'down') return { label: 'Going Down', emoji: '📉' };
  return { label: 'Stable', emoji: '➡️' };
};

export const ForecastPanel = ({ data, isLoading }: ForecastPanelProps) => {
  const [forecastHours, setForecastHours] = useState('1');
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const forecast = useMemo(
    () => generateForecast(data, Number(forecastHours)),
    [data, forecastHours]
  );

  const trends = useMemo(() => {
    return metricConfig.map((m) => ({
      ...m,
      trend: getTrend(data, m.key),
    }));
  }, [data]);

  const endForecast = forecast.length > 0 ? forecast[forecast.length - 1] : null;
  const latestActual = data.length > 0 ? data[data.length - 1] : null;
  const selectedOption = FORECAST_OPTIONS.find(o => o.value === forecastHours);

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardHeader><div className="h-6 w-48 bg-muted rounded" /></CardHeader>
        <CardContent><div className="h-32 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  if (data.length < 3) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp className="w-5 h-5" />
            🔮 Future Prediction
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <BarChart3 className="w-12 h-12 text-muted-foreground/30 mb-3" />
            <p className="text-sm font-medium text-foreground mb-1">Not enough data yet</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              We need at least 3 readings from your sensor to start predicting. Keep your device connected!
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      {/* Header */}
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              🔮 Future Prediction
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Based on your last {Math.min(data.length, 30)} readings • Updates automatically
            </p>
          </div>
          <Select value={forecastHours} onValueChange={setForecastHours}>
            <SelectTrigger className="w-[160px] h-9 text-xs">
              <Clock className="w-3.5 h-3.5 mr-1.5" />
              <SelectValue placeholder="Forecast range" />
            </SelectTrigger>
            <SelectContent>
              {FORECAST_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                  <div>
                    <span className="font-medium">Next {opt.label}</span>
                    <span className="text-muted-foreground ml-1.5">— {opt.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Time range indicator */}
        {endForecast && latestActual && (
          <div className="flex items-center gap-2 mt-2 p-2 rounded-lg bg-muted/50 text-xs">
            <span className="font-medium">Now</span>
            <span className="text-muted-foreground">{format(latestActual.timestamp, 'HH:mm')}</span>
            <ArrowRight className="w-3 h-3 text-muted-foreground" />
            <span className="font-medium">Predicted at</span>
            <span className="text-muted-foreground">{format(endForecast.timestamp, 'MMM d, HH:mm')}</span>
            <Badge variant="secondary" className="text-[10px] ml-auto">
              {selectedOption?.description}
            </Badge>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Prediction Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {trends.map(({ key, label, unit, icon: Icon, description, bgClass, textClass, trend }) => {
            const currentVal = latestActual?.[key] ?? 0;
            const predictedVal = endForecast?.[key] ?? 0;
            const diff = predictedVal - currentVal;
            const diffPercent = currentVal !== 0 ? (diff / currentVal) * 100 : 0;
            const confidence = getConfidenceLabel(trend.confidence);
            const trendInfo = getTrendLabel(trend.direction);

            return (
              <div key={key} className="p-4 rounded-xl border border-border/50 bg-card space-y-3">
                {/* Metric Header */}
                <div className="flex items-center gap-2">
                  <div className={cn('p-2 rounded-lg', bgClass)}>
                    <Icon className={cn('w-4 h-4', textClass)} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{label}</p>
                    <p className="text-[10px] text-muted-foreground">{description}</p>
                  </div>
                </div>

                {/* Current → Predicted */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 text-center p-2 rounded-lg bg-muted/50">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Now</p>
                    <p className="font-bold text-base tabular-nums">{currentVal.toFixed(1)}</p>
                    <p className="text-[10px] text-muted-foreground">{unit}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  <div className="flex-1 text-center p-2 rounded-lg bg-primary/5 border border-primary/10">
                    <p className="text-[10px] text-primary uppercase tracking-wider font-medium">Predicted</p>
                    <p className="font-bold text-base tabular-nums">{predictedVal.toFixed(1)}</p>
                    <p className="text-[10px] text-muted-foreground">{unit}</p>
                  </div>
                </div>

                {/* Change indicator */}
                <div className={cn(
                  'flex items-center justify-between px-2 py-1.5 rounded-lg text-xs',
                  diff > 0.01 ? 'bg-destructive/10' : diff < -0.01 ? 'bg-emerald-500/10' : 'bg-muted/50'
                )}>
                  <span className="flex items-center gap-1">
                    {trendInfo.emoji}
                    <span className="font-medium">{trendInfo.label}</span>
                  </span>
                  <span className={cn(
                    'font-mono font-semibold',
                    diff > 0.01 ? 'text-destructive' : diff < -0.01 ? 'text-emerald-500' : 'text-muted-foreground'
                  )}>
                    {diff > 0 ? '+' : ''}{diffPercent.toFixed(1)}%
                  </span>
                </div>

                {/* Confidence */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-muted-foreground">Prediction reliability</span>
                    <span className={cn('font-medium', confidence.colorClass)}>
                      {confidence.emoji} {confidence.label}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        trend.confidence >= 0.8 ? 'bg-emerald-500' :
                        trend.confidence >= 0.5 ? 'bg-amber-500' : 'bg-destructive'
                      )}
                      style={{ width: `${Math.min(100, Math.max(5, trend.confidence * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* How It Works - Collapsible */}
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
            <div className="px-4 pb-4 space-y-4 border-t border-border/50">
              {/* Step by step */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                    <BarChart3 className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-xs font-semibold mb-1">Step 1: Collect Data</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    We look at your last {Math.min(data.length, 30)} sensor readings to understand the pattern
                  </p>
                </div>
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                    <Brain className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-xs font-semibold mb-1">Step 2: Find the Trend</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Using <strong>Linear Regression</strong> (a math formula), we draw the best-fit line through your data points
                  </p>
                </div>
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                    <TrendingUp className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-xs font-semibold mb-1">Step 3: Extend Forward</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    We continue that line into the future to estimate where each value is heading
                  </p>
                </div>
              </div>

              {/* Key concepts */}
              <div className="space-y-2">
                <p className="text-xs font-semibold">Understanding the results:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex items-start gap-2 text-xs">
                    <span>🟢</span>
                    <div>
                      <p className="font-medium">High Confidence (80%+)</p>
                      <p className="text-muted-foreground">Your data follows a clear, consistent pattern. The prediction is likely accurate.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-xs">
                    <span>🟡</span>
                    <div>
                      <p className="font-medium">Medium Confidence (50-80%)</p>
                      <p className="text-muted-foreground">Some pattern exists but with noise. Take the prediction as a rough guide.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-xs">
                    <span>🔴</span>
                    <div>
                      <p className="font-medium">Low Confidence (below 50%)</p>
                      <p className="text-muted-foreground">Data is too random or fluctuating. Prediction may not be reliable.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-xs">
                    <span>💡</span>
                    <div>
                      <p className="font-medium">Tip</p>
                      <p className="text-muted-foreground">Shorter forecast ranges (1 hour) are always more accurate than longer ones (24 hours).</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Formula explanation */}
              <div className="p-3 rounded-lg bg-muted/50 text-xs space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <span className="text-primary">📐</span> The Math Behind It (Linear Regression)
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  Imagine plotting all your readings on a graph. Linear regression finds the <strong>straight line</strong> that 
                  best fits through all these points. The formula is: <code className="px-1 py-0.5 rounded bg-background font-mono">predicted = slope × time + intercept</code>.
                  The <strong>slope</strong> tells us if values are going up or down and by how much. 
                  The <strong>R² value</strong> (shown as confidence %) measures how well the line fits your data — 
                  100% means a perfect straight-line pattern, 0% means completely random.
                </p>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
