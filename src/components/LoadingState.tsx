import { Activity } from 'lucide-react';

export const LoadingState = () => {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="inline-flex p-4 rounded-full bg-primary/10 mb-6 animate-pulse">
          <Activity className="w-12 h-12 text-primary" />
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">
          Connecting to Energy Monitor
        </h2>
        <p className="text-muted-foreground">
          Fetching real-time data from sensors...
        </p>
        <div className="flex justify-center gap-1 mt-6">
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
};
