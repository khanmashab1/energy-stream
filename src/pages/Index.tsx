import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Activity, Gauge, BatteryCharging, LogOut, Settings, Shield, Cpu, Receipt } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { startOfDay, endOfDay, isValid } from 'date-fns';
import { useEnergyData } from '@/hooks/useEnergyData';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';
import { useNotifications } from '@/hooks/useNotifications';
import { useAdmin } from '@/hooks/useAdmin';
import { useDataSource } from '@/hooks/useDataSource';
import { useDevices } from '@/hooks/useDevices';
import { MetricCard } from '@/components/MetricCard';
import { EnergyChart } from '@/components/EnergyChart';
import { DashboardHeader } from '@/components/DashboardHeader';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { StatisticsPanel } from '@/components/StatisticsPanel';
import { PowerAlert } from '@/components/PowerAlert';
import { DateRangePicker } from '@/components/DateRangePicker';
import { ExportButton } from '@/components/ExportButton';
import { ThemeToggle } from '@/components/ThemeToggle';
import { NotificationPanel } from '@/components/NotificationPanel';
import { ConsumptionSummary } from '@/components/ConsumptionSummary';
import { DataSourceSelector } from '@/components/DataSourceSelector';
import { ForecastPanel } from '@/components/ForecastPanel';
import { EnergyBudget } from '@/components/EnergyBudget';
import { generateForecast } from '@/lib/prediction';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const Index = () => {
  const navigate = useNavigate();
  const { dataSource, setDataSource } = useDataSource();
  const { devices } = useDevices();
  const { data, latestData, previousData, isLoading, error, lastUpdated, refetch } = useEnergyData(dataSource);
  const { user, signOut } = useAuth();
  const { settings, updateSettings } = useSettings();
  const { notifications, unreadCount, addNotification, markAsRead, markAllAsRead, clearNotifications } = useNotifications();
  const { isAdmin } = useAdmin();
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  
  // Tracking refs moved to notification effect section

  // Send email notification
  const sendEmailAlert = useCallback(async (power: number, threshold: number) => {
    if (!settings.emailNotifications || !settings.notificationEmail) return;
    
    // Cooldown: don't send more than one email per 5 minutes
    const now = Date.now();
    if (now - emailCooldown.current < 5 * 60 * 1000) return;
    
    try {
      const { data, error } = await supabase.functions.invoke('send-power-alert', {
        body: {
          recipientEmail: settings.notificationEmail,
          currentPower: power,
          threshold,
          timestamp: new Date().toISOString(),
        },
      });
      
      if (error) throw error;
      
      emailCooldown.current = now;
      console.log('Email alert sent:', data);
    } catch (err) {
      console.error('Failed to send email alert:', err);
    }
  }, [settings.emailNotifications, settings.notificationEmail]);

  // Track if we've already alerted for the current threshold breach
  const lastAlertPower = useRef<number | null>(null);
  const lastAlertVoltage = useRef<'low' | 'high' | null>(null);
  const lastEnergyMilestone = useRef<number>(0);
  const emailCooldown = useRef<number>(0);

  // Handle power threshold alerts
  useEffect(() => {
    if (!latestData) return;
    
    const { power, voltage, energy } = latestData;
    const { powerThreshold, voltageThresholdLow, voltageThresholdHigh, dailyEnergyGoal, voltageAlerts, energyMilestones } = settings;
    
    // Power threshold check
    if (power > powerThreshold) {
      if (lastAlertPower.current === null || power > lastAlertPower.current * 1.05) {
        addNotification({
          type: 'power_alert',
          title: 'High Power Alert!',
          message: `Power consumption (${power.toFixed(1)}W) exceeds ${powerThreshold}W threshold`,
          value: power,
          threshold: powerThreshold,
          unit: 'W',
        });
        
        sendEmailAlert(power, powerThreshold);
        lastAlertPower.current = power;
      }
    } else {
      if (lastAlertPower.current !== null) {
        addNotification({
          type: 'success',
          title: 'Power Normalized',
          message: `Power consumption (${power.toFixed(1)}W) is now below threshold`,
        });
      }
      lastAlertPower.current = null;
    }

    // Voltage threshold checks
    if (voltageAlerts) {
      if (voltage < voltageThresholdLow) {
        if (lastAlertVoltage.current !== 'low') {
          addNotification({
            type: 'voltage_alert',
            title: 'Low Voltage Warning!',
            message: `Voltage (${voltage.toFixed(1)}V) dropped below ${voltageThresholdLow}V`,
            value: voltage,
            threshold: voltageThresholdLow,
            unit: 'V',
          });
          lastAlertVoltage.current = 'low';
        }
      } else if (voltage > voltageThresholdHigh) {
        if (lastAlertVoltage.current !== 'high') {
          addNotification({
            type: 'voltage_alert',
            title: 'High Voltage Warning!',
            message: `Voltage (${voltage.toFixed(1)}V) exceeded ${voltageThresholdHigh}V`,
            value: voltage,
            threshold: voltageThresholdHigh,
            unit: 'V',
          });
          lastAlertVoltage.current = 'high';
        }
      } else {
        if (lastAlertVoltage.current !== null) {
          addNotification({
            type: 'success',
            title: 'Voltage Normalized',
            message: `Voltage (${voltage.toFixed(1)}V) is now within safe range`,
          });
        }
        lastAlertVoltage.current = null;
      }
    }

    // Energy milestones (25%, 50%, 75%, 100% of daily goal)
    if (energyMilestones && dailyEnergyGoal > 0) {
      const percentage = (energy / dailyEnergyGoal) * 100;
      const milestones = [25, 50, 75, 100];
      
      for (const milestone of milestones) {
        if (percentage >= milestone && lastEnergyMilestone.current < milestone) {
          addNotification({
            type: 'energy_milestone',
            title: milestone >= 100 ? '🎯 Daily Goal Reached!' : `⚡ ${milestone}% Energy Milestone`,
            message: `You've used ${energy.toFixed(2)} kWh (${milestone}% of ${dailyEnergyGoal} kWh goal)`,
            value: energy,
            threshold: dailyEnergyGoal,
            unit: 'kWh',
          });
          lastEnergyMilestone.current = milestone;
          break;
        }
      }
      
      // Reset at midnight (simplified: when energy resets to near zero)
      if (energy < 0.1 && lastEnergyMilestone.current > 0) {
        lastEnergyMilestone.current = 0;
      }
    }
  }, [latestData, settings, addNotification, sendEmailAlert]);

  // Filter data based on date range
  const filteredData = useMemo(() => {
    if (!dateRange?.from || !isValid(dateRange.from)) return data;
    
    const from = startOfDay(dateRange.from);
    const to = dateRange.to && isValid(dateRange.to) ? endOfDay(dateRange.to) : endOfDay(dateRange.from);
    
    return data.filter(point => {
      const pointTime = point.timestamp.getTime();
      return pointTime >= from.getTime() && pointTime <= to.getTime();
    });
  }, [data, dateRange]);

  // Get last 10 readings for sparklines
  const last10Values = useMemo(() => ({
    voltage: data.slice(-10).map(d => d.voltage),
    current: data.slice(-10).map(d => d.current),
    power: data.slice(-10).map(d => d.power),
    energy: data.slice(-10).map(d => d.energy),
  }), [data]);

  // Generate forecast for chart trend lines (1 hour default for charts)
  const chartForecastResult = useMemo(() => generateForecast(filteredData, 1), [filteredData]);
  const chartForecast = chartForecastResult.points;

  // Show initial loading state
  if (isLoading && data.length === 0) {
    return <LoadingState />;
  }

  // Show error state if we have no data
  if (error && data.length === 0) {
    return <ErrorState error={error} onRetry={refetch} />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar with user info */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex justify-end">
          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationPanel
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkAsRead={markAsRead}
              onMarkAllAsRead={markAllAsRead}
              onClear={clearNotifications}
            />
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={() => navigate('/settings')} className="h-8 w-8 px-0">
              <Settings className="w-4 h-4" />
              <span className="sr-only">Settings</span>
            </Button>
            {isAdmin && (
              <Button variant="ghost" size="sm" onClick={() => navigate('/admin')} className="h-8 px-2 sm:px-3 gap-1">
                <Shield className="w-4 h-4" />
                <span className="hidden sm:inline">Admin</span>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => navigate('/devices')} className="h-8 px-2 sm:px-3 gap-1">
              <Cpu className="w-4 h-4" />
              <span className="hidden sm:inline">Devices</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('/bill')} className="h-8 px-2 sm:px-3 gap-1">
              <Receipt className="w-4 h-4" />
              <span className="hidden sm:inline">Bill</span>
            </Button>
            <span className="text-xs sm:text-sm text-muted-foreground truncate max-w-[150px] sm:max-w-none">
              {user?.email}
            </span>
            <Button variant="ghost" size="sm" onClick={signOut} className="h-8 px-2 sm:px-3">
              <LogOut className="w-4 h-4" />
              <span className="ml-2 hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <DashboardHeader 
          lastUpdated={lastUpdated} 
          isLoading={isLoading} 
          onRefresh={refetch} 
        />

        {/* Power Threshold Alert */}
        <PowerAlert currentPower={latestData?.power ?? null} threshold={settings.powerThreshold} />

        {/* Filters and Export Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <DataSourceSelector
              dataSource={dataSource}
              onDataSourceChange={setDataSource}
              devices={devices}
            />
            <DateRangePicker 
              dateRange={dateRange} 
              onDateRangeChange={setDateRange} 
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {filteredData.length} of {data.length} records
            </span>
            <ExportButton 
              data={filteredData} 
              className="h-8 sm:h-9 border-border/50"
            />
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          <MetricCard
            title="Voltage"
            value={latestData?.voltage ?? null}
            previousValue={previousData?.voltage}
            historicalValues={last10Values.voltage}
            unit="V"
            icon={<Zap className="w-4 h-4 sm:w-5 sm:h-5" />}
            type="voltage"
            isLoading={isLoading && !latestData}
          />
          <MetricCard
            title="Current"
            value={latestData?.current ?? null}
            previousValue={previousData?.current}
            historicalValues={last10Values.current}
            unit="A"
            icon={<Activity className="w-4 h-4 sm:w-5 sm:h-5" />}
            type="current"
            isLoading={isLoading && !latestData}
          />
          <MetricCard
            title="Power"
            value={latestData?.power ?? null}
            previousValue={previousData?.power}
            historicalValues={last10Values.power}
            unit="W"
            icon={<Gauge className="w-4 h-4 sm:w-5 sm:h-5" />}
            type="power"
            isLoading={isLoading && !latestData}
          />
          <MetricCard
            title="Energy"
            value={latestData?.energy ?? null}
            previousValue={previousData?.energy}
            historicalValues={last10Values.energy}
            unit="kWh"
            icon={<BatteryCharging className="w-4 h-4 sm:w-5 sm:h-5" />}
            type="energy"
            isLoading={isLoading && !latestData}
          />
        </div>

        {/* Consumption Summary */}
        <div className="mb-6 sm:mb-8">
          <ConsumptionSummary data={data} isLoading={isLoading && data.length === 0} />
        </div>

        {/* Energy Budget & Cost */}
        <div className="mb-6 sm:mb-8">
          <EnergyBudget
            data={data}
            settings={{
              dailyBudgetWh: settings.dailyBudgetWh,
              electricityRate: settings.electricityRate,
              currencySymbol: settings.currencySymbol,
              budgetAlerts: settings.budgetAlerts,
              useSlabPricing: settings.useSlabPricing,
              slabTiers: settings.slabTiers,
            }}
            onUpdateSettings={updateSettings}
            isLoading={isLoading && data.length === 0}
          />
        </div>

        {/* Forecast Panel */}
        <div className="mb-6 sm:mb-8">
          <ForecastPanel
            data={data}
            latestVoltage={latestData?.voltage ?? null}
            electricityRate={settings.electricityRate}
            currencySymbol={settings.currencySymbol}
            isLoading={isLoading && data.length === 0}
          />
        </div>

        {/* Statistics Panel */}
        <div className="mb-6 sm:mb-8">
          <StatisticsPanel data={filteredData} isLoading={isLoading && data.length === 0} />
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <EnergyChart
            data={filteredData}
            forecast={chartForecast}
            dataKey="voltage"
            title="Voltage Over Time"
            unit="V"
            color="hsl(43, 96%, 56%)"
            isLoading={isLoading && data.length === 0}
          />
          <EnergyChart
            data={filteredData}
            forecast={chartForecast}
            dataKey="current"
            title="Current Over Time"
            unit="A"
            color="hsl(199, 89%, 48%)"
            isLoading={isLoading && data.length === 0}
          />
          <EnergyChart
            data={filteredData}
            forecast={chartForecast}
            dataKey="power"
            title="Power Over Time"
            unit="W"
            color="hsl(152, 76%, 46%)"
            isLoading={isLoading && data.length === 0}
          />
          <EnergyChart
            data={filteredData}
            forecast={chartForecast}
            dataKey="energy"
            title="Energy Over Time"
            unit="kWh"
            color="hsl(271, 91%, 65%)"
            isLoading={isLoading && data.length === 0}
          />
        </div>

        {/* Footer */}
        <footer className="mt-8 sm:mt-12 pt-6 border-t border-border/50 text-center">
          <p className="text-xs sm:text-sm text-muted-foreground">
            ESP32 Smart Energy Meter • Auto-refresh every {settings.refreshInterval} seconds
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Index;
