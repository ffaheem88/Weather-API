import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { addLiveReading } from '../store/slices/weatherSlice';
import type { AppDispatch, RootState } from '../store/store';
import socketService from '../services/socket.service';
import { ThermometerIcon, DropletIcon, Loader2Icon } from 'lucide-react';
import { cn } from '@/lib/utils';

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

const LiveWeatherFeed: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { liveReadings } = useSelector((state: RootState) => state.weather);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Set connecting state
    setConnectionStatus('connecting');

    // Connect to WebSocket
    socketService.connect();

    // Wait a moment before checking initial connection status
    setTimeout(() => {
      const isConnected = socketService.getConnectionStatus();
      setConnectionStatus(isConnected ? 'connected' : 'disconnected');
    }, 500);

    // Listen for weather updates
    socketService.onWeatherUpdate((reading) => {
      dispatch(addLiveReading(reading));
      setLastUpdate(Date.now());
      // Ensure we show connected when we receive data
      setConnectionStatus('connected');
    });

    // Check connection status periodically
    const statusInterval = setInterval(() => {
      const isConnected = socketService.getConnectionStatus();
      setConnectionStatus(prevStatus => {
        // If we were connected and now disconnected, show reconnecting
        if (prevStatus === 'connected' && !isConnected) {
          return 'reconnecting';
        }
        return isConnected ? 'connected' : 'disconnected';
      });
    }, 3000);

    // Cleanup on unmount
    return () => {
      clearInterval(statusInterval);
      socketService.offWeatherUpdate();
      socketService.disconnect();
    };
  }, [dispatch]);

  // Auto-scroll to top when new reading arrives
  useEffect(() => {
    if (lastUpdate && feedRef.current) {
      feedRef.current.scrollTop = 0;
    }
  }, [lastUpdate]);

  const formatTimestamp = (timestamp: string): string => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getTemperatureClass = (temp: number): string => {
    if (temp < 10) return 'bg-blue-100 text-blue-800';
    if (temp < 25) return 'bg-amber-100 text-amber-800';
    return 'bg-red-100 text-red-800';
  };

  const getHumidityClass = (humidity: number): string => {
    if (humidity < 40) return 'bg-amber-100 text-amber-800';
    if (humidity < 70) return 'bg-green-100 text-green-800';
    return 'bg-cyan-100 text-cyan-800';
  };

  const isRecent = (timestamp: string): boolean => {
    if (!lastUpdate) return false;
    const readingTime = new Date(timestamp).getTime();
    return lastUpdate - readingTime < 5000; // 5 seconds
  };

  const getStatusConfig = () => {
    switch (connectionStatus) {
      case 'connecting':
        return {
          bgColor: 'bg-blue-100',
          textColor: 'text-blue-700',
          icon: <Loader2Icon className="w-3.5 h-3.5 animate-spin" />,
          text: 'Connecting...',
        };
      case 'reconnecting':
        return {
          bgColor: 'bg-amber-100',
          textColor: 'text-amber-700',
          icon: <Loader2Icon className="w-3.5 h-3.5 animate-spin" />,
          text: 'Reconnecting...',
        };
      case 'connected':
        return {
          bgColor: 'bg-green-100',
          textColor: 'text-green-700',
          icon: <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />,
          text: 'Connected',
        };
      case 'disconnected':
        return {
          bgColor: 'bg-red-100',
          textColor: 'text-red-700',
          icon: <div className="w-2.5 h-2.5 rounded-full bg-red-500" />,
          text: 'Disconnected',
        };
    }
  };

  const statusConfig = getStatusConfig();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center p-3 bg-slate-100 rounded-lg">
        <div
          className={cn(
            "flex items-center gap-2 text-sm font-semibold px-3 py-1.5 rounded-full transition-all duration-300",
            statusConfig.bgColor,
            statusConfig.textColor
          )}
        >
          {statusConfig.icon}
          {statusConfig.text}
        </div>
        <span className="text-xs text-muted-foreground font-medium">
          {liveReadings.length} reading{liveReadings.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div
        ref={feedRef}
        className="h-[600px] overflow-y-auto border-2 border-slate-200 rounded-lg p-4 bg-slate-50 scrollbar-thin scrollbar-thumb-slate-400 scrollbar-track-slate-200"
      >
        {liveReadings.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            {connectionStatus === 'connecting' || connectionStatus === 'reconnecting' ? (
              <>
                <Loader2Icon className="w-12 h-12 animate-spin text-primary mb-4" />
                <p className="text-lg font-medium my-2">
                  {connectionStatus === 'connecting' ? 'Connecting to live feed...' : 'Reconnecting to live feed...'}
                </p>
                <p className="text-sm italic my-2">
                  Establishing WebSocket connection
                </p>
              </>
            ) : connectionStatus === 'disconnected' ? (
              <>
                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
                  <div className="w-6 h-6 rounded-full bg-red-500" />
                </div>
                <p className="text-lg font-medium my-2 text-red-600">
                  Connection failed
                </p>
                <p className="text-sm italic my-2">
                  Unable to connect to the server. Please check your connection.
                </p>
              </>
            ) : (
              <>
                <p className="my-2">Waiting for weather updates...</p>
                <p className="text-sm italic my-2">
                  New readings arrive every 10 minutes
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {liveReadings.map((reading, index) => (
              <div
                key={`${reading.city_name}-${reading.recorded_at}-${index}`}
                className={cn(
                  "bg-white rounded-lg p-4 shadow-sm transition-all duration-300 hover:shadow-md hover:translate-x-0.5 border-l-4",
                  isRecent(reading.recorded_at)
                    ? "border-l-green-500 animate-in slide-in-from-top-2 bg-gradient-to-r from-green-50/50 to-white"
                    : "border-l-transparent"
                )}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex flex-col gap-1">
                    <h4 className="text-lg font-bold text-slate-800">{reading.city_name}</h4>
                    {isRecent(reading.recorded_at) && (
                      <span className="inline-flex bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse w-fit">
                        NEW
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">
                    {formatTimestamp(reading.recorded_at)}
                  </span>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <div className={cn(
                    "flex-1 min-w-[120px] p-3 rounded-md flex flex-col gap-1",
                    getTemperatureClass(reading.temperature_c)
                  )}>
                    <span className="text-[10px] uppercase font-semibold opacity-80 flex items-center gap-1">
                      <ThermometerIcon className="h-3 w-3" />
                      Temperature
                    </span>
                    <span className="text-xl font-bold">
                      {reading.temperature_c.toFixed(1)}°C
                    </span>
                  </div>
                  <div className={cn(
                    "flex-1 min-w-[120px] p-3 rounded-md flex flex-col gap-1",
                    getHumidityClass(reading.humidity_percent)
                  )}>
                    <span className="text-[10px] uppercase font-semibold opacity-80 flex items-center gap-1">
                      <DropletIcon className="h-3 w-3" />
                      Humidity
                    </span>
                    <span className="text-xl font-bold">
                      {reading.humidity_percent}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveWeatherFeed;
