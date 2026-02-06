import { useMemo } from 'react';
import { cn } from '@/lib/utils';

interface PowerGaugeProps {
  value: number;
  maxValue?: number;
  threshold?: number;
  isLoading?: boolean;
}

export const PowerGauge = ({ 
  value, 
  maxValue = 3000, 
  threshold = 1000,
  isLoading 
}: PowerGaugeProps) => {
  const { rotation, percentage, status, statusColor } = useMemo(() => {
    const clampedValue = Math.min(Math.max(0, value), maxValue);
    const pct = (clampedValue / maxValue) * 100;
    // Gauge goes from -135deg to 135deg (270deg total sweep)
    const rot = -135 + (pct / 100) * 270;
    
    let stat = 'Normal';
    let color = 'text-power';
    
    if (clampedValue > threshold) {
      stat = 'High';
      color = 'text-destructive';
    } else if (clampedValue > threshold * 0.75) {
      stat = 'Warning';
      color = 'text-voltage';
    } else if (clampedValue > threshold * 0.5) {
      stat = 'Moderate';
      color = 'text-current';
    }
    
    return { rotation: rot, percentage: pct, status: stat, statusColor: color };
  }, [value, maxValue, threshold]);

  // Create tick marks for the gauge
  const ticks = useMemo(() => {
    const tickCount = 11; // 0, 10, 20, ..., 100%
    return Array.from({ length: tickCount }, (_, i) => {
      const pct = i * 10;
      const angle = -135 + (pct / 100) * 270;
      const isMajor = i % 2 === 0;
      const labelValue = Math.round((pct / 100) * maxValue);
      
      return { angle, isMajor, labelValue, pct };
    });
  }, [maxValue]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-secondary/50 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Gauge container */}
      <div className="relative w-48 h-48 sm:w-56 sm:h-56">
        {/* Outer ring */}
        <svg 
          className="w-full h-full transform -rotate-90"
          viewBox="0 0 100 100"
        >
          {/* Background arc */}
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="hsl(var(--secondary))"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray="198 66"
          />
          
          {/* Colored arc segments */}
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="hsl(var(--power))"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${percentage * 1.98} 264`}
            className="transition-all duration-500 ease-out"
            style={{
              filter: percentage > 75 ? 'drop-shadow(0 0 8px hsl(var(--destructive)))' : 
                     percentage > 50 ? 'drop-shadow(0 0 6px hsl(var(--voltage)))' : 
                     'drop-shadow(0 0 4px hsl(var(--power)))'
            }}
          />
          
          {/* Threshold indicator */}
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="hsl(var(--destructive))"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="3 261"
            strokeDashoffset={-(threshold / maxValue) * 198}
            opacity={0.7}
          />
        </svg>
        
        {/* Tick marks */}
        {ticks.map((tick, i) => (
          <div
            key={i}
            className="absolute left-1/2 top-1/2 origin-center"
            style={{
              transform: `translate(-50%, -50%) rotate(${tick.angle}deg)`,
            }}
          >
            <div 
              className={cn(
                "absolute bg-muted-foreground/50",
                tick.isMajor ? "w-0.5 h-3" : "w-px h-2"
              )}
              style={{
                top: '-88px',
                left: '50%',
                transform: 'translateX(-50%)',
              }}
            />
          </div>
        ))}
        
        {/* Needle */}
        <div 
          className="absolute left-1/2 top-1/2 origin-center transition-transform duration-500 ease-out"
          style={{
            transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
          }}
        >
          <div className="relative">
            {/* Needle body */}
            <div 
              className="absolute w-1 bg-gradient-to-t from-primary to-primary/80 rounded-full"
              style={{
                height: '72px',
                bottom: '0',
                left: '50%',
                transform: 'translateX(-50%)',
                boxShadow: '0 0 10px hsl(var(--primary) / 0.5)',
              }}
            />
            {/* Needle tip */}
            <div 
              className="absolute w-0 h-0 border-l-[4px] border-r-[4px] border-b-[12px] border-l-transparent border-r-transparent border-b-primary"
              style={{
                bottom: '72px',
                left: '50%',
                transform: 'translateX(-50%)',
              }}
            />
          </div>
        </div>
        
        {/* Center cap */}
        <div 
          className="absolute left-1/2 top-1/2 w-6 h-6 bg-gradient-to-br from-primary to-primary/80 rounded-full shadow-lg"
          style={{
            transform: 'translate(-50%, -50%)',
            boxShadow: '0 0 15px hsl(var(--primary) / 0.4)',
          }}
        />
        
        {/* Center value display */}
        <div 
          className="absolute left-1/2 bottom-6 sm:bottom-8 text-center"
          style={{ transform: 'translateX(-50%)' }}
        >
          <p className="text-2xl sm:text-3xl font-bold font-mono text-foreground">
            {value.toFixed(0)}
          </p>
          <p className="text-xs text-muted-foreground">Watts</p>
        </div>
      </div>
      
      {/* Status indicator */}
      <div className="mt-3 sm:mt-4 text-center">
        <div className={cn("flex items-center gap-2 justify-center", statusColor)}>
          <div className={cn(
            "w-2 h-2 rounded-full animate-pulse",
            percentage > 75 ? "bg-destructive" :
            percentage > 50 ? "bg-voltage" : "bg-power"
          )} />
          <span className="text-sm font-medium">{status}</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Threshold: {threshold}W
        </p>
      </div>
    </div>
  );
};
