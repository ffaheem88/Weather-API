import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { getAnalytics, getRecentReadings } from '../services/weatherStorage.service';
import { fetchAndStoreWeather } from '../services/weatherIngestion.service';

export const getWeatherAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const hours = parseInt(req.query.hours as string) || 24;

    if (hours < 1 || hours > 168) { // Max 1 week
      res.status(400).json({ error: 'Hours must be between 1 and 168' });
      return;
    }

    const analytics = await getAnalytics(hours);

    res.status(200).json({
      hours,
      data: analytics,
    });
  } catch (error) {
    console.error('[Weather] Analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
};

export const getHistoricalData = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const hours = parseInt(req.query.hours as string) || 24;

    if (hours < 1 || hours > 168) { // Max 1 week
      res.status(400).json({ error: 'Hours must be between 1 and 168' });
      return;
    }

    const readings = await getRecentReadings(hours);

    res.status(200).json({
      hours,
      data: readings,
    });
  } catch (error) {
    console.error('[Weather] Historical data error:', error);
    res.status(500).json({ error: 'Failed to fetch historical data' });
  }
};

export const refreshWeatherData = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    console.log('[Weather] Manual refresh triggered by user:', req.user?.username);

    // Trigger weather data fetch
    await fetchAndStoreWeather();

    res.status(200).json({
      success: true,
      message: 'Weather data refreshed successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Weather] Manual refresh error:', error);
    res.status(500).json({ error: 'Failed to refresh weather data' });
  }
};
