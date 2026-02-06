import { useMemo } from 'react';
import { 
  startOfDay, 
  startOfWeek, 
  startOfMonth, 
  endOfDay, 
  endOfWeek, 
  endOfMonth,
  subDays,
  subWeeks,
  subMonths,
  format,
  eachHourOfInterval,
  eachDayOfInterval,
  isWithinInterval,
} from 'date-fns';
import { EnergyDataPoint } from './useEnergyData';
import { TimePeriod } from '@/components/TimePeriodSelector';

interface AggregatedDataPoint {
  timestamp: Date;
  label: string;
  voltage: number;
  current: number;
  power: number;
  energy: number;
  count: number;
}

interface ChartDataResult {
  currentPeriodData: AggregatedDataPoint[];
  previousPeriodData: AggregatedDataPoint[];
  periodLabel: string;
  comparison: {
    energy: { current: number; previous: number; change: number };
    avgPower: { current: number; previous: number; change: number };
    peakPower: { current: number; previous: number; change: number };
  };
  peakUsage: {
    time: string;
    power: number;
  } | null;
}

export const useChartData = (
  data: EnergyDataPoint[],
  timePeriod: TimePeriod
): ChartDataResult => {
  return useMemo(() => {
    const now = new Date();
    
    let currentStart: Date;
    let currentEnd: Date;
    let previousStart: Date;
    let previousEnd: Date;
    let periodLabel: string;
    let labelFormat: string;
    let intervals: Date[];

    switch (timePeriod) {
      case 'daily':
        currentStart = startOfDay(now);
        currentEnd = endOfDay(now);
        previousStart = startOfDay(subDays(now, 1));
        previousEnd = endOfDay(subDays(now, 1));
        periodLabel = 'Today';
        labelFormat = 'HH:mm';
        intervals = eachHourOfInterval({ start: currentStart, end: currentEnd });
        break;
      case 'weekly':
        currentStart = startOfWeek(now, { weekStartsOn: 1 });
        currentEnd = endOfWeek(now, { weekStartsOn: 1 });
        previousStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
        previousEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
        periodLabel = 'This Week';
        labelFormat = 'EEE';
        intervals = eachDayOfInterval({ start: currentStart, end: currentEnd });
        break;
      case 'monthly':
        currentStart = startOfMonth(now);
        currentEnd = endOfMonth(now);
        previousStart = startOfMonth(subMonths(now, 1));
        previousEnd = endOfMonth(subMonths(now, 1));
        periodLabel = format(now, 'MMMM yyyy');
        labelFormat = 'd';
        intervals = eachDayOfInterval({ start: currentStart, end: currentEnd });
        break;
    }

    // Filter and aggregate current period data
    const currentFiltered = data.filter(point => 
      isWithinInterval(point.timestamp, { start: currentStart, end: currentEnd })
    );

    const previousFiltered = data.filter(point => 
      isWithinInterval(point.timestamp, { start: previousStart, end: previousEnd })
    );

    // Aggregate data by intervals
    const aggregateByInterval = (
      filteredData: EnergyDataPoint[],
      intervalDates: Date[],
      period: TimePeriod
    ): AggregatedDataPoint[] => {
      return intervalDates.map(intervalStart => {
        let intervalEnd: Date;
        
        if (period === 'daily') {
          intervalEnd = new Date(intervalStart.getTime() + 60 * 60 * 1000 - 1);
        } else {
          intervalEnd = endOfDay(intervalStart);
        }

        const pointsInInterval = filteredData.filter(point =>
          isWithinInterval(point.timestamp, { start: intervalStart, end: intervalEnd })
        );

        if (pointsInInterval.length === 0) {
          return {
            timestamp: intervalStart,
            label: format(intervalStart, labelFormat),
            voltage: 0,
            current: 0,
            power: 0,
            energy: 0,
            count: 0,
          };
        }

        const avgVoltage = pointsInInterval.reduce((sum, p) => sum + p.voltage, 0) / pointsInInterval.length;
        const avgCurrent = pointsInInterval.reduce((sum, p) => sum + p.current, 0) / pointsInInterval.length;
        const avgPower = pointsInInterval.reduce((sum, p) => sum + p.power, 0) / pointsInInterval.length;
        const maxEnergy = Math.max(...pointsInInterval.map(p => p.energy));

        return {
          timestamp: intervalStart,
          label: format(intervalStart, labelFormat),
          voltage: avgVoltage,
          current: avgCurrent,
          power: avgPower,
          energy: maxEnergy,
          count: pointsInInterval.length,
        };
      });
    };

    const currentPeriodData = aggregateByInterval(currentFiltered, intervals, timePeriod);
    
    // For previous period, create equivalent intervals
    let previousIntervals: Date[];
    switch (timePeriod) {
      case 'daily':
        previousIntervals = eachHourOfInterval({ start: previousStart, end: previousEnd });
        break;
      case 'weekly':
      case 'monthly':
        previousIntervals = eachDayOfInterval({ start: previousStart, end: previousEnd });
        break;
    }
    const previousPeriodData = aggregateByInterval(previousFiltered, previousIntervals, timePeriod);

    // Calculate comparison metrics
    const currentEnergy = currentFiltered.length > 0 
      ? Math.max(...currentFiltered.map(p => p.energy)) - Math.min(...currentFiltered.map(p => p.energy))
      : 0;
    const previousEnergy = previousFiltered.length > 0
      ? Math.max(...previousFiltered.map(p => p.energy)) - Math.min(...previousFiltered.map(p => p.energy))
      : 0;

    const currentAvgPower = currentFiltered.length > 0
      ? currentFiltered.reduce((sum, p) => sum + p.power, 0) / currentFiltered.length
      : 0;
    const previousAvgPower = previousFiltered.length > 0
      ? previousFiltered.reduce((sum, p) => sum + p.power, 0) / previousFiltered.length
      : 0;

    const currentPeakPower = currentFiltered.length > 0
      ? Math.max(...currentFiltered.map(p => p.power))
      : 0;
    const previousPeakPower = previousFiltered.length > 0
      ? Math.max(...previousFiltered.map(p => p.power))
      : 0;

    const calcChange = (current: number, previous: number) => 
      previous > 0 ? ((current - previous) / previous) * 100 : 0;

    // Find peak usage time
    let peakUsage: { time: string; power: number } | null = null;
    if (currentFiltered.length > 0) {
      const peakPoint = currentFiltered.reduce((max, p) => p.power > max.power ? p : max, currentFiltered[0]);
      peakUsage = {
        time: format(peakPoint.timestamp, 'h:mm a'),
        power: peakPoint.power,
      };
    }

    return {
      currentPeriodData,
      previousPeriodData,
      periodLabel,
      comparison: {
        energy: {
          current: currentEnergy,
          previous: previousEnergy,
          change: calcChange(currentEnergy, previousEnergy),
        },
        avgPower: {
          current: currentAvgPower,
          previous: previousAvgPower,
          change: calcChange(currentAvgPower, previousAvgPower),
        },
        peakPower: {
          current: currentPeakPower,
          previous: previousPeakPower,
          change: calcChange(currentPeakPower, previousPeakPower),
        },
      },
      peakUsage,
    };
  }, [data, timePeriod]);
};
