const db = require('../config/db');
const { sendPumpCommand, sendDeviceConfig } = require('../config/mqtt');
const { broadcastPumpState } = require('../socket');
const { MAX_PUMP_SECONDS, configError, pumpSeconds } = require('../utils/validation');

const irrigationController = {
  controlPump: (req, res) => {
    try {
      const deviceId = req.params.id;
      const { cmd, duration } = req.body;

      if (!cmd || !['ON', 'OFF'].includes(cmd.toUpperCase())) {
        return res.status(400).json({ error: 'La commande doit être "ON" ou "OFF".' });
      }

      const device = db.queryOne('SELECT * FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const cleanCmd = cmd.toUpperCase();
      const safeDuration = pumpSeconds(duration, 1);

      // Envoyer la commande MQTT vers l'ESP32
      const sent = sendPumpCommand(device.device_key, cleanCmd, safeDuration);

      if (cleanCmd === 'ON') {
        // Un second « ON » prolonge l'arrosage en cours sur l'ESP32 : on garde alors le même log.
        // Au-delà de la durée maximale, un log encore ouvert est un arrosage jamais confirmé.
        const running = db.queryOne(
          `SELECT id FROM irrigation_logs
           WHERE device_id = ? AND statut = 'EN_COURS' AND debut >= datetime('now', ?) LIMIT 1`,
          [device.id, `-${MAX_PUMP_SECONDS} seconds`]
        );
        if (!running) {
          db.run(
            `INSERT INTO irrigation_logs (device_id, debut, duree, declencheur, statut) VALUES (?, CURRENT_TIMESTAMP, ?, 'manuel', 'EN_COURS')`,
            [device.id, safeDuration]
          );
        }
        broadcastPumpState(device.device_key, 'ON');
      } else {
        // Clôturer l'arrosage en cours
        const currentLog = db.queryOne(
          `SELECT id, debut FROM irrigation_logs WHERE device_id = ? AND statut = 'EN_COURS' ORDER BY id DESC LIMIT 1`,
          [device.id]
        );
        if (currentLog) {
          const startTime = new Date(currentLog.debut.replace(' ', 'T') + 'Z').getTime();
          const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
          db.run(
            `UPDATE irrigation_logs SET fin = CURRENT_TIMESTAMP, duree = ?, statut = 'TERMINE' WHERE id = ?`,
            [durationSec, currentLog.id]
          );
        }
        broadcastPumpState(device.device_key, 'OFF');
      }

      return res.json({
        message: `Commande de pompe ${cleanCmd} transmise avec succès`,
        mqttSent: sent,
        state: cleanCmd,
        duration: safeDuration
      });
    } catch (err) {
      console.error('[IRRIGATION ERROR] controlPump:', err);
      return res.status(500).json({ error: 'Erreur lors de l\'envoi de la commande de pompe.' });
    }
  },

  updateConfig: (req, res) => {
    try {
      const deviceId = req.params.id;
      const { threshold, mode } = req.body;

      const device = db.queryOne('SELECT * FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const invalid = configError({ seuil: threshold, mode });
      if (invalid) {
        return res.status(400).json({ error: invalid });
      }

      const newThreshold = threshold !== undefined ? Number(threshold) : device.seuil_humidite;
      const newMode = mode !== undefined ? mode : device.mode;

      db.run(
        'UPDATE devices SET seuil_humidite = ?, mode = ? WHERE id = ?',
        [newThreshold, newMode, deviceId]
      );

      // Envoyer la consigne à l'ESP32
      sendDeviceConfig(device.device_key, {
        threshold: newThreshold,
        mode: newMode
      });

      return res.json({
        message: 'Configuration mise à jour avec succès',
        threshold: newThreshold,
        mode: newMode
      });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la mise à jour de la configuration.' });
    }
  },

  getIrrigationLogs: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const logs = db.queryAll(
        'SELECT * FROM irrigation_logs WHERE device_id = ? ORDER BY debut DESC LIMIT 50',
        [deviceId]
      );

      return res.json({ logs });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la récupération des logs d\'arrosage.' });
    }
  }
};

module.exports = irrigationController;
