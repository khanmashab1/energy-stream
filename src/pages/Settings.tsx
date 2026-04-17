import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, RotateCcw, Zap, RefreshCw, Mail, Activity, BatteryCharging, Wallet, Layers, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useSettings, SlabTier } from '@/hooks/useSettings';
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
  const [dailyBudgetWh, setDailyBudgetWh] = useState(settings.dailyBudgetWh);
  const [electricityRate, setElectricityRate] = useState(settings.electricityRate);
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol);
  const [budgetAlerts, setBudgetAlerts] = useState(settings.budgetAlerts);
  const [useSlabPricing, setUseSlabPricing] = useState(settings.useSlabPricing);
  const [slabTiers, setSlabTiers] = useState<SlabTier[]>(settings.slabTiers);
  const [fpaPerUnit, setFpaPerUnit] = useState(settings.fpaPerUnit);
  const [qtaPerUnit, setQtaPerUnit] = useState(settings.qtaPerUnit);
  const [electricityDutyPct, setElectricityDutyPct] = useState(settings.electricityDutyPct);
  const [gstPct, setGstPct] = useState(settings.gstPct);
  const [ptvFee, setPtvFee] = useState(settings.ptvFee);
  const [meterRent, setMeterRent] = useState(settings.meterRent);
  const [financeCostPerUnit, setFinanceCostPerUnit] = useState(settings.financeCostPerUnit);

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
      dailyBudgetWh,
      electricityRate,
      currencySymbol,
      budgetAlerts,
      useSlabPricing,
      slabTiers,
      fpaPerUnit,
      qtaPerUnit,
      electricityDutyPct,
      gstPct,
      ptvFee,
      meterRent,
      financeCostPerUnit,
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
    setDailyBudgetWh(DEFAULT_SETTINGS.dailyBudgetWh);
    setElectricityRate(DEFAULT_SETTINGS.electricityRate);
    setCurrencySymbol(DEFAULT_SETTINGS.currencySymbol);
    setBudgetAlerts(DEFAULT_SETTINGS.budgetAlerts);
    setUseSlabPricing(DEFAULT_SETTINGS.useSlabPricing);
    setSlabTiers(DEFAULT_SETTINGS.slabTiers);
    setFpaPerUnit(DEFAULT_SETTINGS.fpaPerUnit);
    setQtaPerUnit(DEFAULT_SETTINGS.qtaPerUnit);
    setElectricityDutyPct(DEFAULT_SETTINGS.electricityDutyPct);
    setGstPct(DEFAULT_SETTINGS.gstPct);
    setPtvFee(DEFAULT_SETTINGS.ptvFee);
    setMeterRent(DEFAULT_SETTINGS.meterRent);
    setFinanceCostPerUnit(DEFAULT_SETTINGS.financeCostPerUnit);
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
          {/* Electricity Cost & Budget Card */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Wallet className="w-5 h-5 text-emerald-500" />
                Electricity Cost & Budget
              </CardTitle>
              <CardDescription>
                Set your electricity unit price and daily energy budget for cost estimation and alerts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="electricityRate">Unit Price (per kWh)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="electricityRate"
                      type="number"
                      min={0}
                      step={0.5}
                      value={electricityRate}
                      onChange={(e) => setElectricityRate(Math.max(0, Number(e.target.value)))}
                      className="font-mono"
                    />
                    <span className="flex items-center text-muted-foreground px-2 whitespace-nowrap">{currencySymbol}/kWh</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Pakistan avg: PKR 35-55 per unit (kWh)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currencySymbol">Currency</Label>
                  <Input
                    id="currencySymbol"
                    type="text"
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value || 'PKR')}
                    className="font-mono"
                    maxLength={5}
                    placeholder="PKR"
                  />
                  <p className="text-xs text-muted-foreground">
                    e.g., PKR, $, €, £
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-border/50 space-y-2">
                <Label htmlFor="dailyBudgetWh">Daily Energy Budget</Label>
                <div className="flex gap-2">
                  <Input
                    id="dailyBudgetWh"
                    type="number"
                    min={0}
                    step={100}
                    value={dailyBudgetWh}
                    onChange={(e) => setDailyBudgetWh(Math.max(0, Number(e.target.value)))}
                    className="font-mono"
                  />
                  <span className="flex items-center text-muted-foreground px-2">Wh</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Alert when daily usage exceeds this limit. {dailyBudgetWh} Wh = {(dailyBudgetWh / 1000).toFixed(1)} kWh = ~{currencySymbol} {((dailyBudgetWh / 1000) * electricityRate).toFixed(0)}/day
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <div className="space-y-0.5">
                  <Label htmlFor="budgetAlerts">Budget Alerts</Label>
                  <p className="text-xs text-muted-foreground">
                    Get warned when approaching or exceeding daily budget
                  </p>
                </div>
                <Switch
                  id="budgetAlerts"
                  checked={budgetAlerts}
                  onCheckedChange={setBudgetAlerts}
                />
              </div>

              {/* Slab Pricing */}
              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <div className="space-y-0.5">
                  <Label htmlFor="useSlabPricing" className="flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-primary" />
                    WAPDA/LESCO Slab Pricing
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Calculate bills using tiered rates instead of a flat rate
                  </p>
                </div>
                <Switch
                  id="useSlabPricing"
                  checked={useSlabPricing}
                  onCheckedChange={setUseSlabPricing}
                />
              </div>

              {useSlabPricing && (
                <div className="space-y-3 pt-2 border-t border-border/50">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Slab Tiers (per month)</p>
                  {slabTiers.map((tier, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
                      <div className="space-y-1">
                        <Label className="text-[10px]">From (Units)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={tier.from}
                          onChange={(e) => {
                            const updated = [...slabTiers];
                            updated[i] = { ...tier, from: Number(e.target.value) };
                            setSlabTiers(updated);
                          }}
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">To (Units)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={tier.to ?? ''}
                          placeholder="∞"
                          onChange={(e) => {
                            const updated = [...slabTiers];
                            const val = e.target.value === '' ? null : Number(e.target.value);
                            updated[i] = { ...tier, to: val };
                            setSlabTiers(updated);
                          }}
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">Rate ({currencySymbol})</Label>
                        <Input
                          type="number"
                          min={0}
                          step={0.5}
                          value={tier.rate}
                          onChange={(e) => {
                            const updated = [...slabTiers];
                            updated[i] = { ...tier, rate: Number(e.target.value) };
                            setSlabTiers(updated);
                          }}
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                      {slabTiers.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => setSlabTiers(slabTiers.filter((_, idx) => idx !== i))}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs gap-1.5"
                    onClick={() => {
                      const lastTier = slabTiers[slabTiers.length - 1];
                      const newFrom = lastTier.to ? lastTier.to + 1 : 500;
                      setSlabTiers([...slabTiers, { from: newFrom, to: null, rate: 0 }]);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Slab Tier
                  </Button>
                  <p className="text-[10px] text-muted-foreground">
                    Default: 1–100 Units @ PKR 12, 101–300 @ PKR 35, 300+ @ PKR 55 (LESCO approximate rates)
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Taxes & Surcharges Card (LESCO/WAPDA-style) */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Wallet className="w-5 h-5 text-amber-500" />
                Taxes & Surcharges (LESCO/WAPDA)
              </CardTitle>
              <CardDescription>
                Add government taxes, FPA, and fixed monthly fees for an accurate Pakistani electricity bill
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fpaPerUnit">Fuel Price Adjustment (FPA)</Label>
                  <div className="flex gap-2">
                    <Input id="fpaPerUnit" type="number" step={0.01} value={fpaPerUnit}
                      onChange={(e) => setFpaPerUnit(Number(e.target.value) || 0)} className="font-mono" />
                    <span className="flex items-center text-muted-foreground px-2 text-xs whitespace-nowrap">{currencySymbol}/Unit</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Monthly fuel adjustment from NEPRA</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="qtaPerUnit">Quarterly Tariff Adjustment (QTA)</Label>
                  <div className="flex gap-2">
                    <Input id="qtaPerUnit" type="number" step={0.01} value={qtaPerUnit}
                      onChange={(e) => setQtaPerUnit(Number(e.target.value) || 0)} className="font-mono" />
                    <span className="flex items-center text-muted-foreground px-2 text-xs whitespace-nowrap">{currencySymbol}/Unit</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Quarterly adjustment surcharge</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="financeCostPerUnit">Financing Cost</Label>
                  <div className="flex gap-2">
                    <Input id="financeCostPerUnit" type="number" step={0.01} value={financeCostPerUnit}
                      onChange={(e) => setFinanceCostPerUnit(Number(e.target.value) || 0)} className="font-mono" />
                    <span className="flex items-center text-muted-foreground px-2 text-xs whitespace-nowrap">{currencySymbol}/Unit</span>
                  </div>
                  <p className="text-xs text-muted-foreground">e.g., FC Surcharge / TR Surcharge</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="electricityDutyPct">Electricity Duty</Label>
                  <div className="flex gap-2">
                    <Input id="electricityDutyPct" type="number" step={0.1} value={electricityDutyPct}
                      onChange={(e) => setElectricityDutyPct(Number(e.target.value) || 0)} className="font-mono" />
                    <span className="flex items-center text-muted-foreground px-2 text-xs">%</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Provincial duty (typically 1.5%)</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gstPct">General Sales Tax (GST)</Label>
                  <div className="flex gap-2">
                    <Input id="gstPct" type="number" step={0.5} value={gstPct}
                      onChange={(e) => setGstPct(Number(e.target.value) || 0)} className="font-mono" />
                    <span className="flex items-center text-muted-foreground px-2 text-xs">%</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Federal GST (currently 18%)</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ptvFee">PTV License Fee</Label>
                  <div className="flex gap-2">
                    <Input id="ptvFee" type="number" step={1} value={ptvFee}
                      onChange={(e) => setPtvFee(Number(e.target.value) || 0)} className="font-mono" />
                    <span className="flex items-center text-muted-foreground px-2 text-xs whitespace-nowrap">{currencySymbol}/mo</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Fixed PTV license (typically PKR 35)</p>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="meterRent">Meter Rent</Label>
                  <div className="flex gap-2">
                    <Input id="meterRent" type="number" step={1} value={meterRent}
                      onChange={(e) => setMeterRent(Number(e.target.value) || 0)} className="font-mono" />
                    <span className="flex items-center text-muted-foreground px-2 text-xs whitespace-nowrap">{currencySymbol}/mo</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Fixed monthly meter rent (typically PKR 25)</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
                <p className="text-xs text-muted-foreground">
                  💡 Check your latest LESCO/WAPDA bill for current FPA & QTA rates — they change monthly.
                </p>
              </div>
            </CardContent>
          </Card>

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
                    Pakistan standard voltage: 220-230V (safe range: 200-250V)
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
                    Average Pakistani household uses 5-15 kWh per day
                  </p>
                </div>
              )}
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
