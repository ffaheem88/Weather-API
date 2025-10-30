import { getIO } from '../config/socket';
import { WeatherReading } from '../types/weather.types';

export const emitWeatherUpdate = (reading: WeatherReading): void => {
  try {
    const io = getIO();
    io.emit('weather-update', reading);
    console.log(`[Socket] Emitted weather update for ${reading.city_name}`);
  } catch (error) {
    console.error('[Socket] Failed to emit weather update:', error);
  }
};
