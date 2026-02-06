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
  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 py-3 sm:py-4 border-b border-border/30 last:border-0">
    <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
      <div className={`w-2 h-2 rounded-full ${colorClass}`} />
      <span className="font-medium text-foreground text-sm">{label}</span>
    </div>
    <div className="flex items-center gap-1.5">
      <TrendingDown className="w-3 h-3 text-current" />
      <span className="text-sm font-mono text-muted-foreground">
        {stats.min.toFixed(2)}
        <span className="text-xs ml-0.5 opacity-70">{unit}</span>
      </span>
    </div>
    <div className="flex items-center gap-1.5">
      <TrendingUp className="w-3 h-3 text-voltage" />
      <span className="text-sm font-mono text-muted-foreground">
        {stats.max.toFixed(2)}
        <span className="text-xs ml-0.5 opacity-70">{unit}</span>
      </span>
    </div>
    <div className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
      <Activity className="w-3 h-3 text-power" />
      <span className="text-sm font-mono text-muted-foreground">
        {stats.avg.toFixed(2)}
        <span className="text-xs ml-0.5 opacity-70">{unit}</span>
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
      <CardContent className="pt-0">
        {/* Header Row - Hidden on mobile */}
        <div className="hidden sm:grid grid-cols-4 gap-4 pb-2 border-b border-border/50 text-[10px] sm:text-xs text-muted-foreground uppercase tracking-wider">
          <span>Metric</span>
          <span>Min</span>
          <span>Max</span>
          <span>Average</span>
        </div>
        
        <StatRow label="Voltage" stats={voltageStats} unit="V" colorClass="bg-voltage" />
        <StatRow label="Current" stats={currentStats} unit="A" colorClass="bg-current" />
        <StatRow label="Power" stats={powerStats} unit="W" colorClass="bg-power" />
        <StatRow label="Energy" stats={energyStats} unit="kWh" colorClass="bg-energy" />
      </CardContent>
    </Card>
  );
};
