import { Zap, Activity, Gauge, BatteryCharging, LogOut } from 'lucide-react';
import { useEnergyData } from '@/hooks/useEnergyData';
import { useAuth } from '@/hooks/useAuth';
import { MetricCard } from '@/components/MetricCard';
import { EnergyChart } from '@/components/EnergyChart';
import { DashboardHeader } from '@/components/DashboardHeader';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { StatisticsPanel } from '@/components/StatisticsPanel';
import { PowerAlert } from '@/components/PowerAlert';
import { Button } from '@/components/ui/button';

const POWER_THRESHOLD = 100; // Watts - alert when power exceeds this

const Index = () => {
  const { data, latestData, isLoading, error, lastUpdated, refetch } = useEnergyData();
  const { user, signOut } = useAuth();

  // Show initial loading state
  if (isLoading && data.length === 0) {
    return <LoadingState />;
  }

  // Show error state if we have no data
  if (error && data.length === 0) {
    return <ErrorState error={error} onRetry={refetch} />;
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        {/* User info and logout */}
        <div className="flex justify-end mb-4">
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{user?.email}</span>
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>

        <DashboardHeader 
          lastUpdated={lastUpdated} 
          isLoading={isLoading} 
          onRefresh={refetch} 
        />

        {/* Power Threshold Alert */}
        <PowerAlert currentPower={latestData?.power ?? null} threshold={POWER_THRESHOLD} />

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <MetricCard
            title="Voltage"
            value={latestData?.voltage ?? null}
            unit="V"
            icon={<Zap className="w-5 h-5" />}
            type="voltage"
            isLoading={isLoading && !latestData}
          />
          <MetricCard
            title="Current"
            value={latestData?.current ?? null}
            unit="A"
            icon={<Activity className="w-5 h-5" />}
            type="current"
            isLoading={isLoading && !latestData}
          />
          <MetricCard
            title="Power"
            value={latestData?.power ?? null}
            unit="W"
            icon={<Gauge className="w-5 h-5" />}
            type="power"
            isLoading={isLoading && !latestData}
          />
          <MetricCard
            title="Energy"
            value={latestData?.energy ?? null}
            unit="kWh"
            icon={<BatteryCharging className="w-5 h-5" />}
            type="energy"
            isLoading={isLoading && !latestData}
          />
        </div>

        {/* Statistics Panel */}
        <div className="mb-8">
          <StatisticsPanel data={data} isLoading={isLoading && data.length === 0} />
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <EnergyChart
            data={data}
            dataKey="voltage"
            title="Voltage Over Time"
            unit="V"
            color="hsl(45, 100%, 51%)"
            isLoading={isLoading && data.length === 0}
          />
          <EnergyChart
            data={data}
            dataKey="current"
            title="Current Over Time"
            unit="A"
            color="hsl(191, 100%, 50%)"
            isLoading={isLoading && data.length === 0}
          />
          <EnergyChart
            data={data}
            dataKey="power"
            title="Power Over Time"
            unit="W"
            color="hsl(142, 76%, 46%)"
            isLoading={isLoading && data.length === 0}
          />
          <EnergyChart
            data={data}
            dataKey="energy"
            title="Energy Over Time"
            unit="kWh"
            color="hsl(280, 100%, 65%)"
            isLoading={isLoading && data.length === 0}
          />
        </div>

        {/* Footer */}
        <footer className="mt-8 pt-6 border-t border-border text-center text-muted-foreground text-sm">
          <p>
            Real-time data from ESP32 Smart Energy Meter • Auto-refresh every 5 seconds
          </p>
        </footer>
      </div>
    </div>
  );
};

export default Index;
