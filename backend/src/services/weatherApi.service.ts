import { fetchWeatherApi } from 'openmeteo';
import { WeatherReading, CityCoordinates } from '../types/weather.types';

const CITIES: CityCoordinates[] = [
  { name: 'London', latitude: 51.5074, longitude: -0.1278 },
  { name: 'Dubai', latitude: 25.2048, longitude: 55.2708 },
  { name: 'Tokyo', latitude: 35.6762, longitude: 139.6503 },
  { name: 'Karachi', latitude: 24.8607, longitude: 67.0011 },
];

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const fetchWeatherForCity = async (
  city: CityCoordinates,
  retries = 3
): Promise<WeatherReading> => {
  try {
    const params = {
      latitude: city.latitude,
      longitude: city.longitude,
      current: ["temperature_2m", "relative_humidity_2m"],
    };

    const url = "https://api.open-meteo.com/v1/forecast";
    const responses = await fetchWeatherApi(url, params);
    const response = responses[0];

    // Get current weather data
    const current = response.current()!;
    const temperature = current.variables(0)!.value(); // temperature_2m
    const humidity = current.variables(1)!.value();    // relative_humidity_2m

    return {
      city_name: city.name,
      temperature_c: temperature,
      humidity_percent: Math.round(humidity),
      recorded_at: new Date(),
    };
  } catch (error) {
    if (retries > 0) {
      const backoffDelay = 1000 * (4 - retries); // Exponential backoff: 1s, 2s, 3s
      console.log(`[Weather API] Retrying ${city.name} after ${backoffDelay}ms...`);
      await delay(backoffDelay);
      return fetchWeatherForCity(city, retries - 1);
    }
    throw new Error(`Failed to fetch weather for ${city.name}: ${error}`);
  }
};

export const getAllCities = (): CityCoordinates[] => CITIES;

export const fetchWeatherForAllCities = async (): Promise<WeatherReading[]> => {
  const results = await Promise.allSettled(
    CITIES.map(city => fetchWeatherForCity(city))
  );

  const readings: WeatherReading[] = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      readings.push(result.value);
    } else {
      console.error(`Failed to fetch weather for ${CITIES[index].name}:`, result.reason);
    }
  });

  return readings;
};
