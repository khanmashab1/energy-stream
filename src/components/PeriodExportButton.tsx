import { Download, Calendar, CalendarDays, CalendarRange, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, subWeeks, subMonths, isWithinInterval } from 'date-fns';
import { toast } from 'sonner';

interface PeriodExportButtonProps {
  data: EnergyDataPoint[];
  className?: string;
}

type ExportPeriod = 'today' | 'yesterday' | 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'all';

const exportPeriods: { key: ExportPeriod; label: string; icon: React.ReactNode }[] = [
  { key: 'today', label: 'Today', icon: <Calendar className="w-4 h-4" /> },
  { key: 'yesterday', label: 'Yesterday', icon: <Calendar className="w-4 h-4" /> },
  { key: 'thisWeek', label: 'This Week', icon: <CalendarDays className="w-4 h-4" /> },
  { key: 'lastWeek', label: 'Last Week', icon: <CalendarDays className="w-4 h-4" /> },
  { key: 'thisMonth', label: 'This Month', icon: <CalendarRange className="w-4 h-4" /> },
  { key: 'lastMonth', label: 'Last Month', icon: <CalendarRange className="w-4 h-4" /> },
  { key: 'all', label: 'All Data', icon: <Download className="w-4 h-4" /> },
];

export const PeriodExportButton = ({ data, className }: PeriodExportButtonProps) => {
  const getFilteredData = (period: ExportPeriod): EnergyDataPoint[] => {
    const now = new Date();
    
    let start: Date;
    let end: Date;
    
    switch (period) {
      case 'today':
        start = startOfDay(now);
        end = endOfDay(now);
        break;
      case 'yesterday':
        start = startOfDay(subDays(now, 1));
        end = endOfDay(subDays(now, 1));
        break;
      case 'thisWeek':
        start = startOfWeek(now, { weekStartsOn: 1 });
        end = endOfWeek(now, { weekStartsOn: 1 });
        break;
      case 'lastWeek':
        start = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
        end = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
        break;
      case 'thisMonth':
        start = startOfMonth(now);
        end = endOfMonth(now);
        break;
      case 'lastMonth':
        start = startOfMonth(subMonths(now, 1));
        end = endOfMonth(subMonths(now, 1));
        break;
      case 'all':
      default:
        return data;
    }
    
    return data.filter(point => 
      isWithinInterval(point.timestamp, { start, end })
    );
  };

  const generateCSV = (exportData: EnergyDataPoint[], periodLabel: string): void => {
    if (exportData.length === 0) {
      toast.error('No data to export', {
        description: 'No records found for the selected period.',
      });
      return;
    }

    // Create CSV header
    const headers = ['Timestamp', 'Voltage (V)', 'Current (A)', 'Power (W)', 'Energy (kWh)'];
    
    // Create CSV rows
    const rows = exportData.map(point => [
      format(point.timestamp, 'yyyy-MM-dd HH:mm:ss'),
      point.voltage.toFixed(2),
      point.current.toFixed(3),
      point.power.toFixed(2),
      point.energy.toFixed(2),
    ]);

    // Calculate summary
    const summary = [
      '',
      'Summary',
      `Total Records: ${exportData.length}`,
      `Date Range: ${format(exportData[0].timestamp, 'yyyy-MM-dd HH:mm')} to ${format(exportData[exportData.length - 1].timestamp, 'yyyy-MM-dd HH:mm')}`,
      `Avg Voltage: ${(exportData.reduce((sum, p) => sum + p.voltage, 0) / exportData.length).toFixed(2)} V`,
      `Avg Current: ${(exportData.reduce((sum, p) => sum + p.current, 0) / exportData.length).toFixed(3)} A`,
      `Avg Power: ${(exportData.reduce((sum, p) => sum + p.power, 0) / exportData.length).toFixed(2)} W`,
      `Max Power: ${Math.max(...exportData.map(p => p.power)).toFixed(2)} W`,
      `Energy Used: ${(Math.max(...exportData.map(p => p.energy)) - Math.min(...exportData.map(p => p.energy))).toFixed(2)} kWh`,
    ];

    // Combine headers, rows, and summary
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(',')),
      '',
      ...summary,
    ].join('\n');

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `energy-report-${periodLabel.toLowerCase().replace(/\s+/g, '-')}-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success('Export successful', {
      description: `Exported ${exportData.length} records for ${periodLabel}.`,
    });
  };

  const handleExport = (period: ExportPeriod) => {
    const filteredData = getFilteredData(period);
    const periodLabel = exportPeriods.find(p => p.key === period)?.label || period;
    generateCSV(filteredData, periodLabel);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={className}
          disabled={data.length === 0}
        >
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="ml-2 text-xs sm:text-sm">Export</span>
          <ChevronDown className="w-3 h-3 ml-1" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Export Period</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {exportPeriods.map((period) => (
          <DropdownMenuItem
            key={period.key}
            onClick={() => handleExport(period.key)}
            className="gap-2 cursor-pointer"
          >
            {period.icon}
            {period.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
