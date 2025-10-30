/**
 * Unit Tests for Auth Redux Slice
 *
 * This test suite covers:
 * 1. Initial state is correct
 * 2. login async thunk - success case (updates user, token, isAuthenticated)
 * 3. login async thunk - failure case (sets error, keeps isAuthenticated false)
 * 4. logout action clears user and token
 * 5. register async thunk - success case
 * 6. Loading states updated correctly during async operations
 * 7. Token stored in localStorage
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, { login, logout, register, clearError } from '../store/slices/authSlice';
import * as authService from '../services/auth.service';

// Mock auth service
vi.mock('../services/auth.service');

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

describe('Auth Redux Slice', () => {
  let store: ReturnType<typeof configureStore>;

  beforeEach(() => {
    // Clear localStorage before each test
    localStorageMock.clear();

    // Create a fresh store for each test
    store = configureStore({
      reducer: {
        auth: authReducer,
      },
    });

    // Clear all mocks
    vi.clearAllMocks();
  });

  describe('Initial State', () => {
    it('should have correct initial state when no token in localStorage', () => {
      const state = store.getState().auth;

      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
      expect(state.loading).toBe(false);
      expect(state.error).toBeNull();
    });

    it('should initialize with token from localStorage if available', () => {
      // Set token and user in localStorage
      localStorageMock.setItem('token', 'test-token-from-storage');
      localStorageMock.setItem('user', JSON.stringify({
        id: 1,
        username: 'testuser',
        email: 'test@example.com'
      }));

      // Create new store (simulating app initialization)
      const newStore = configureStore({
        reducer: {
          auth: authReducer,
        },
      });

      const state = newStore.getState().auth;

      // Token and user should be loaded from localStorage
      expect(state.token).toBe('test-token-from-storage');
      expect(state.user).toEqual({
        id: 1,
        username: 'testuser',
        email: 'test@example.com'
      });
      expect(state.isAuthenticated).toBe(true);
    });
  });

  describe('Login Async Thunk', () => {
    it('should handle login success and update state correctly', async () => {
      // Arrange: Mock successful API response
      const mockUser = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
      };

      const mockToken = 'mock-jwt-token-12345';

      const mockResponse = {
        token: mockToken,
        user: mockUser,
      };

      vi.mocked(authService.login).mockResolvedValueOnce(mockResponse);

      // Act: Dispatch login action
      const credentials = {
        username: 'testuser',
        password: 'password123',
      };

      await store.dispatch(login(credentials));

      // Assert: Check state updates
      const state = store.getState().auth;

      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(state.token).toBe(mockToken);
      expect(state.loading).toBe(false);
      expect(state.error).toBeNull();

      // Assert: Check localStorage was updated
      expect(localStorageMock.getItem('token')).toBe(mockToken);
      expect(localStorageMock.getItem('user')).toBe(JSON.stringify(mockUser));

      // Assert: Check auth service was called correctly
      expect(authService.login).toHaveBeenCalledTimes(1);
      expect(authService.login).toHaveBeenCalledWith(credentials);
    });

    it('should handle login failure and set error state', async () => {
      // Arrange: Mock API error
      const errorMessage = 'Invalid credentials';
      vi.mocked(authService.login).mockRejectedValueOnce({
        response: {
          data: {
            message: errorMessage,
          },
        },
      });

      // Act: Dispatch login with wrong credentials
      const credentials = {
        username: 'wronguser',
        password: 'wrongpassword',
      };

      await store.dispatch(login(credentials));

      // Assert: Check error state
      const state = store.getState().auth;

      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
      expect(state.loading).toBe(false);
      expect(state.error).toBe(errorMessage);

      // Assert: Token should not be in localStorage
      expect(localStorageMock.getItem('token')).toBeNull();
    });

    it('should set loading to true during login request', async () => {
      // Arrange: Mock delayed response
      let resolveLogin: (value: any) => void;
      const loginPromise = new Promise((resolve) => {
        resolveLogin = resolve;
      });

      vi.mocked(authService.login).mockReturnValueOnce(loginPromise as any);

      // Act: Start login (don't await yet)
      const loginAction = store.dispatch(
        login({
          username: 'testuser',
          password: 'password123',
        })
      );

      // Assert: Loading should be true immediately
      let state = store.getState().auth;
      expect(state.loading).toBe(true);

      // Complete the request
      resolveLogin!({
        token: 'test-token',
        user: { id: 1, username: 'testuser', email: 'test@example.com' },
      });

      await loginAction;

      // Assert: Loading should be false after completion
      state = store.getState().auth;
      expect(state.loading).toBe(false);
    });

    it('should handle network errors during login', async () => {
      // Arrange: Mock network error
      vi.mocked(authService.login).mockRejectedValueOnce(new Error('Network Error'));

      // Act
      await store.dispatch(
        login({
          username: 'testuser',
          password: 'password123',
        })
      );

      // Assert
      const state = store.getState().auth;

      expect(state.isAuthenticated).toBe(false);
      expect(state.error).toBeTruthy();
      expect(state.loading).toBe(false);
    });

    it('should clear previous errors on new login attempt', async () => {
      // First login fails
      vi.mocked(authService.login).mockRejectedValueOnce({
        response: { data: { message: 'First error' } },
      });

      await store.dispatch(login({ username: 'user', password: 'pass' }));

      let state = store.getState().auth;
      expect(state.error).toBe('First error');

      // Second login succeeds
      vi.mocked(authService.login).mockResolvedValueOnce({
        token: 'new-token',
        user: { id: 1, username: 'user', email: 'user@example.com' },
      });

      await store.dispatch(login({ username: 'user', password: 'pass' }));

      state = store.getState().auth;
      expect(state.error).toBeNull();
      expect(state.isAuthenticated).toBe(true);
    });
  });

  describe('Register Async Thunk', () => {
    it('should handle registration success', async () => {
      // Arrange: Mock successful registration
      const mockUser = {
        id: 2,
        username: 'newuser',
        email: 'newuser@example.com',
      };

      const mockToken = 'new-user-token-67890';

      vi.mocked(authService.register).mockResolvedValueOnce({
        token: mockToken,
        user: mockUser,
      });

      // Act: Dispatch register action
      const registerData = {
        username: 'newuser',
        email: 'newuser@example.com',
        password: 'securePassword123',
      };

      await store.dispatch(register(registerData));

      // Assert: Check state after registration
      // Note: Based on the actual slice, registration doesn't auto-login
      const state = store.getState().auth;

      expect(state.loading).toBe(false);
      expect(state.error).toBeNull();

      // Assert: API called correctly
      expect(authService.register).toHaveBeenCalledWith(registerData);
    });

    it('should handle registration failure (username already exists)', async () => {
      // Arrange: Mock registration error
      const errorMessage = 'Username already exists';
      vi.mocked(authService.register).mockRejectedValueOnce({
        response: {
          data: {
            message: errorMessage,
          },
        },
      });

      // Act
      await store.dispatch(
        register({
          username: 'existinguser',
          email: 'existing@example.com',
          password: 'password123',
        })
      );

      // Assert
      const state = store.getState().auth;

      expect(state.loading).toBe(false);
      expect(state.error).toBe(errorMessage);
    });

    it('should set loading state during registration', async () => {
      // Arrange
      let resolveRegister: (value: any) => void;
      const registerPromise = new Promise((resolve) => {
        resolveRegister = resolve;
      });

      vi.mocked(authService.register).mockReturnValueOnce(registerPromise as any);

      // Act: Start registration
      const registerAction = store.dispatch(
        register({
          username: 'newuser',
          email: 'new@example.com',
          password: 'password123',
        })
      );

      // Assert: Loading is true during request
      expect(store.getState().auth.loading).toBe(true);

      // Complete request
      resolveRegister!({
        token: 'token',
        user: { id: 1, username: 'newuser', email: 'new@example.com' },
      });

      await registerAction;

      // Assert: Loading is false after completion
      expect(store.getState().auth.loading).toBe(false);
    });
  });

  describe('Logout Action', () => {
    it('should clear user and token on logout', async () => {
      // Arrange: Set up authenticated state
      const mockUser = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
      };

      vi.mocked(authService.login).mockResolvedValueOnce({
        token: 'test-token',
        user: mockUser,
      });

      // Login first
      await store.dispatch(
        login({
          username: 'testuser',
          password: 'password123',
        })
      );

      // Verify user is logged in
      let state = store.getState().auth;
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(localStorageMock.getItem('token')).toBe('test-token');

      // Act: Logout
      store.dispatch(logout());

      // Assert: State cleared
      state = store.getState().auth;

      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
      expect(state.error).toBeNull();

      // Assert: Token removed from localStorage
      expect(localStorageMock.getItem('token')).toBeNull();
      expect(localStorageMock.getItem('user')).toBeNull();
    });

    it('should handle logout when not authenticated', () => {
      // Act: Logout without being logged in
      store.dispatch(logout());

      // Assert: State remains in initial state
      const state = store.getState().auth;

      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
    });
  });

  describe('Loading States', () => {
    it('should manage loading states correctly throughout login lifecycle', async () => {
      // Initial state
      expect(store.getState().auth.loading).toBe(false);

      // Create controllable promise
      let resolveLogin: (value: any) => void;
      const loginPromise = new Promise((resolve) => {
        resolveLogin = resolve;
      });

      vi.mocked(authService.login).mockReturnValueOnce(loginPromise as any);

      // Start login
      const loginAction = store.dispatch(
        login({ username: 'user', password: 'pass' })
      );

      // Check loading is true during pending
      expect(store.getState().auth.loading).toBe(true);

      // Resolve the promise
      resolveLogin!({
        token: 'token',
        user: { id: 1, username: 'user', email: 'user@example.com' },
      });

      await loginAction;

      // Check loading is false after fulfilled
      expect(store.getState().auth.loading).toBe(false);
    });

    it('should set loading to false on error', async () => {
      // Mock error
      vi.mocked(authService.login).mockRejectedValueOnce(new Error('Failed'));

      await store.dispatch(login({ username: 'user', password: 'pass' }));

      expect(store.getState().auth.loading).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should clear error with clearError action', async () => {
      // Set up error state
      vi.mocked(authService.login).mockRejectedValueOnce({
        response: { data: { message: 'Test error' } },
      });

      await store.dispatch(login({ username: 'user', password: 'pass' }));

      expect(store.getState().auth.error).toBe('Test error');

      // Clear error
      store.dispatch(clearError());

      expect(store.getState().auth.error).toBeNull();
    });

    it('should handle missing error message from API', async () => {
      // Mock error without message
      vi.mocked(authService.login).mockRejectedValueOnce({
        response: { data: {} },
      });

      await store.dispatch(login({ username: 'user', password: 'pass' }));

      const state = store.getState().auth;

      expect(state.error).toBeTruthy();
      expect(state.isAuthenticated).toBe(false);
    });
  });

  describe('LocalStorage Integration', () => {
    it('should persist token to localStorage on successful login', async () => {
      const mockToken = 'persistent-token-123';

      vi.mocked(authService.login).mockResolvedValueOnce({
        token: mockToken,
        user: { id: 1, username: 'user', email: 'user@example.com' },
      });

      await store.dispatch(login({ username: 'user', password: 'pass' }));

      expect(localStorageMock.getItem('token')).toBe(mockToken);
    });

    it('should remove token from localStorage on logout', async () => {
      // Login first
      vi.mocked(authService.login).mockResolvedValueOnce({
        token: 'token-to-remove',
        user: { id: 1, username: 'user', email: 'user@example.com' },
      });

      await store.dispatch(login({ username: 'user', password: 'pass' }));

      expect(localStorageMock.getItem('token')).toBe('token-to-remove');

      // Logout
      store.dispatch(logout());

      expect(localStorageMock.getItem('token')).toBeNull();
    });
  });

  describe('Multiple Operations', () => {
    it('should handle sequential login/logout cycles', async () => {
      // First login
      vi.mocked(authService.login).mockResolvedValueOnce({
        token: 'token1',
        user: { id: 1, username: 'user1', email: 'user1@example.com' },
      });

      await store.dispatch(login({ username: 'user1', password: 'pass1' }));

      expect(store.getState().auth.isAuthenticated).toBe(true);
      expect(store.getState().auth.user?.username).toBe('user1');

      // Logout
      store.dispatch(logout());
      expect(store.getState().auth.isAuthenticated).toBe(false);

      // Second login
      vi.mocked(authService.login).mockResolvedValueOnce({
        token: 'token2',
        user: { id: 2, username: 'user2', email: 'user2@example.com' },
      });

      await store.dispatch(login({ username: 'user2', password: 'pass2' }));

      expect(store.getState().auth.isAuthenticated).toBe(true);
      expect(store.getState().auth.user?.username).toBe('user2');
      expect(localStorageMock.getItem('token')).toBe('token2');
    });
  });
});
