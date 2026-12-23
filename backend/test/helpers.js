// Environnement de test : base SQLite temporaire, faux client MQTT et faux Socket.IO.
// À charger avant tout module de src/. Chaque fichier de test tourne dans son propre processus.
const { EventEmitter } = require('node:events');
const { after } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'irrigation-test-'));
process.env.DB_FILE = path.join(tmp, 'test.sqlite');
process.env.JWT_SECRET = 'secret-reserve-aux-tests';
delete process.env.PUMP_FLOW_L_PER_MIN;
if (!process.env.TEST_LOGS) console.log = console.warn = () => {};

// Le vrai module « mqtt » est remplacé : aucun broker n'est nécessaire
const broker = new EventEmitter();
broker.connected = true;
broker.published = [];
broker.subscribe = () => {};
broker.publish = (topic, payload, options) => broker.published.push({ topic, payload: JSON.parse(payload), options });
require.cache[require.resolve('mqtt')] = { exports: { connect: () => broker } };

const db = require('../src/config/db');
db.initDatabase();

const events = [];
require('../src/socket').initSocket({
  on() {},
  emit: (name, data) => events.push({ name, data }),
  to: (room) => ({ emit: (name, data) => events.push({ room, name, data }) })
});
require('../src/config/mqtt').initMQTT();

/** Simule un message envoyé par l'ESP32. */
function fromDevice(key, subtopic, payload) {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  broker.emit('message', `irrigation/${key}/${subtopic}`, Buffer.from(text));
}

const express = require('express');
const app = express();
app.use(express.json());
app.use('/api', require('../src/routes/api'));
const listening = new Promise((resolve) => {
  const server = app.listen(0, '127.0.0.1', () => resolve(server));
});

async function api(method, url, { token, body } = {}) {
  const server = await listening;
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body)
  });
  const text = await res.text();
  const isJson = res.headers.get('content-type')?.includes('json');
  return { status: res.status, body: isJson ? JSON.parse(text) : text };
}

let count = 0;
/** Inscrit un nouvel utilisateur et renvoie son jeton et son appareil par défaut. */
async function newUser() {
  const email = `user${++count}@test.local`;
  const res = await api('POST', '/auth/register', { body: { nom: 'Test', email, mot_de_passe: 'motdepasse' } });
  const token = res.body.token;
  const device = (await api('GET', '/devices', { token })).body.devices[0];
  return { email, token, device };
}

function reset() {
  events.length = 0;
  broker.published.length = 0;
  broker.connected = true;
}

after(async () => {
  const server = await listening;
  server.closeAllConnections();
  server.close();
  db.db.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

module.exports = { api, broker, db, events, fromDevice, newUser, reset };
