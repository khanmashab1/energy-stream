import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { format } from 'date-fns';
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

interface PeriodChartProps {
  data: AggregatedDataPoint[];
  dataKey: 'voltage' | 'current' | 'power' | 'energy';
  title: string;
  unit: string;
  color: string;
  timePeriod: TimePeriod;
  isLoading?: boolean;
  chartType?: 'area' | 'bar';
}

const CustomTooltip = ({ 
  active, 
  payload, 
  unit,
  timePeriod,
}: { 
  active?: boolean; 
  payload?: any[]; 
  unit: string;
  timePeriod: TimePeriod;
}) => {
  if (active && payload && payload.length) {
    const data = payload[0]?.payload;
    const rawValue = payload[0]?.value;
    const value = typeof rawValue === 'number' ? rawValue : parseFloat(String(rawValue));
    
    let timeLabel = '';
    if (data?.timestamp) {
      switch (timePeriod) {
        case 'daily':
          timeLabel = format(new Date(data.timestamp), 'h:mm a');
          break;
        case 'weekly':
          timeLabel = format(new Date(data.timestamp), 'EEEE, MMM d');
          break;
        case 'monthly':
          timeLabel = format(new Date(data.timestamp), 'MMMM d');
          break;
      }
    }
    
    return (
      <div className="bg-card border border-border rounded-lg p-3 shadow-xl">
        <p className="text-muted-foreground text-xs mb-1">{timeLabel}</p>
        <p className="text-foreground font-mono font-semibold">
          {!isNaN(value) && value > 0 ? value.toFixed(2) : '--'} <span className="text-muted-foreground">{unit}</span>
        </p>
        {data?.count > 0 && (
          <p className="text-muted-foreground text-[10px] mt-1">
            {data.count} data point{data.count !== 1 ? 's' : ''}
          </p>
        )}
      </div>
    );
  }
  return null;
};

export const PeriodChart = ({ 
  data, 
  dataKey, 
  title, 
  unit, 
  color,
  timePeriod,
  isLoading,
  chartType = 'area',
}: PeriodChartProps) => {
  const chartData = useMemo(() => {
    return data.map((point) => ({
      ...point,
      [dataKey]: point[dataKey] > 0 ? point[dataKey] : null,
    }));
  }, [data, dataKey]);

  const { minY, maxY } = useMemo(() => {
    const values = chartData.map((d) => d[dataKey]).filter((v): v is number => v !== null && v > 0);
    if (values.length === 0) return { minY: 0, maxY: 100 };
    
    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = (max - min) * 0.1 || 1;
    
    return {
      minY: Math.max(0, Math.floor((min - padding) * 100) / 100),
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

  const ChartComponent = chartType === 'bar' ? BarChart : AreaChart;
  const DataComponent = chartType === 'bar' ? Bar : Area;

  return (
    <div className="chart-container h-[220px] sm:h-[280px] fade-in">
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <h3 className="text-sm sm:text-lg font-semibold text-foreground">{title}</h3>
        <span className="text-xs sm:text-sm text-muted-foreground font-mono">{unit}</span>
      </div>
      
      <ResponsiveContainer width="100%" height="85%">
        {chartType === 'bar' ? (
          <BarChart data={chartData} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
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
              content={({ active, payload }) => (
                <CustomTooltip active={active} payload={payload} unit={unit} timePeriod={timePeriod} />
              )}
            />
            <Bar
              dataKey={dataKey}
              fill={color}
              radius={[4, 4, 0, 0]}
              animationDuration={300}
            />
          </BarChart>
        ) : (
          <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
            <defs>
              <linearGradient id={`gradient-period-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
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
              content={({ active, payload }) => (
                <CustomTooltip active={active} payload={payload} unit={unit} timePeriod={timePeriod} />
              )}
            />
            <Area
              type="linear"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={1.5}
              fill={`url(#gradient-period-${dataKey})`}
              dot={false}
              animationDuration={300}
              connectNulls={false}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
};
