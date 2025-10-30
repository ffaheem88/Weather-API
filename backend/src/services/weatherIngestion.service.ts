import { fetchWeatherForAllCities } from './weatherApi.service';
import { saveWeatherReading } from './weatherStorage.service';
import { emitWeatherUpdate } from './socket.service';

export const fetchAndStoreWeather = async (): Promise<void> => {
  console.log('[Ingestion] Starting weather data fetch...', new Date().toISOString());

  try {
    // Fetch weather for all cities
    const readings = await fetchWeatherForAllCities();
    console.log(`[Ingestion] Fetched ${readings.length} weather readings`);

    // Save each reading and emit via WebSocket
    for (const reading of readings) {
      try {
        await saveWeatherReading(reading);
        console.log(`[Ingestion] Saved reading for ${reading.city_name}: ${reading.temperature_c}°C, ${reading.humidity_percent}%`);

        // Emit to all connected clients
        emitWeatherUpdate(reading);
      } catch (error) {
        console.error(`[Ingestion] Failed to save reading for ${reading.city_name}:`, error);
      }
    }

    console.log('[Ingestion] Completed successfully');
  } catch (error) {
    console.error('[Ingestion] Failed:', error);
  }
};

export const startIngestionService = (): NodeJS.Timeout => {
  console.log('[Ingestion] Service started. Will run every 5 minutes.');

  // Run immediately on startup
  fetchAndStoreWeather();

  // Then run every 5 minutes (300000ms)
  return setInterval(fetchAndStoreWeather, 300000);
};
