import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Printer, Receipt, Calendar, Download } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths, differenceInHours } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useEnergyData } from '@/hooks/useEnergyData';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';
import { useDataSource } from '@/hooks/useDataSource';
import { calculateBill, formatCurrency, BillCharges } from '@/lib/billing';
import { ThemeToggle } from '@/components/ThemeToggle';
import { EnergyDataPoint } from '@/hooks/useEnergyData';

type BillPeriod = 'this_month' | 'last_month';

function getPeriodData(data: EnergyDataPoint[], period: BillPeriod) {
  const now = new Date();
  const ref = period === 'this_month' ? now : subMonths(now, 1);
  const start = startOfMonth(ref).getTime();
  const end = endOfMonth(ref).getTime();
  const filtered = data.filter(d => {
    const t = d.timestamp.getTime();
    return t >= start && t <= end;
  });
  return { data: filtered, start: startOfMonth(ref), end: endOfMonth(ref) };
}

function calcUnits(periodData: EnergyDataPoint[]): number {
  if (periodData.length < 2) return 0;
  const energies = periodData.map(d => d.energy);
  const diff = Math.max(...energies) - Math.min(...energies);
  if (diff > 0.001) return diff;
  // Fallback: estimate from avg power × duration
  const powers = periodData.map(d => d.power);
  const avgP = powers.reduce((a, b) => a + b, 0) / powers.length;
  const hours = differenceInHours(periodData[periodData.length - 1].timestamp, periodData[0].timestamp) || 0.5;
  return (avgP * Math.max(0.01, hours)) / 1000;
}

