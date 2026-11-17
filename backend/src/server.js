require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const db = require('./config/db');
const { initSocket } = require('./socket');
const { initMQTT } = require('./config/mqtt');
const { initScheduler } = require('./services/schedulerService');
const { initOfflineDetector } = require('./services/offlineDetector');
const apiRoutes = require('./routes/api');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// 1. Initialisation de la Base de Données SQLite
db.initDatabase();

// 2. Middlewares Express
app.use(cors({
  origin: '*', // Permissif en développement, configurable via variable d'environnement
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3. Initialisation de Socket.io
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
initSocket(io);

// 4. Initialisation du client MQTT
initMQTT();

// 5. Initialisation des services d'arrière-plan
initScheduler();
initOfflineDetector();

// 6. Montage des routes API REST
app.use('/api', apiRoutes);

// Route d'accueil API
app.get('/', (req, res) => {
  res.json({
    message: 'Bienvenue sur l\'API du Système d\'Arrosage Intelligent IoT',
    version: '1.0.0',
    documentation: '/docs',
    endpoints: {
      auth: '/api/auth/login, /api/auth/register',
      devices: '/api/devices',
      telemetry: '/api/devices/:id/measurements',
      pump: '/api/devices/:id/pump',
      alerts: '/api/alerts'
    }
  });
});

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]:', err);
  res.status(500).json({
    error: 'Une erreur interne est survenue sur le serveur.',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Démarrage du serveur
server.listen(PORT, () => {
  console.log(`======================================================`);
  console.log(`  SERVEUR D'ARROSAGE INTELLIGENT PRÊT SUR LE PORT ${PORT}`);
  console.log(`  REST API : http://localhost:${PORT}/api`);
  console.log(`  WebSocket : Connecté via Socket.io`);
  console.log(`======================================================`);
});

module.exports = { app, server };
