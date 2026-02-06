import { useState, useEffect } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LoadingStateProps {
  onRetry?: () => void;
}

export const LoadingState = ({ onRetry }: LoadingStateProps) => {
  const [showRetry, setShowRetry] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsed(prev => prev + 1);
    }, 1000);

    // Show retry button after 5 seconds
    const retryTimer = setTimeout(() => {
      setShowRetry(true);
    }, 5000);

    return () => {
      clearInterval(timer);
      clearTimeout(retryTimer);
    };
  }, []);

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
          {elapsed < 5 
            ? 'Fetching real-time data from sensors...'
            : 'Still connecting, this may take a moment...'}
        </p>
        <div className="flex justify-center gap-1 mt-6">
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
        {showRetry && onRetry && (
          <Button 
            onClick={onRetry} 
            variant="outline" 
            className="mt-6"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Retry Connection
          </Button>
        )}
        <p className="text-xs text-muted-foreground mt-4">
          {elapsed}s elapsed
        </p>
      </div>
    </div>
  );
};
