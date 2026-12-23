const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { api, broker, db, newUser, reset } = require('./helpers');
const { checkAndRunSchedules } = require('../src/services/schedulerService');

beforeEach(() => { reset(); db.run('DELETE FROM schedules'); });

const add = ({ token, device }, body) => api('POST', `/devices/${device.id}/schedules`, { token, body });
const commands = () => broker.published.map((m) => m.payload.cmd);
const MONDAY = new Date(2027, 0, 4, 7, 0); // lundi 4 janvier 2027, 07:00 (heure locale)
const SUNDAY = new Date(2027, 0, 3, 7, 0);

test('créer, modifier et supprimer un planning', async () => {
  const user = await newUser();
  const url = `/devices/${user.device.id}/schedules`;
  const { status, body } = await add(user, { heure: '07:00', duree: 500 });
  assert.equal(status, 201);
  assert.equal(body.schedule.duree, 30, 'durée plafonnée à 30 s');
  assert.equal(body.schedule.jours, '1,2,3,4,5,6,7');

  const updated = await api('PUT', `${url}/${body.schedule.id}`, { token: user.token, body: { actif: false } });
  assert.equal(updated.body.schedule.actif, 0);
  assert.equal(updated.body.schedule.heure, '07:00');

  await api('DELETE', `${url}/${body.schedule.id}`, { token: user.token });
  assert.deepEqual((await api('GET', url, { token: user.token })).body.schedules, []);
});

test('une heure mal écrite ou impossible est refusée, à la création comme à la modification', async () => {
  const user = await newUser();
  const { body } = await add(user, { heure: '23:59' });
  const url = `/devices/${user.device.id}/schedules`;
  for (const heure of ['7h', '7:00', '25:99', '24:00', '07:60']) {
    assert.equal((await add(user, { heure })).status, 400, `création ${heure}`);
    assert.equal((await api('PUT', `${url}/${body.schedule.id}`, { token: user.token, body: { heure } })).status, 400, `modification ${heure}`);
  }
  assert.equal((await add(user, {})).status, 400);
  const { schedules } = (await api('GET', url, { token: user.token })).body;
  assert.deepEqual(schedules.map((s) => s.heure), ['23:59']);
});

test('le planning démarre la pompe à l’heure, puis l’arrête après la durée prévue', async (t) => {
  const user = await newUser();
  await add(user, { heure: '07:00', jours: '1', duree: 20 });
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: MONDAY });

  checkAndRunSchedules();
  assert.deepEqual(broker.published[0].payload, { cmd: 'ON', duration: 20 });
  const log = () => db.queryOne('SELECT * FROM irrigation_logs WHERE device_id = ?', [user.device.id]);
  assert.equal(log().declencheur, 'planning');

  t.mock.timers.tick(19_999);
  assert.deepEqual(commands(), ['ON']);
  t.mock.timers.tick(1);
  assert.deepEqual(commands(), ['ON', 'OFF']);
  assert.equal(log().statut, 'TERMINE');
});

test('un ancien planning de 60 s est ramené à la limite de la pompe', async (t) => {
  const user = await newUser();
  await add(user, { heure: '07:00', jours: '1' });
  db.run('UPDATE schedules SET duree = 60'); // enregistré avant la limite de 30 s
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: MONDAY });
  checkAndRunSchedules();
  assert.equal(broker.published[0].payload.duration, 30);
  assert.equal(db.queryOne('SELECT duree FROM irrigation_logs WHERE device_id = ?', [user.device.id]).duree, 30);
  t.mock.timers.tick(30_000);
  assert.deepEqual(commands(), ['ON', 'OFF']);
});

test('rien ne démarre un autre jour, à une autre heure ou si le planning est désactivé', async (t) => {
  const user = await newUser();
  await add(user, { heure: '07:00', jours: '2,3' });
  await add(user, { heure: '07:01', jours: '1' });
  await add(user, { heure: '07:00', jours: '1', actif: false });
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: MONDAY });
  checkAndRunSchedules();
  assert.deepEqual(commands(), []);
});

test('le dimanche correspond au jour 7', async (t) => {
  const user = await newUser();
  await add(user, { heure: '07:00', jours: '7' });
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: SUNDAY });
  checkAndRunSchedules();
  assert.deepEqual(commands(), ['ON']);
});
