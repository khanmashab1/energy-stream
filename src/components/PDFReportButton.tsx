import { useState } from 'react';
import { FileText, Download, Loader2 } from 'lucide-react';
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
import { format, startOfDay, startOfWeek, startOfMonth, endOfDay, endOfWeek, endOfMonth, subDays, subWeeks, subMonths, isWithinInterval } from 'date-fns';
import { toast } from 'sonner';
import jsPDF from 'jspdf';

interface PDFReportButtonProps {
  data: EnergyDataPoint[];
  electricityRate: number;
  dailyGoal: number;
  className?: string;
}

type ReportPeriod = 'today' | 'thisWeek' | 'thisMonth';

interface ReportData {
  period: string;
  dateRange: string;
  totalRecords: number;
  totalEnergy: number;
  avgPower: number;
  maxPower: number;
  minPower: number;
  avgVoltage: number;
  avgCurrent: number;
  peakHour: string;
  estimatedCost: number;
  goalProgress: number;
}

export const PDFReportButton = ({ 
  data, 
  electricityRate, 
  dailyGoal,
  className 
}: PDFReportButtonProps) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const getFilteredData = (period: ReportPeriod): EnergyDataPoint[] => {
    const now = new Date();
    let start: Date;
    let end: Date;
    
    switch (period) {
      case 'today':
        start = startOfDay(now);
        end = endOfDay(now);
        break;
      case 'thisWeek':
        start = startOfWeek(now, { weekStartsOn: 1 });
        end = endOfWeek(now, { weekStartsOn: 1 });
        break;
      case 'thisMonth':
        start = startOfMonth(now);
        end = endOfMonth(now);
        break;
    }
    
    return data.filter(point => 
      isWithinInterval(point.timestamp, { start, end })
    );
  };

  const calculateReportData = (filteredData: EnergyDataPoint[], period: ReportPeriod): ReportData => {
    const now = new Date();
    let periodLabel = '';
    let dateRange = '';
    
    switch (period) {
      case 'today':
        periodLabel = 'Daily Report';
        dateRange = format(now, 'MMMM d, yyyy');
        break;
      case 'thisWeek':
        periodLabel = 'Weekly Report';
        const weekStart = startOfWeek(now, { weekStartsOn: 1 });
        const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
        dateRange = `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`;
        break;
      case 'thisMonth':
        periodLabel = 'Monthly Report';
        dateRange = format(now, 'MMMM yyyy');
        break;
    }

    if (filteredData.length === 0) {
      return {
        period: periodLabel,
        dateRange,
        totalRecords: 0,
        totalEnergy: 0,
        avgPower: 0,
        maxPower: 0,
        minPower: 0,
        avgVoltage: 0,
        avgCurrent: 0,
        peakHour: 'N/A',
        estimatedCost: 0,
        goalProgress: 0,
      };
    }

    const totalEnergy = Math.max(...filteredData.map(p => p.energy)) - Math.min(...filteredData.map(p => p.energy));
    const avgPower = filteredData.reduce((sum, p) => sum + p.power, 0) / filteredData.length;
    const maxPower = Math.max(...filteredData.map(p => p.power));
    const minPower = Math.min(...filteredData.map(p => p.power));
    const avgVoltage = filteredData.reduce((sum, p) => sum + p.voltage, 0) / filteredData.length;
    const avgCurrent = filteredData.reduce((sum, p) => sum + p.current, 0) / filteredData.length;

    // Find peak hour
    const hourlyUsage: { [hour: number]: { sum: number; count: number } } = {};
    filteredData.forEach(p => {
      const hour = p.timestamp.getHours();
      if (!hourlyUsage[hour]) hourlyUsage[hour] = { sum: 0, count: 0 };
      hourlyUsage[hour].sum += p.power;
      hourlyUsage[hour].count += 1;
    });
    
    let peakHour = 12;
    let peakAvg = 0;
    Object.entries(hourlyUsage).forEach(([hour, data]) => {
      const avg = data.sum / data.count;
      if (avg > peakAvg) {
        peakAvg = avg;
        peakHour = parseInt(hour);
      }
    });

    return {
      period: periodLabel,
      dateRange,
      totalRecords: filteredData.length,
      totalEnergy,
      avgPower,
      maxPower,
      minPower,
      avgVoltage,
      avgCurrent,
      peakHour: format(new Date().setHours(peakHour, 0), 'h:mm a'),
      estimatedCost: totalEnergy * electricityRate,
      goalProgress: dailyGoal > 0 ? (totalEnergy / dailyGoal) * 100 : 0,
    };
  };

  const generatePDF = async (period: ReportPeriod) => {
    setIsGenerating(true);
    
    try {
      const filteredData = getFilteredData(period);
      const reportData = calculateReportData(filteredData, period);
      
      // Create PDF
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      let yPos = 20;

      // Header
      pdf.setFontSize(24);
      pdf.setTextColor(16, 185, 129); // Power green color
      pdf.text('ESP32 Energy Monitor', pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 15;
      pdf.setFontSize(18);
      pdf.setTextColor(0, 0, 0);
      pdf.text(reportData.period, pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 8;
      pdf.setFontSize(12);
      pdf.setTextColor(100, 100, 100);
      pdf.text(reportData.dateRange, pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 5;
      pdf.text(`Generated: ${format(new Date(), 'MMMM d, yyyy h:mm a')}`, pageWidth / 2, yPos, { align: 'center' });

      // Divider
      yPos += 10;
      pdf.setDrawColor(200, 200, 200);
      pdf.line(20, yPos, pageWidth - 20, yPos);

      // Summary Section
      yPos += 15;
      pdf.setFontSize(14);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Summary', 20, yPos);

      yPos += 10;
      pdf.setFontSize(11);

      const summaryItems = [
        ['Total Records', reportData.totalRecords.toString()],
        ['Total Energy Used', `${reportData.totalEnergy.toFixed(2)} kWh`],
        ['Estimated Cost', `Rs ${reportData.estimatedCost.toFixed(2)}`],
        ['Goal Progress', `${reportData.goalProgress.toFixed(1)}%`],
      ];

      summaryItems.forEach(([label, value]) => {
        pdf.setTextColor(100, 100, 100);
        pdf.text(label + ':', 25, yPos);
        pdf.setTextColor(0, 0, 0);
        pdf.text(value, 100, yPos);
        yPos += 8;
      });

      // Power Statistics
      yPos += 10;
      pdf.setFontSize(14);
      pdf.text('Power Statistics', 20, yPos);

      yPos += 10;
      pdf.setFontSize(11);

      const powerItems = [
        ['Average Power', `${reportData.avgPower.toFixed(2)} W`],
        ['Maximum Power', `${reportData.maxPower.toFixed(2)} W`],
        ['Minimum Power', `${reportData.minPower.toFixed(2)} W`],
        ['Peak Usage Time', reportData.peakHour],
      ];

      powerItems.forEach(([label, value]) => {
        pdf.setTextColor(100, 100, 100);
        pdf.text(label + ':', 25, yPos);
        pdf.setTextColor(0, 0, 0);
        pdf.text(value, 100, yPos);
        yPos += 8;
      });

      // Electrical Parameters
      yPos += 10;
      pdf.setFontSize(14);
      pdf.text('Electrical Parameters', 20, yPos);

      yPos += 10;
      pdf.setFontSize(11);

      const electricalItems = [
        ['Average Voltage', `${reportData.avgVoltage.toFixed(2)} V`],
        ['Average Current', `${reportData.avgCurrent.toFixed(3)} A`],
      ];

      electricalItems.forEach(([label, value]) => {
        pdf.setTextColor(100, 100, 100);
        pdf.text(label + ':', 25, yPos);
        pdf.setTextColor(0, 0, 0);
        pdf.text(value, 100, yPos);
        yPos += 8;
      });

      // Hourly Breakdown (if today's report)
      if (period === 'today' && filteredData.length > 0) {
        yPos += 10;
        pdf.setFontSize(14);
        pdf.text('Hourly Breakdown', 20, yPos);

        yPos += 10;
        pdf.setFontSize(9);

        // Table header
        pdf.setFillColor(240, 240, 240);
        pdf.rect(20, yPos - 5, pageWidth - 40, 8, 'F');
        pdf.setTextColor(0, 0, 0);
        pdf.text('Hour', 25, yPos);
        pdf.text('Avg Power (W)', 60, yPos);
        pdf.text('Max Power (W)', 100, yPos);
        pdf.text('Readings', 140, yPos);

        yPos += 8;

        // Group data by hour
        const hourlyData: { [hour: number]: { powers: number[]; count: number } } = {};
        filteredData.forEach(p => {
          const hour = p.timestamp.getHours();
          if (!hourlyData[hour]) hourlyData[hour] = { powers: [], count: 0 };
          hourlyData[hour].powers.push(p.power);
          hourlyData[hour].count += 1;
        });

        Object.entries(hourlyData)
          .sort(([a], [b]) => parseInt(a) - parseInt(b))
          .slice(0, 12) // Limit to avoid page overflow
          .forEach(([hour, data]) => {
            const avgPower = data.powers.reduce((sum, p) => sum + p, 0) / data.powers.length;
            const maxPower = Math.max(...data.powers);
            
            pdf.setTextColor(100, 100, 100);
            pdf.text(format(new Date().setHours(parseInt(hour), 0), 'h:mm a'), 25, yPos);
            pdf.text(avgPower.toFixed(1), 60, yPos);
            pdf.text(maxPower.toFixed(1), 100, yPos);
            pdf.text(data.count.toString(), 140, yPos);
            yPos += 6;
          });
      }

      // Footer
      yPos = pdf.internal.pageSize.getHeight() - 20;
      pdf.setFontSize(9);
      pdf.setTextColor(150, 150, 150);
      pdf.text('ESP32 Smart Energy Meter - Powered by Lovable', pageWidth / 2, yPos, { align: 'center' });

      // Save PDF
      const fileName = `energy-report-${period}-${format(new Date(), 'yyyy-MM-dd')}.pdf`;
      pdf.save(fileName);

      toast.success('PDF Report Generated', {
        description: `${reportData.period} saved as ${fileName}`,
      });
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Failed to generate PDF', {
        description: 'Please try again later.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={className}
          disabled={data.length === 0 || isGenerating}
        >
          {isGenerating ? (
            <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" />
          ) : (
            <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          )}
          <span className="ml-2 text-xs sm:text-sm">PDF</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Generate PDF Report</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => generatePDF('today')}
          className="gap-2 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          Daily Report
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => generatePDF('thisWeek')}
          className="gap-2 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          Weekly Report
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => generatePDF('thisMonth')}
          className="gap-2 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          Monthly Report
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
