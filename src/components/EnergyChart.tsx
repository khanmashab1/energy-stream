import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import { format } from 'date-fns';
import { EnergyDataPoint } from '@/hooks/useEnergyData';

interface EnergyChartProps {
  data: EnergyDataPoint[];
  dataKey: 'voltage' | 'current' | 'power' | 'energy';
  title: string;
  unit: string;
  color: string;
  isLoading?: boolean;
}

const formatTimestamp = (timestamp: Date): string => {
  return format(timestamp, 'HH:mm:ss');
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomTooltip = ({ 
  active, 
  payload, 
  label, 
  unit 
}: { 
  active?: boolean; 
  payload?: any[]; 
  label?: string;
  unit: string;
}) => {
  if (active && payload && payload.length) {
    const rawValue = payload[0]?.value;
    const value = typeof rawValue === 'number' ? rawValue : parseFloat(String(rawValue));
    return (
      <div className="bg-card border border-border rounded-lg p-3 shadow-xl">
        <p className="text-muted-foreground text-xs mb-1">{label}</p>
        <p className="text-foreground font-mono font-semibold">
          {!isNaN(value) ? value.toFixed(3) : '--'} <span className="text-muted-foreground">{unit}</span>
        </p>
      </div>
    );
  }
  return null;
};

export const EnergyChart = ({ 
  data, 
  dataKey, 
  title, 
  unit, 
  color,
  isLoading 
}: EnergyChartProps) => {
  const chartData = useMemo(() => {
    return data.map((point) => ({
      ...point,
      time: formatTimestamp(point.timestamp),
      fullTime: format(point.timestamp, 'yyyy-MM-dd HH:mm:ss'),
    }));
  }, [data]);

  // Calculate dynamic Y-axis domain with padding
  const { minY, maxY } = useMemo(() => {
    if (chartData.length === 0) return { minY: 0, maxY: 100 };
    
    const values = chartData.map((d) => d[dataKey]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = (max - min) * 0.1 || 1;
    
    return {
      minY: Math.floor((min - padding) * 100) / 100,
      maxY: Math.ceil((max + padding) * 100) / 100,
    };
  }, [chartData, dataKey]);

  if (isLoading) {
    return (
      <div className="chart-container h-[220px] sm:h-[280px]">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <h3 className="text-sm sm:text-lg font-semibold text-foreground">{title}</h3>
          <span className="text-xs sm:text-sm text-muted-foreground font-mono">{unit}</span>
        </div>
        <div className="h-[160px] sm:h-[220px] flex items-center justify-center">
          <div className="text-muted-foreground text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="chart-container h-[220px] sm:h-[280px] fade-in">
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <h3 className="text-sm sm:text-lg font-semibold text-foreground">{title}</h3>
        <span className="text-xs sm:text-sm text-muted-foreground font-mono">{unit}</span>
      </div>
      
      <ResponsiveContainer width="100%" height="85%">
        <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
          <defs>
            <linearGradient id={`gradient-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid 
            strokeDasharray="3 3" 
            stroke="hsl(var(--border))" 
            vertical={false}
            opacity={0.5}
          />
          <XAxis
            dataKey="time"
            stroke="hsl(var(--muted-foreground))"
            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={40}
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
              <CustomTooltip active={active} payload={payload} label={label} unit={unit} />
            )}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            fill={`url(#gradient-${dataKey})`}
            dot={false}
            animationDuration={300}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
