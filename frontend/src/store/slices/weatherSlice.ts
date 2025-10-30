import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { WeatherReading, AnalyticsData } from '../../types';
import * as weatherService from '../../services/weather.service';

interface WeatherState {
  analytics: AnalyticsData[];
  liveReadings: WeatherReading[];
  loading: boolean;
  error: string | null;
}

const initialState: WeatherState = {
  analytics: [],
  liveReadings: [],
  loading: false,
  error: null,
};

// Async thunks
export const fetchAnalytics = createAsyncThunk<
  AnalyticsData[],
  void,
  { rejectValue: string }
>(
  'weather/fetchAnalytics',
  async (_, { rejectWithValue }) => {
    try {
      const data = await weatherService.getAnalytics();
      return data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch analytics');
    }
  }
);

const weatherSlice = createSlice({
  name: 'weather',
  initialState,
  reducers: {
    addLiveReading: (state, action: PayloadAction<WeatherReading>) => {
      // Add new reading to the beginning of the array
      state.liveReadings = [action.payload, ...state.liveReadings];
      // Keep only the last 20 readings
      if (state.liveReadings.length > 20) {
        state.liveReadings = state.liveReadings.slice(0, 20);
      }
    },
    clearReadings: (state) => {
      state.liveReadings = [];
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAnalytics.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAnalytics.fulfilled, (state, action: PayloadAction<AnalyticsData[]>) => {
        state.loading = false;
        state.analytics = action.payload;
        state.error = null;
      })
      .addCase(fetchAnalytics.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to fetch analytics';
      });
  },
});

export const { addLiveReading, clearReadings, clearError } = weatherSlice.actions;
export default weatherSlice.reducer;
