import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Activity, Gauge, BatteryCharging, LogOut, Settings, Shield } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { startOfDay, endOfDay, isValid } from 'date-fns';
import { useEnergyData } from '@/hooks/useEnergyData';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';
import { useNotifications } from '@/hooks/useNotifications';
import { useAdmin } from '@/hooks/useAdmin';
import { useChartData } from '@/hooks/useChartData';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { MetricCard } from '@/components/MetricCard';
import { PeriodChart } from '@/components/PeriodChart';
import { DashboardHeader } from '@/components/DashboardHeader';
import { LoadingState } from '@/components/LoadingState';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { StatisticsPanel } from '@/components/StatisticsPanel';
import { PowerAlert } from '@/components/PowerAlert';
import { DateRangePicker } from '@/components/DateRangePicker';
import { PeriodExportButton } from '@/components/PeriodExportButton';
import { PDFReportButton } from '@/components/PDFReportButton';
import { ThemeToggle } from '@/components/ThemeToggle';
import { NotificationPanel } from '@/components/NotificationPanel';
import { ConsumptionSummary } from '@/components/ConsumptionSummary';
import { TimePeriodSelector, TimePeriod } from '@/components/TimePeriodSelector';
import { ComparisonPanel } from '@/components/ComparisonPanel';
import { PowerGauge } from '@/components/PowerGauge';
import { ComparisonChart } from '@/components/ComparisonChart';
import { PowerHeatmap } from '@/components/PowerHeatmap';
import { UsageForecast } from '@/components/UsageForecast';
import { PushNotificationToggle } from '@/components/PushNotificationToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const Index = () => {
  const navigate = useNavigate();
  const { data, latestData, previousData, isLoading, error, lastUpdated, refetch } = useEnergyData();
  const { user, signOut } = useAuth();
  const { settings } = useSettings();
  const { notifications, unreadCount, addNotification, markAsRead, markAllAsRead, clearNotifications } = useNotifications();
  const { isAdmin } = useAdmin();
  const { isSubscribed, sendNotification } = usePushNotifications();
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('daily');
  
  // Use chart data hook for aggregated data
  const chartData = useChartData(data, timePeriod);
  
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
        
        // Send push notification if enabled
        if (isSubscribed) {
          sendNotification('⚡ High Power Alert!', {
            body: `Power consumption (${power.toFixed(1)}W) exceeds ${powerThreshold}W threshold`,
            tag: 'power-alert',
            requireInteraction: true,
          });
        }
        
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

  // Show skeleton loading state for better UX
  if (isLoading && data.length === 0) {
    return <DashboardSkeleton />;
  }

  // Show error state only if we have an actual error AND no data
  if (error && data.length === 0) {
    return <ErrorState error={error} onRetry={refetch} />;
  }

  // Show waiting state if we have no data but no error (empty response from backend)
  if (!isLoading && data.length === 0 && !error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="inline-flex p-4 rounded-full bg-primary/10 mb-6 animate-pulse">
            <Activity className="w-12 h-12 text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-2">
            Waiting for Data
          </h2>
          <p className="text-muted-foreground mb-6">
            Your energy monitor is connected. Data will appear once the ESP device sends readings to Google Sheets.
          </p>
          <Button onClick={refetch} className="bg-primary hover:bg-primary/90">
            <Activity className="w-4 h-4 mr-2" />
            Check Again
          </Button>
          <p className="text-xs text-muted-foreground mt-4">
            Refreshing every {settings.refreshInterval} seconds...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar with user info */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex justify-end">
          <div className="flex items-center gap-2 sm:gap-3">
            <PushNotificationToggle />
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
          <DateRangePicker 
            dateRange={dateRange} 
            onDateRangeChange={setDateRange} 
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {filteredData.length} of {data.length} records
            </span>
            <PeriodExportButton 
              data={data} 
              className="h-8 sm:h-9 border-border/50"
            />
            <PDFReportButton
              data={data}
              electricityRate={settings.electricityRate}
              dailyGoal={settings.dailyEnergyGoal}
              className="h-8 sm:h-9 border-border/50"
            />
          </div>
        </div>

        {/* Power Gauge and Metric Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
          {/* Power Gauge */}
          <Card className="border-border/50 lg:row-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                <Gauge className="w-4 h-4 text-power" />
                Real-time Power
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-center">
              <PowerGauge
                value={latestData?.power ?? 0}
                maxValue={settings.powerThreshold * 2}
                threshold={settings.powerThreshold}
                isLoading={isLoading && !latestData}
              />
            </CardContent>
          </Card>

          {/* Metric Cards - 2x2 grid */}
          <div className="lg:col-span-2 grid grid-cols-2 gap-3 sm:gap-4">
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
        </div>

        {/* Consumption Summary */}
        <div className="mb-6 sm:mb-8">
          <ConsumptionSummary data={data} isLoading={isLoading && data.length === 0} />
        </div>

        {/* Time Period Selector and Comparison */}
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-foreground">
                {chartData.periodLabel} Analysis
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Compare your usage with the previous period
              </p>
            </div>
            <TimePeriodSelector value={timePeriod} onChange={setTimePeriod} />
          </div>
          
          <ComparisonPanel
            comparison={chartData.comparison}
            peakUsage={chartData.peakUsage}
            timePeriod={timePeriod}
            electricityRate={settings.electricityRate}
            isLoading={isLoading && data.length === 0}
          />
        </div>

        {/* Usage Forecast */}
        <div className="mb-6 sm:mb-8">
          <UsageForecast
            data={data}
            electricityRate={settings.electricityRate}
            dailyGoal={settings.dailyEnergyGoal}
            isLoading={isLoading && data.length === 0}
          />
        </div>

        {/* Statistics Panel */}
        <div className="mb-6 sm:mb-8">
          <StatisticsPanel data={filteredData} isLoading={isLoading && data.length === 0} />
        </div>

        {/* Power Heatmap */}
        <div className="mb-6 sm:mb-8">
          <PowerHeatmap data={data} isLoading={isLoading && data.length === 0} />
        </div>

        {/* Charts Grid with Period Data */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <PeriodChart
            data={chartData.currentPeriodData}
            dataKey="voltage"
            title={`Voltage - ${chartData.periodLabel}`}
            unit="V"
            color="hsl(43, 96%, 56%)"
            timePeriod={timePeriod}
            isLoading={isLoading && data.length === 0}
          />
          <PeriodChart
            data={chartData.currentPeriodData}
            dataKey="current"
            title={`Current - ${chartData.periodLabel}`}
            unit="A"
            color="hsl(199, 89%, 48%)"
            timePeriod={timePeriod}
            isLoading={isLoading && data.length === 0}
          />
          <PeriodChart
            data={chartData.currentPeriodData}
            dataKey="power"
            title={`Power - ${chartData.periodLabel}`}
            unit="W"
            color="hsl(152, 76%, 46%)"
            timePeriod={timePeriod}
            chartType="bar"
            isLoading={isLoading && data.length === 0}
          />
          <PeriodChart
            data={chartData.currentPeriodData}
            dataKey="energy"
            title={`Energy - ${chartData.periodLabel}`}
            unit="kWh"
            color="hsl(271, 91%, 65%)"
            timePeriod={timePeriod}
            chartType="bar"
            isLoading={isLoading && data.length === 0}
          />
        </div>

        {/* Comparison Overlay Charts */}
        <div className="mt-6 sm:mt-8">
          <h2 className="text-lg sm:text-xl font-semibold text-foreground mb-4">
            Period Comparison
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <ComparisonChart
              currentData={chartData.currentPeriodData}
              previousData={chartData.previousPeriodData}
              dataKey="power"
              title="Power Comparison"
              unit="W"
              currentColor="hsl(152, 76%, 46%)"
              previousColor="hsl(152, 76%, 46%)"
              timePeriod={timePeriod}
              isLoading={isLoading && data.length === 0}
            />
            <ComparisonChart
              currentData={chartData.currentPeriodData}
              previousData={chartData.previousPeriodData}
              dataKey="energy"
              title="Energy Comparison"
              unit="kWh"
              currentColor="hsl(271, 91%, 65%)"
              previousColor="hsl(271, 91%, 65%)"
              timePeriod={timePeriod}
              isLoading={isLoading && data.length === 0}
            />
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-8 sm:mt-12 pt-6 border-t border-border/50">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-power animate-pulse" />
              <span className="text-xs sm:text-sm text-muted-foreground">
                Live Data • Refreshing every {settings.refreshInterval}s
              </span>
            </div>
            <div className="text-center sm:text-right">
              <p className="text-xs sm:text-sm font-medium text-foreground">
                ESP32 Smart Energy Meter
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                Real-time monitoring • {data.length} records loaded
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border/30 text-center">
            <p className="text-[10px] text-muted-foreground/70">
              Powered by ESP32 & Google Sheets Integration • Built with Lovable
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
};

export default Index;
