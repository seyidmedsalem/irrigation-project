const db = require('../config/db');

const alertController = {
  getAlerts: (req, res) => {
    try {
      // Obtenir les alertes de tous les appareils appartenant à l'utilisateur
      const alerts = db.queryAll(`
        SELECT a.*, d.nom as device_nom, d.device_key
        FROM alerts a
        JOIN devices d ON a.device_id = d.id
        WHERE d.user_id = ?
        ORDER BY a.horodatage DESC
        LIMIT 50
      `, [req.user.id]);

      const unreadCount = alerts.filter(a => a.lue === 0).length;

      return res.json({ alerts, unreadCount });
    } catch (err) {
      console.error('[ALERT ERROR] getAlerts:', err);
      return res.status(500).json({ error: 'Erreur lors de la récupération des alertes.' });
    }
  },

  markRead: (req, res) => {
    try {
      const alertId = req.params.id;

      // Vérifier que l'alerte concerne un appareil de l'utilisateur
      const alert = db.queryOne(`
        SELECT a.id FROM alerts a
        JOIN devices d ON a.device_id = d.id
        WHERE a.id = ? AND d.user_id = ?
      `, [alertId, req.user.id]);

      if (!alert) {
        return res.status(404).json({ error: 'Alerte non trouvée.' });
      }

      db.run('UPDATE alerts SET lue = 1 WHERE id = ?', [alertId]);
      return res.json({ message: 'Alerte marquée comme lue.' });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la mise à jour de l\'alerte.' });
    }
  },

  markAllRead: (req, res) => {
    try {
      db.run(`
        UPDATE alerts
        SET lue = 1
        WHERE device_id IN (SELECT id FROM devices WHERE user_id = ?)
      `, [req.user.id]);

      return res.json({ message: 'Toutes les alertes ont été marquées comme lues.' });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors du marquage des alertes.' });
    }
  }
};

module.exports = alertController;
