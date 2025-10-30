export interface WeatherReading {
  id?: number;
  city_name: string;
  temperature_c: number;
  humidity_percent: number;
  recorded_at: Date;
}

export interface CityCoordinates {
  name: string;
  latitude: number;
  longitude: number;
}

export interface AnalyticsData {
  city_name: string;
  min_temperature: number;
  max_temperature: number;
  avg_humidity: number;
}
