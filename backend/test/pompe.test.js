const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { api, broker, db, events, fromDevice, newUser, reset } = require('./helpers');

beforeEach(reset);

const logs = (device) => db.queryAll('SELECT * FROM irrigation_logs WHERE device_id = ? ORDER BY id', [device.id]);
const pump = ({ token, device }, body) => api('POST', `/devices/${device.id}/pump`, { token, body });

test("démarrer puis arrêter la pompe envoie les ordres et tient l'historique", async () => {
  const user = await newUser();
  const on = await pump(user, { cmd: 'on', duration: 20 });
  assert.equal(on.status, 200);
  assert.equal(on.body.mqttSent, true);
  assert.deepEqual(broker.published[0], {
    topic: `irrigation/${user.device.device_key}/pump/cmd`, payload: { cmd: 'ON', duration: 20 }, options: { qos: 1 }
  });
  assert.equal(logs(user.device)[0].statut, 'EN_COURS');
  assert.equal(logs(user.device)[0].declencheur, 'manuel');

  // Arrosage commencé il y a 12 secondes
  db.run("UPDATE irrigation_logs SET debut = datetime('now', '-12 seconds') WHERE device_id = ?", [user.device.id]);
  await pump(user, { cmd: 'OFF' });
  const [log] = logs(user.device);
  assert.equal(log.statut, 'TERMINE');
  assert.ok(log.duree >= 11 && log.duree <= 14, `durée : ${log.duree}`);
  assert.deepEqual(events.filter((e) => e.name === 'pump:state').map((e) => e.data.state), ['ON', 'OFF']);
});

test('la durée reste entre 1 et 30 secondes, 15 par défaut', async () => {
  const user = await newUser();
  for (const [duration, expected] of [[600, 30], [-5, 1], [undefined, 15], ['abc', 15]]) {
    assert.equal((await pump(user, { cmd: 'ON', duration })).body.duration, expected);
  }
});

test("le serveur, le site et l'ESP32 ont la même durée maximale", async () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');
  const firmware = read('firmware/irrigation_esp32/irrigation_esp32.ino').match(/MAX_PUMP_RUN_MS = (\d+)/)[1] / 1000;
  const site = Number(read('frontend/src/utils/pump.js').match(/MAX_PUMP_SECONDS = (\d+)/)[1]);
  const user = await newUser();
  assert.equal(site, firmware);
  assert.equal((await pump(user, { cmd: 'ON', duration: 9999 })).body.duration, firmware);
});

test('une commande inconnue est refusée', async () => {
  const user = await newUser();
  assert.equal((await pump(user, { cmd: 'INONDER' })).status, 400);
  assert.equal((await pump(user, {})).status, 400);
  assert.equal(broker.published.length, 0);
});

test("l'API signale que l'ordre n'est pas parti si le broker est déconnecté", async () => {
  const user = await newUser();
  broker.connected = false;
  assert.equal((await pump(user, { cmd: 'ON' })).body.mqttSent, false);
});

test("la confirmation de l'ESP32 ne crée pas de doublon dans l'historique", async () => {
  const user = await newUser();
  await pump(user, { cmd: 'ON' });
  fromDevice(user.device.device_key, 'pump/state', { state: 'ON' });
  assert.equal(logs(user.device).length, 1);
  fromDevice(user.device.device_key, 'pump/state', { state: 'OFF' });
  assert.equal(logs(user.device)[0].statut, 'TERMINE');
});

test("un second « démarrer » prolonge l'arrosage au lieu d'en créer un autre", async () => {
  const user = await newUser();
  await pump(user, { cmd: 'ON' });
  await pump(user, { cmd: 'ON' });
  assert.equal(broker.published.length, 2, "l'ESP32 reçoit bien les deux ordres");
  await pump(user, { cmd: 'OFF' });
  assert.deepEqual(logs(user.device).map((l) => l.statut), ['TERMINE']);
});

test("un ancien arrosage jamais confirmé n'empêche pas d'en enregistrer un nouveau", async () => {
  const user = await newUser();
  await pump(user, { cmd: 'ON' });
  db.run("UPDATE irrigation_logs SET debut = datetime('now', '-1 hours') WHERE device_id = ?", [user.device.id]);
  await pump(user, { cmd: 'ON' });
  assert.equal(logs(user.device).length, 2);
});

test("un arrosage décidé par l'ESP32 est enregistré comme automatique", async () => {
  const { device } = await newUser();
  fromDevice(device.device_key, 'pump/state', 'on'); // texte simple, sans JSON
  assert.equal(logs(device)[0].declencheur, 'auto');
  assert.equal(logs(device)[0].statut, 'EN_COURS');
});