const MonthlyBill = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings } = useSettings();
  const { dataSource } = useDataSource();
  const { data, isLoading } = useEnergyData(dataSource);
  const [period, setPeriod] = useState<BillPeriod>('this_month');

  const { data: periodData, start, end } = useMemo(() => getPeriodData(data, period), [data, period]);
  const units = useMemo(() => calcUnits(periodData), [periodData]);

  const charges: BillCharges = {
    fpaPerUnit: settings.fpaPerUnit,
    qtaPerUnit: settings.qtaPerUnit,
    electricityDutyPct: settings.electricityDutyPct,
    gstPct: settings.gstPct,
    ptvFee: settings.ptvFee,
    meterRent: settings.meterRent,
    financeCostPerUnit: settings.financeCostPerUnit,
  };

  const bill = useMemo(
    () => calculateBill(units, settings.slabTiers, charges, settings.useSlabPricing ? undefined : settings.electricityRate),
    [units, settings, charges]
  );

  const symbol = settings.currencySymbol;
  const billNumber = `EM-${format(start, 'yyyyMM')}-${user?.id?.slice(0, 6).toUpperCase() ?? 'GUEST'}`;
  const dueDate = new Date(end.getTime() + 15 * 24 * 60 * 60 * 1000);
  const lateAmount = bill.totalPayable * 1.10;

  const handlePrint = () => window.print();

  const handleDownload = () => {
    const lines = [
      `Bill Number: ${billNumber}`,
      `Period: ${format(start, 'MMM d, yyyy')} - ${format(end, 'MMM d, yyyy')}`,
      `Customer: ${user?.email ?? 'N/A'}`,
      `Units Consumed: ${units.toFixed(2)}`,
      ``,
      `--- Slab Breakdown ---`,
      ...bill.slabBreakdown.map(b =>
        `  ${b.tier.from}-${b.tier.to ?? '∞'} Units @ ${symbol} ${b.tier.rate}/Unit × ${b.units.toFixed(2)} = ${symbol} ${b.cost.toFixed(2)}`
      ),
      ``,
      `Energy Cost:           ${symbol} ${bill.energyCost.toFixed(2)}`,
      `FPA:                   ${symbol} ${bill.fpaCharges.toFixed(2)}`,
      `QTA:                   ${symbol} ${bill.qtaCharges.toFixed(2)}`,
      `Financing Cost:        ${symbol} ${bill.financeCost.toFixed(2)}`,
      `Subtotal:              ${symbol} ${bill.subtotalBeforeTax.toFixed(2)}`,
      `Electricity Duty:      ${symbol} ${bill.electricityDuty.toFixed(2)}`,
      `GST:                   ${symbol} ${bill.gst.toFixed(2)}`,
      `PTV Fee:               ${symbol} ${bill.ptvFee.toFixed(2)}`,
      `Meter Rent:            ${symbol} ${bill.meterRent.toFixed(2)}`,
      `------------------------------------`,
      `TOTAL PAYABLE:         ${symbol} ${bill.totalPayable.toFixed(2)}`,
      `After Due Date (+10%): ${symbol} ${lateAmount.toFixed(2)}`,
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bill-${format(start, 'yyyy-MM')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar — hidden on print */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50 print:hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Dashboard</span>
          </Button>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={handleDownload} className="gap-2">
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Download</span>
            </Button>
            <Button size="sm" onClick={handlePrint} className="gap-2">
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Print Bill</span>
            </Button>
          </div>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Period selector — hidden on print */}
        <div className="mb-6 print:hidden">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-1">Monthly Bill</h1>
          <p className="text-muted-foreground text-sm mb-4">View and print your detailed electricity bill</p>
          <Tabs value={period} onValueChange={(v) => setPeriod(v as BillPeriod)}>
            <TabsList className="grid grid-cols-2 w-full sm:w-80">
              <TabsTrigger value="this_month">This Month</TabsTrigger>
              <TabsTrigger value="last_month">Last Month</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Printable Bill */}
        <Card className="border-2 print:border-black print:shadow-none">
          {/* Header */}
          <CardHeader className="border-b-2 border-border print:border-black">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Receipt className="w-6 h-6 text-primary print:text-black" />
                  <CardTitle className="text-2xl">Energy Monitor</CardTitle>
                </div>
                <p className="text-xs text-muted-foreground">Smart Electricity Bill</p>
                <p className="text-xs text-muted-foreground mt-2">Customer: <span className="font-medium text-foreground">{user?.email ?? 'Guest'}</span></p>
              </div>
              <div className="text-right space-y-1">
                <Badge variant="outline" className="font-mono">{billNumber}</Badge>
                <p className="text-xs text-muted-foreground flex items-center justify-end gap-1">
                  <Calendar className="w-3 h-3" />
                  {format(start, 'MMM d')} – {format(end, 'MMM d, yyyy')}
                </p>
                <p className="text-xs text-muted-foreground">Issued: {format(new Date(), 'MMM d, yyyy')}</p>
                <p className="text-xs text-muted-foreground">Due Date: <span className="font-semibold text-foreground">{format(dueDate, 'MMM d, yyyy')}</span></p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-6">
            {/* Summary Box */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-muted/50 border border-border/50 print:border-black/20">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Units Used</p>
                <p className="text-lg font-bold tabular-nums">{units.toFixed(2)}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50 border border-border/50 print:border-black/20">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Readings</p>
                <p className="text-lg font-bold tabular-nums">{periodData.length}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50 border border-border/50 print:border-black/20">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Pricing Mode</p>
                <p className="text-sm font-bold">{settings.useSlabPricing ? 'Slab' : 'Flat'}</p>
              </div>
              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 print:border-black/20 print:bg-transparent">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Total Due</p>
                <p className="text-lg font-bold tabular-nums text-primary print:text-black">{symbol} {bill.totalPayable.toFixed(2)}</p>
              </div>
            </div>

            {/* Slab Breakdown Table */}
            <div>
              <h3 className="text-sm font-semibold mb-2 text-foreground">⚡ Energy Charges Breakdown</h3>
              <div className="rounded-lg border border-border print:border-black/30 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 print:bg-transparent">
                      <TableHead className="text-xs">Slab</TableHead>
                      <TableHead className="text-xs text-right">Units</TableHead>
                      <TableHead className="text-xs text-right">Rate ({symbol}/Unit)</TableHead>
                      <TableHead className="text-xs text-right">Amount ({symbol})</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bill.slabBreakdown.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-6">
                          No consumption data for this period
                        </TableCell>
                      </TableRow>
                    ) : (
                      bill.slabBreakdown.map((b, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs font-medium">
                            {b.tier.from} – {b.tier.to ?? '∞'} Units
                          </TableCell>
                          <TableCell className="text-xs text-right tabular-nums">{b.units.toFixed(2)}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums">{b.tier.rate.toFixed(2)}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums font-medium">{b.cost.toFixed(2)}</TableCell>
                        </TableRow>
                      ))
                    )}
                    <TableRow className="bg-muted/30 print:bg-transparent font-semibold">
                      <TableCell colSpan={3} className="text-xs text-right">Energy Cost Subtotal</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{bill.energyCost.toFixed(2)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Charges & Taxes */}
            <div>
              <h3 className="text-sm font-semibold mb-2 text-foreground">💰 Surcharges, Taxes & Fees</h3>
              <div className="rounded-lg border border-border print:border-black/30 overflow-hidden">
                <Table>
                  <TableBody>
                    <TableRow>
                      <TableCell className="text-xs">Fuel Price Adjustment (FPA) — {units.toFixed(2)} × {symbol} {settings.fpaPerUnit.toFixed(2)}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.fpaCharges, symbol)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Quarterly Tariff Adjustment (QTA) — {units.toFixed(2)} × {symbol} {settings.qtaPerUnit.toFixed(2)}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.qtaCharges, symbol)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Financing Cost — {units.toFixed(2)} × {symbol} {settings.financeCostPerUnit.toFixed(2)}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.financeCost, symbol)}</TableCell>
                    </TableRow>
                    <TableRow className="bg-muted/30 print:bg-transparent font-semibold">
                      <TableCell className="text-xs text-right">Subtotal (before tax)</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.subtotalBeforeTax, symbol)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Electricity Duty ({settings.electricityDutyPct}%)</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.electricityDuty, symbol)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">General Sales Tax / GST ({settings.gstPct}%)</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.gst, symbol)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">PTV License Fee</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.ptvFee, symbol)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Meter Rent</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{formatCurrency(bill.meterRent, symbol)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Final Totals */}
            <div className="rounded-lg border-2 border-primary/30 print:border-black bg-primary/5 print:bg-transparent p-4 space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-base font-bold">Total Payable Within Due Date</span>
                <span className="text-2xl font-bold tabular-nums text-primary print:text-black">
                  {formatCurrency(bill.totalPayable, symbol)}
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-border/50 print:border-black/30">
                <span className="text-sm text-muted-foreground">Payable After Due Date (+10% surcharge)</span>
                <span className="text-base font-semibold tabular-nums text-destructive print:text-black">
                  {formatCurrency(lateAmount, symbol)}
                </span>
              </div>
            </div>

            {/* Footer Note */}
            <div className="text-center text-[10px] text-muted-foreground pt-4 border-t border-border/50 print:border-black/30">
              <p>This is a computer-generated estimate based on your meter readings. For official billing, refer to your LESCO/WAPDA bill.</p>
              <p className="mt-1">Generated on {format(new Date(), 'PPpp')}</p>
            </div>
          </CardContent>
        </Card>

        {isLoading && periodData.length === 0 && (
          <p className="text-center text-sm text-muted-foreground mt-4 print:hidden">Loading energy data...</p>
        )}
      </main>

      {/* Print styles */}
      <style>{`
        @media print {
          body { background: white !important; }
          @page { margin: 1cm; }
        }
      `}</style>
    </div>
  );
};

export default MonthlyBill;
