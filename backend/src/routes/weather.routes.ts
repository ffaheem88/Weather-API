import { Router } from 'express';
import { getWeatherAnalytics, getHistoricalData, refreshWeatherData } from '../controllers/weather.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

router.get('/analytics', authenticateToken, getWeatherAnalytics);
router.get('/historical', authenticateToken, getHistoricalData);
router.post('/refresh', authenticateToken, refreshWeatherData);

export default router;
