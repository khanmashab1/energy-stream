import { useMemo, useState } from 'react';
import { 
  Zap, TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, 
  Clock, DollarSign, ArrowRight, Calendar, Settings2, 
  ChevronDown, ChevronUp, Wallet, BarChart3, Target, Layers
} from 'lucide-react';
import { startOfDay, endOfDay, startOfMonth, endOfMonth, subMonths, format, differenceInHours, eachDayOfInterval, isSameDay } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { calculateSlabCost, SlabTier } from '@/hooks/useSettings';
import { cn } from '@/lib/utils';

interface EnergyBudgetProps {
  data: EnergyDataPoint[];
  settings: {
    dailyBudgetWh: number;
    electricityRate: number;
    currencySymbol: string;
    budgetAlerts: boolean;
    useSlabPricing: boolean;
    slabTiers: SlabTier[];
  };
  onUpdateSettings: (settings: Partial<EnergyBudgetProps['settings']>) => void;
  isLoading?: boolean;
}

interface PeriodStats {
  totalKwh: number;
  peakPower: number;
  avgPower: number;
  readings: number;
  hoursActive: number;
}

type ViewPeriod = 'this_month' | 'last_month' | 'all';

function getDataForPeriod(data: EnergyDataPoint[], period: ViewPeriod): EnergyDataPoint[] {
  const now = new Date();
  if (period === 'this_month') {
    const start = startOfMonth(now).getTime();
    const end = endOfMonth(now).getTime();
    return data.filter(d => d.timestamp.getTime() >= start && d.timestamp.getTime() <= end);
  }
  if (period === 'last_month') {
    const lastMonth = subMonths(now, 1);
    const start = startOfMonth(lastMonth).getTime();
    const end = endOfMonth(lastMonth).getTime();
    return data.filter(d => d.timestamp.getTime() >= start && d.timestamp.getTime() <= end);
  }
  return data; // all
}

function calcPeriodStats(periodData: EnergyDataPoint[]): PeriodStats {
  if (periodData.length === 0) {
    return { totalKwh: 0, peakPower: 0, avgPower: 0, readings: 0, hoursActive: 0 };
  }

  // Energy in kWh: use cumulative energy field (already in kWh)
  const energyValues = periodData.map(d => d.energy);
  const maxEnergy = Math.max(...energyValues);
  const minEnergy = Math.min(...energyValues);
  let totalKwh = maxEnergy - minEnergy;

  const powers = periodData.map(d => d.power);
  const peakPower = Math.max(...powers);
  const avgPower = powers.reduce((a, b) => a + b, 0) / powers.length;

  const firstTime = periodData[0].timestamp;
  const lastTime = periodData[periodData.length - 1].timestamp;
  const hoursActive = Math.max(0.01, differenceInHours(lastTime, firstTime, { roundingMethod: 'ceil' }) || 0.5);

  // If energy diff is too small, estimate from avg power × hours → kWh
  if (totalKwh < 0.001) {
    totalKwh = (avgPower * hoursActive) / 1000;
  }

  return {
    totalKwh: Math.max(0, totalKwh),
    peakPower,
    avgPower,
    readings: periodData.length,
    hoursActive,
  };
}

interface DailyBar {
  date: string;
  dayLabel: string;
  kwh: number;
  isToday: boolean;
}

function getDailyBreakdown(data: EnergyDataPoint[], period: ViewPeriod): DailyBar[] {
  const now = new Date();
  let start: Date, end: Date;

  if (period === 'this_month') {
    start = startOfMonth(now);
    end = now; // only up to today
  } else if (period === 'last_month') {
    const lm = subMonths(now, 1);
    start = startOfMonth(lm);
    end = endOfMonth(lm);
  } else {
    // "all" — find range from data
    if (data.length === 0) return [];
    const sorted = [...data].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    start = startOfDay(sorted[0].timestamp);
    end = startOfDay(sorted[sorted.length - 1].timestamp);
  }

  const days = eachDayOfInterval({ start, end });
  const today = new Date();

  return days.map(day => {
    const dayStart = startOfDay(day).getTime();
    const dayEnd = endOfDay(day).getTime();
    const dayData = data.filter(d => {
      const t = d.timestamp.getTime();
      return t >= dayStart && t <= dayEnd;
    });

    let kwh = 0;
    if (dayData.length >= 2) {
      const energies = dayData.map(d => d.energy);
      const diff = Math.max(...energies) - Math.min(...energies);
      if (diff > 0.001) {
        kwh = diff;
      } else {
        // Estimate from avg power
        const powers = dayData.map(d => d.power);
        const avgP = powers.reduce((a, b) => a + b, 0) / powers.length;
        const hours = (dayData[dayData.length - 1].timestamp.getTime() - dayData[0].timestamp.getTime()) / 3600000;
        kwh = (avgP * Math.max(0.01, hours)) / 1000;
      }
    }

    return {
      date: format(day, 'yyyy-MM-dd'),
      dayLabel: format(day, 'd'),
      kwh: Math.max(0, kwh),
      isToday: isSameDay(day, today),
    };
  });
}

