import { AlertTriangle, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface PowerAlertProps {
  currentPower: number | null;
  threshold?: number;
}

export const PowerAlert = ({ currentPower, threshold = 100 }: PowerAlertProps) => {
  const [dismissed, setDismissed] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const isOverThreshold = currentPower !== null && currentPower > threshold;

  useEffect(() => {
    if (isOverThreshold && !dismissed) {
      setIsVisible(true);
    } else if (!isOverThreshold) {
      setIsVisible(false);
      setDismissed(false); // Reset dismissed when power goes back to normal
    }
  }, [isOverThreshold, dismissed]);

  if (!isVisible || dismissed) {
    return null;
  }

  return (
    <div 
      className={cn(
        "relative overflow-hidden rounded-lg border p-4 mb-4",
        "bg-destructive/10 border-destructive/50 text-destructive",
        "animate-pulse"
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h4 className="font-semibold text-sm">High Power Alert!</h4>
          <p className="text-sm opacity-90 mt-1">
            Current power consumption ({currentPower?.toFixed(1)}W) exceeds the threshold of {threshold}W
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="flex-shrink-0 p-1 hover:bg-destructive/20 rounded transition-colors"
          aria-label="Dismiss alert"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      
      {/* Animated warning bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-destructive/30">
        <div 
          className="h-full bg-destructive animate-[pulse_1s_ease-in-out_infinite]"
          style={{ width: `${Math.min((currentPower! / threshold) * 100, 100)}%` }}
        />
      </div>
    </div>
  );
};
