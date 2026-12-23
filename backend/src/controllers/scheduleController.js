const db = require('../config/db');
const { isValidTime } = require('../utils/validation');

const TIME_ERROR = 'L\'heure doit être au format HH:MM, entre 00:00 et 23:59 (ex: "07:00").';

const scheduleController = {
  getSchedules: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const schedules = db.queryAll('SELECT * FROM schedules WHERE device_id = ? ORDER BY heure ASC', [deviceId]);
      return res.json({ schedules });
    } catch (err) {
      console.error('[SCHEDULE ERROR] getSchedules:', err);
      return res.status(500).json({ error: 'Erreur lors de la récupération des plannings.' });
    }
  },

  createSchedule: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const { heure, jours, duree, actif } = req.body;

      if (!isValidTime(heure)) {
        return res.status(400).json({ error: TIME_ERROR });
      }

      const safeDuration = duree ? Math.min(Math.max(Number(duree), 5), 60) : 15;
      const safeJours = jours || '1,2,3,4,5,6,7';
      const safeActif = actif !== undefined ? (actif ? 1 : 0) : 1;

      const result = db.run(
        'INSERT INTO schedules (device_id, heure, jours, duree, actif) VALUES (?, ?, ?, ?, ?)',
        [deviceId, heure, safeJours, safeDuration, safeActif]
      );

      const newSchedule = db.queryOne('SELECT * FROM schedules WHERE id = ?', [result.lastInsertRowid]);
      return res.status(201).json({ message: 'Planning créé avec succès', schedule: newSchedule });
    } catch (err) {
      console.error('[SCHEDULE ERROR] createSchedule:', err);
      return res.status(500).json({ error: 'Erreur lors de la création du planning.' });
    }
  },

  updateSchedule: (req, res) => {
    try {
      const { id: deviceId, scheduleId } = req.params;
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const schedule = db.queryOne('SELECT * FROM schedules WHERE id = ? AND device_id = ?', [scheduleId, deviceId]);
      if (!schedule) {
        return res.status(404).json({ error: 'Planning non trouvé.' });
      }

      const { heure, jours, duree, actif } = req.body;

      if (heure && !isValidTime(heure)) {
        return res.status(400).json({ error: TIME_ERROR });
      }

      const updatedHeure = heure || schedule.heure;
      const updatedJours = jours !== undefined ? jours : schedule.jours;
      const updatedDuree = duree !== undefined ? Math.min(Math.max(Number(duree), 5), 60) : schedule.duree;
      const updatedActif = actif !== undefined ? (actif ? 1 : 0) : schedule.actif;

      db.run(
        'UPDATE schedules SET heure = ?, jours = ?, duree = ?, actif = ? WHERE id = ?',
        [updatedHeure, updatedJours, updatedDuree, updatedActif, scheduleId]
      );

      const updatedSchedule = db.queryOne('SELECT * FROM schedules WHERE id = ?', [scheduleId]);
      return res.json({ message: 'Planning mis à jour', schedule: updatedSchedule });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la mise à jour du planning.' });
    }
  },

  deleteSchedule: (req, res) => {
    try {
      const { id: deviceId, scheduleId } = req.params;
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      db.run('DELETE FROM schedules WHERE id = ? AND device_id = ?', [scheduleId, deviceId]);
      return res.json({ message: 'Planning supprimé avec succès.' });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la suppression du planning.' });
    }
  }
};

module.exports = scheduleController;
