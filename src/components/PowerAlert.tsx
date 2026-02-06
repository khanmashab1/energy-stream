import { AlertTriangle, X } from 'lucide-react';
import { useState, useEffect } from 'react';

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
      className="relative overflow-hidden rounded-xl sm:rounded-2xl border p-3 sm:p-4 mb-4 sm:mb-6 bg-destructive/10 border-destructive/50 text-destructive animate-pulse"
    >
      <div className="flex items-start gap-2 sm:gap-3">
        <div className="flex-shrink-0 p-1.5 sm:p-2 rounded-lg bg-destructive/20">
          <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-sm">High Power Alert!</h4>
          <p className="text-xs sm:text-sm opacity-90 mt-0.5 sm:mt-1">
            Power consumption ({currentPower?.toFixed(1)}W) exceeds {threshold}W threshold
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="flex-shrink-0 p-1.5 hover:bg-destructive/20 rounded-lg transition-colors"
          aria-label="Dismiss alert"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      
      {/* Animated warning bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 sm:h-1 bg-destructive/20">
        <div 
          className="h-full bg-destructive transition-all duration-300"
          style={{ width: `${Math.min((currentPower! / threshold) * 100, 100)}%` }}
        />
      </div>
    </div>
  );
};
