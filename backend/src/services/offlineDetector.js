const db = require('../config/db');
const { broadcastDeviceStatus, broadcastAlert } = require('../socket');

function checkOfflineDevices() {
  try {
    // Tout appareil en statut 'online' sans télémétrie depuis plus de 2 minutes est considéré 'offline'
    const timedOutDevices = db.queryAll(`
      SELECT id, nom, device_key, derniere_connexion
      FROM devices
      WHERE statut = 'online'
        AND derniere_connexion < datetime('now', '-2 minutes')
    `);

    for (const dev of timedOutDevices) {
      console.log(`[DÉTECTEUR HORS-LIGNE] Appareil "${dev.nom}" (${dev.device_key}) inactif depuis > 2min -> Passage en OFFLINE`);

      db.run(`UPDATE devices SET statut = 'offline' WHERE id = ?`, [dev.id]);
      broadcastDeviceStatus(dev.device_key, 'offline');

      // Générer une alerte
      const alertMsg = `L'appareil "${dev.nom}" ne transmet plus de données depuis plus de 2 minutes. Vérifiez son alimentation ou le Wi-Fi.`;
      const res = db.run(
        `INSERT INTO alerts (device_id, type, message, lue) VALUES (?, 'capteur_deconnecte', ?, 0)`,
        [dev.id, alertMsg]
      );

      broadcastAlert({
        id: res.lastInsertRowid,
        device_id: dev.id,
        type: 'capteur_deconnecte',
        message: alertMsg,
        lue: 0,
        horodatage: new Date().toISOString()
      });
    }
  } catch (err) {
    console.error('[DÉTECTEUR HORS-LIGNE ERROR]:', err);
  }
}

function initOfflineDetector() {
  // Vérifie toutes les 45 secondes
  setInterval(checkOfflineDevices, 45000);
  console.log('[DÉTECTEUR HORS-LIGNE] Service actif (vérification toutes les 45s).');
}

module.exports = {
  initOfflineDetector,
  checkOfflineDevices
};
