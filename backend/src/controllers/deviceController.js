const db = require('../config/db');
const { sendDeviceConfig } = require('../config/mqtt');
const { configError } = require('../utils/validation');

const deviceController = {
  getDevices: (req, res) => {
    try {
      const devices = db.queryAll(
        'SELECT * FROM devices WHERE user_id = ? ORDER BY id ASC',
        [req.user.id]
      );
      return res.json({ devices });
    } catch (err) {
      console.error('[DEVICE ERROR] getDevices:', err);
      return res.status(500).json({ error: 'Erreur lors de la récupération des appareils.' });
    }
  },

  getDeviceById: (req, res) => {
    try {
      const device = db.queryOne(
        'SELECT * FROM devices WHERE id = ? AND user_id = ?',
        [req.params.id, req.user.id]
      );
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }
      return res.json({ device });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la récupération de l\'appareil.' });
    }
  },

  createDevice: (req, res) => {
    try {
      const { nom, device_key, emplacement, seuil_humidite, mode } = req.body;

      if (!nom || !device_key) {
        return res.status(400).json({ error: 'Le nom et la clé unique (device_key) sont requis.' });
      }

      const invalid = configError({ seuil: seuil_humidite, mode });
      if (invalid) {
        return res.status(400).json({ error: invalid });
      }

      const existing = db.queryOne('SELECT id FROM devices WHERE device_key = ?', [device_key.trim()]);
      if (existing) {
        return res.status(409).json({ error: 'Cette clé d\'appareil (device_key) est déjà enregistrée.' });
      }

      const resInsert = db.run(
        'INSERT INTO devices (user_id, nom, device_key, emplacement, seuil_humidite, mode, statut) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          req.user.id,
          nom.trim(),
          device_key.trim(),
          emplacement ? emplacement.trim() : 'Jardin',
          seuil_humidite !== undefined ? Number(seuil_humidite) : 35.0,
          mode || 'auto',
          'offline'
        ]
      );

      const newDevice = db.queryOne('SELECT * FROM devices WHERE id = ?', [resInsert.lastInsertRowid]);
      return res.status(201).json({ message: 'Appareil ajouté avec succès', device: newDevice });
    } catch (err) {
      console.error('[DEVICE ERROR] createDevice:', err);
      return res.status(500).json({ error: 'Erreur lors de la création de l\'appareil.' });
    }
  },

  updateDevice: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT * FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const { nom, emplacement, seuil_humidite, mode } = req.body;

      const invalid = configError({ seuil: seuil_humidite, mode });
      if (invalid) {
        return res.status(400).json({ error: invalid });
      }

      const updatedNom = nom !== undefined ? nom.trim() : device.nom;
      const updatedEmplacement = emplacement !== undefined ? emplacement.trim() : device.emplacement;
      const updatedSeuil = seuil_humidite !== undefined ? Number(seuil_humidite) : device.seuil_humidite;
      const updatedMode = mode !== undefined ? mode : device.mode;

      db.run(
        'UPDATE devices SET nom = ?, emplacement = ?, seuil_humidite = ?, mode = ? WHERE id = ?',
        [updatedNom, updatedEmplacement, updatedSeuil, updatedMode, deviceId]
      );

      // Si le seuil ou le mode a changé, envoyer la mise à jour à l'ESP32 via MQTT
      if (seuil_humidite !== undefined || mode !== undefined) {
        sendDeviceConfig(device.device_key, {
          threshold: updatedSeuil,
          mode: updatedMode
        });
      }

      const updatedDevice = db.queryOne('SELECT * FROM devices WHERE id = ?', [deviceId]);
      return res.json({ message: 'Appareil mis à jour', device: updatedDevice });
    } catch (err) {
      console.error('[DEVICE ERROR] updateDevice:', err);
      return res.status(500).json({ error: 'Erreur lors de la mise à jour de l\'appareil.' });
    }
  },

  deleteDevice: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT * FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      db.run('DELETE FROM devices WHERE id = ?', [deviceId]);
      return res.json({ message: 'Appareil supprimé avec succès.' });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la suppression de l\'appareil.' });
    }
  }
};

module.exports = deviceController;
