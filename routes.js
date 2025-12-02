const express = require('express');
const axios = require('axios');
const router = express.Router();

// In-memory stores for MVP
const rainfallHistory = new Map(); // key: `${lat},${lon}` -> array of recent mm values
const alerts = [];

// Weather endpoint: returns general weather info and flood alerts
router.get('/weather', async (req, res) => {
  const { lat, lon } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: 'Missing lat or lon query parameters' });
  }
  try {
    const response = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
      params: {
        lat,
        lon,
        appid: process.env.OWM_API_KEY,
        units: 'metric'
      }
    });
    res.json(response.data);
  } catch (error) {
    const status = error.response?.status || 500;
    const data = error.response?.data || null;
    console.error('Weather API error:', { status, data, message: error.message });
    res.status(500).json({
      error: 'Failed to fetch weather data',
      details: error.message,
      providerStatus: status,
      providerResponse: data,
    });
  }
});

// Helper: categorize risk
function categorize(score) {
  if (score < 25) return 'Low';
  if (score < 50) return 'Medium';
  if (score < 75) return 'High';
  return 'Severe';
}

function tipsFor(category) {
  switch (category) {
    case 'Low':
      return ['Stay informed', 'Keep emergency contacts handy'];
    case 'Medium':
      return ['Avoid clogged drains', 'Move valuables off floor'];
    case 'High':
      return ['Prepare go-bag', 'Plan evacuation route', 'Charge phones'];
    case 'Severe':
      return ['Evacuate to higher ground', 'Turn off electricity', 'Help neighbors'];
    default:
      return [];
  }
}

// Risk endpoint
router.get('/risk', async (req, res) => {
  const { lat, lon } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: 'Missing lat or lon query parameters' });
  }
  try {
    const weatherRes = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
      params: { lat, lon, appid: process.env.OWM_API_KEY, units: 'metric' }
    });
    const w = weatherRes.data;

    // Approx rain mm from OWM: rain['1h'] or rain['3h']/3
    let rainMm = 0;
    if (w.rain && typeof w.rain['1h'] === 'number') rainMm = w.rain['1h'];
    else if (w.rain && typeof w.rain['3h'] === 'number') rainMm = w.rain['3h'] / 3;

    const humidity = w.main?.humidity || 0;
    const wind = w.wind?.speed || 0;

    // Update rainfall history
    const key = `${lat},${lon}`;
    const arr = rainfallHistory.get(key) || [];
    arr.push(rainMm);
    while (arr.length > 6) arr.shift(); // last 6 readings
    rainfallHistory.set(key, arr);
    const recentAvg = arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

    // Heuristic risk score
    let score = 0;
    score += Math.min(rainMm * 2, 60);
    if (humidity > 85) score += 10;
    if (wind > 10) score += 10;
    if (recentAvg > 10) score += 10;
    score = Math.max(0, Math.min(100, Math.round(score)));
    const category = categorize(score);

    const payload = {
      coords: { lat: Number(lat), lon: Number(lon) },
      riskScore: score,
      category,
      factors: { rain_mm: rainMm, humidity, wind, recentAccumulation: Number(recentAvg.toFixed(1)) },
      tips: tipsFor(category),
      timestamp: new Date().toISOString(),
      weather: { name: w.name, country: w.sys?.country, description: w.weather?.[0]?.description }
    };

    // Auto alert for High/Severe
    if (category === 'High' || category === 'Severe') {
      alerts.push({
        id: `${Date.now()}`,
        category,
        riskScore: score,
        message: `Flood risk ${category} at (${lat}, ${lon})`,
        at: new Date().toISOString()
      });
      // Keep last 50 alerts
      if (alerts.length > 50) alerts.shift();
    }

    res.json(payload);
  } catch (error) {
    const status = error.response?.status || 500;
    const data = error.response?.data || null;
    console.error('Risk API error:', { status, data, message: error.message });
    res.status(500).json({ error: 'Failed to compute risk', details: error.message });
  }
});

// Alerts endpoints
router.get('/alerts', (req, res) => {
  res.json({ alerts });
});

router.post('/alerts', (req, res) => {
  const { message, category = 'Info', riskScore = null } = req.body || {};
  const item = { id: `${Date.now()}`, category, riskScore, message: message || 'Flood alert', at: new Date().toISOString() };
  alerts.push(item);
  if (alerts.length > 50) alerts.shift();
  res.json(item);
});

// Forecast endpoint (simplified 5-day)
router.get('/forecast', async (req, res) => {
  const { lat, lon } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: 'Missing lat or lon query parameters' });
  }
  try {
    const forecastRes = await axios.get('https://api.openweathermap.org/data/2.5/forecast', {
      params: { lat, lon, appid: process.env.OWM_API_KEY, units: 'metric' }
    });
    const series = (forecastRes.data.list || []).map(entry => ({
      ts: entry.dt * 1000,
      temp: entry.main?.temp,
      rain_mm: entry.rain?.['3h'] || 0,
      description: entry.weather?.[0]?.description || ''
    }));
    res.json({ city: forecastRes.data.city?.name, series });
  } catch (error) {
    const status = error.response?.status || 500;
    const data = error.response?.data || null;
    console.error('Forecast API error:', { status, data, message: error.message });
    res.status(500).json({ error: 'Failed to fetch forecast', details: error.message });
  }
});
// FloodMap endpoint (example)
router.get('/floodmap', async (req, res) => {
  // Replace with actual Google FloodMap API usage
  try {
    // Example: Just echo the API key for now
    res.json({ key: process.env.GOOGLE_FLOODMAP_API_KEY });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch flood map data' });
  }
});

module.exports = router;
