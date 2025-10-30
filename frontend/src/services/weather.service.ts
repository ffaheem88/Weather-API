import api from './api';
import type { AnalyticsData } from '../types';

interface AnalyticsResponse {
  hours: number;
  data: AnalyticsData[];
}

interface RefreshResponse {
  success: boolean;
  message: string;
  timestamp: string;
}

export const getAnalytics = async (): Promise<AnalyticsData[]> => {
  const response = await api.get<AnalyticsResponse>('/api/weather/analytics');
  return response.data.data; // Extract the data array from the response object
};

export const refreshWeatherData = async (): Promise<RefreshResponse> => {
  const response = await api.post<RefreshResponse>('/api/weather/refresh');
  return response.data;
};
