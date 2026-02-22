import { FileSpreadsheet, Cpu, Radio } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DataSource } from '@/hooks/useDataSource';
import { Device } from '@/hooks/useDevices';

interface DataSourceSelectorProps {
  dataSource: DataSource;
  onDataSourceChange: (source: DataSource) => void;
  devices: Device[];
}

export const DataSourceSelector = ({ dataSource, onDataSourceChange, devices }: DataSourceSelectorProps) => {
  return (
    <div className="flex items-center gap-2">
      <Radio className="w-4 h-4 text-muted-foreground shrink-0" />
      <Select value={dataSource} onValueChange={onDataSourceChange}>
        <SelectTrigger className="h-8 w-[180px] text-xs">
          <SelectValue placeholder="Data Source" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="sheet">
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="w-3 h-3" />
              Google Sheet
            </span>
          </SelectItem>
          {devices.length > 0 && (
            <SelectItem value="devices">
              <span className="flex items-center gap-2">
                <Cpu className="w-3 h-3" />
                All Devices
              </span>
            </SelectItem>
          )}
          {devices.map(device => (
            <SelectItem key={device.id} value={device.id}>
              <span className="flex items-center gap-2">
                <Cpu className="w-3 h-3" />
                {device.name}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
