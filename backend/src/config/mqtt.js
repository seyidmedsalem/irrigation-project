const db = require('./db');
const { broadcastMeasurement, broadcastPumpState, broadcastDeviceStatus, broadcastAlert } = require('../socket');

let mqttClient = null;

const MQTT_BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const MQTT_CLIENT_ID = process.env.MQTT_CLIENT_ID || `backend_server_${Math.random().toString(16).substring(2, 8)}`;

function initMQTT() {
  let mqtt;
  try {
    mqtt = require('mqtt');
  } catch (err) {
    console.warn('[MQTT] Le package mqtt n\'est pas encore installé. Le backend continuera sans MQTT direct.');
    return null;
  }

  console.log(`[MQTT] Tentative de connexion au broker : ${MQTT_BROKER_URL}`);

  mqttClient = mqtt.connect(MQTT_BROKER_URL, {
    clientId: MQTT_CLIENT_ID,
    clean: true,
    connectTimeout: 5000,
    reconnectPeriod: 5000,
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined
  });

  mqttClient.on('connect', () => {
    console.log('[MQTT] Connecté avec succès au broker !');

    // Souscription aux topics de tous les appareils
    const topics = [
      'irrigation/+/data',
      'irrigation/+/pump/state',
      'irrigation/+/status'
    ];

    mqttClient.subscribe(topics, (err) => {
      if (err) {
        console.error('[MQTT] Erreur lors de la souscription aux topics :', err);
      } else {
        console.log(`[MQTT] Abonné aux topics d'irrigation : ${topics.join(', ')}`);
      }
    });
  });

  mqttClient.on('message', (topic, message) => {
    try {
      handleIncomingMessage(topic, message.toString());
    } catch (err) {
      console.error('[MQTT] Erreur lors du traitement du message :', err);
    }
  });

  mqttClient.on('error', (err) => {
    console.warn('[MQTT] Avertissement de connexion :', err.message);
  });

  mqttClient.on('offline', () => {
    console.log('[MQTT] Broker hors ligne, nouvelle tentative de reconnexion en cours...');
  });

  return mqttClient;
}

function handleIncomingMessage(topic, payloadString) {
  const parts = topic.split('/');
  // topic format: irrigation/{deviceId}/{subtopic...}
  if (parts.length < 3) return;

  const deviceKey = parts[1];
  const action = parts.slice(2).join('/');

  // Trouver l'appareil correspondant dans la BDD
  let device = db.queryOne('SELECT * FROM devices WHERE device_key = ?', [deviceKey]);

  // Si l'appareil n'existe pas encore, l'associer au premier utilisateur admin/user disponible
  if (!device) {
    const firstUser = db.queryOne('SELECT id FROM users ORDER BY id ASC LIMIT 1');
    const userId = firstUser ? firstUser.id : 1;
    const res = db.run(
      'INSERT INTO devices (user_id, nom, device_key, emplacement, seuil_humidite, mode, statut) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, `Station ${deviceKey}`, deviceKey, 'Jardin', 35.0, 'auto', 'online']
    );
    device = db.queryOne('SELECT * FROM devices WHERE id = ?', [res.lastInsertRowid]);
    console.log(`[MQTT] Nouvel appareil auto-enregistré : ${deviceKey} (ID: ${device.id})`);
  }

  // 1. Données de mesure télémétrique
  if (action === 'data') {
    let data;
    try {
      data = JSON.parse(payloadString);
    } catch {
      console.error('[MQTT] Données JSON invalides sur', topic);
      return;
    }

    const soil = typeof data.soil === 'number' ? data.soil : 0;
    const temp = typeof data.temp === 'number' ? data.temp : null;
    const hum = typeof data.hum === 'number' ? data.hum : null;

    // Enregistrer la mesure en BDD
    db.run(
      'INSERT INTO measurements (device_id, humidite_sol, temperature, humidite_air) VALUES (?, ?, ?, ?)',
      [device.id, soil, temp, hum]
    );

    // Mettre à jour le statut et la dernière connexion
    db.run(
      `UPDATE devices SET statut = 'online', derniere_connexion = CURRENT_TIMESTAMP WHERE id = ?`,
      [device.id]
    );

    // Diffuser en temps réel aux clients Web
    broadcastMeasurement(deviceKey, {
      deviceId: device.id,
      deviceKey: device.device_key,
      soil,
      temp,
      hum,
      waterLevelOk: data.waterLevelOk !== undefined ? data.waterLevelOk : true,
      pumpActive: data.pumpActive || false,
      timestamp: new Date().toISOString()
    });

    // Alertes automatiques
    if (data.waterLevelOk === false) {
      triggerAlert(device.id, 'reservoir_vide', `Attention : Le réservoir d'eau pour "${device.nom}" est vide !`);
    } else if (soil < device.seuil_humidite && soil > 0) {
      triggerAlert(device.id, 'sol_trop_sec', `Sol trop sec sur "${device.nom}" (${soil}% < seuil ${device.seuil_humidite}%).`);
    }
  }

  // 2. État de la pompe (ON / OFF)
  else if (action === 'pump/state') {
    let payload;
    try {
      payload = JSON.parse(payloadString);
    } catch {
      payload = { state: payloadString };
    }

    const state = payload.state ? payload.state.toUpperCase() : 'OFF';
    broadcastPumpState(deviceKey, state);

    if (state === 'ON') {
      // Démarrage d'un arrosage : enregistrer un nouveau log, sauf si l'API (manuel)
      // ou le planificateur en a déjà ouvert un pour cet arrosage
      const openLog = db.queryOne(
        `SELECT id FROM irrigation_logs WHERE device_id = ? AND statut = 'EN_COURS' LIMIT 1`,
        [device.id]
      );
      if (!openLog) {
        db.run(
          `INSERT INTO irrigation_logs (device_id, debut, declencheur, statut) VALUES (?, CURRENT_TIMESTAMP, ?, 'EN_COURS')`,
          [device.id, 'auto']
        );
      }
    } else if (state === 'OFF') {
      // Clôturer le dernier log en cours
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
    }
  }

  // 3. Statut de connexion de l'appareil
  else if (action === 'status') {
    let statusText = 'online';
    try {
      const parsed = JSON.parse(payloadString);
      statusText = parsed.status || 'online';
    } catch {
      statusText = payloadString.trim();
    }

    const isOnline = statusText.toLowerCase() === 'online';
    db.run(
      'UPDATE devices SET statut = ?, derniere_connexion = CURRENT_TIMESTAMP WHERE id = ?',
      [isOnline ? 'online' : 'offline', device.id]
    );

    broadcastDeviceStatus(deviceKey, isOnline ? 'online' : 'offline');

    if (!isOnline) {
      triggerAlert(device.id, 'capteur_deconnecte', `L'appareil "${device.nom}" vient de se déconnecter (Last Will).`);
    }
  }
}

