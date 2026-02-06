import { TrendingUp, TrendingDown, Minus, Clock, DollarSign, Zap } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TimePeriod } from './TimePeriodSelector';
import { cn } from '@/lib/utils';

interface ComparisonPanelProps {
  comparison: {
    energy: { current: number; previous: number; change: number };
    avgPower: { current: number; previous: number; change: number };
    peakPower: { current: number; previous: number; change: number };
  };
  peakUsage: { time: string; power: number } | null;
  timePeriod: TimePeriod;
  electricityRate: number; // per kWh
  isLoading?: boolean;
}

const ChangeIndicator = ({ change }: { change: number }) => {
  if (Math.abs(change) < 0.1) {
    return (
      <span className="flex items-center text-muted-foreground text-xs">
        <Minus className="w-3 h-3 mr-1" />
        No change
      </span>
    );
  }
  
  const isPositive = change > 0;
  return (
    <span className={cn(
      "flex items-center text-xs font-medium",
      isPositive ? "text-destructive" : "text-power"
    )}>
      {isPositive ? (
        <TrendingUp className="w-3 h-3 mr-1" />
      ) : (
        <TrendingDown className="w-3 h-3 mr-1" />
      )}
      {Math.abs(change).toFixed(1)}% vs previous
    </span>
  );
};

const getPeriodLabel = (timePeriod: TimePeriod): string => {
  switch (timePeriod) {
    case 'daily': return 'yesterday';
    case 'weekly': return 'last week';
    case 'monthly': return 'last month';
  }
};

export const ComparisonPanel = ({
  comparison,
  peakUsage,
  timePeriod,
  electricityRate,
  isLoading,
}: ComparisonPanelProps) => {
  const estimatedCost = comparison.energy.current * electricityRate;
  const previousCost = comparison.energy.previous * electricityRate;
  const costChange = previousCost > 0 ? ((estimatedCost - previousCost) / previousCost) * 100 : 0;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="border-border/50">
            <CardContent className="p-4">
              <div className="h-16 animate-pulse bg-secondary/50 rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* Energy Usage */}
      <Card className="border-border/50">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            Energy Used
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <p className="text-xl sm:text-2xl font-bold font-mono">
            {comparison.energy.current.toFixed(2)}
            <span className="text-sm text-muted-foreground ml-1">kWh</span>
          </p>
          <ChangeIndicator change={comparison.energy.change} />
        </CardContent>
      </Card>

      {/* Estimated Cost */}
      <Card className="border-border/50">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5" />
            Est. Cost
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <p className="text-xl sm:text-2xl font-bold font-mono">
            Rs {estimatedCost.toFixed(2)}
          </p>
          <ChangeIndicator change={costChange} />
        </CardContent>
      </Card>

      {/* Average Power */}
      <Card className="border-border/50">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            Avg Power
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <p className="text-xl sm:text-2xl font-bold font-mono">
            {comparison.avgPower.current.toFixed(1)}
            <span className="text-sm text-muted-foreground ml-1">W</span>
          </p>
          <ChangeIndicator change={comparison.avgPower.change} />
        </CardContent>
      </Card>

      {/* Peak Usage */}
      <Card className="border-border/50">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Peak Usage
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {peakUsage ? (
            <>
              <p className="text-xl sm:text-2xl font-bold font-mono">
                {peakUsage.power.toFixed(1)}
                <span className="text-sm text-muted-foreground ml-1">W</span>
              </p>
              <span className="text-xs text-muted-foreground">
                at {peakUsage.time}
              </span>
            </>
          ) : (
            <p className="text-xl font-bold text-muted-foreground">--</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
