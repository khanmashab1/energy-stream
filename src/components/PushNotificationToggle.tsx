import { useState, useEffect } from 'react';
import { Bell, BellOff, BellRing, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface PushNotificationToggleProps {
  className?: string;
}

export const PushNotificationToggle = ({ className }: PushNotificationToggleProps) => {
  const { isSupported, permission, isSubscribed, requestPermission, sendNotification } = usePushNotifications();
  const [isRequesting, setIsRequesting] = useState(false);

  const handleToggle = async () => {
    if (!isSupported) {
      toast.error('Push notifications not supported', {
        description: 'Your browser does not support push notifications.',
      });
      return;
    }

    if (permission === 'denied') {
      toast.error('Notifications blocked', {
        description: 'Please enable notifications in your browser settings.',
      });
      return;
    }

    if (!isSubscribed) {
      setIsRequesting(true);
      const granted = await requestPermission();
      setIsRequesting(false);

      if (granted) {
        toast.success('Notifications enabled!', {
          description: 'You will receive power threshold alerts.',
        });
        // Send a test notification
        sendNotification('ESP32 Energy Monitor', {
          body: 'Push notifications are now enabled! You will be alerted when power exceeds the threshold.',
          tag: 'test-notification',
        });
      } else {
        toast.error('Permission denied', {
          description: 'Notifications were not enabled.',
        });
      }
    } else {
      toast.info('Notifications already enabled', {
        description: 'You are receiving power alerts.',
      });
    }
  };

  const getIcon = () => {
    if (!isSupported || permission === 'denied') {
      return <BellOff className="w-4 h-4" />;
    }
    if (isSubscribed) {
      return <BellRing className="w-4 h-4" />;
    }
    return <Bell className="w-4 h-4" />;
  };

  const getTooltipText = () => {
    if (!isSupported) return 'Notifications not supported';
    if (permission === 'denied') return 'Notifications blocked - check browser settings';
    if (isSubscribed) return 'Push notifications enabled';
    return 'Enable push notifications';
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            onClick={handleToggle}
            disabled={isRequesting || !isSupported || permission === 'denied'}
            className={cn(
              "h-8 w-8 sm:h-9 sm:w-9 relative",
              isSubscribed && "border-power/50 text-power",
              className
            )}
          >
            {getIcon()}
            {isSubscribed && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-power rounded-full border-2 border-background" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{getTooltipText()}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
