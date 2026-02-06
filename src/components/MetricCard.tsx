import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: number | null;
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

export const MetricCard = ({ title, value, unit, icon, type, isLoading }: MetricCardProps) => {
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

  return (
    <div className={cn('metric-card fade-in', `metric-card-${type}`)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className={cn('p-2 rounded-lg bg-secondary', iconColor)}>
            {icon}
          </span>
          <span className="text-muted-foreground text-sm font-medium uppercase tracking-wider">
            {title}
          </span>
        </div>
        <div className={cn('pulse-dot', dotColor)} />
      </div>
      
      <div className="flex items-baseline gap-2">
        {isLoading ? (
          <div className="h-12 w-24 bg-secondary animate-pulse rounded" />
        ) : (
          <>
            <span className={cn('text-4xl font-bold font-mono tracking-tight', glowClass)}>
              {formatValue(value, type)}
            </span>
            <span className="text-xl text-muted-foreground font-medium">
              {unit}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
