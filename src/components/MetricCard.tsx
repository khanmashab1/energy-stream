import { ReactNode } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Sparkline } from './Sparkline';

interface MetricCardProps {
  title: string;
  value: number | null;
  previousValue?: number | null;
  historicalValues?: number[];
  unit: string;
  icon: ReactNode;
  type: 'voltage' | 'current' | 'power' | 'energy';
  isLoading?: boolean;
}

const formatValue = (value: number | null, type: string): string => {
  if (value === null) return '--';
  
  switch (type) {
    case 'voltage':
      return value.toFixed(1);
    case 'current':
      return value.toFixed(3);
    case 'power':
      return value.toFixed(1);
    case 'energy':
      return value.toFixed(2);
    default:
      return value.toFixed(2);
  }
};

const calculateTrend = (current: number | null, previous: number | null) => {
  if (current === null || previous === null || previous === 0) {
    return { direction: 'stable' as const, percentage: 0 };
  }
  
  const change = ((current - previous) / previous) * 100;
  
  if (Math.abs(change) < 0.1) {
    return { direction: 'stable' as const, percentage: 0 };
  }
  
  return {
    direction: change > 0 ? 'up' as const : 'down' as const,
    percentage: Math.abs(change),
  };
};

const typeColors: Record<string, string> = {
  voltage: 'hsl(43, 96%, 56%)',
  current: 'hsl(199, 89%, 48%)',
  power: 'hsl(152, 76%, 46%)',
  energy: 'hsl(271, 91%, 65%)',
};

export const MetricCard = ({ 
  title, 
  value, 
  previousValue, 
  historicalValues = [],
  unit, 
  icon, 
  type, 
  isLoading 
}: MetricCardProps) => {
  const glowClass = {
    voltage: 'glow-text-voltage',
    current: 'glow-text-current',
    power: 'glow-text-power',
    energy: 'glow-text-energy',
  }[type];

  const dotColor = {
    voltage: 'bg-voltage text-voltage',
    current: 'bg-current text-current',
    power: 'bg-power text-power',
    energy: 'bg-energy text-energy',
  }[type];

  const iconColor = {
    voltage: 'text-voltage',
    current: 'text-current',
    power: 'text-power',
    energy: 'text-energy',
  }[type];

  const trend = calculateTrend(value, previousValue);

  const TrendIcon = trend.direction === 'up' 
    ? TrendingUp 
    : trend.direction === 'down' 
    ? TrendingDown 
    : Minus;

  const trendColorClass = trend.direction === 'up'
    ? 'text-destructive'
    : trend.direction === 'down'
    ? 'text-power'
    : 'text-muted-foreground';

  return (
    <div className={cn('metric-card fade-in', `metric-card-${type}`)}>
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className={cn('p-2 sm:p-2.5 rounded-xl bg-secondary/80', iconColor)}>
            {icon}
          </span>
          <span className="text-muted-foreground text-xs sm:text-sm font-medium uppercase tracking-wider">
            {title}
          </span>
        </div>
        <div className={cn('pulse-dot', dotColor)} />
      </div>
      
      <div className="flex items-baseline gap-1.5 sm:gap-2">
        {isLoading ? (
          <div className="h-10 sm:h-12 w-20 sm:w-24 bg-secondary/50 animate-pulse rounded-lg" />
        ) : (
          <>
            <span className={cn('text-3xl sm:text-4xl font-bold font-mono tracking-tight', glowClass)}>
              {formatValue(value, type)}
            </span>
            <span className="text-base sm:text-xl text-muted-foreground font-medium">
              {unit}
            </span>
          </>
        )}
      </div>

      {/* Trend Indicator */}
      {!isLoading && previousValue !== undefined && (
        <div className={cn('flex items-center gap-1 mt-2 text-xs sm:text-sm', trendColorClass)}>
          <TrendIcon className="w-3 h-3 sm:w-4 sm:h-4" />
          {trend.direction !== 'stable' ? (
            <span className="font-mono">
              {trend.percentage.toFixed(1)}%
            </span>
          ) : (
            <span>Stable</span>
          )}
          <span className="text-muted-foreground ml-1">vs prev</span>
        </div>
      )}

      {/* Sparkline Chart */}
      {!isLoading && historicalValues.length > 1 && (
        <div className="mt-3 pt-3 border-t border-border/30">
          <Sparkline 
            data={historicalValues} 
            color={typeColors[type]} 
          />
          <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
            <span>Last {historicalValues.length} readings</span>
            <span className="font-mono">
              {Math.min(...historicalValues).toFixed(1)} - {Math.max(...historicalValues).toFixed(1)} {unit}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
