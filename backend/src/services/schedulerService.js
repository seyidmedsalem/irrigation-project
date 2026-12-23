const db = require('../config/db');
const { sendPumpCommand } = require('../config/mqtt');
const { broadcastPumpState } = require('../socket');
const { pumpSeconds } = require('../utils/validation');

function checkAndRunSchedules() {
  const now = new Date();
  const currentHour = now.getHours().toString().padStart(2, '0');
  const currentMinute = now.getMinutes().toString().padStart(2, '0');
  const currentTimeString = `${currentHour}:${currentMinute}`;

  // Jour actuel : 1 = Lundi, 7 = Dimanche (JS donne 0 pour Dimanche, on convertit)
  const jsDay = now.getDay();
  const currentDay = jsDay === 0 ? '7' : jsDay.toString();

  // Trouver tous les plannings actifs correspondant à l'heure courante
  const schedules = db.queryAll(`
    SELECT s.*, d.device_key, d.nom as device_nom
    FROM schedules s
    JOIN devices d ON s.device_id = d.id
    WHERE s.actif = 1 AND s.heure = ?
  `, [currentTimeString]);

  for (const item of schedules) {
    const daysList = item.jours.split(',').map(d => d.trim());
    if (daysList.includes(currentDay)) {
      // Un planning enregistré avant la limite de 30 s peut encore demander plus
      const duree = pumpSeconds(item.duree, 5);
      console.log(`[PLANIFICATEUR] Exécution programmée pour "${item.device_nom}" (${item.device_key}) - Durée: ${duree}s`);

      // Envoyer commande MQTT
      sendPumpCommand(item.device_key, 'ON', duree);

      // Enregistrer le log d'arrosage
      db.run(
        `INSERT INTO irrigation_logs (device_id, debut, duree, declencheur, statut) VALUES (?, CURRENT_TIMESTAMP, ?, 'planning', 'EN_COURS')`,
        [item.device_id, duree]
      );

      broadcastPumpState(item.device_key, 'ON');

      // Programmer l'arrêt après la durée demandée
      setTimeout(() => {
        sendPumpCommand(item.device_key, 'OFF', 0);
        broadcastPumpState(item.device_key, 'OFF');

        // Mettre à jour le log
        const log = db.queryOne(
          `SELECT id FROM irrigation_logs WHERE device_id = ? AND declencheur = 'planning' AND statut = 'EN_COURS' ORDER BY id DESC LIMIT 1`,
          [item.device_id]
        );
        if (log) {
          db.run(
            `UPDATE irrigation_logs SET fin = CURRENT_TIMESTAMP, statut = 'TERMINE' WHERE id = ?`,
            [log.id]
          );
        }
      }, duree * 1000);
    }
  }
}

function initScheduler() {
  try {
    const cron = require('node-cron');
    // Vérification chaque minute au début de la minute (:00)
    cron.schedule('* * * * *', () => {
      checkAndRunSchedules();
    });
    console.log('[PLANIFICATEUR] Service node-cron initialisé (vérification chaque minute).');
  } catch {
    console.log('[PLANIFICATEUR] node-cron non disponible, fallback sur intervalle natif 60s.');
    setInterval(checkAndRunSchedules, 60000);
  }
}

module.exports = {
  initScheduler,
  checkAndRunSchedules
};
