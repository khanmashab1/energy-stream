import { Activity, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DashboardHeaderProps {
  lastUpdated: Date | null;
  dataTimestamp: Date | null;
  isLoading: boolean;
  onRefresh: () => void;
}

export const DashboardHeader = ({ lastUpdated, dataTimestamp, isLoading, onRefresh }: DashboardHeaderProps) => {
  return (
    <header className="flex flex-col gap-4 mb-6 sm:mb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-primary/10 border border-primary/20">
            <Activity className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground tracking-tight">
              Energy Monitor
            </h1>
            <p className="text-muted-foreground text-xs sm:text-sm hidden sm:block">
              Real-time electrical parameter tracking
            </p>
          </div>
        </div>
        
        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4">
          <div className="flex flex-col items-end gap-0.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/50">
              <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-power animate-pulse" />
              <span className="font-mono text-xs sm:text-sm text-muted-foreground">
                {dataTimestamp 
                  ? `Data: ${format(dataTimestamp, 'h:mm:ss a')}`
                  : 'Connecting...'
                }
              </span>
            </div>
            {dataTimestamp && (
              <span className="text-[10px] text-muted-foreground/70 px-2">
                {format(dataTimestamp, 'MMM d, yyyy')}
              </span>
            )}
          </div>
          
          <Button 
            variant="outline" 
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
            className="h-8 sm:h-9 px-3 sm:px-4 border-border/50 hover:bg-secondary hover:border-primary/30 transition-all"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 sm:w-4 sm:h-4', isLoading && 'animate-spin')} />
            <span className="ml-2 hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>
    </header>
  );
};
