import prisma from '../config/database';
import { WeatherReading, AnalyticsData } from '../types/weather.types';

export const saveWeatherReading = async (reading: WeatherReading) => {
  return await prisma.weatherReading.create({
    data: {
      city_name: reading.city_name,
      temperature_c: reading.temperature_c,
      humidity_percent: reading.humidity_percent,
      recorded_at: reading.recorded_at,
    },
  });
};

export const getRecentReadings = async (hours: number = 24) => {
  const cutoffDate = new Date();
  cutoffDate.setHours(cutoffDate.getHours() - hours);

  return await prisma.weatherReading.findMany({
    where: {
      recorded_at: {
        gte: cutoffDate,
      },
    },
    orderBy: {
      recorded_at: 'desc',
    },
  });
};

export const getAnalytics = async (hours: number = 24): Promise<AnalyticsData[]> => {
  const cutoffDate = new Date();
  cutoffDate.setHours(cutoffDate.getHours() - hours);

  const results = await prisma.$queryRaw<AnalyticsData[]>`
    SELECT
      city_name,
      MIN(temperature_c) as min_temperature,
      MAX(temperature_c) as max_temperature,
      AVG(humidity_percent) as avg_humidity
    FROM weather_readings
    WHERE recorded_at >= ${cutoffDate}
    GROUP BY city_name
  `;

  return results;
};
