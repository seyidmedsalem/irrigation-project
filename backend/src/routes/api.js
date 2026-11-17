const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const deviceRoutes = require('./deviceRoutes');
const alertRoutes = require('./alertRoutes');

// Route d'accueil racine de l'API /api
router.get('/', (req, res) => {
  res.json({
    status: 'ONLINE',
    message: 'API REST Arrosage Intelligent opérationnelle',
    version: '1.0.0',
    endpoints: {
      health: 'GET /api/health',
      weather: 'GET /api/weather',
      auth: {
        login: 'POST /api/auth/login',
        register: 'POST /api/auth/register',
        profile: 'GET /api/auth/me'
      },
      devices: {
        list: 'GET /api/devices',
        create: 'POST /api/devices',
        telemetry: 'GET /api/devices/:id/measurements',
        pump_control: 'POST /api/devices/:id/pump',
        config: 'PUT /api/devices/:id/config',
        schedules: 'GET/POST /api/devices/:id/schedules'
      },
      alerts: 'GET /api/alerts'
    }
  });
});

router.use('/auth', authRoutes);
router.use('/devices', deviceRoutes);
router.use('/alerts', alertRoutes);

// Route météo bonus
router.get('/weather', (req, res) => {
  // Données météo locales ou prévisionnelles
  res.json({
    location: 'Casablanca, MA',
    temp: 22.4,
    humidity: 62,
    condition: 'Ensoleillé',
    rainProbability: 5,
    advice: 'Temps sec et chaud prévu. Arrosage recommandé ce soir.'
  });
});

// Health check
router.get('/health', (req, res) => {
  res.json({
    status: 'UP',
    timestamp: new Date().toISOString(),
    service: 'smart-irrigation-backend'
  });
});

module.exports = router;
