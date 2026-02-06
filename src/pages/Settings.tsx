import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, RotateCcw, Zap, RefreshCw, Mail, Activity, BatteryCharging, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useSettings } from '@/hooks/useSettings';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from '@/components/ThemeToggle';
import { toast } from 'sonner';

const Settings = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings, updateSettings, resetSettings, DEFAULT_SETTINGS } = useSettings();
  
  const [powerThreshold, setPowerThreshold] = useState(settings.powerThreshold);
  const [voltageThresholdLow, setVoltageThresholdLow] = useState(settings.voltageThresholdLow);
  const [voltageThresholdHigh, setVoltageThresholdHigh] = useState(settings.voltageThresholdHigh);
  const [dailyEnergyGoal, setDailyEnergyGoal] = useState(settings.dailyEnergyGoal);
  const [refreshInterval, setRefreshInterval] = useState(settings.refreshInterval);
  const [emailNotifications, setEmailNotifications] = useState(settings.emailNotifications);
  const [notificationEmail, setNotificationEmail] = useState(settings.notificationEmail || user?.email || '');
  const [voltageAlerts, setVoltageAlerts] = useState(settings.voltageAlerts);
  const [energyMilestones, setEnergyMilestones] = useState(settings.energyMilestones);
  const [electricityRate, setElectricityRate] = useState(settings.electricityRate);

  const handleSave = () => {
    updateSettings({
      powerThreshold,
      voltageThresholdLow,
      voltageThresholdHigh,
      dailyEnergyGoal,
      refreshInterval,
      emailNotifications,
      notificationEmail,
      voltageAlerts,
      energyMilestones,
      electricityRate,
    });
    toast.success('Settings saved successfully!');
  };

  const handleReset = () => {
    setPowerThreshold(DEFAULT_SETTINGS.powerThreshold);
    setVoltageThresholdLow(DEFAULT_SETTINGS.voltageThresholdLow);
    setVoltageThresholdHigh(DEFAULT_SETTINGS.voltageThresholdHigh);
    setDailyEnergyGoal(DEFAULT_SETTINGS.dailyEnergyGoal);
    setRefreshInterval(DEFAULT_SETTINGS.refreshInterval);
    setEmailNotifications(DEFAULT_SETTINGS.emailNotifications);
    setNotificationEmail(user?.email || '');
    setVoltageAlerts(DEFAULT_SETTINGS.voltageAlerts);
    setEnergyMilestones(DEFAULT_SETTINGS.energyMilestones);
    setElectricityRate(DEFAULT_SETTINGS.electricityRate);
    resetSettings();
    toast.info('Settings reset to defaults');
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Dashboard</span>
          </Button>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <span className="text-xs sm:text-sm text-muted-foreground truncate max-w-[150px] sm:max-w-none">
              {user?.email}
            </span>
          </div>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground mt-1">Customize your energy monitoring dashboard</p>
        </div>

        <div className="space-y-6">
          {/* Power Threshold Card */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Zap className="w-5 h-5 text-voltage" />
                Power Alert Threshold
              </CardTitle>
              <CardDescription>
                Set the power consumption threshold for high power alerts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="powerThreshold">Threshold Value</Label>
                  <span className="text-sm font-mono text-primary">{powerThreshold}W</span>
                </div>
                <Slider
                  id="powerThreshold"
                  min={50}
                  max={5000}
                  step={50}
                  value={[powerThreshold]}
                  onValueChange={([value]) => setPowerThreshold(value)}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>50W</span>
                  <span>5000W</span>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="powerInput">Or enter a specific value</Label>
                <div className="flex gap-2">
                  <Input
                    id="powerInput"
                    type="number"
                    min={10}
                    max={10000}
                    value={powerThreshold}
                    onChange={(e) => setPowerThreshold(Math.max(10, Math.min(10000, Number(e.target.value))))}
                    className="font-mono"
                  />
                  <span className="flex items-center text-muted-foreground px-2">W</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Voltage Alerts Card */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Activity className="w-5 h-5 text-current" />
                Voltage Monitoring
              </CardTitle>
              <CardDescription>
                Get alerts when voltage goes outside safe operating range
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="voltageAlerts">Enable Voltage Alerts</Label>
                  <p className="text-xs text-muted-foreground">
                    Notify when voltage is too low or too high
                  </p>
                </div>
                <Switch
                  id="voltageAlerts"
                  checked={voltageAlerts}
                  onCheckedChange={setVoltageAlerts}
                />
              </div>

              {voltageAlerts && (
                <div className="space-y-4 pt-2 border-t border-border/50">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="voltageLow">Low Voltage Threshold</Label>
                      <div className="flex gap-2">
                        <Input
                          id="voltageLow"
                          type="number"
                          min={100}
                          max={240}
                          value={voltageThresholdLow}
                          onChange={(e) => setVoltageThresholdLow(Number(e.target.value))}
                          className="font-mono"
                        />
                        <span className="flex items-center text-muted-foreground px-2">V</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="voltageHigh">High Voltage Threshold</Label>
                      <div className="flex gap-2">
                        <Input
                          id="voltageHigh"
                          type="number"
                          min={200}
                          max={300}
                          value={voltageThresholdHigh}
                          onChange={(e) => setVoltageThresholdHigh(Number(e.target.value))}
                          className="font-mono"
                        />
                        <span className="flex items-center text-muted-foreground px-2">V</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Standard voltage range is typically 200V - 250V
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Energy Milestones Card */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BatteryCharging className="w-5 h-5 text-energy" />
                Energy Milestones
              </CardTitle>
              <CardDescription>
                Track progress toward your daily energy consumption goal
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="energyMilestones">Enable Milestone Alerts</Label>
                  <p className="text-xs text-muted-foreground">
                    Get notified at 25%, 50%, 75%, and 100% of daily goal
                  </p>
                </div>
                <Switch
                  id="energyMilestones"
                  checked={energyMilestones}
                  onCheckedChange={setEnergyMilestones}
                />
              </div>

              {energyMilestones && (
                <div className="space-y-2 pt-2 border-t border-border/50">
                  <Label htmlFor="dailyGoal">Daily Energy Goal</Label>
                  <div className="flex gap-2">
                    <Input
                      id="dailyGoal"
                      type="number"
                      min={1}
                      max={100}
                      step={0.5}
                      value={dailyEnergyGoal}
                      onChange={(e) => setDailyEnergyGoal(Number(e.target.value))}
                      className="font-mono"
                    />
                    <span className="flex items-center text-muted-foreground px-2">kWh</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Average household uses 10-30 kWh per day
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Electricity Rate Card */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <DollarSign className="w-5 h-5 text-power" />
                Electricity Rate
              </CardTitle>
              <CardDescription>
                Set your electricity rate for cost estimation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="electricityRate">Rate per kWh</Label>
                <div className="flex gap-2">
                  <span className="flex items-center text-muted-foreground px-2">Rs</span>
                  <Input
                    id="electricityRate"
                    type="number"
                    min={1}
                    max={100}
                    step={0.5}
                    value={electricityRate}
                    onChange={(e) => setElectricityRate(Number(e.target.value))}
                    className="font-mono"
                  />
                  <span className="flex items-center text-muted-foreground px-2">/ kWh</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Used to calculate estimated electricity costs
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Email Notifications Card */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Mail className="w-5 h-5 text-primary" />
                Email Notifications
              </CardTitle>
              <CardDescription>
                Receive email alerts when power exceeds the threshold
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="emailNotifications">Enable Email Alerts</Label>
                  <p className="text-xs text-muted-foreground">
                    Get notified via email when power exceeds threshold
                  </p>
                </div>
                <Switch
                  id="emailNotifications"
                  checked={emailNotifications}
                  onCheckedChange={setEmailNotifications}
                />
              </div>

              {emailNotifications && (
                <div className="space-y-2 pt-2 border-t border-border/50">
                  <Label htmlFor="notificationEmail">Notification Email</Label>
                  <Input
                    id="notificationEmail"
                    type="email"
                    placeholder="your@email.com"
                    value={notificationEmail}
                    onChange={(e) => setNotificationEmail(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Email address where power alerts will be sent
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Refresh Interval Card */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <RefreshCw className="w-5 h-5 text-current" />
                Data Refresh Interval
              </CardTitle>
              <CardDescription>
                Set how often the dashboard fetches new energy data
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="refreshInterval">Refresh Every</Label>
                  <span className="text-sm font-mono text-primary">{refreshInterval}s</span>
                </div>
                <Slider
                  id="refreshInterval"
                  min={1}
                  max={60}
                  step={1}
                  value={[refreshInterval]}
                  onValueChange={([value]) => setRefreshInterval(value)}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>1s</span>
                  <span>60s</span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[1, 5, 10, 30].map((interval) => (
                  <Button
                    key={interval}
                    variant={refreshInterval === interval ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRefreshInterval(interval)}
                    className="font-mono"
                  >
                    {interval}s
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4">
            <Button onClick={handleSave} className="flex-1 gap-2">
              <Save className="w-4 h-4" />
              Save Settings
            </Button>
            <Button variant="outline" onClick={handleReset} className="gap-2">
              <RotateCcw className="w-4 h-4" />
              Reset to Defaults
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Settings;
