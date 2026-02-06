import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EnergyDataPoint } from '@/hooks/useEnergyData';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

interface ExportButtonProps {
  data: EnergyDataPoint[];
  className?: string;
}

export const ExportButton = ({ data, className }: ExportButtonProps) => {
  const { toast } = useToast();

  const handleExport = () => {
    if (data.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No data to export',
        description: 'Please wait for data to load before exporting.',
      });
      return;
    }

    // Create CSV header
    const headers = ['Timestamp', 'Voltage (V)', 'Current (A)', 'Power (W)', 'Energy (kWh)'];
    
    // Create CSV rows
    const rows = data.map(point => [
      format(point.timestamp, 'yyyy-MM-dd HH:mm:ss'),
      point.voltage.toFixed(2),
      point.current.toFixed(3),
      point.power.toFixed(2),
      point.energy.toFixed(2),
    ]);

    // Combine headers and rows
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `energy-data-${format(new Date(), 'yyyy-MM-dd-HHmmss')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: 'Export successful',
      description: `Exported ${data.length} records to CSV.`,
    });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleExport}
      className={className}
      disabled={data.length === 0}
    >
      <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      <span className="ml-2 text-xs sm:text-sm">Export CSV</span>
    </Button>
  );
};