function triggerAlert(deviceId, type, message) {
  // Éviter le spam d'alertes identiques dans les 15 dernières minutes
  const recentAlert = db.queryOne(`
    SELECT id FROM alerts
    WHERE device_id = ? AND type = ? AND horodatage > datetime('now', '-15 minutes')
    ORDER BY id DESC LIMIT 1
  `, [deviceId, type]);

  if (!recentAlert) {
    const res = db.run(
      'INSERT INTO alerts (device_id, type, message, lue) VALUES (?, ?, ?, 0)',
      [deviceId, type, message]
    );
    broadcastAlert({
      id: res.lastInsertRowid,
      device_id: deviceId,
      type,
      message,
      lue: 0,
      horodatage: new Date().toISOString()
    });
    console.log(`[ALERTE] (${type}) : ${message}`);
  }
}

// Fonction de commande manuelle de la pompe
function sendPumpCommand(deviceKey, command = 'ON', duration = 15) {
  const topic = `irrigation/${deviceKey}/pump/cmd`;
  const payload = JSON.stringify({ cmd: command.toUpperCase(), duration: Number(duration) });

  if (mqttClient && mqttClient.connected) {
    mqttClient.publish(topic, payload, { qos: 1 }, (err) => {
      if (err) console.error(`[MQTT] Échec envoi commande pompe sur ${topic}:`, err);
      else console.log(`[MQTT] Commande envoyée sur ${topic}: ${payload}`);
    });
    return true;
  } else {
    console.warn(`[MQTT] Impossible d'envoyer la commande : broker non connecté.`);
    return false;
  }
}

// Fonction d'envoi de la nouvelle configuration
function sendDeviceConfig(deviceKey, config) {
  const topic = `irrigation/${deviceKey}/config`;
  const payload = JSON.stringify(config);

  if (mqttClient && mqttClient.connected) {
    mqttClient.publish(topic, payload, { qos: 1, retain: true });
    console.log(`[MQTT] Configuration envoyée sur ${topic}: ${payload}`);
    return true;
  }
  return false;
}

module.exports = {
  initMQTT,
  sendPumpCommand,
  sendDeviceConfig,
  triggerAlert
};
