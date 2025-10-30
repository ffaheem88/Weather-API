import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAnalytics } from '../store/slices/weatherSlice';
import type { AppDispatch, RootState } from '../store/store';
import { Button } from '@/components/ui/button';
import { RefreshCwIcon, ThermometerIcon, DropletIcon } from 'lucide-react';

const AnalyticsView: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { analytics, loading, error } = useSelector((state: RootState) => state.weather);

  useEffect(() => {
    // Fetch analytics on component mount
    dispatch(fetchAnalytics());
  }, [dispatch]);

  const handleRefresh = () => {
    dispatch(fetchAnalytics());
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-muted-foreground">Loading analytics data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-destructive text-base mb-4">{error}</p>
        <Button onClick={handleRefresh} variant="secondary">
          Retry
        </Button>
      </div>
    );
  }

  if (analytics.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-muted-foreground text-base mb-4">No analytics data available yet.</p>
        <Button onClick={handleRefresh} variant="secondary">
          Refresh
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <p className="text-sm text-muted-foreground">Last 24 hours aggregated data</p>
        <Button onClick={handleRefresh} disabled={loading} size="sm" variant="outline">
          <RefreshCwIcon className="h-4 w-4 mr-2" />
          {loading ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {analytics.map((data) => (
          <div
            key={data.city_name}
            className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-lg p-5 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 border border-slate-200"
          >
            <h3 className="text-lg font-bold text-slate-800 mb-3 pb-2 border-b-2 border-primary/20">
              {data.city_name}
            </h3>
            <div className="flex flex-col gap-3">
              <div className="flex justify-between items-center p-3 bg-white rounded-md shadow-sm">
                <span className="text-xs text-muted-foreground font-medium flex items-center gap-1 whitespace-nowrap">
                  <ThermometerIcon className="h-3 w-3 flex-shrink-0" />
                  Min Temp
                </span>
                <span className="text-lg font-bold text-blue-600 ml-2">
                  {data.min_temperature.toFixed(1)}°C
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-white rounded-md shadow-sm">
                <span className="text-xs text-muted-foreground font-medium flex items-center gap-1 whitespace-nowrap">
                  <ThermometerIcon className="h-3 w-3 flex-shrink-0" />
                  Max Temp
                </span>
                <span className="text-lg font-bold text-red-600 ml-2">
                  {data.max_temperature.toFixed(1)}°C
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-white rounded-md shadow-sm">
                <span className="text-xs text-muted-foreground font-medium flex items-center gap-1 whitespace-nowrap">
                  <DropletIcon className="h-3 w-3 flex-shrink-0" />
                  Avg Humidity
                </span>
                <span className="text-lg font-bold text-cyan-600 ml-2">
                  {Math.round(data.avg_humidity)}%
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AnalyticsView;