function getPeriodLabel(period: ViewPeriod): string {
  const now = new Date();
  if (period === 'this_month') return format(now, 'MMMM yyyy');
  if (period === 'last_month') return format(subMonths(now, 1), 'MMMM yyyy');
  return 'All Time';
}

function getPeriodBudgetKwh(dailyBudgetWh: number, period: ViewPeriod): number {
  const dailyKwh = dailyBudgetWh / 1000;
  if (period === 'this_month') {
    const now = new Date();
    const daysInMonth = endOfMonth(now).getDate();
    return dailyKwh * daysInMonth;
  }
  if (period === 'last_month') {
    const lastMonth = subMonths(new Date(), 1);
    const daysInMonth = endOfMonth(lastMonth).getDate();
    return dailyKwh * daysInMonth;
  }
  return 0; // no budget for "all"
}

export const EnergyBudget = ({ data, settings, onUpdateSettings, isLoading }: EnergyBudgetProps) => {
  const [showSettings, setShowSettings] = useState(false);
  const [period, setPeriod] = useState<ViewPeriod>('this_month');

  const periodData = useMemo(() => getDataForPeriod(data, period), [data, period]);
  const stats = useMemo(() => calcPeriodStats(periodData), [periodData]);

  const thisMonthData = useMemo(() => getDataForPeriod(data, 'this_month'), [data]);
  const thisMonthStats = useMemo(() => calcPeriodStats(thisMonthData), [thisMonthData]);
  const lastMonthData = useMemo(() => getDataForPeriod(data, 'last_month'), [data]);
  const lastMonthStats = useMemo(() => calcPeriodStats(lastMonthData), [lastMonthData]);

  // Daily breakdown for bar chart
  const dailyBreakdown = useMemo(() => getDailyBreakdown(data, period), [data, period]);
  const avgDailyKwh = useMemo(() => {
    const withData = dailyBreakdown.filter(d => d.kwh > 0);
    return withData.length > 0 ? withData.reduce((s, d) => s + d.kwh, 0) / withData.length : 0;
  }, [dailyBreakdown]);

  // Budget
  const budgetKwh = getPeriodBudgetKwh(settings.dailyBudgetWh, period);
  const budgetUsedPercent = budgetKwh > 0 ? Math.min(100, (stats.totalKwh / budgetKwh) * 100) : 0;
  const isOverBudget = budgetKwh > 0 && stats.totalKwh > budgetKwh;

  // Cost — slab or flat rate
  const rate = settings.electricityRate;
  const symbol = settings.currencySymbol;
  const useSlab = settings.useSlabPricing;
  const slabs = settings.slabTiers;

  const getCost = (units: number) => useSlab ? calculateSlabCost(units, slabs).total : units * rate;

  const thisMonthCost = getCost(thisMonthStats.totalKwh);
  const lastMonthCost = getCost(lastMonthStats.totalKwh);
  const thisMonthSlabBreakdown = useSlab ? calculateSlabCost(thisMonthStats.totalKwh, slabs).breakdown : [];

  // Comparison vs last month
  const vsLastMonth = lastMonthStats.totalKwh > 0
    ? ((stats.totalKwh - lastMonthStats.totalKwh) / lastMonthStats.totalKwh) * 100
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
              ⚡ Energy Budget & Cost
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Track monthly usage, compare periods, and estimate your electricity bill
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

        {/* Period Tabs */}
        <Tabs value={period} onValueChange={(v) => setPeriod(v as ViewPeriod)} className="mt-3">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="this_month">This Month</TabsTrigger>
            <TabsTrigger value="last_month">Last Month</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>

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
              <Label className="text-xs">Rate per Unit</Label>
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
                maxLength={5}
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
                You've used {stats.totalKwh.toFixed(2)} Units — that's {(stats.totalKwh - budgetKwh).toFixed(2)} Units over your {budgetKwh.toFixed(1)} Units budget for {getPeriodLabel(period)}
              </p>
            </div>
          </div>
        )}
        {settings.budgetAlerts && !isOverBudget && budgetKwh > 0 && stats.readings > 0 && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Within Budget ✓</p>
              <p className="text-xs text-muted-foreground">
                You have {(budgetKwh - stats.totalKwh).toFixed(2)} Units remaining for {getPeriodLabel(period)}
              </p>
            </div>
          </div>
        )}

        {/* Budget Progress (only for this/last month) */}
        {budgetKwh > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <Target className="w-3.5 h-3.5 text-primary" />
                {getPeriodLabel(period)} Budget
              </span>
              <span className={cn(
                'font-mono font-semibold',
                isOverBudget ? 'text-destructive' : 'text-foreground'
              )}>
                {stats.totalKwh.toFixed(2)} / {budgetKwh.toFixed(1)} Units
              </span>
            </div>
            <Progress value={budgetUsedPercent} className="h-3" />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>0 Units</span>
              <span>{budgetKwh.toFixed(1)} Units</span>
            </div>
          </div>
        )}

        {/* Main Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Selected Period */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <Zap className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">{period === 'all' ? 'All Time' : period === 'this_month' ? 'This Month' : 'Last Month'}</p>
                <p className="text-[10px] text-muted-foreground">{getPeriodLabel(period)}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Total Used</span>
                <span className="font-bold text-lg tabular-nums">{stats.totalKwh.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">Units</span></span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Peak Power</span>
                <span className="font-semibold text-sm tabular-nums">{stats.peakPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Avg Power</span>
                <span className="font-semibold text-sm tabular-nums">{stats.avgPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">Readings</span>
                <span className="text-sm tabular-nums">{stats.readings}</span>
              </div>
            </div>
          </div>

          {/* Last Month (for comparison, shown when viewing this month) */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-muted">
                <Calendar className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold">Last Month</p>
                <p className="text-[10px] text-muted-foreground">{format(subMonths(new Date(), 1), 'MMMM yyyy')}</p>
              </div>
            </div>
            {lastMonthStats.readings === 0 ? (
              <div className="flex flex-col items-center py-4 text-center">
                <BarChart3 className="w-8 h-8 text-muted-foreground/20 mb-2" />
                <p className="text-xs text-muted-foreground">No data for last month</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Total Used</span>
                  <span className="font-bold text-lg tabular-nums">{lastMonthStats.totalKwh.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">Units</span></span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Peak Power</span>
                  <span className="font-semibold text-sm tabular-nums">{lastMonthStats.peakPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Avg Power</span>
                  <span className="font-semibold text-sm tabular-nums">{lastMonthStats.avgPower.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">W</span></span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Readings</span>
                  <span className="text-sm tabular-nums">{lastMonthStats.readings}</span>
                </div>
              </div>
            )}
          </div>

          {/* Cost — slab or flat rate */}
          <div className="p-4 rounded-xl border border-border/50 bg-card space-y-3 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Wallet className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm font-semibold">Monthly Cost</p>
                <p className="text-[10px] text-muted-foreground">
                  {useSlab ? (
                    <span className="flex items-center gap-1"><Layers className="w-2.5 h-2.5" /> WAPDA Slab Pricing</span>
                  ) : (
                    <>{symbol} {rate}/Unit (flat)</>
                  )}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {/* This month so far */}
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-muted-foreground">This month so far</span>
                <span className="font-bold text-lg tabular-nums text-emerald-600 dark:text-emerald-400">
                  {symbol} {thisMonthCost.toFixed(0)}
                </span>
              </div>

              {/* Slab breakdown */}
              {useSlab && thisMonthSlabBreakdown.length > 0 && (
                <div className="space-y-1 p-2 rounded-lg bg-muted/30 border border-border/30">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Slab Breakdown</p>
                  {thisMonthSlabBreakdown.map((b, i) => (
                    <div key={i} className="flex justify-between text-[11px]">
                      <span className="text-muted-foreground">
                        {b.tier.from}–{b.tier.to ?? '∞'} Units × {symbol} {b.tier.rate}
                      </span>
                      <span className="font-medium tabular-nums">
                        {b.units.toFixed(1)} Units = {symbol} {b.cost.toFixed(0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Projected full month */}
              {thisMonthStats.totalKwh > 0 && (
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Projected full month</span>
                  <span className="font-semibold text-sm tabular-nums">
                    {symbol} {(() => {
                      const now = new Date();
                      const dayOfMonth = now.getDate();
                      const daysInMonth = endOfMonth(now).getDate();
                      const projectedUnits = (thisMonthStats.totalKwh / dayOfMonth) * daysInMonth;
                      return getCost(projectedUnits).toFixed(0);
                    })()}
                  </span>
                </div>
              )}
              {/* Last month */}
              {lastMonthStats.readings > 0 && (
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">Last month total</span>
                  <span className="font-semibold text-sm tabular-nums">{symbol} {lastMonthCost.toFixed(0)}</span>
                </div>
              )}
              {/* Avg monthly */}
              {lastMonthStats.readings > 0 && (
                <div className="pt-1 border-t border-border/50">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-muted-foreground">Avg monthly</span>
                    <span className="font-bold text-base tabular-nums">
                      {symbol} {getCost((thisMonthStats.totalKwh + lastMonthStats.totalKwh) / 2).toFixed(0)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Daily kWh Bar Chart */}
        {dailyBreakdown.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5 text-primary" />
                Daily Consumption — {getPeriodLabel(period)}
              </p>
              {avgDailyKwh > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  Avg: {avgDailyKwh.toFixed(2)} Units/day
                </p>
              )}
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyBreakdown} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" vertical={false} />
                  <XAxis
                    dataKey="dayLabel"
                    tick={{ fontSize: 10 }}
                    className="fill-muted-foreground"
                    tickLine={false}
                    axisLine={false}
                    interval={dailyBreakdown.length > 15 ? 1 : 0}
                  />
                  <YAxis
                    tick={{ fontSize: 10 }}
                    className="fill-muted-foreground"
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => v.toFixed(1)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.[0]) return null;
                      const d = payload[0].payload as DailyBar;
                      return (
                        <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                          <p className="font-semibold">{d.date}</p>
                          <p className="text-muted-foreground">{d.kwh.toFixed(3)} Units</p>
                          <p className="text-muted-foreground">{symbol} {(d.kwh * rate).toFixed(2)}</p>
                        </div>
                      );
                    }}
                  />
                  {avgDailyKwh > 0 && (
                    <ReferenceLine
                      y={avgDailyKwh}
                      strokeDasharray="4 4"
                      className="stroke-primary"
                      strokeWidth={1}
                    />
                  )}
                  <Bar dataKey="kwh" radius={[3, 3, 0, 0]} maxBarSize={24}>
                    {dailyBreakdown.map((entry, index) => (
                      <Cell
                        key={index}
                        className={entry.isToday ? 'fill-primary' : 'fill-primary/40'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Comparison Banner */}
        {lastMonthStats.readings > 0 && stats.readings > 0 && period === 'this_month' && (
          <div className={cn(
            'flex items-center gap-3 p-3 rounded-lg text-sm',
            vsLastMonth > 5 ? 'bg-destructive/10' : vsLastMonth < -5 ? 'bg-emerald-500/10' : 'bg-muted/50'
          )}>
            {vsLastMonth > 5 ? (
              <TrendingUp className="w-5 h-5 text-destructive shrink-0" />
            ) : vsLastMonth < -5 ? (
              <TrendingDown className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
            )}
            <div>
              <p className="font-medium">
                {vsLastMonth > 5
                  ? `Using ${Math.abs(vsLastMonth).toFixed(0)}% more energy than last month`
                  : vsLastMonth < -5
                  ? `Using ${Math.abs(vsLastMonth).toFixed(0)}% less energy than last month 🎉`
                  : `Similar usage pattern as last month`
                }
              </p>
              <p className="text-xs text-muted-foreground">
                This month: {stats.totalKwh.toFixed(2)} Units vs Last month: {lastMonthStats.totalKwh.toFixed(2)} Units
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
