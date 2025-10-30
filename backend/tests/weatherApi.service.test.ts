/**
 * Unit Tests for Weather API Service
 *
 * Tests for:
 * 1. Successful API call and data transformation
 * 2. Retry mechanism on failures
 * 3. Error handling after retries exhausted
 */

import { fetchWeatherForCity } from '../src/services/weatherApi.service';
import { fetchWeatherApi } from 'openmeteo';
import { CityCoordinates } from '../src/types/weather.types';

// Mock the openmeteo package
jest.mock('openmeteo');

describe('Weather API Service - Fetch & Retry Logic', () => {
  const londonCity: CityCoordinates = {
    name: 'London',
    latitude: 51.5074,
    longitude: -0.1278,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Helper function to create mock Open-Meteo API response
   */
  const createMockResponse = (temperature: number, humidity: number) => {
    const mockValue = (index: number) => (index === 0 ? temperature : humidity);

    return {
      current: () => ({
        variables: (index: number) => ({
          value: () => mockValue(index),
        }),
      }),
    };
  };

  describe('Successful API Calls', () => {
    it('should successfully fetch weather data and transform to WeatherReading', async () => {
      // Arrange
      const mockTemperature = 15.5;
      const mockHumidity = 72.3;
      const mockResponse = createMockResponse(mockTemperature, mockHumidity);
      (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

      // Act
      const result = await fetchWeatherForCity(londonCity);

      // Assert
      expect(fetchWeatherApi).toHaveBeenCalledTimes(1);
      expect(fetchWeatherApi).toHaveBeenCalledWith(
        'https://api.open-meteo.com/v1/forecast',
        {
          latitude: londonCity.latitude,
          longitude: londonCity.longitude,
          current: ['temperature_2m', 'relative_humidity_2m'],
        }
      );

      expect(result).toMatchObject({
        city_name: 'London',
        temperature_c: mockTemperature,
        humidity_percent: Math.round(mockHumidity), // Should be 72
        recorded_at: expect.any(Date),
      });
    });

    it('should handle humidity percentage rounding correctly', async () => {
      // Test various humidity values
      const testCases = [
        { input: 45.4, expected: 45 },
        { input: 45.5, expected: 46 },
        { input: 99.9, expected: 100 },
        { input: 0.1, expected: 0 },
      ];

      for (const testCase of testCases) {
        const mockResponse = createMockResponse(20, testCase.input);
        (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

        const result = await fetchWeatherForCity(londonCity);
        expect(result.humidity_percent).toBe(testCase.expected);
      }
    });

    it('should handle negative temperatures correctly', async () => {
      // Arrange
      const mockResponse = createMockResponse(-5.3, 90);
      (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

      // Act
      const result = await fetchWeatherForCity(londonCity);

      // Assert
      expect(result.temperature_c).toBe(-5.3);
      expect(result.humidity_percent).toBe(90);
    });

    it('should handle extreme temperature values', async () => {
      const extremeCases = [
        { temp: -50, humidity: 10 },
        { temp: 50, humidity: 100 },
        { temp: 0, humidity: 50 },
      ];

      for (const testCase of extremeCases) {
        const mockResponse = createMockResponse(testCase.temp, testCase.humidity);
        (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

        const result = await fetchWeatherForCity(londonCity);

        expect(result.temperature_c).toBe(testCase.temp);
        expect(result.humidity_percent).toBe(testCase.humidity);
      }
    });

    it('should maintain city name in result', async () => {
      const cities: CityCoordinates[] = [
        { name: 'Dubai', latitude: 25.2048, longitude: 55.2708 },
        { name: 'Tokyo', latitude: 35.6762, longitude: 139.6503 },
        { name: 'New York', latitude: 40.7128, longitude: -74.0060 },
      ];

      for (const city of cities) {
        const mockResponse = createMockResponse(25, 70);
        (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

        const result = await fetchWeatherForCity(city);
        expect(result.city_name).toBe(city.name);
      }
    });
  });

  describe('Retry Mechanism', () => {
    it('should retry on failure and eventually succeed', async () => {
      // Arrange: Mock 2 failures, then success
      const mockError = new Error('Network error');
      const mockSuccessResponse = createMockResponse(18.2, 65.0);

      (fetchWeatherApi as jest.Mock)
        .mockRejectedValueOnce(mockError)
        .mockRejectedValueOnce(mockError)
        .mockResolvedValueOnce([mockSuccessResponse]);

      // Act
      const result = await fetchWeatherForCity(londonCity);

      // Assert
      expect(result).toMatchObject({
        city_name: 'London',
        temperature_c: 18.2,
        humidity_percent: 65,
      });

      // Verify total of 3 attempts (1 initial + 2 retries)
      expect(fetchWeatherApi).toHaveBeenCalledTimes(3);
    });

    it('should succeed on first attempt without retries', async () => {
      // Arrange
      const mockResponse = createMockResponse(20, 65);
      (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

      // Act
      const result = await fetchWeatherForCity(londonCity);

      // Assert
      expect(fetchWeatherApi).toHaveBeenCalledTimes(1);
      expect(result.city_name).toBe('London');
    });

    it('should succeed on last retry attempt', async () => {
      // Arrange: Fail twice, succeed on third (last) attempt
      const mockError = new Error('Temporary failure');
      const mockSuccessResponse = createMockResponse(19, 68);

      (fetchWeatherApi as jest.Mock)
        .mockRejectedValueOnce(mockError)
        .mockRejectedValueOnce(mockError)
        .mockResolvedValueOnce([mockSuccessResponse]);

      // Act
      const result = await fetchWeatherForCity(londonCity);

      // Assert
      expect(result.city_name).toBe('London');
      expect(fetchWeatherApi).toHaveBeenCalledTimes(3);
    });
  });

  describe('Error Handling', () => {
    it('should handle empty API response', async () => {
      // Arrange
      (fetchWeatherApi as jest.Mock).mockResolvedValue([]);

      // Act & Assert
      await expect(fetchWeatherForCity(londonCity)).rejects.toThrow();
    }, 10000);

    it('should handle malformed API response', async () => {
      // Arrange
      const malformedResponse = {
        current: undefined,
      };
      (fetchWeatherApi as jest.Mock).mockResolvedValue([malformedResponse]);

      // Act & Assert
      await expect(fetchWeatherForCity(londonCity)).rejects.toThrow();
    }, 10000);
  });

  describe('Data Validation', () => {
    it('should include recorded_at timestamp', async () => {
      // Arrange
      const mockResponse = createMockResponse(20, 60);
      (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

      const beforeTime = Date.now();

      // Act
      const result = await fetchWeatherForCity(londonCity);

      const afterTime = Date.now();

      // Assert
      expect(result.recorded_at).toBeInstanceOf(Date);
      expect(result.recorded_at.getTime()).toBeGreaterThanOrEqual(beforeTime);
      expect(result.recorded_at.getTime()).toBeLessThanOrEqual(afterTime);
    });

    it('should handle zero values correctly', async () => {
      // Arrange
      const mockResponse = createMockResponse(0, 0);
      (fetchWeatherApi as jest.Mock).mockResolvedValue([mockResponse]);

      // Act
      const result = await fetchWeatherForCity(londonCity);

      // Assert
      expect(result.temperature_c).toBe(0);
      expect(result.humidity_percent).toBe(0);
    });
  });
});
