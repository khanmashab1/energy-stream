import { useMemo } from 'react';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { getDay, getHours, format } from 'date-fns';
import { cn } from '@/lib/utils';

interface PowerHeatmapProps {
  data: EnergyDataPoint[];
  isLoading?: boolean;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export const PowerHeatmap = ({ data, isLoading }: PowerHeatmapProps) => {
  const heatmapData = useMemo(() => {
    // Create a 7x24 grid (days x hours)
    const grid: { sum: number; count: number; avg: number }[][] = Array.from(
      { length: 7 },
      () => Array.from({ length: 24 }, () => ({ sum: 0, count: 0, avg: 0 }))
    );

    // Aggregate power data by day of week and hour
    data.forEach((point) => {
      const dayOfWeek = getDay(point.timestamp);
      const hour = getHours(point.timestamp);
      grid[dayOfWeek][hour].sum += point.power;
      grid[dayOfWeek][hour].count += 1;
    });

    // Calculate averages
    let maxAvg = 0;
    grid.forEach((day) => {
      day.forEach((cell) => {
        if (cell.count > 0) {
          cell.avg = cell.sum / cell.count;
          maxAvg = Math.max(maxAvg, cell.avg);
        }
      });
    });

    return { grid, maxAvg };
  }, [data]);

  const getColor = (value: number, maxValue: number): string => {
    if (value === 0 || maxValue === 0) return 'bg-secondary/30';
    
    const intensity = value / maxValue;
    
    if (intensity < 0.2) return 'bg-power/20';
    if (intensity < 0.4) return 'bg-power/40';
    if (intensity < 0.6) return 'bg-power/60';
    if (intensity < 0.8) return 'bg-voltage/70';
    return 'bg-destructive/80';
  };

  if (isLoading) {
    return (
      <div className="chart-container p-4">
        <h3 className="text-sm sm:text-lg font-semibold text-foreground mb-4">
          Power Usage Heatmap
        </h3>
        <div className="h-48 bg-secondary/50 animate-pulse rounded" />
      </div>
    );
  }

  return (
    <div className="chart-container p-4 fade-in">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-lg font-semibold text-foreground">
          Power Usage Heatmap
        </h3>
        <span className="text-xs text-muted-foreground">By Hour & Day</span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[500px]">
          {/* Hour labels */}
          <div className="flex ml-10 mb-1">
            {HOURS.filter((_, i) => i % 3 === 0).map((hour) => (
              <div
                key={hour}
                className="text-[10px] text-muted-foreground text-center"
                style={{ width: `${(100 / 8)}%` }}
              >
                {format(new Date().setHours(hour, 0), 'ha')}
              </div>
            ))}
          </div>

          {/* Heatmap grid */}
          <div className="space-y-1">
            {DAYS.map((day, dayIndex) => (
              <div key={day} className="flex items-center gap-1">
                <span className="text-[10px] sm:text-xs text-muted-foreground w-8 sm:w-10 text-right">
                  {day}
                </span>
                <div className="flex-1 flex gap-px">
                  {HOURS.map((hour) => {
                    const cell = heatmapData.grid[dayIndex][hour];
                    return (
                      <div
                        key={hour}
                        className={cn(
                          "flex-1 h-5 sm:h-6 rounded-sm transition-colors hover:ring-1 hover:ring-primary cursor-default",
                          getColor(cell.avg, heatmapData.maxAvg)
                        )}
                        title={`${day} ${format(new Date().setHours(hour, 0), 'h:mm a')}: ${cell.avg.toFixed(1)}W avg (${cell.count} readings)`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-end gap-2 mt-3">
            <span className="text-[10px] text-muted-foreground">Low</span>
            <div className="flex gap-px">
              <div className="w-4 h-3 bg-power/20 rounded-sm" />
              <div className="w-4 h-3 bg-power/40 rounded-sm" />
              <div className="w-4 h-3 bg-power/60 rounded-sm" />
              <div className="w-4 h-3 bg-voltage/70 rounded-sm" />
              <div className="w-4 h-3 bg-destructive/80 rounded-sm" />
            </div>
            <span className="text-[10px] text-muted-foreground">High</span>
          </div>
        </div>
      </div>
    </div>
  );
};
