import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { TimePeriod } from './TimePeriodSelector';

interface AggregatedDataPoint {
  timestamp: Date;
  label: string;
  voltage: number;
  current: number;
  power: number;
  energy: number;
  count: number;
}

interface ComparisonChartProps {
  currentData: AggregatedDataPoint[];
  previousData: AggregatedDataPoint[];
  dataKey: 'voltage' | 'current' | 'power' | 'energy';
  title: string;
  unit: string;
  currentColor: string;
  previousColor: string;
  timePeriod: TimePeriod;
  isLoading?: boolean;
}

const CustomTooltip = ({ 
  active, 
  payload, 
  label,
  unit,
  timePeriod,
}: { 
  active?: boolean; 
  payload?: any[]; 
  label?: string;
  unit: string;
  timePeriod: TimePeriod;
}) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-lg p-3 shadow-xl">
        <p className="text-muted-foreground text-xs mb-2 font-medium">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={index} className="flex items-center gap-2 text-sm">
            <div 
              className="w-2 h-2 rounded-full" 
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-mono font-semibold">
              {entry.value?.toFixed(2) || '--'} {unit}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const getPeriodLabels = (timePeriod: TimePeriod): { current: string; previous: string } => {
  switch (timePeriod) {
    case 'daily':
      return { current: 'Today', previous: 'Yesterday' };
    case 'weekly':
      return { current: 'This Week', previous: 'Last Week' };
    case 'monthly':
      return { current: 'This Month', previous: 'Last Month' };
  }
};

export const ComparisonChart = ({
  currentData,
  previousData,
  dataKey,
  title,
  unit,
  currentColor,
  previousColor,
  timePeriod,
  isLoading,
}: ComparisonChartProps) => {
  const labels = getPeriodLabels(timePeriod);
  
  // Merge current and previous data by label index
  const chartData = useMemo(() => {
    const maxLength = Math.max(currentData.length, previousData.length);
    const merged = [];
    
    for (let i = 0; i < maxLength; i++) {
      const current = currentData[i];
      const previous = previousData[i];
      
      merged.push({
        label: current?.label || previous?.label || i.toString(),
        current: current?.[dataKey] || null,
        previous: previous?.[dataKey] || null,
      });
    }
    
    return merged;
  }, [currentData, previousData, dataKey]);

  const { minY, maxY } = useMemo(() => {
    const allValues = [
      ...chartData.map(d => d.current).filter((v): v is number => v !== null && v > 0),
      ...chartData.map(d => d.previous).filter((v): v is number => v !== null && v > 0),
    ];
    
    if (allValues.length === 0) return { minY: 0, maxY: 100 };
    
    const min = Math.min(...allValues);
    const max = Math.max(...allValues);
    const padding = (max - min) * 0.1 || 1;
    
    return {
      minY: Math.max(0, Math.floor((min - padding) * 100) / 100),
      maxY: Math.ceil((max + padding) * 100) / 100,
    };
  }, [chartData]);

  if (isLoading) {
    return (
      <div className="chart-container h-[280px] sm:h-[320px]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm sm:text-lg font-semibold text-foreground">{title}</h3>
          <span className="text-xs sm:text-sm text-muted-foreground font-mono">{unit}</span>
        </div>
        <div className="h-[220px] sm:h-[260px] flex items-center justify-center">
          <div className="text-muted-foreground text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="chart-container h-[280px] sm:h-[320px] fade-in">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-lg font-semibold text-foreground">{title}</h3>
        <span className="text-xs sm:text-sm text-muted-foreground font-mono">{unit}</span>
      </div>
      
      <ResponsiveContainer width="100%" height="85%">
        <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
          <defs>
            <linearGradient id={`gradient-current-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={currentColor} stopOpacity={0.3} />
              <stop offset="100%" stopColor={currentColor} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id={`gradient-previous-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={previousColor} stopOpacity={0.15} />
              <stop offset="100%" stopColor={previousColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid 
            strokeDasharray="3 3" 
            stroke="hsl(var(--border))" 
            vertical={false}
            opacity={0.5}
          />
          <XAxis
            dataKey="label"
            stroke="hsl(var(--muted-foreground))"
            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[minY, maxY]}
            stroke="hsl(var(--muted-foreground))"
            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            tickLine={false}
            axisLine={false}
            width={45}
            tickFormatter={(value) => value.toFixed(1)}
          />
          <Tooltip 
            content={({ active, payload, label }) => (
              <CustomTooltip 
                active={active} 
                payload={payload} 
                label={label}
                unit={unit} 
                timePeriod={timePeriod} 
              />
            )}
          />
          <Legend 
            verticalAlign="top"
            height={36}
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '12px' }}
          />
          <Area
            type="monotone"
            dataKey="previous"
            name={labels.previous}
            stroke={previousColor}
            strokeWidth={2}
            strokeDasharray="4 4"
            fill={`url(#gradient-previous-${dataKey})`}
            dot={false}
            animationDuration={300}
            connectNulls={false}
          />
          <Area
            type="monotone"
            dataKey="current"
            name={labels.current}
            stroke={currentColor}
            strokeWidth={2}
            fill={`url(#gradient-current-${dataKey})`}
            dot={false}
            animationDuration={300}
            connectNulls={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
