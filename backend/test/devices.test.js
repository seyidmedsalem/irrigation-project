const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { api, broker, db, newUser, reset } = require('./helpers');

beforeEach(reset);

test("un utilisateur n'accède jamais à l'appareil d'un autre", async () => {
  const alice = await newUser();
  const bob = await newUser();
  const base = `/devices/${alice.device.id}`;
  const requests = [
    ['GET', base], ['PUT', base, { nom: 'Volé' }], ['DELETE', base],
    ['GET', `${base}/measurements`], ['GET', `${base}/measurements/latest`], ['GET', `${base}/measurements/export`],
    ['GET', `${base}/stats`], ['GET', `${base}/irrigations`],
    ['POST', `${base}/pump`, { cmd: 'ON' }], ['PUT', `${base}/config`, { threshold: 1 }],
    ['GET', `${base}/schedules`], ['POST', `${base}/schedules`, { heure: '07:00' }]
  ];
  for (const [method, url, body] of requests) {
    assert.equal((await api(method, url, { token: bob.token, body })).status, 404, `${method} ${url}`);
  }
  assert.equal(broker.published.length, 0, "aucun ordre ne part vers l'ESP32");
  assert.deepEqual((await api('GET', base, { token: alice.token })).body.device, alice.device);
});

test('ajouter un appareil : valeurs par défaut, champs requis et clé unique', async () => {
  const { token } = await newUser();
  const create = (body) => api('POST', '/devices', { token, body });
  const res = await create({ nom: 'Serre', device_key: ' esp32-serre ' });
  assert.equal(res.status, 201);
  assert.equal(res.body.device.device_key, 'esp32-serre');
  assert.equal(res.body.device.seuil_humidite, 35);
  assert.equal(res.body.device.statut, 'offline');

  assert.equal((await create({ nom: 'Sans clé' })).status, 400);
  assert.equal((await create({ nom: 'Double', device_key: 'esp32-serre' })).status, 409);
});

test("changer le seuil l'enregistre et l'envoie à l'ESP32", async () => {
  const { token, device } = await newUser();
  const res = await api('PUT', `/devices/${device.id}/config`, { token, body: { threshold: 42 } });
  assert.equal(res.status, 200);
  assert.deepEqual(broker.published, [{
    topic: `irrigation/${device.device_key}/config`,
    payload: { threshold: 42, mode: 'auto' },
    options: { qos: 1, retain: true } // l'ESP32 la reçoit même s'il se reconnecte plus tard
  }]);
  assert.equal(db.queryOne('SELECT seuil_humidite AS s FROM devices WHERE id = ?', [device.id]).s, 42);
});

test('un seuil ou un mode invalide est refusé partout, sans rien envoyer', async () => {
  const { token, device } = await newUser();
  for (const seuil of ['abc', '', null, -1, 500]) {
    const label = JSON.stringify(seuil);
    assert.equal((await api('PUT', `/devices/${device.id}/config`, { token, body: { threshold: seuil } })).status, 400, `config ${label}`);
    assert.equal((await api('PUT', `/devices/${device.id}`, { token, body: { seuil_humidite: seuil } })).status, 400, `appareil ${label}`);
    assert.equal((await api('POST', '/devices', { token, body: { nom: 'X', device_key: 'refuse', seuil_humidite: seuil } })).status, 400, `création ${label}`);
  }
  assert.equal((await api('PUT', `/devices/${device.id}/config`, { token, body: { mode: 'turbo' } })).status, 400);
  assert.equal(broker.published.length, 0);
  assert.deepEqual((await api('GET', '/devices', { token })).body.devices, [device]);

  for (const body of [{ threshold: 0 }, { threshold: 100 }, { mode: 'manual' }]) {
    assert.equal((await api('PUT', `/devices/${device.id}/config`, { token, body })).status, 200);
  }
});

test("renommer un appareil n'envoie rien à l'ESP32", async () => {
  const { token, device } = await newUser();
  const res = await api('PUT', `/devices/${device.id}`, { token, body: { nom: 'Potager' } });
  assert.equal(res.body.device.nom, 'Potager');
  assert.equal(res.body.device.seuil_humidite, device.seuil_humidite);
  assert.equal(broker.published.length, 0);
});

test('supprimer un appareil supprime aussi ses données', async () => {
  const { token, device } = await newUser();
  db.run('INSERT INTO measurements (device_id, humidite_sol) VALUES (?, 40)', [device.id]);
  db.run("INSERT INTO schedules (device_id, heure) VALUES (?, '07:00')", [device.id]);
  assert.equal((await api('DELETE', `/devices/${device.id}`, { token })).status, 200);
  for (const table of ['measurements', 'schedules']) {
    assert.equal(db.queryOne(`SELECT COUNT(*) AS n FROM ${table} WHERE device_id = ?`, [device.id]).n, 0, table);
  }
});
