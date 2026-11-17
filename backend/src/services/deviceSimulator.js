/**
 * Simulateur logiciel d'ESP32 pour tests locaux & démonstrations
 * Génère des lectures graduelles et réagit aux commandes MQTT de la pompe.
 */
const mqtt = require('mqtt');

const BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const DEVICE_ID = process.env.SIM_DEVICE_ID || 'esp32-garden-01';

console.log(`[SIMULATEUR ESP32] Démarrage pour ${DEVICE_ID} sur ${BROKER_URL}...`);

const client = mqtt.connect(BROKER_URL);

let soilMoisture = 45.0; // commence à 45%
let temperature = 24.0;
let humidity = 58.0;
let pumpActive = false;
let pumpStopTimer = null;

// Configuration reçue du backend (comme sur le vrai ESP32)
let threshold = Number(process.env.SIM_THRESHOLD) || 35;
let autoMode = true;
const AUTO_WATERING_SEC = 10;

function startPump(durationSec) {
  pumpActive = true;
  console.log(`[SIMULATEUR] Démarrage pompe pour ${durationSec}s`);
  client.publish(topicPumpState, JSON.stringify({ state: 'ON', deviceId: DEVICE_ID }));

  if (pumpStopTimer) clearTimeout(pumpStopTimer);
  pumpStopTimer = setTimeout(() => {
    pumpActive = false;
    console.log('[SIMULATEUR] Arrêt pompe (temporisation écoulée)');
    client.publish(topicPumpState, JSON.stringify({ state: 'OFF', deviceId: DEVICE_ID }));
  }, durationSec * 1000);
}

const topicData = `irrigation/${DEVICE_ID}/data`;
const topicPumpState = `irrigation/${DEVICE_ID}/pump/state`;
const topicPumpCmd = `irrigation/${DEVICE_ID}/pump/cmd`;
const topicConfig = `irrigation/${DEVICE_ID}/config`;
const topicStatus = `irrigation/${DEVICE_ID}/status`;

client.on('connect', () => {
  console.log('[SIMULATEUR ESP32] Connecté au broker MQTT !');

  // Envoi du statut online
  client.publish(topicStatus, JSON.stringify({ status: 'online', deviceId: DEVICE_ID }), { retain: true });

  // Écoute des commandes de la pompe et config
  client.subscribe([topicPumpCmd, topicConfig], (err) => {
    if (!err) console.log(`[SIMULATEUR ESP32] Abonné aux commandes : ${topicPumpCmd}`);
  });

  // Cycle de mesure toutes les 5 secondes
  setInterval(() => {
    if (pumpActive) {
      // Si la pompe arrose, l'humidité du sol augmente rapidement
      soilMoisture = Math.min(85.0, soilMoisture + 4.5);
    } else {
      // Sinon l'eau s'évapore lentement
      soilMoisture = Math.max(15.0, soilMoisture - 0.3);
    }

    // Variations réalistes
    temperature = +(22 + Math.sin(Date.now() / 60000) * 3 + (Math.random() - 0.5)).toFixed(1);
    humidity = +(55 + Math.cos(Date.now() / 60000) * 5 + (Math.random() - 0.5)).toFixed(1);

    const payload = {
      deviceId: DEVICE_ID,
      soil: +soilMoisture.toFixed(1),
      temp: temperature,
      hum: humidity,
      waterLevelOk: true,
      pumpActive: pumpActive
    };

    client.publish(topicData, JSON.stringify(payload));

    // Mode automatique : arroser quand le sol passe sous le seuil
    if (autoMode && !pumpActive && soilMoisture < threshold) {
      console.log(`[SIMULATEUR] Sol à ${payload.soil}% < seuil ${threshold}% -> arrosage automatique`);
      startPump(AUTO_WATERING_SEC);
    }
    console.log(`[SIMULATEUR -> MQTT] Données envoyées : Sol=${payload.soil}% | T°=${payload.temp}°C | Pompe=${pumpActive ? 'ON' : 'OFF'}`);
  }, 5000);
});

client.on('message', (topic, message) => {
  try {
    const data = JSON.parse(message.toString());
    console.log(`[SIMULATEUR ESP32] Reçu sur ${topic} :`, data);

    if (topic === topicPumpCmd) {
      if (data.cmd === 'ON') {
        startPump(data.duration || 10);
      } else if (data.cmd === 'OFF') {
        pumpActive = false;
        if (pumpStopTimer) clearTimeout(pumpStopTimer);
        console.log('[SIMULATEUR] Arrêt pompe forcé');
        client.publish(topicPumpState, JSON.stringify({ state: 'OFF', deviceId: DEVICE_ID }));
      }
    } else if (topic === topicConfig) {
      if (typeof data.threshold === 'number') threshold = data.threshold;
      if (typeof data.mode === 'string') autoMode = data.mode.toLowerCase() === 'auto';
      console.log(`[SIMULATEUR] Configuration appliquée : seuil=${threshold}% | mode=${autoMode ? 'auto' : 'manuel'}`);
    }
  } catch (err) {
    console.error('[SIMULATEUR] Erreur de parsing payload :', err);
  }
});
