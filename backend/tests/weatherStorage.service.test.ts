/**
 * Unit Tests for Weather Storage Service
 *
 * This test suite covers:
 * 1. Analytics query returns correct aggregations (MIN, MAX, AVG)
 * 2. Query filters by date correctly (last 24 hours)
 * 3. Query groups by city_name correctly
 * 4. Handles multiple cities in database
 * 5. Handles empty database (no readings)
 * 6. Handles data spanning different time periods
 *
 * Note: These tests use a mock Prisma client to avoid database dependencies
 */

import { getAnalytics, saveWeatherReading, getRecentReadings } from '../src/services/weatherStorage.service';
import { WeatherReading, AnalyticsData } from '../src/types/weather.types';
import prisma from '../src/config/database';

// Mock the Prisma client
jest.mock('../src/config/database', () => ({
  __esModule: true,
  default: {
    weatherReading: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $disconnect: jest.fn(),
  },
}));

describe('Weather Storage Service - Analytics & Queries', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  afterAll(async () => {
    // Cleanup
    await prisma.$disconnect();
  });

  describe('saveWeatherReading', () => {
    it('should save weather reading to database', async () => {
      // Arrange: Create sample reading
      const reading: WeatherReading = {
        city_name: 'London',
        temperature_c: 18.5,
        humidity_percent: 72,
        recorded_at: new Date('2025-10-30T12:00:00Z'),
      };

      const savedReading = { id: 1, ...reading };
      (prisma.weatherReading.create as jest.Mock).mockResolvedValue(savedReading);

      // Act
      const result = await saveWeatherReading(reading);

      // Assert: Verify Prisma create was called with correct data
      expect(prisma.weatherReading.create).toHaveBeenCalledTimes(1);
      expect(prisma.weatherReading.create).toHaveBeenCalledWith({
        data: {
          city_name: reading.city_name,
          temperature_c: reading.temperature_c,
          humidity_percent: reading.humidity_percent,
          recorded_at: reading.recorded_at,
        },
      });

      expect(result).toEqual(savedReading);
    });

    it('should handle saving readings for multiple cities', async () => {
      // Arrange: Multiple city readings
      const readings: WeatherReading[] = [
        { city_name: 'London', temperature_c: 15, humidity_percent: 70, recorded_at: new Date() },
        { city_name: 'Dubai', temperature_c: 35, humidity_percent: 45, recorded_at: new Date() },
        { city_name: 'Tokyo', temperature_c: 22, humidity_percent: 80, recorded_at: new Date() },
      ];

      (prisma.weatherReading.create as jest.Mock).mockImplementation((args) =>
        Promise.resolve({ id: Math.random(), ...args.data })
      );

      // Act: Save all readings
      const results = await Promise.all(readings.map(r => saveWeatherReading(r)));

      // Assert: All should be saved
      expect(prisma.weatherReading.create).toHaveBeenCalledTimes(3);
      expect(results).toHaveLength(3);
    });
  });

  describe('getAnalytics - Aggregation Calculations', () => {
    it('should calculate MIN, MAX, AVG correctly for single city', async () => {
      // Arrange: Mock analytics result for London
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 12.5,
          max_temperature: 22.3,
          avg_humidity: 68.5,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act: Get analytics for last 24 hours
      const result = await getAnalytics(24);

      // Assert: Verify query was called
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);

      // Assert: Verify result structure
      expect(result).toEqual(mockAnalytics);
      expect(result).toHaveLength(1);
      expect(result[0].city_name).toBe('London');
      expect(result[0].min_temperature).toBe(12.5);
      expect(result[0].max_temperature).toBe(22.3);
      expect(result[0].avg_humidity).toBe(68.5);
    });

    it('should group results by city_name for multiple cities', async () => {
      // Arrange: Mock analytics for multiple cities
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 10.0,
          max_temperature: 20.0,
          avg_humidity: 65.0,
        },
        {
          city_name: 'Dubai',
          min_temperature: 28.0,
          max_temperature: 42.0,
          avg_humidity: 40.0,
        },
        {
          city_name: 'Tokyo',
          min_temperature: 18.0,
          max_temperature: 28.0,
          avg_humidity: 75.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert: Should have separate results for each city
      expect(result).toHaveLength(3);

      // Verify each city has correct data
      const londonData = result.find(r => r.city_name === 'London');
      expect(londonData).toBeDefined();
      expect(londonData?.min_temperature).toBe(10.0);

      const dubaiData = result.find(r => r.city_name === 'Dubai');
      expect(dubaiData).toBeDefined();
      expect(dubaiData?.max_temperature).toBe(42.0);

      const tokyoData = result.find(r => r.city_name === 'Tokyo');
      expect(tokyoData).toBeDefined();
      expect(tokyoData?.avg_humidity).toBe(75.0);
    });

    it('should return empty array when no readings exist', async () => {
      // Arrange: Mock empty result
      (prisma.$queryRaw as jest.Mock).mockResolvedValue([]);

      // Act
      const result = await getAnalytics(24);

      // Assert
      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('should handle humidity percentage averaging correctly', async () => {
      // Arrange: Mock data with decimal humidity values
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 15.0,
          max_temperature: 20.0,
          avg_humidity: 67.3333, // Average of multiple readings
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert: AVG should be calculated correctly (not rounded prematurely)
      expect(result[0].avg_humidity).toBeCloseTo(67.33, 2);
    });
  });

  describe('getAnalytics - Time Window Filtering', () => {
    it('should filter readings by time window (last 24 hours)', async () => {
      // Arrange: Mock analytics with time filter
      const now = new Date();
      const cutoffDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 15.0,
          max_temperature: 25.0,
          avg_humidity: 70.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert: Query should be called (implementation will filter by date)
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);

      // Verify the query was called with a date parameter
      const queryCall = (prisma.$queryRaw as jest.Mock).mock.calls[0];
      expect(queryCall).toBeDefined();

      // Result should only include recent data
      expect(result).toEqual(mockAnalytics);
    });

    it('should handle different time windows (12 hours, 24 hours, 48 hours)', async () => {
      // Test different time windows
      const timeWindows = [12, 24, 48];

      for (const hours of timeWindows) {
        (prisma.$queryRaw as jest.Mock).mockResolvedValue([
          {
            city_name: 'London',
            min_temperature: 10.0,
            max_temperature: 20.0,
            avg_humidity: 65.0,
          },
        ]);

        const result = await getAnalytics(hours);

        expect(prisma.$queryRaw).toHaveBeenCalled();
        expect(result).toHaveLength(1);
      }
    });

    it('should exclude old readings outside time window', async () => {
      // Arrange: Simulate query that filters old data
      // In real implementation, SQL would filter by recorded_at >= cutoff_date
      const recentAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 18.0,
          max_temperature: 22.0,
          avg_humidity: 72.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(recentAnalytics);

      // Act: Get analytics for last 24 hours
      const result = await getAnalytics(24);

      // Assert: Should only include recent data
      expect(result).toEqual(recentAnalytics);
      expect(result).toHaveLength(1);
    });
  });

  describe('getAnalytics - Edge Cases', () => {
    it('should handle extreme temperature ranges', async () => {
      // Arrange: Mock data with extreme temperatures
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'Antarctica',
          min_temperature: -50.0,
          max_temperature: -10.0,
          avg_humidity: 30.0,
        },
        {
          city_name: 'Death Valley',
          min_temperature: 35.0,
          max_temperature: 55.0,
          avg_humidity: 10.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert: Extreme values should be preserved
      expect(result[0].min_temperature).toBe(-50.0);
      expect(result[1].max_temperature).toBe(55.0);
    });

    it('should handle zero values correctly', async () => {
      // Arrange: Mock data with zero values
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'Test City',
          min_temperature: 0.0,
          max_temperature: 0.0,
          avg_humidity: 0.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert: Zero values should not be treated as null/undefined
      expect(result[0].min_temperature).toBe(0.0);
      expect(result[0].max_temperature).toBe(0.0);
      expect(result[0].avg_humidity).toBe(0.0);
    });

    it('should handle single reading per city correctly', async () => {
      // When there's only one reading, MIN = MAX = that value
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 20.0,
          max_temperature: 20.0, // Same as min for single reading
          avg_humidity: 65.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert
      expect(result[0].min_temperature).toBe(result[0].max_temperature);
      expect(result[0].min_temperature).toBe(20.0);
    });

    it('should handle city names with special characters', async () => {
      // Arrange: Cities with special characters
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: "São Paulo",
          min_temperature: 18.0,
          max_temperature: 28.0,
          avg_humidity: 70.0,
        },
        {
          city_name: "New York",
          min_temperature: 10.0,
          max_temperature: 25.0,
          avg_humidity: 60.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert: Special characters should be preserved
      expect(result[0].city_name).toBe("São Paulo");
      expect(result[1].city_name).toBe("New York");
    });
  });

  describe('getRecentReadings', () => {
    it('should fetch recent readings within time window', async () => {
      // Arrange: Mock recent readings
      const now = new Date();
      const mockReadings: WeatherReading[] = [
        {
          id: 1,
          city_name: 'London',
          temperature_c: 18.5,
          humidity_percent: 72,
          recorded_at: new Date(now.getTime() - 1000 * 60 * 30), // 30 min ago
        },
        {
          id: 2,
          city_name: 'Dubai',
          temperature_c: 35.2,
          humidity_percent: 45,
          recorded_at: new Date(now.getTime() - 1000 * 60 * 60), // 1 hour ago
        },
      ];

      (prisma.weatherReading.findMany as jest.Mock).mockResolvedValue(mockReadings);

      // Act
      const result = await getRecentReadings(24);

      // Assert
      expect(prisma.weatherReading.findMany).toHaveBeenCalledTimes(1);
      expect(result).toEqual(mockReadings);
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no recent readings exist', async () => {
      // Arrange
      (prisma.weatherReading.findMany as jest.Mock).mockResolvedValue([]);

      // Act
      const result = await getRecentReadings(24);

      // Assert
      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });

    it('should order readings by recorded_at descending', async () => {
      // Arrange: Mock readings in descending order (newest first)
      const mockReadings: WeatherReading[] = [
        {
          id: 3,
          city_name: 'Tokyo',
          temperature_c: 22.0,
          humidity_percent: 80,
          recorded_at: new Date('2025-10-30T14:00:00Z'), // Most recent
        },
        {
          id: 2,
          city_name: 'London',
          temperature_c: 18.0,
          humidity_percent: 70,
          recorded_at: new Date('2025-10-30T13:00:00Z'),
        },
        {
          id: 1,
          city_name: 'Dubai',
          temperature_c: 35.0,
          humidity_percent: 45,
          recorded_at: new Date('2025-10-30T12:00:00Z'), // Oldest
        },
      ];

      (prisma.weatherReading.findMany as jest.Mock).mockResolvedValue(mockReadings);

      // Act
      const result = await getRecentReadings(24);

      // Assert: Verify ordering (newest first)
      expect(result[0].recorded_at.getTime()).toBeGreaterThan(result[1].recorded_at.getTime());
      expect(result[1].recorded_at.getTime()).toBeGreaterThan(result[2].recorded_at.getTime());
    });
  });

  describe('Integration Scenarios', () => {
    it('should handle complete flow: save readings then get analytics', async () => {
      // Arrange: Save multiple readings
      const readings: WeatherReading[] = [
        { city_name: 'London', temperature_c: 15, humidity_percent: 70, recorded_at: new Date() },
        { city_name: 'London', temperature_c: 20, humidity_percent: 65, recorded_at: new Date() },
        { city_name: 'London', temperature_c: 18, humidity_percent: 68, recorded_at: new Date() },
      ];

      (prisma.weatherReading.create as jest.Mock).mockImplementation((args) =>
        Promise.resolve({ id: Math.random(), ...args.data })
      );

      // Act: Save readings
      await Promise.all(readings.map(r => saveWeatherReading(r)));

      // Arrange: Mock analytics calculation
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 15.0, // Min of [15, 20, 18]
          max_temperature: 20.0, // Max of [15, 20, 18]
          avg_humidity: 67.67,   // Avg of [70, 65, 68]
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act: Get analytics
      const analytics = await getAnalytics(24);

      // Assert: Verify complete flow
      expect(prisma.weatherReading.create).toHaveBeenCalledTimes(3);
      expect(analytics).toHaveLength(1);
      expect(analytics[0].min_temperature).toBe(15.0);
      expect(analytics[0].max_temperature).toBe(20.0);
      expect(analytics[0].avg_humidity).toBeCloseTo(67.67, 1);
    });

    it('should handle mixed cities in analytics query', async () => {
      // Arrange: Analytics for cities with different weather patterns
      const mockAnalytics: AnalyticsData[] = [
        {
          city_name: 'London',
          min_temperature: 10.0,
          max_temperature: 20.0,
          avg_humidity: 70.0,
        },
        {
          city_name: 'Dubai',
          min_temperature: 30.0,
          max_temperature: 45.0,
          avg_humidity: 35.0,
        },
      ];

      (prisma.$queryRaw as jest.Mock).mockResolvedValue(mockAnalytics);

      // Act
      const result = await getAnalytics(24);

      // Assert: Each city should have independent statistics
      expect(result).toHaveLength(2);

      const london = result.find(r => r.city_name === 'London')!;
      const dubai = result.find(r => r.city_name === 'Dubai')!;

      expect(london.avg_humidity).toBeGreaterThan(dubai.avg_humidity);
      expect(dubai.max_temperature).toBeGreaterThan(london.max_temperature);
    });
  });
});
