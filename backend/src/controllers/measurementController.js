const db = require('../config/db');

const measurementController = {
  getMeasurements: (req, res) => {
    try {
      const deviceId = req.params.id;
      const { timeframe, limit } = req.query;

      // Vérifier que l'appareil appartient à l'utilisateur
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      // Chaque période est découpée en tranches : on renvoie la moyenne de chaque tranche
      // pour que le graphique couvre toute la période sans renvoyer des milliers de points.
      const ranges = {
        '1h': { since: '-1 hours', bucketSec: 30 },
        '24h': { since: '-24 hours', bucketSec: 600 },
        '7d': { since: '-7 days', bucketSec: 3600 },
        '30d': { since: '-30 days', bucketSec: 4 * 3600 }
      };
      const range = ranges[timeframe] || ranges['24h'];
      const rowLimit = limit ? Math.min(Math.max(Number(limit) || 0, 1), 500) : 500;

      const measurements = db.queryAll(
        `SELECT MAX(horodatage) AS horodatage,
                ROUND(AVG(humidite_sol), 1) AS humidite_sol,
                ROUND(AVG(temperature), 1) AS temperature,
                ROUND(AVG(humidite_air), 1) AS humidite_air
         FROM measurements
         WHERE device_id = ? AND horodatage >= datetime('now', ?)
         GROUP BY CAST(strftime('%s', horodatage) / ? AS INTEGER)
         ORDER BY horodatage DESC
         LIMIT ?`,
        [deviceId, range.since, range.bucketSec, rowLimit]
      );
      // Inverser pour que le graphique soit chronologique (du plus ancien au plus récent)
      measurements.reverse();

      return res.json({ measurements });
    } catch (err) {
      console.error('[MEASUREMENT ERROR] getMeasurements:', err);
      return res.status(500).json({ error: 'Erreur lors de la récupération des mesures.' });
    }
  },

  getLatestMeasurement: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const latest = db.queryOne(
        'SELECT * FROM measurements WHERE device_id = ? ORDER BY horodatage DESC LIMIT 1',
        [deviceId]
      );

      return res.json({ measurement: latest || null });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la récupération de la dernière mesure.' });
    }
  },

  // Résumé des dernières 24 heures (mesures + arrosages)
  getStats: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT id FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const soil = db.queryOne(
        `SELECT ROUND(AVG(humidite_sol), 1) AS avg, MIN(humidite_sol) AS min, MAX(humidite_sol) AS max,
                ROUND(AVG(temperature), 1) AS tempAvg, COUNT(*) AS count
         FROM measurements
         WHERE device_id = ? AND horodatage >= datetime('now', '-24 hours')`,
        [deviceId]
      );

      const irrigation = db.queryOne(
        `SELECT COUNT(*) AS count, COALESCE(SUM(duree), 0) AS totalSeconds
         FROM irrigation_logs
         WHERE device_id = ? AND statut = 'TERMINE' AND debut >= datetime('now', '-24 hours')`,
        [deviceId]
      );

      const last = db.queryOne(
        'SELECT debut, duree, declencheur FROM irrigation_logs WHERE device_id = ? ORDER BY debut DESC, id DESC LIMIT 1',
        [deviceId]
      );

      // Estimation : débit de la pompe configurable (litres par minute)
      const flowLitersPerMin = Number(process.env.PUMP_FLOW_L_PER_MIN) || 2;
      const estimatedLiters = +((irrigation.totalSeconds / 60) * flowLitersPerMin).toFixed(1);

      return res.json({
        period: '24h',
        soil: { avg: soil.avg, min: soil.min, max: soil.max, count: soil.count },
        temperatureAvg: soil.tempAvg,
        irrigation: {
          count: irrigation.count,
          totalSeconds: irrigation.totalSeconds,
          estimatedLiters,
          flowLitersPerMin
        },
        lastIrrigation: last || null
      });
    } catch (err) {
      console.error('[STATS ERROR] getStats:', err);
      return res.status(500).json({ error: 'Erreur lors du calcul des statistiques.' });
    }
  },

  exportCsv: (req, res) => {
    try {
      const deviceId = req.params.id;
      const device = db.queryOne('SELECT * FROM devices WHERE id = ? AND user_id = ?', [deviceId, req.user.id]);
      if (!device) {
        return res.status(404).json({ error: 'Appareil non trouvé.' });
      }

      const measurements = db.queryAll(
        'SELECT horodatage, humidite_sol, temperature, humidite_air FROM measurements WHERE device_id = ? ORDER BY horodatage ASC',
        [deviceId]
      );

      let csvContent = 'Date_Heure,Humidite_Sol_Pourcentage,Temperature_Celsius,Humidite_Air_Pourcentage\n';
      for (const m of measurements) {
        csvContent += `"${m.horodatage}",${m.humidite_sol},${m.temperature || ''},${m.humidite_air || ''}\n`;
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="mesures_${device.device_key}_${Date.now()}.csv"`);
      return res.status(200).send(csvContent);
    } catch (err) {
      console.error('[CSV EXPORT ERROR]:', err);
      return res.status(500).json({ error: 'Erreur lors de l\'exportation CSV.' });
    }
  }
};

module.exports = measurementController;
