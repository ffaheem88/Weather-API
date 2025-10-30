import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../store/slices/authSlice';
import type { AppDispatch, RootState } from '../store/store';
import AnalyticsView from '../components/AnalyticsView';
import LiveWeatherFeed from '../components/LiveWeatherFeed';
import TemperatureChart from '../components/TemperatureChart';
import { refreshWeatherData } from '../services/weather.service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CloudIcon, RefreshCwIcon, LogOutIcon } from 'lucide-react';

const Dashboard: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState('');

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      setRefreshMessage('');

      await refreshWeatherData();
      setRefreshMessage('Weather data refreshed successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => setRefreshMessage(''), 3000);
    } catch (error: any) {
      setRefreshMessage(error.message || 'Failed to refresh weather data');

      // Clear error message after 5 seconds
      setTimeout(() => setRefreshMessage(''), 5000);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100">
      <header className="bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CloudIcon className="h-8 w-8" />
              <h1 className="text-2xl sm:text-3xl font-bold">Weather Monitor Dashboard</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm sm:text-base font-medium">Welcome, {user?.username}!</span>
              <Button
                onClick={handleLogout}
                variant="outline"
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white"
              >
                <LogOutIcon className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-xl">Historical Analytics</CardTitle>
              </CardHeader>
              <CardContent>
                <AnalyticsView />
              </CardContent>
            </Card>

            <Card className="shadow-lg">
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <CardTitle className="text-xl">Live Weather Feed</CardTitle>
                  <Button
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    variant="outline"
                    size="sm"
                    className="w-full sm:w-auto"
                  >
                    <RefreshCwIcon className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                    {isRefreshing ? 'Refreshing...' : 'Refresh Now'}
                  </Button>
                </div>
                {refreshMessage && (
                  <div className={`mt-4 px-4 py-3 rounded border-l-4 text-sm font-medium ${
                    refreshMessage.includes('success')
                      ? 'bg-green-50 border-green-500 text-green-700'
                      : 'bg-red-50 border-red-500 text-red-700'
                  }`}>
                    {refreshMessage}
                  </div>
                )}
              </CardHeader>
              <CardContent>
                <LiveWeatherFeed />
              </CardContent>
            </Card>
          </div>

          <TemperatureChart />
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
