const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, events, fromDevice, newUser, reset } = require('./helpers');
const { checkOfflineDevices } = require('../src/services/offlineDetector');

beforeEach(reset);

const alerts = (device) => db.queryAll('SELECT type FROM alerts WHERE device_id = ? ORDER BY id', [device.id]).map((a) => a.type);
const statut = (device) => db.queryOne('SELECT statut FROM devices WHERE id = ?', [device.id]).statut;
const measure = (device, soil, age, temp = 20) => db.run(
  "INSERT INTO measurements (device_id, humidite_sol, temperature, humidite_air, horodatage) VALUES (?, ?, ?, 50, datetime('now', ?))",
  [device.id, soil, temp, age]
);

test('une mesure MQTT est enregistrée, diffusée en direct et marque l’appareil en ligne', async () => {
  const { token, device } = await newUser();
  fromDevice(device.device_key, 'data', { soil: 48, temp: 24.5, hum: 55, waterLevelOk: true });

  const { body } = await api('GET', `/devices/${device.id}/measurements/latest`, { token });
  assert.equal(body.measurement.humidite_sol, 48);
  assert.equal(body.measurement.temperature, 24.5);
  assert.equal(statut(device), 'online');
  assert.equal(events.find((e) => e.name === 'measurement:new').data.data.soil, 48);
  assert.equal(events.find((e) => e.name === 'device:telemetry').room, `device:${device.device_key}`);
  assert.deepEqual(alerts(device), []);
});

test('un sol trop sec déclenche une seule alerte par quart d’heure', async () => {
  const { device } = await newUser(); // seuil : 35 %
  const dry = () => fromDevice(device.device_key, 'data', { soil: 20 });
  dry(); dry();
  assert.deepEqual(alerts(device), ['sol_trop_sec']);

  db.run("UPDATE alerts SET horodatage = datetime('now', '-16 minutes') WHERE device_id = ?", [device.id]);
  dry();
  assert.equal(alerts(device).length, 2);
});

test('un réservoir vide est signalé en priorité', async () => {
  const { device } = await newUser();
  fromDevice(device.device_key, 'data', { soil: 20, waterLevelOk: false });
  assert.deepEqual(alerts(device), ['reservoir_vide']);
});

test('un message illisible est ignoré', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { device } = await newUser();
  fromDevice(device.device_key, 'data', '{pas du json');
  assert.equal(db.queryOne('SELECT COUNT(*) AS n FROM measurements WHERE device_id = ?', [device.id]).n, 0);
});

test('un ESP32 inconnu est ajouté automatiquement', async () => {
  await newUser();
  fromDevice('esp32-nouveau', 'data', { soil: 50 });
  assert.equal(db.queryOne("SELECT statut FROM devices WHERE device_key = 'esp32-nouveau'").statut, 'online');
});

test('une déconnexion annoncée par le broker (Last Will) crée une alerte', async () => {
  const { device } = await newUser();
  fromDevice(device.device_key, 'status', 'online');
  assert.equal(statut(device), 'online');
  fromDevice(device.device_key, 'status', { status: 'offline' });
  assert.equal(statut(device), 'offline');
  assert.deepEqual(alerts(device), ['capteur_deconnecte']);
});

test('un appareil silencieux depuis plus de 2 minutes passe hors ligne', async () => {
  const silent = (await newUser()).device;
  const active = (await newUser()).device;
  for (const d of [silent, active]) fromDevice(d.device_key, 'data', { soil: 50 });
  db.run("UPDATE devices SET derniere_connexion = datetime('now', '-3 minutes') WHERE id = ?", [silent.id]);

  checkOfflineDevices();
  checkOfflineDevices(); // la deuxième vérification ne répète pas l'alerte
  assert.equal(statut(silent), 'offline');
  assert.deepEqual(alerts(silent), ['capteur_deconnecte']);
  assert.equal(statut(active), 'online');
});

test('l’historique respecte la période demandée, du plus ancien au plus récent', async () => {
  const { token, device } = await newUser();
  measure(device, 30, '-2 days');
  measure(device, 40, '-3 hours');
  measure(device, 50, '-5 minutes');
  const soil = async (query) => (await api('GET', `/devices/${device.id}/measurements${query}`, { token }))
    .body.measurements.map((m) => m.humidite_sol);
  assert.deepEqual(await soil('?timeframe=1h'), [50]);
  assert.deepEqual(await soil(''), [40, 50]); // 24 h par défaut
  assert.deepEqual(await soil('?timeframe=7d'), [30, 40, 50]);
  assert.deepEqual(await soil('?timeframe=7d&limit=1'), [50]);
});

test('les statistiques résument 24 h et estiment l’eau utilisée', async () => {
  const { token, device } = await newUser();
  measure(device, 30, '-2 hours');
  measure(device, 50, '-1 hours');
  measure(device, 99, '-2 days'); // hors période
  const log = (duree, statut) => db.run(
    "INSERT INTO irrigation_logs (device_id, debut, duree, statut) VALUES (?, datetime('now', '-1 hours'), ?, ?)", [device.id, duree, statut]);
  log(60, 'TERMINE'); log(30, 'TERMINE'); log(15, 'EN_COURS');

  const { body } = await api('GET', `/devices/${device.id}/stats`, { token });
  assert.deepEqual(body.soil, { avg: 40, min: 30, max: 50, count: 2 });
  assert.deepEqual(body.irrigation, { count: 2, totalSeconds: 90, estimatedLiters: 3, flowLitersPerMin: 2 });
});

test('l’export CSV contient l’en-tête et toutes les mesures', async () => {
  const { token, device } = await newUser();
  measure(device, 41.5, '-1 hours', 22);
  const { status, body } = await api('GET', `/devices/${device.id}/measurements/export`, { token });
  assert.equal(status, 200);
  const [header, line] = body.trim().split('\n');
  assert.equal(header, 'Date_Heure,Humidite_Sol_Pourcentage,Temperature_Celsius,Humidite_Air_Pourcentage');
  assert.match(line, /^"[\d-]+ [\d:]+",41\.5,22,50$/);
});

test('chacun ne voit et ne lit que ses propres alertes', async () => {
  const alice = await newUser();
  const bob = await newUser();
  for (const u of [alice, bob]) fromDevice(u.device.device_key, 'data', { soil: 10 });
  const list = async (u) => (await api('GET', '/alerts', { token: u.token })).body;

  const [alert] = (await list(alice)).alerts;
  assert.equal((await list(alice)).unreadCount, 1);
  assert.equal((await api('PUT', `/alerts/${alert.id}/read`, { token: bob.token })).status, 404);
  await api('POST', '/alerts/read-all', { token: alice.token });
  assert.equal((await list(alice)).unreadCount, 0);
  assert.equal((await list(bob)).unreadCount, 1);
});
