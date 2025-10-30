import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCwIcon } from 'lucide-react';
import api from '../services/api';

interface WeatherReading {
  id: string;
  city_name: string;
  temperature_c: number;
  humidity_percent: number;
  recorded_at: string;
}

interface ChartDataPoint {
  time: string;
  timestamp: number;
  London?: number;
  Dubai?: number;
  Tokyo?: number;
  Karachi?: number;
}

const TemperatureChart: React.FC = () => {
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<number>(24);

  const fetchHistoricalData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get(`/api/weather/historical?hours=${timeRange}`);
      const readings: WeatherReading[] = response.data.data;

      // Group readings by timestamp
      const groupedData = new Map<string, ChartDataPoint>();

      readings.forEach((reading) => {
        const timestamp = new Date(reading.recorded_at).getTime();
        const timeKey = new Date(reading.recorded_at).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

        if (!groupedData.has(timeKey)) {
          groupedData.set(timeKey, {
            time: timeKey,
            timestamp,
          });
        }

        const dataPoint = groupedData.get(timeKey)!;
        dataPoint[reading.city_name as keyof ChartDataPoint] = Number(reading.temperature_c.toFixed(1));
      });

      // Convert to array and sort by timestamp
      const sortedData = Array.from(groupedData.values()).sort((a, b) => a.timestamp - b.timestamp);
      setChartData(sortedData);
    } catch (err: any) {
      console.error('Failed to fetch historical data:', err);
      setError(err.response?.data?.error || 'Failed to load chart data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistoricalData();
  }, [timeRange]);

  const cityColors = {
    London: '#3b82f6', // Blue
    Dubai: '#ef4444', // Red
    Tokyo: '#10b981', // Green
    Karachi: '#f59e0b', // Amber
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-4 rounded-lg shadow-lg border border-slate-200">
          <p className="font-semibold text-slate-800 mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {entry.value}°C
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-xl">Temperature Trends</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[400px]">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-xl">Temperature Trends</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center h-[400px] text-center">
            <p className="text-destructive text-base mb-4">{error}</p>
            <Button onClick={fetchHistoricalData} variant="secondary">
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <CardTitle className="text-xl">Temperature Trends</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-2">
              <Button
                onClick={() => setTimeRange(6)}
                variant={timeRange === 6 ? 'default' : 'outline'}
                size="sm"
              >
                6h
              </Button>
              <Button
                onClick={() => setTimeRange(12)}
                variant={timeRange === 12 ? 'default' : 'outline'}
                size="sm"
              >
                12h
              </Button>
              <Button
                onClick={() => setTimeRange(24)}
                variant={timeRange === 24 ? 'default' : 'outline'}
                size="sm"
              >
                24h
              </Button>
              <Button
                onClick={() => setTimeRange(48)}
                variant={timeRange === 48 ? 'default' : 'outline'}
                size="sm"
              >
                48h
              </Button>
            </div>
            <Button
              onClick={fetchHistoricalData}
              variant="outline"
              size="sm"
              disabled={loading}
            >
              <RefreshCwIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="flex items-center justify-center h-[400px] text-muted-foreground">
            <p>No historical data available yet. Check back in a few minutes.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="time"
                stroke="#64748b"
                style={{ fontSize: '12px' }}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis
                stroke="#64748b"
                style={{ fontSize: '12px' }}
                label={{ value: 'Temperature (°C)', angle: -90, position: 'insideLeft' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                wrapperStyle={{ paddingTop: '20px' }}
                iconType="line"
              />
              <Line
                type="monotone"
                dataKey="London"
                stroke={cityColors.London}
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                name="London"
              />
              <Line
                type="monotone"
                dataKey="Dubai"
                stroke={cityColors.Dubai}
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                name="Dubai"
              />
              <Line
                type="monotone"
                dataKey="Tokyo"
                stroke={cityColors.Tokyo}
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                name="Tokyo"
              />
              <Line
                type="monotone"
                dataKey="Karachi"
                stroke={cityColors.Karachi}
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                name="Karachi"
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
};

export default TemperatureChart;
