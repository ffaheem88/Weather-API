Real-Time Weather Monitor & Forecasting Service
Time Allotment: 1–2 Days (Focus on quality, architecture, and testing)
Goal: Build a secure, scalable system that ingests and processes live weather data from an external API, provides a secure user interface for monitoring specific locations, and offers aggregated historical analytics.
Technical Stack Requirements
Frontend: React.js (TypeScript required).
Backend: Node.js/Express.js (TypeScript required).
Database: MySQL or MariaDB (Mandatory).
Communication: WebSockets (e.g., Socket.io) for real-time updates.
External API: A free, public Weather API (see suggested sources below).
🌐 Suggested Weather API Sources
The candidate must sign up for a free plan and obtain an API key. This key must be stored securely in an environment variable (.env file).
API
Access/Plan
Link
OpenWeatherMap
Free tier requires sign-up and an API key.
https://openweathermap.org/api (See Current Weather Data)
WeatherAPI.com
Free plan requires sign-up and an API key.
https://www.weatherapi.com/signup.aspx
Open-Meteo
Free and No API Key required for non-commercial use. Highly recommended for simplicity.
https://open-meteo.com/ (See API Documentation)







Phase 1: Core System & Backend Architecture (60% of Score)
1. Data Model & Database Setup
Create two tables using a database migration tool (e.g., Knex, Sequelize migrations):
weather_readings: Stores historical weather data. Fields: id, city_name (VARCHAR), temperature_c (FLOAT), humidity_percent (INT), recorded_at (DATETIME).
users: Stores user login credentials. Fields: id, username, password_hash, email.
2. Secure Authentication
Implement a user registration and login endpoint.
Use bcrypt for password hashing.
Secure the API using JWT (JSON Web Tokens).
3. Real-Time Data Ingestion Service
Create a dedicated Node.js service (separate from the REST API) that runs a periodic job (e.g., every 10 minutes).
Fetch the latest current weather data for at least three major, fixed cities (e.g., London, Dubai, Tokyo) using the chosen external API.
Persist the new reading (city, temperature, humidity) into the weather_readings table.
Emit the new weather reading to all connected clients via WebSockets.
Senior Requirement: API Key Handling & Stability: The API key must be stored in a .env file and accessed via environment variables. Implement a robust error handling and retry mechanism for API call failures.
4. RESTful Analytics Endpoint
Create a protected API endpoint (GET /api/weather/analytics) that returns an aggregated historical summary.
Aggregation: For each tracked city, calculate and return the Minimum Temperature, Maximum Temperature, and Average Humidity over the last 24 hours.
Senior Requirement: Database Performance: Optimize the underlying SQL query for this analytics endpoint using appropriate indexing on the weather_readings table (on city_name and recorded_at).


Phase 2: Frontend Implementation (25% of Score)
1. UI & Authentication Flow
Create secure Login and Dashboard pages.
2. Data Visualization
On the Dashboard, display:
Historical Analytics View: Fetch and display the aggregated data from the RESTful endpoint in a clear, formatted table/list.
Live Weather Feed: Connect to the WebSocket service and display the stream of new weather readings in real-time.
Senior Requirement: Advanced React State: Use a complex state pattern (Redux or equivalent) to manage the global state of the authenticated user and the incoming live data stream.

Phase 3: Quality and Architecture (15% of Score & Tie-Breakers)
1. Architectural Documentation (Required):
Provide a brief (1-page) Architecture/Design Document (ARCHITECTURE.md) covering:
The Data Flow (External API → Ingestion Service → DB → WebSocket → Client).
Justification for the chosen API integration and error handling strategy.
Explanation of the database indexing/optimization strategy.
Justification for using TypeScript throughout the stack.
2. Testing (Required):
Implement Unit Tests for at least three critical functions:
Backend: The external API fetching/error handling/retry logic.
Backend: The data aggregation/analytics SQL query function.
Frontend: A Redux action creator/slice or a complex custom hook.