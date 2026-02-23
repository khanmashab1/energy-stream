import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { TrendingUp, TrendingDown, Activity } from 'lucide-react';

interface StatisticsPanelProps {
  data: EnergyDataPoint[];
  isLoading?: boolean;
}

interface MetricStats {
  min: number;
  max: number;
  avg: number;
}

const calculateStats = (values: number[]): MetricStats => {
  if (values.length === 0) {
    return { min: 0, max: 0, avg: 0 };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = values.reduce((sum, val) => sum + val, 0) / values.length;
  return { min, max, avg };
};

const StatRow = ({ 
  label, 
  stats, 
  unit,
  colorClass 
}: { 
  label: string; 
  stats: MetricStats; 
  unit: string;
  colorClass: string;
}) => (
  <div className="grid grid-cols-4 gap-2 sm:gap-4 py-2.5 sm:py-4 border-b border-border/30 last:border-0">
    <div className="flex items-center gap-1.5 sm:gap-2">
      <div className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 ${colorClass}`} />
      <span className="font-medium text-foreground text-xs sm:text-sm truncate">{label}</span>
    </div>
    <div className="flex items-center gap-1">
      <TrendingDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-current shrink-0" />
      <span className="text-[11px] sm:text-sm font-mono text-muted-foreground truncate">
        {stats.min.toFixed(2)}
        <span className="text-[9px] sm:text-xs ml-0.5 opacity-70">{unit}</span>
      </span>
    </div>
    <div className="flex items-center gap-1">
      <TrendingUp className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-voltage shrink-0" />
      <span className="text-[11px] sm:text-sm font-mono text-muted-foreground truncate">
        {stats.max.toFixed(2)}
        <span className="text-[9px] sm:text-xs ml-0.5 opacity-70">{unit}</span>
      </span>
    </div>
    <div className="flex items-center gap-1">
      <Activity className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-power shrink-0" />
      <span className="text-[11px] sm:text-sm font-mono text-muted-foreground truncate">
        {stats.avg.toFixed(2)}
        <span className="text-[9px] sm:text-xs ml-0.5 opacity-70">{unit}</span>
      </span>
    </div>
  </div>
);

export const StatisticsPanel = ({ data, isLoading }: StatisticsPanelProps) => {
  const voltageStats = calculateStats(data.map(d => d.voltage));
  const currentStats = calculateStats(data.map(d => d.current));
  const powerStats = calculateStats(data.map(d => d.power));
  const energyStats = calculateStats(data.map(d => d.energy));

  if (isLoading) {
    return (
      <Card className="stats-panel border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base sm:text-lg">Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-10 bg-secondary/50 rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="stats-panel border-border/50 fade-in">
      <CardHeader className="pb-2 sm:pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base sm:text-lg flex items-center gap-2">
            <Activity className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
            Statistics Overview
          </CardTitle>
          <span className="text-xs text-muted-foreground font-mono">
            {data.length} points
          </span>
        </div>
      </CardHeader>
      <CardContent className="pt-0 px-3 sm:px-6">
        {/* Header Row */}
        <div className="grid grid-cols-4 gap-2 sm:gap-4 pb-2 border-b border-border/50 text-[9px] sm:text-xs text-muted-foreground uppercase tracking-wider">
          <span>Metric</span>
          <span>Min</span>
          <span>Max</span>
          <span>Avg</span>
        </div>
        
        <StatRow label="Voltage" stats={voltageStats} unit="V" colorClass="bg-voltage" />
        <StatRow label="Current" stats={currentStats} unit="A" colorClass="bg-current" />
        <StatRow label="Power" stats={powerStats} unit="W" colorClass="bg-power" />
        <StatRow label="Energy" stats={energyStats} unit="Units" colorClass="bg-energy" />
      </CardContent>
    </Card>
  );
};
