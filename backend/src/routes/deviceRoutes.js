const express = require('express');
const router = express.Router();
const deviceController = require('../controllers/deviceController');
const measurementController = require('../controllers/measurementController');
const irrigationController = require('../controllers/irrigationController');
const scheduleController = require('../controllers/scheduleController');
const { authMiddleware } = require('../middlewares/auth');

// Appliquer l'authentification sur toutes les routes devices
router.use(authMiddleware);

// CRUD Appareils
router.get('/', deviceController.getDevices);
router.post('/', deviceController.createDevice);
router.get('/:id', deviceController.getDeviceById);
router.put('/:id', deviceController.updateDevice);
router.delete('/:id', deviceController.deleteDevice);

// Mesures télémétriques
router.get('/:id/measurements', measurementController.getMeasurements);
router.get('/:id/measurements/latest', measurementController.getLatestMeasurement);
router.get('/:id/measurements/export', measurementController.exportCsv);
router.get('/:id/stats', measurementController.getStats);

// Pilotage pompe & configuration seuil/mode
router.post('/:id/pump', irrigationController.controlPump);
router.put('/:id/config', irrigationController.updateConfig);
router.get('/:id/irrigations', irrigationController.getIrrigationLogs);

// Plannings d'arrosage
router.get('/:id/schedules', scheduleController.getSchedules);
router.post('/:id/schedules', scheduleController.createSchedule);
router.put('/:id/schedules/:scheduleId', scheduleController.updateSchedule);
router.delete('/:id/schedules/:scheduleId', scheduleController.deleteSchedule);

module.exports = router;
