import { useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, Minus, Clock, Zap, Activity, Gauge, BatteryCharging, Info, ChevronDown, ChevronUp, ArrowRight, BarChart3, Brain, Filter, ShieldCheck } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { generateForecast, getTrend, ForecastResult, ForecastMethod } from '@/lib/prediction';
import { cn } from '@/lib/utils';

interface ForecastPanelProps {
  data: EnergyDataPoint[];
  isLoading?: boolean;
}

const FORECAST_OPTIONS = [
  { value: '0.25', label: '15 Minutes', description: 'Very short-term, highest accuracy' },
  { value: '0.5', label: '30 Minutes', description: 'Short-term, very accurate' },
  { value: '1', label: '1 Hour', description: 'Maximum range, good accuracy' },
];

type Metric = 'voltage' | 'current' | 'power' | 'energy';

const metricConfig = [
  { key: 'voltage' as Metric, label: 'Voltage', unit: 'V', icon: Zap, description: 'Electrical pressure', bgClass: 'bg-amber-500/10', textClass: 'text-amber-500' },
  { key: 'current' as Metric, label: 'Current', unit: 'A', icon: Activity, description: 'Flow of electricity', bgClass: 'bg-sky-500/10', textClass: 'text-sky-500' },
  { key: 'power' as Metric, label: 'Power', unit: 'W', icon: Gauge, description: 'Rate of energy use', bgClass: 'bg-emerald-500/10', textClass: 'text-emerald-500' },
  { key: 'energy' as Metric, label: 'Energy', unit: 'kWh', icon: BatteryCharging, description: 'Total consumed', bgClass: 'bg-violet-500/10', textClass: 'text-violet-500' },
];

const getConfidenceLabel = (confidence: number): { label: string; colorClass: string; emoji: string } => {
  if (confidence >= 0.8) return { label: 'High', colorClass: 'text-emerald-500', emoji: '🟢' };
  if (confidence >= 0.5) return { label: 'Medium', colorClass: 'text-amber-500', emoji: '🟡' };
  if (confidence >= 0.3) return { label: 'Low', colorClass: 'text-orange-500', emoji: '🟠' };
  return { label: 'Very Low', colorClass: 'text-destructive', emoji: '🔴' };
};

const getTrendLabel = (direction: 'up' | 'down' | 'stable'): { label: string; emoji: string } => {
  if (direction === 'up') return { label: 'Rising', emoji: '📈' };
  if (direction === 'down') return { label: 'Falling', emoji: '📉' };
  return { label: 'Stable', emoji: '➡️' };
};

const getMethodLabel = (method: ForecastMethod): { label: string; short: string; description: string } => {
  if (method === 'linear_regression') {
    return { label: 'Linear Regression', short: 'LR', description: 'Best-fit line through stable data' };
  }
  return { label: 'Weighted Moving Average', short: 'WMA', description: 'Recent readings weighted more heavily' };
};

