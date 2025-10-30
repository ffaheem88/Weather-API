export interface User {
  id: number;
  username: string;
  email: string;
}

export interface WeatherReading {
  id?: number;
  city_name: string;
  temperature_c: number;
  humidity_percent: number;
  recorded_at: string;
}

export interface AnalyticsData {
  city_name: string;
  min_temperature: number;
  max_temperature: number;
  avg_humidity: number;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface RegisterData {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}
