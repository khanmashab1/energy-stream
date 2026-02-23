import { useMemo, useState } from 'react';
import { 
  Zap, TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, 
  Clock, DollarSign, ArrowRight, Calendar, Settings2, 
  ChevronDown, ChevronUp, Wallet, BarChart3, Target
} from 'lucide-react';
import { startOfDay, endOfDay, subDays, format, differenceInHours } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { cn } from '@/lib/utils';

interface EnergyBudgetProps {
  data: EnergyDataPoint[];
  settings: {
    dailyBudgetWh: number;
    electricityRate: number;
    currencySymbol: string;
    budgetAlerts: boolean;
  };
  onUpdateSettings: (settings: Partial<EnergyBudgetProps['settings']>) => void;
  isLoading?: boolean;
}

interface DayStats {
  totalEnergy: number;    // Wh
  peakPower: number;      // W
  avgPower: number;       // W
  readings: number;
  hoursActive: number;
}

function getDayData(data: EnergyDataPoint[], date: Date): EnergyDataPoint[] {
  const start = startOfDay(date).getTime();
  const end = endOfDay(date).getTime();
  return data.filter(d => {
    const t = d.timestamp.getTime();
    return t >= start && t <= end;
  });
}

function calcDayStats(dayData: EnergyDataPoint[]): DayStats {
  if (dayData.length === 0) {
    return { totalEnergy: 0, peakPower: 0, avgPower: 0, readings: 0, hoursActive: 0 };
  }

  // Energy in Wh: use the energy field (kWh) * 1000
  // If energy readings are cumulative, use last - first; else sum
  const energyValues = dayData.map(d => d.energy);
  const maxEnergy = Math.max(...energyValues);
  const minEnergy = Math.min(...energyValues);
  const totalEnergy = (maxEnergy - minEnergy) * 1000; // convert kWh to Wh

  // If cumulative difference is tiny, fall back to average power * time
  const powers = dayData.map(d => d.power);
  const peakPower = Math.max(...powers);
  const avgPower = powers.reduce((a, b) => a + b, 0) / powers.length;

  const firstTime = dayData[0].timestamp;
  const lastTime = dayData[dayData.length - 1].timestamp;
  const hoursActive = Math.max(0.01, differenceInHours(lastTime, firstTime, { roundingMethod: 'ceil' }) || 0.5);

  // If energy diff is too small, estimate from avg power
  const estimatedEnergy = totalEnergy > 1 ? totalEnergy : avgPower * hoursActive;

  return {
    totalEnergy: estimatedEnergy,
    peakPower,
    avgPower,
    readings: dayData.length,
    hoursActive,
  };
}

