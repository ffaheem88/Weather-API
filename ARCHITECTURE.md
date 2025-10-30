# Architecture & Design Document

## System Overview

The Real-Time Weather Monitor is a full-stack TypeScript application that ingests live weather data from Open-Meteo API every 10 minutes, persists it to MySQL, and delivers real-time updates to React clients via WebSockets.

## Data Flow Architecture

```
┌─────────────────┐
│  Open-Meteo API │ (External HTTP API - 3 cities)
└────────┬────────┘
         │ HTTP GET /forecast (every 10 min)
         ↓
┌─────────────────────────────────────────────────┐
│  weatherApi.service.ts (Ingestion Service)      │
│  - Retry logic (3 attempts, exponential backoff)│
│  - Promise.allSettled for graceful degradation  │
└────────┬────────────────────────────────────────┘
         │ Transformed WeatherReading objects
         ↓
┌─────────────────────────────────────────────────┐
│  weatherStorage.service.ts (Persistence Layer)  │
│  - Prisma ORM operations                        │
│  - Transactional writes                         │
└────────┬────────────────────────────────────────┘
         │ INSERT into weather_readings
         ↓
┌─────────────────────────────────────────────────┐
│  MySQL 8.0 Database                             │
│  - Composite index: [city_name, recorded_at]    │
│  - Connection pooling via Prisma                │
└────────┬────────────────────────────────────────┘
         │ Trigger after successful write
         ↓
┌─────────────────────────────────────────────────┐
│  socket.service.ts (WebSocket Broadcaster)      │
│  - Emits 'weather:update' events                │
│  - JWT-authenticated connections only           │
└────────┬────────────────────────────────────────┘
         │ Real-time push (Socket.io)
         ↓
┌─────────────────────────────────────────────────┐
│  React Client (Frontend)                        │
│  - Redux store updated via socket listener      │
│  - Live dashboard UI re-renders                 │
└─────────────────────────────────────────────────┘
```

## API Integration & Error Handling Strategy

### Why Open-Meteo API?
- **No API Key Required**: Eliminates authentication complexity and rate-limit concerns
- **Free Tier Generosity**: Supports high-frequency polling (10-minute intervals)
- **Type-Safe SDK**: Official `openmeteo` NPM package provides TypeScript types
- **Reliable Uptime**: 99.9% availability with CDN-backed infrastructure

### Error Handling Design Decisions

**1. Exponential Backoff Retry (3 attempts)**
```typescript
delays = [1000ms, 2000ms, 3000ms]
```
- Handles transient network failures without overwhelming the API
- Total retry window: 6 seconds - fast enough to not block ingestion cycle

**2. Graceful Degradation with Promise.allSettled()**
- If Tokyo's API call fails, London and Dubai data still gets saved
- Prevents cascading failures across cities
- Logs partial failures for monitoring

**3. Timeout Protection**
- Each HTTP request has a 5-second timeout
- Prevents hanging connections from blocking the event loop

**4. Centralized Error Middleware**
- All Express routes funnel errors to `error.middleware.ts`
- Standardized error responses with HTTP status codes
- Production mode sanitizes sensitive stack traces

## Database Indexing & Optimization Strategy

### Composite Index: `[city_name, recorded_at]`
```sql
INDEX idx_city_time ON weather_readings (city_name, recorded_at)
```

**Justification:**
- **Analytics Query Pattern**: Users filter by city AND time range (last 24 hours)
- **Index Coverage**: MySQL can satisfy `WHERE city_name = ? AND recorded_at >= ?` using only the index
- **Cardinality**: Low cardinality (3 cities) combined with high cardinality (timestamps) creates optimal selectivity

### Raw SQL for Aggregations
```typescript
prisma.$queryRaw<AnalyticsResult[]>`
  SELECT
    city_name,
    MIN(temperature_c),
    MAX(temperature_c),
    AVG(temperature_c)
  FROM weather_readings
  WHERE recorded_at >= NOW() - INTERVAL 24 HOUR
  GROUP BY city_name
`
```

**Why Not Prisma's Query Builder?**
- Aggregations with time-based windows are more readable in raw SQL
- Direct control over MySQL's `INTERVAL` functions
- Avoids ORM overhead for read-heavy analytics operations

### Connection Pooling
- Prisma Client maintains a connection pool (default: 10 connections)
- Reuses connections across requests
- Prevents "Too many connections" errors under load

## TypeScript Throughout the Stack

### Decision Rationale

**1. Type Safety Across Boundaries**
```typescript
// Shared type between API service and storage layer
interface WeatherReading {
  city_name: string;
  temperature_c: number;
  humidity_percent: number;
  recorded_at: Date;
}
```
- Eliminates entire classes of runtime errors (null/undefined, type mismatches)
- Changes to Prisma schema auto-generate updated TypeScript types
- Frontend API client has compile-time guarantees about response shapes

**2. Developer Experience**
- IntelliSense autocomplete for database models, API responses
- Refactoring is safe: rename a field, compiler catches all usages
- Self-documenting code: function signatures show exact input/output contracts

**3. Maintainability**
- New developers onboard faster with explicit type contracts
- Reduces need for runtime validation (some still needed for user input)
- Test mocking is easier with TypeScript interfaces

**4. Ecosystem Maturity**
- All chosen libraries have first-class TypeScript support:
  - Prisma generates types from schema
  - Express has `@types/express`
  - Redux Toolkit built for TypeScript
  - Socket.io has native TypeScript support

### Trade-offs Accepted
- Compilation step adds ~5 seconds to build time (acceptable)
- Learning curve for junior developers (mitigated by comprehensive types)
- Bundle size slightly larger (minimized with tree-shaking)

## Scalability Considerations

**Current Architecture Supports:**
- Up to 10,000 concurrent WebSocket connections (Node.js single-threaded limit)
- Horizontal scaling via multiple backend instances + Redis pub/sub for socket events
- Database can handle 144 writes/hour (3 cities × 6 readings/hour) indefinitely

**Future Enhancements:**
- Add Redis for caching analytics results (reduce DB load)
- Implement WebSocket sticky sessions with load balancer
- Partition `weather_readings` table by month for long-term data retention
