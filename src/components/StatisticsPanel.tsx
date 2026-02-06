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
  color 
}: { 
  label: string; 
  stats: MetricStats; 
  unit: string;
  color: string;
}) => (
  <div className="grid grid-cols-4 gap-4 py-3 border-b border-border/50 last:border-0">
    <div className="flex items-center gap-2">
      <div className={`w-2 h-2 rounded-full ${color}`} />
      <span className="font-medium text-foreground">{label}</span>
    </div>
    <div className="flex items-center gap-1 text-muted-foreground">
      <TrendingDown className="w-3 h-3 text-cyan-400" />
      <span className="text-sm">
        {stats.min.toFixed(2)} <span className="text-xs">{unit}</span>
      </span>
    </div>
    <div className="flex items-center gap-1 text-muted-foreground">
      <TrendingUp className="w-3 h-3 text-amber-400" />
      <span className="text-sm">
        {stats.max.toFixed(2)} <span className="text-xs">{unit}</span>
      </span>
    </div>
    <div className="flex items-center gap-1 text-muted-foreground">
      <Activity className="w-3 h-3 text-emerald-400" />
      <span className="text-sm">
        {stats.avg.toFixed(2)} <span className="text-xs">{unit}</span>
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
      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader>
          <CardTitle className="text-lg">Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-8 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 backdrop-blur border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Activity className="w-5 h-5 text-primary" />
          Statistics Overview
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Based on {data.length} data points
        </p>
      </CardHeader>
      <CardContent>
        {/* Header Row */}
        <div className="grid grid-cols-4 gap-4 pb-2 border-b border-border text-xs text-muted-foreground uppercase tracking-wide">
          <span>Metric</span>
          <span>Min</span>
          <span>Max</span>
          <span>Average</span>
        </div>
        
        <StatRow label="Voltage" stats={voltageStats} unit="V" color="bg-amber-400" />
        <StatRow label="Current" stats={currentStats} unit="A" color="bg-cyan-400" />
        <StatRow label="Power" stats={powerStats} unit="W" color="bg-emerald-400" />
        <StatRow label="Energy" stats={energyStats} unit="kWh" color="bg-violet-400" />
      </CardContent>
    </Card>
  );
};
