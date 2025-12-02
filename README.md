# FloodSense Backend

## Setup Instructions

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Add your API keys to `.env`:
   ```
   OWM_API_KEY=your_openweathermap_key
   GOOGLE_FLOODMAP_API_KEY=your_google_floodmap_key
   PORT=5000
   ```
3. Start the server:
   ```powershell
   node index.js
   ```

## Endpoints
- `/api/weather?lat=LAT&lon=LON` — Get weather and alerts from OpenWeatherMap
- `/api/floodmap` — (Stub) Google FloodMap API

## Next Steps
- Add more endpoints (e.g., `/api/predict`, `/api/alerts`)
- Integrate ML/risk model
- Connect to frontend
