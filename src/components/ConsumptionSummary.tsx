import { useMemo, useState } from 'react';
import { startOfDay, startOfWeek, startOfMonth, endOfDay, endOfWeek, endOfMonth, isWithinInterval, format } from 'date-fns';
import { Calendar, TrendingUp, Zap, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { cn } from '@/lib/utils';

interface ConsumptionSummaryProps {
  data: EnergyDataPoint[];
  isLoading?: boolean;
}

interface SummaryStats {
  totalEnergy: number;
  avgPower: number;
  peakPower: number;
  peakTime: Date | null;
  dataPoints: number;
}

const calculateStats = (data: EnergyDataPoint[]): SummaryStats => {
  if (data.length === 0) {
    return { totalEnergy: 0, avgPower: 0, peakPower: 0, peakTime: null, dataPoints: 0 };
  }

  const totalEnergy = data.reduce((sum, d) => sum + d.energy, 0);
  const avgPower = data.reduce((sum, d) => sum + d.power, 0) / data.length;
  const peakData = data.reduce((max, d) => (d.power > max.power ? d : max), data[0]);

  return {
    totalEnergy,
    avgPower,
    peakPower: peakData.power,
    peakTime: peakData.timestamp,
    dataPoints: data.length,
  };
};

const formatValue = (value: string): string => {
  const num = parseFloat(value);
  if (isNaN(num)) return value;
  if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(2)}k`;
  return value;
};

const StatCard = ({ 
  icon: Icon, 
  label, 
  value, 
  unit, 
  subtext 
}: { 
  icon: typeof Zap; 
  label: string; 
  value: string; 
  unit: string; 
  subtext?: string;
}) => (
  <div className="flex items-start gap-2 sm:gap-3 p-2 sm:p-3 rounded-lg bg-muted/50">
    <div className="p-1.5 sm:p-2 rounded-md bg-primary/10 shrink-0">
      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />
    </div>
    <div className="flex-1 min-w-0 overflow-hidden">
      <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">{label}</p>
      <p className="font-semibold text-sm sm:text-lg leading-tight truncate">
        {formatValue(value)}
        <span className="text-xs sm:text-sm font-normal text-muted-foreground ml-0.5 sm:ml-1">{unit}</span>
      </p>
      {subtext && (
        <p className="text-[10px] sm:text-xs text-muted-foreground truncate">{subtext}</p>
      )}
    </div>
  </div>
);

export const ConsumptionSummary = ({ data, isLoading }: ConsumptionSummaryProps) => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const now = new Date();

  const filteredData = useMemo(() => {
    let start: Date;
    let end: Date;

    switch (period) {
      case 'daily':
        start = startOfDay(now);
        end = endOfDay(now);
        break;
      case 'weekly':
        start = startOfWeek(now, { weekStartsOn: 1 });
        end = endOfWeek(now, { weekStartsOn: 1 });
        break;
      case 'monthly':
        start = startOfMonth(now);
        end = endOfMonth(now);
        break;
    }

    return data.filter(point => {
      const pointTime = point.timestamp.getTime();
      return pointTime >= start.getTime() && pointTime <= end.getTime();
    });
  }, [data, period, now]);

  const stats = useMemo(() => calculateStats(filteredData), [filteredData]);

  const periodLabel = useMemo(() => {
    switch (period) {
      case 'daily':
        return format(now, 'EEEE, MMMM d');
      case 'weekly':
        return `Week of ${format(startOfWeek(now, { weekStartsOn: 1 }), 'MMM d')}`;
      case 'monthly':
        return format(now, 'MMMM yyyy');
    }
  }, [period, now]);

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

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="w-5 h-5" />
            Consumption Summary
          </CardTitle>
          <Tabs value={period} onValueChange={(v) => setPeriod(v as typeof period)} className="w-auto">
            <TabsList className="h-8">
              <TabsTrigger value="daily" className="text-xs px-3 h-6">Daily</TabsTrigger>
              <TabsTrigger value="weekly" className="text-xs px-3 h-6">Weekly</TabsTrigger>
              <TabsTrigger value="monthly" className="text-xs px-3 h-6">Monthly</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <p className="text-sm text-muted-foreground">{periodLabel}</p>
      </CardHeader>
      <CardContent>
        {stats.dataPoints === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Zap className="w-12 h-12 mb-3 opacity-20" />
            <p className="text-sm">No data for this period</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon={Zap}
              label="Total Energy"
              value={stats.totalEnergy.toFixed(2)}
              unit="kWh"
              subtext={`${stats.dataPoints} readings`}
            />
            <StatCard
              icon={TrendingUp}
              label="Average Power"
              value={stats.avgPower.toFixed(1)}
              unit="W"
            />
            <StatCard
              icon={Zap}
              label="Peak Power"
              value={stats.peakPower.toFixed(1)}
              unit="W"
            />
            <StatCard
              icon={Clock}
              label="Peak Time"
              value={stats.peakTime ? format(stats.peakTime, 'HH:mm') : '-'}
              unit=""
              subtext={stats.peakTime ? format(stats.peakTime, 'MMM d') : undefined}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
