import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Calendar, CalendarDays, CalendarRange } from 'lucide-react';

export type TimePeriod = 'daily' | 'weekly' | 'monthly';

interface TimePeriodSelectorProps {
  value: TimePeriod;
  onChange: (value: TimePeriod) => void;
}

export const TimePeriodSelector = ({ value, onChange }: TimePeriodSelectorProps) => {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as TimePeriod)}
      className="bg-secondary/50 p-1 rounded-lg border border-border/50"
    >
      <ToggleGroupItem
        value="daily"
        aria-label="Daily view"
        className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground px-3 py-1.5 text-xs sm:text-sm gap-1.5"
      >
        <Calendar className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Daily</span>
      </ToggleGroupItem>
      <ToggleGroupItem
        value="weekly"
        aria-label="Weekly view"
        className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground px-3 py-1.5 text-xs sm:text-sm gap-1.5"
      >
        <CalendarDays className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Weekly</span>
      </ToggleGroupItem>
      <ToggleGroupItem
        value="monthly"
        aria-label="Monthly view"
        className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground px-3 py-1.5 text-xs sm:text-sm gap-1.5"
      >
        <CalendarRange className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Monthly</span>
      </ToggleGroupItem>
    </ToggleGroup>
  );
};