export const EnergyBudget = ({ data, settings, onUpdateSettings, isLoading }: EnergyBudgetProps) => {
  const [showSettings, setShowSettings] = useState(false);

  const now = new Date();

  const todayStats = useMemo(() => calcDayStats(getDayData(data, now)), [data, now]);
  const yesterdayStats = useMemo(() => calcDayStats(getDayData(data, subDays(now, 1))), [data, now]);

  // Project end-of-day usage
  const hoursLeft = Math.max(0, 24 - now.getHours() - now.getMinutes() / 60);
  const projectedTodayWh = todayStats.totalEnergy + (todayStats.avgPower * hoursLeft);

  // Budget calculations
  const budgetWh = settings.dailyBudgetWh;
  const budgetUsedPercent = budgetWh > 0 ? Math.min(100, (todayStats.totalEnergy / budgetWh) * 100) : 0;
  const budgetRemainingWh = Math.max(0, budgetWh - todayStats.totalEnergy);
  const isOverBudget = todayStats.totalEnergy > budgetWh;
  const willExceedBudget = projectedTodayWh > budgetWh && !isOverBudget;

  // Cost calculations
  const rate = settings.electricityRate;
  const symbol = settings.currencySymbol;
  const todayCost = (todayStats.totalEnergy / 1000) * rate;
  const yesterdayCost = (yesterdayStats.totalEnergy / 1000) * rate;
  const projectedCost = (projectedTodayWh / 1000) * rate;
  const monthlyCostEstimate = projectedCost * 30;

  // Comparison
  const vsYesterday = yesterdayStats.totalEnergy > 0
    ? ((todayStats.totalEnergy - yesterdayStats.totalEnergy) / yesterdayStats.totalEnergy) * 100
    : 0;

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardHeader><div className="h-6 w-48 bg-muted rounded" /></CardHeader>
        <CardContent><div className="h-40 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              ⚡ Daily Energy Budget & Cost
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Track usage, compare with yesterday, and estimate your electricity bill
            </p>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Settings
            {showSettings ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {/* Settings panel */}
        {showSettings && (
          <div className="mt-3 p-3 rounded-lg bg-muted/50 border border-border/50 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Daily Budget (Wh)</Label>
              <Input
                type="number"
                value={settings.dailyBudgetWh}
                onChange={(e) => onUpdateSettings({ dailyBudgetWh: Number(e.target.value) || 0 })}
                className="h-8 text-xs"
                min={0}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Rate per kWh</Label>
              <Input
                type="number"
                value={settings.electricityRate}
                onChange={(e) => onUpdateSettings({ electricityRate: Number(e.target.value) || 0 })}
                className="h-8 text-xs"
                min={0}
                step={0.1}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Currency Symbol</Label>
              <Input
                type="text"
                value={settings.currencySymbol}
                onChange={(e) => onUpdateSettings({ currencySymbol: e.target.value || '$' })}
                className="h-8 text-xs"
                maxLength={3}
              />
            </div>
            <div className="flex items-end gap-2 pb-0.5">
              <div className="space-y-1.5 flex-1">
                <Label className="text-xs">Budget Alerts</Label>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={settings.budgetAlerts}
                    onCheckedChange={(v) => onUpdateSettings({ budgetAlerts: v })}
                  />
                  <span className="text-xs text-muted-foreground">{settings.budgetAlerts ? 'On' : 'Off'}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Alert Banner */}
        {settings.budgetAlerts && isOverBudget && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
            <div>
              <p className="text-sm font-semibold text-destructive">Over Budget!</p>
              <p className="text-xs text-muted-foreground">
                You've used {todayStats.totalEnergy.toFixed(0)} Wh — that's {(todayStats.totalEnergy - budgetWh).toFixed(0)} Wh over your {budgetWh} Wh daily limit
              </p>
            </div>
          </div>
        )}
        {settings.budgetAlerts && willExceedBudget && !isOverBudget && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">Budget Warning</p>
              <p className="text-xs text-muted-foreground">
                At current rate, you'll use ~{projectedTodayWh.toFixed(0)} Wh by end of day — exceeding your {budgetWh} Wh limit
              </p>
            </div>
          </div>
        )}
        {settings.budgetAlerts && !isOverBudget && !willExceedBudget && todayStats.readings > 0 && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Within Budget ✓</p>
              <p className="text-xs text-muted-foreground">
                You have {budgetRemainingWh.toFixed(0)} Wh remaining for today
              </p>
            </div>
          </div>
        )}

        {/* Budget Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <Target className="w-3.5 h-3.5 text-primary" />
              Daily Budget Progress
            </span>
            <span className={cn(
              'font-mono font-semibold',
              isOverBudget ? 'text-destructive' : 'text-foreground'
            )}>
              {todayStats.totalEnergy.toFixed(0)} / {budgetWh} Wh
            </span>
          </div>
          <div className="relative">
            <Progress
              value={budgetUsedPercent}
              className="h-3"
            />
            {/* Projected marker */}
            {projectedTodayWh > todayStats.totalEnergy && budgetWh > 0 && (
              <div
                className="absolute top-0 h-3 border-r-2 border-dashed border-amber-500"
                style={{ left: `${Math.min(100, (projectedTodayWh / budgetWh) * 100)}%` }}
                title={`Projected: ${projectedTodayWh.toFixed(0)} Wh`}
              />
            )}
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>0 Wh</span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-0.5 bg-amber-500 border-t border-dashed border-amber-500" /> Projected: {projectedTodayWh.toFixed(0)} Wh
            </span>
            <span>{budgetWh} Wh</span>
          </div>
        </div>

        {/* Main Grid: Today vs Yesterday + Cost */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Today */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <Zap className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">Today</p>
                <p className="text-[10px] text-muted-foreground">{format(now, 'EEEE, MMM d')}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Used so far</span>
                <span className="font-bold text-lg tabular-nums">{todayStats.totalEnergy.toFixed(0)} <span className="text-xs font-normal text-muted-foreground">Wh</span></span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Peak Power</span>
                <span className="font-semibold text-sm tabular-nums">{todayStats.peakPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Avg Power</span>
                <span className="font-semibold text-sm tabular-nums">{todayStats.avgPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Readings</span>
                <span className="text-sm tabular-nums">{todayStats.readings}</span>
              </div>
            </div>
          </div>

          {/* Yesterday */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-muted">
                <Calendar className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold">Yesterday</p>
                <p className="text-[10px] text-muted-foreground">{format(subDays(now, 1), 'EEEE, MMM d')}</p>
              </div>
            </div>
            {yesterdayStats.readings === 0 ? (
              <div className="flex flex-col items-center py-4 text-center">
                <BarChart3 className="w-8 h-8 text-muted-foreground/20 mb-2" />
                <p className="text-xs text-muted-foreground">No data for yesterday</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Total Used</span>
                  <span className="font-bold text-lg tabular-nums">{yesterdayStats.totalEnergy.toFixed(0)} <span className="text-xs font-normal text-muted-foreground">Wh</span></span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Peak Power</span>
                  <span className="font-semibold text-sm tabular-nums">{yesterdayStats.peakPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Avg Power</span>
                  <span className="font-semibold text-sm tabular-nums">{yesterdayStats.avgPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Readings</span>
                  <span className="text-sm tabular-nums">{yesterdayStats.readings}</span>
                </div>
              </div>
            )}
          </div>

          {/* Comparison & Cost */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-3 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Wallet className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm font-semibold">Cost Estimate</p>
                <p className="text-[10px] text-muted-foreground">{symbol}{rate}/kWh</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Today so far</span>
                <span className="font-bold text-lg tabular-nums text-emerald-600 dark:text-emerald-400">{symbol}{todayCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Projected today</span>
                <span className="font-semibold text-sm tabular-nums">{symbol}{projectedCost.toFixed(2)}</span>
              </div>
              {yesterdayStats.readings > 0 && (
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Yesterday total</span>
                  <span className="font-semibold text-sm tabular-nums">{symbol}{yesterdayCost.toFixed(2)}</span>
                </div>
              )}
              <div className="pt-1 border-t border-border/50">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Monthly estimate</span>
                  <span className="font-bold text-base tabular-nums">{symbol}{monthlyCostEstimate.toFixed(0)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Comparison Banner */}
        {yesterdayStats.readings > 0 && todayStats.readings > 0 && (
          <div className={cn(
            'flex items-center gap-3 p-3 rounded-lg text-sm',
            vsYesterday > 5 ? 'bg-destructive/10' : vsYesterday < -5 ? 'bg-emerald-500/10' : 'bg-muted/50'
          )}>
            {vsYesterday > 5 ? (
              <TrendingUp className="w-5 h-5 text-destructive shrink-0" />
            ) : vsYesterday < -5 ? (
              <TrendingDown className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
            )}
            <div>
              <p className="font-medium">
                {vsYesterday > 5
                  ? `Using ${Math.abs(vsYesterday).toFixed(0)}% more energy than yesterday`
                  : vsYesterday < -5
                  ? `Using ${Math.abs(vsYesterday).toFixed(0)}% less energy than yesterday 🎉`
                  : `Similar usage pattern as yesterday`
                }
              </p>
              <p className="text-xs text-muted-foreground">
                Today: {todayStats.totalEnergy.toFixed(0)} Wh vs Yesterday: {yesterdayStats.totalEnergy.toFixed(0)} Wh
                {' '}(at this time of day)
              </p>
            </div>
          </div>
        )}

        {/* Remaining budget info */}
        {!isOverBudget && budgetWh > 0 && todayStats.readings > 0 && (
          <div className="p-3 rounded-lg bg-primary/5 border border-primary/10 text-xs">
            <p className="font-semibold text-primary mb-1">💡 Budget Remaining</p>
            <p className="text-muted-foreground">
              You can still use <strong>{budgetRemainingWh.toFixed(0)} Wh</strong> today.
              {todayStats.avgPower > 0 && (
                <> That's about <strong>{(budgetRemainingWh / todayStats.avgPower).toFixed(1)} hours</strong> at your current average power ({todayStats.avgPower.toFixed(0)}W).</>
              )}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
