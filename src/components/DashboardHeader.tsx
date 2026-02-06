import { Activity, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DashboardHeaderProps {
  lastUpdated: Date | null;
  isLoading: boolean;
  onRefresh: () => void;
}

export const DashboardHeader = ({ lastUpdated, isLoading, onRefresh }: DashboardHeaderProps) => {
  return (
    <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-xl bg-primary/10 border border-primary/20">
          <Activity className="w-8 h-8 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            Energy Monitor
          </h1>
          <p className="text-muted-foreground text-sm">
            Real-time electrical parameter tracking
          </p>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="w-2 h-2 rounded-full bg-power animate-pulse" />
          <span className="font-mono">
            {lastUpdated 
              ? `Updated ${format(lastUpdated, 'HH:mm:ss')}`
              : 'Connecting...'
            }
          </span>
        </div>
        
        <Button 
          variant="outline" 
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          className="border-border hover:bg-secondary hover:border-primary/50 transition-colors"
        >
          <RefreshCw className={cn('w-4 h-4 mr-2', isLoading && 'animate-spin')} />
          Refresh
        </Button>
      </div>
    </header>
  );
};
