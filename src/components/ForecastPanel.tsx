import { useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, Minus, Clock, Zap, Activity, Gauge, BatteryCharging } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { generateForecast, getTrend, ForecastPoint } from '@/lib/prediction';
import { cn } from '@/lib/utils';

interface ForecastPanelProps {
  data: EnergyDataPoint[];
  isLoading?: boolean;
}

const FORECAST_OPTIONS = [
  { value: '1', label: '1 Hour' },
  { value: '6', label: '6 Hours' },
  { value: '12', label: '12 Hours' },
  { value: '24', label: '24 Hours' },
];

const metricConfig = [
  { key: 'voltage' as const, label: 'Voltage', unit: 'V', icon: Zap, color: 'text-yellow-500' },
  { key: 'current' as const, label: 'Current', unit: 'A', icon: Activity, color: 'text-blue-500' },
  { key: 'power' as const, label: 'Power', unit: 'W', icon: Gauge, color: 'text-green-500' },
  { key: 'energy' as const, label: 'Energy', unit: 'kWh', icon: BatteryCharging, color: 'text-purple-500' },
];

const TrendIcon = ({ direction }: { direction: 'up' | 'down' | 'stable' }) => {
  if (direction === 'up') return <TrendingUp className="w-3.5 h-3.5 text-red-500" />;
  if (direction === 'down') return <TrendingDown className="w-3.5 h-3.5 text-green-500" />;
  return <Minus className="w-3.5 h-3.5 text-muted-foreground" />;
};

export const ForecastPanel = ({ data, isLoading }: ForecastPanelProps) => {
  const [forecastHours, setForecastHours] = useState('1');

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

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardHeader>
          <div className="h-6 w-48 bg-muted rounded" />
        </CardHeader>
        <CardContent>
          <div className="h-32 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  if (data.length < 3) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp className="w-5 h-5" />
            Forecast
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-6">
            Need at least 3 data points for predictions
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp className="w-5 h-5" />
            Forecast
            <Badge variant="secondary" className="text-[10px] font-normal">
              Linear Regression
            </Badge>
          </CardTitle>
          <Select value={forecastHours} onValueChange={setForecastHours}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <Clock className="w-3.5 h-3.5 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FORECAST_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                  Next {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {endForecast && (
          <p className="text-xs text-muted-foreground">
            Projecting to {format(endForecast.timestamp, 'MMM d, HH:mm')}
          </p>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {trends.map(({ key, label, unit, icon: Icon, color, trend }) => {
            const currentVal = latestActual?.[key] ?? 0;
            const predictedVal = endForecast?.[key] ?? 0;
            const diff = predictedVal - currentVal;
            const diffPercent = currentVal !== 0 ? (diff / currentVal) * 100 : 0;

            return (
              <div key={key} className="p-3 rounded-lg bg-muted/50 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Icon className={cn('w-3.5 h-3.5', color)} />
                    <span className="text-xs font-medium">{label}</span>
                  </div>
                  <TrendIcon direction={trend.direction} />
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">Current</p>
                  <p className="font-semibold text-sm">
                    {currentVal.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">Predicted</p>
                  <p className="font-semibold text-sm">
                    {predictedVal.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
                  </p>
                </div>

                <div className={cn(
                  'text-[10px] font-medium',
                  diff > 0 ? 'text-red-500' : diff < 0 ? 'text-green-500' : 'text-muted-foreground'
                )}>
                  {diff > 0 ? '+' : ''}{diff.toFixed(2)} {unit} ({diffPercent > 0 ? '+' : ''}{diffPercent.toFixed(1)}%)
                </div>

                <div className="flex items-center gap-1">
                  <div className="h-1 flex-1 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary/60"
                      style={{ width: `${Math.min(100, Math.max(5, trend.confidence * 100))}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-muted-foreground">{(trend.confidence * 100).toFixed(0)}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
