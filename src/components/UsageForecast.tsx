import { useMemo } from 'react';
import { TrendingUp, TrendingDown, Minus, Zap, DollarSign, Clock, Target } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { 
  startOfDay, 
  endOfDay, 
  startOfWeek, 
  startOfMonth, 
  differenceInHours,
  differenceInDays,
  format,
  addDays,
  addHours,
} from 'date-fns';
import { cn } from '@/lib/utils';

interface UsageForecastProps {
  data: EnergyDataPoint[];
  electricityRate: number;
  dailyGoal: number;
  isLoading?: boolean;
}

interface ForecastResult {
  dailyForecast: number;
  weeklyForecast: number;
  monthlyForecast: number;
  dailyCost: number;
  weeklyCost: number;
  monthlyCost: number;
  trend: 'up' | 'down' | 'stable';
  trendPercent: number;
  avgHourlyUsage: number;
  peakHour: number;
  goalProgress: number;
  estimatedGoalTime: string | null;
}

export const UsageForecast = ({ 
  data, 
  electricityRate, 
  dailyGoal,
  isLoading 
}: UsageForecastProps) => {
  const forecast = useMemo((): ForecastResult => {
    if (data.length < 2) {
      return {
        dailyForecast: 0,
        weeklyForecast: 0,
        monthlyForecast: 0,
        dailyCost: 0,
        weeklyCost: 0,
        monthlyCost: 0,
        trend: 'stable',
        trendPercent: 0,
        avgHourlyUsage: 0,
        peakHour: 12,
        goalProgress: 0,
        estimatedGoalTime: null,
      };
    }

    const now = new Date();
    const todayStart = startOfDay(now);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const monthStart = startOfMonth(now);

    // Get today's data
    const todayData = data.filter(p => p.timestamp >= todayStart);
    
    // Calculate energy used today
    const todayEnergy = todayData.length > 0
      ? Math.max(...todayData.map(p => p.energy)) - Math.min(...todayData.map(p => p.energy))
      : 0;

    // Calculate hourly energy rate (kWh per hour)
    const hoursElapsed = differenceInHours(now, todayStart) || 1;
    const avgHourlyUsage = todayEnergy / hoursElapsed;

    // Forecast for remaining hours today
    const remainingHours = 24 - hoursElapsed;
    const dailyForecast = todayEnergy + (avgHourlyUsage * remainingHours);

    // Weekly and monthly forecasts
    const daysElapsedInWeek = differenceInDays(now, weekStart) || 1;
    const daysElapsedInMonth = differenceInDays(now, monthStart) || 1;
    
    const weeklyForecast = dailyForecast * 7;
    const monthlyForecast = dailyForecast * 30;

    // Calculate costs
    const dailyCost = dailyForecast * electricityRate;
    const weeklyCost = weeklyForecast * electricityRate;
    const monthlyCost = monthlyForecast * electricityRate;

    // Calculate trend (compare last hour vs previous hour)
    const lastHourData = data.filter(p => {
      const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      return p.timestamp >= hourAgo;
    });
    const prevHourData = data.filter(p => {
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      return p.timestamp >= twoHoursAgo && p.timestamp < hourAgo;
    });

    const lastHourAvg = lastHourData.length > 0
      ? lastHourData.reduce((sum, p) => sum + p.power, 0) / lastHourData.length
      : 0;
    const prevHourAvg = prevHourData.length > 0
      ? prevHourData.reduce((sum, p) => sum + p.power, 0) / prevHourData.length
      : 0;

    let trend: 'up' | 'down' | 'stable' = 'stable';
    let trendPercent = 0;
    if (prevHourAvg > 0) {
      trendPercent = ((lastHourAvg - prevHourAvg) / prevHourAvg) * 100;
      if (trendPercent > 5) trend = 'up';
      else if (trendPercent < -5) trend = 'down';
    }

    // Find peak usage hour
    const hourlyUsage: { [hour: number]: { sum: number; count: number } } = {};
    data.forEach(p => {
      const hour = p.timestamp.getHours();
      if (!hourlyUsage[hour]) hourlyUsage[hour] = { sum: 0, count: 0 };
      hourlyUsage[hour].sum += p.power;
      hourlyUsage[hour].count += 1;
    });
    
    let peakHour = 12;
    let peakAvg = 0;
    Object.entries(hourlyUsage).forEach(([hour, data]) => {
      const avg = data.sum / data.count;
      if (avg > peakAvg) {
        peakAvg = avg;
        peakHour = parseInt(hour);
      }
    });

    // Goal progress
    const goalProgress = dailyGoal > 0 ? Math.min(100, (todayEnergy / dailyGoal) * 100) : 0;
    
    // Estimate when goal will be reached
    let estimatedGoalTime: string | null = null;
    if (avgHourlyUsage > 0 && todayEnergy < dailyGoal) {
      const hoursToGoal = (dailyGoal - todayEnergy) / avgHourlyUsage;
      const goalTime = addHours(now, hoursToGoal);
      if (goalTime <= endOfDay(now)) {
        estimatedGoalTime = format(goalTime, 'h:mm a');
      }
    }

    return {
      dailyForecast,
      weeklyForecast,
      monthlyForecast,
      dailyCost,
      weeklyCost,
      monthlyCost,
      trend,
      trendPercent,
      avgHourlyUsage,
      peakHour,
      goalProgress,
      estimatedGoalTime,
    };
  }, [data, electricityRate, dailyGoal]);

  const TrendIcon = forecast.trend === 'up' ? TrendingUp : 
                    forecast.trend === 'down' ? TrendingDown : Minus;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="border-border/50">
            <CardContent className="p-4">
              <div className="h-20 animate-pulse bg-secondary/50 rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 fade-in">
      <div className="flex items-center justify-between">
        <h2 className="text-lg sm:text-xl font-semibold text-foreground">
          Usage Forecast
        </h2>
        <div className={cn(
          "flex items-center gap-1 text-xs sm:text-sm",
          forecast.trend === 'up' ? "text-destructive" :
          forecast.trend === 'down' ? "text-power" : "text-muted-foreground"
        )}>
          <TrendIcon className="w-4 h-4" />
          <span>
            {forecast.trend === 'stable' ? 'Stable' : 
             `${Math.abs(forecast.trendPercent).toFixed(1)}% ${forecast.trend === 'up' ? 'higher' : 'lower'}`}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Daily Forecast */}
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              Today's Forecast
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl font-bold font-mono">
              {forecast.dailyForecast.toFixed(2)}
              <span className="text-sm text-muted-foreground ml-1">kWh</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Rs {forecast.dailyCost.toFixed(2)} estimated
            </p>
          </CardContent>
        </Card>

        {/* Weekly Forecast */}
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" />
              Weekly Forecast
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl font-bold font-mono">
              {forecast.weeklyForecast.toFixed(1)}
              <span className="text-sm text-muted-foreground ml-1">kWh</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Rs {forecast.weeklyCost.toFixed(2)} estimated
            </p>
          </CardContent>
        </Card>

        {/* Monthly Forecast */}
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" />
              Monthly Forecast
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl font-bold font-mono">
              {forecast.monthlyForecast.toFixed(0)}
              <span className="text-sm text-muted-foreground ml-1">kWh</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Rs {forecast.monthlyCost.toFixed(2)} estimated
            </p>
          </CardContent>
        </Card>

        {/* Peak Usage & Goal */}
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" />
              Daily Goal Progress
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold font-mono">
                  {forecast.goalProgress.toFixed(0)}%
                </span>
                <span className="text-xs text-muted-foreground">
                  of {dailyGoal} kWh
                </span>
              </div>
              <Progress 
                value={forecast.goalProgress} 
                className="h-2"
              />
              {forecast.estimatedGoalTime && (
                <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Goal reached by {forecast.estimatedGoalTime}
                </p>
              )}
              <p className="text-[10px] text-muted-foreground">
                Peak usage: {format(new Date().setHours(forecast.peakHour, 0), 'h a')}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