export const ForecastPanel = ({ data, isLoading }: ForecastPanelProps) => {
  const [forecastHours, setForecastHours] = useState('0.5');
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const forecastResult: ForecastResult = useMemo(
    () => generateForecast(data, Number(forecastHours)),
    [data, forecastHours]
  );

  const trends = useMemo(() => {
    return metricConfig.map((m) => ({
      ...m,
      trend: getTrend(data, m.key),
    }));
  }, [data]);

  const { points: forecast, method, confidence, cleanedCount, originalCount } = forecastResult;
  const endForecast = forecast.length > 0 ? forecast[forecast.length - 1] : null;
  const latestActual = data.length > 0 ? data[data.length - 1] : null;
  const selectedOption = FORECAST_OPTIONS.find(o => o.value === forecastHours);
  const methodInfo = getMethodLabel(method);
  const removedCount = originalCount - cleanedCount;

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
            🔮 Future Prediction
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <BarChart3 className="w-12 h-12 text-muted-foreground/30 mb-3" />
            <p className="text-sm font-medium text-foreground mb-1">Not enough data yet</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              We need at least 3 valid readings from your sensor to start predicting. Keep your device connected!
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
              Using {cleanedCount} clean readings out of {originalCount}
              {removedCount > 0 && (
                <span className="text-amber-500 ml-1">
                  ({removedCount} noisy/invalid removed)
                </span>
              )}
            </p>
          </div>
          <Select value={forecastHours} onValueChange={setForecastHours}>
            <SelectTrigger className="w-[180px] h-9 text-xs">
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

        {/* Status bar */}
        {endForecast && latestActual && (
          <div className="flex flex-wrap items-center gap-2 mt-2 p-2.5 rounded-lg bg-muted/50 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-medium">Now</span>
              <span className="text-muted-foreground">{format(latestActual.timestamp, 'HH:mm')}</span>
              <ArrowRight className="w-3 h-3 text-muted-foreground" />
              <span className="font-medium">{format(endForecast.timestamp, 'HH:mm')}</span>
            </div>
            <div className="flex items-center gap-1.5 ml-auto">
              <Badge variant="outline" className="text-[10px] gap-1">
                <Brain className="w-2.5 h-2.5" />
                {methodInfo.short}
              </Badge>
              <Badge variant="outline" className="text-[10px] gap-1">
                <Filter className="w-2.5 h-2.5" />
                {cleanedCount} pts
              </Badge>
              <Badge variant="outline" className="text-[10px] gap-1">
                <ShieldCheck className="w-2.5 h-2.5" />
                Constrained
              </Badge>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Prediction Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {trends.map(({ key, label, unit, icon: Icon, description, bgClass, textClass, trend }) => {
            const currentVal = latestActual?.[key] ?? 0;
            const predictedVal = endForecast?.[key] ?? currentVal;
            const diff = predictedVal - currentVal;
            const diffPercent = currentVal !== 0 ? (diff / currentVal) * 100 : 0;
            const metricConfidence = getConfidenceLabel(confidence[key] ?? 0);
            const trendInfo = getTrendLabel(trend.direction);
            const metricMethod = getMethodLabel(trend.method);

            return (
              <div key={key} className="p-4 rounded-xl border border-border/50 bg-card space-y-3">
                {/* Metric Header */}
                <div className="flex items-center gap-2">
                  <div className={cn('p-2 rounded-lg', bgClass)}>
                    <Icon className={cn('w-4 h-4', textClass)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{label}</p>
                    <p className="text-[10px] text-muted-foreground">{description}</p>
                  </div>
                  <Badge variant="secondary" className="text-[9px] shrink-0">
                    {metricMethod.short}
                  </Badge>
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
                  Math.abs(diffPercent) > 0.5
                    ? diff > 0 ? 'bg-destructive/10' : 'bg-emerald-500/10'
                    : 'bg-muted/50'
                )}>
                  <span className="flex items-center gap-1">
                    {trendInfo.emoji}
                    <span className="font-medium">{trendInfo.label}</span>
                  </span>
                  <span className={cn(
                    'font-mono font-semibold',
                    Math.abs(diffPercent) > 0.5
                      ? diff > 0 ? 'text-destructive' : 'text-emerald-500'
                      : 'text-muted-foreground'
                  )}>
                    {diff > 0 ? '+' : ''}{diffPercent.toFixed(1)}%
                  </span>
                </div>

                {/* Confidence */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-muted-foreground">Reliability</span>
                    <span className={cn('font-medium', metricConfidence.colorClass)}>
                      {metricConfidence.emoji} {metricConfidence.label}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        (confidence[key] ?? 0) >= 0.8 ? 'bg-emerald-500' :
                        (confidence[key] ?? 0) >= 0.5 ? 'bg-amber-500' :
                        (confidence[key] ?? 0) >= 0.3 ? 'bg-orange-500' : 'bg-destructive'
                      )}
                      style={{ width: `${Math.min(100, Math.max(5, (confidence[key] ?? 0) * 100))}%` }}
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
              {/* Pipeline Steps */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-4">
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-sm font-bold text-primary">1</div>
                  <p className="text-xs font-semibold mb-1">Clean Data</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Remove invalid readings (voltage &lt;100V, negative current/power, zero noise)
                  </p>
                </div>
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-sm font-bold text-primary">2</div>
                  <p className="text-xs font-semibold mb-1">Remove Outliers</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Use IQR method to filter sudden spikes and extreme fluctuations
                  </p>
                </div>
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-sm font-bold text-primary">3</div>
                  <p className="text-xs font-semibold mb-1">Choose Method</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Stable data → Linear Regression. Noisy data → Weighted Moving Average
                  </p>
                </div>
                <div className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-sm font-bold text-primary">4</div>
                  <p className="text-xs font-semibold mb-1">Apply Physics</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Voltage: 180–260V. No negative current/power. Energy always increases.
                  </p>
                </div>
              </div>

              {/* Method explanations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-muted/30 space-y-1">
                  <p className="text-xs font-semibold flex items-center gap-1.5">📐 Linear Regression (LR)</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Draws the best straight line through your data points and extends it forward. 
                    Works best when readings follow a <strong>steady trend</strong>. Used automatically when data is stable.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-muted/30 space-y-1">
                  <p className="text-xs font-semibold flex items-center gap-1.5">📊 Weighted Moving Average (WMA)</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Averages recent readings, giving <strong>more weight to newer values</strong>. 
                    Predictions are dampened over time to stay realistic. Used when data is noisy or fluctuating.
                  </p>
                </div>
              </div>

              {/* Confidence explanation */}
              <div className="space-y-2">
                <p className="text-xs font-semibold">Understanding Confidence:</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="flex items-start gap-1.5 text-[10px]">
                    <span>🟢</span>
                    <div><p className="font-medium">High (80%+)</p><p className="text-muted-foreground">Very reliable</p></div>
                  </div>
                  <div className="flex items-start gap-1.5 text-[10px]">
                    <span>🟡</span>
                    <div><p className="font-medium">Medium (50-80%)</p><p className="text-muted-foreground">Reasonable guide</p></div>
                  </div>
                  <div className="flex items-start gap-1.5 text-[10px]">
                    <span>🟠</span>
                    <div><p className="font-medium">Low (30-50%)</p><p className="text-muted-foreground">Rough estimate</p></div>
                  </div>
                  <div className="flex items-start gap-1.5 text-[10px]">
                    <span>🔴</span>
                    <div><p className="font-medium">Very Low (&lt;30%)</p><p className="text-muted-foreground">Data too noisy</p></div>
                  </div>
                </div>
              </div>

              {/* Physical constraints */}
              <div className="p-3 rounded-lg bg-muted/50 text-xs space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary" /> Physical Safety Constraints
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  All predictions are clamped to physically valid ranges: <strong>Voltage stays 180–260V</strong>, 
                  <strong> Current and Power cannot go negative</strong>, and <strong>Energy never decreases</strong>. 
                  This prevents unrealistic predictions like voltage dropping to 40V.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-primary/5 border border-primary/10 text-xs">
                <p className="font-semibold text-primary mb-1">💡 Tips for Best Predictions</p>
                <ul className="text-muted-foreground space-y-0.5 list-disc list-inside">
                  <li>Shorter forecast ranges (15-30 min) are always more accurate</li>
                  <li>More consistent sensor data = higher confidence predictions</li>
                  <li>The system auto-switches between methods for best results</li>
                  <li>Invalid/noisy readings are automatically filtered out before prediction</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
