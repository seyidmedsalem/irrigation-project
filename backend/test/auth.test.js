const { test } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, fromDevice, newUser } = require('./helpers');
const { signToken } = require('../src/middlewares/auth');

test("l'inscription crée un compte, un jeton et un appareil par défaut", async () => {
  const res = await api('POST', '/auth/register', {
    body: { nom: ' Seyid ', email: ' Seyid@Test.Local ', mot_de_passe: 'motdepasse' }
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.nom, 'Seyid');
  assert.equal(res.body.user.email, 'seyid@test.local');

  const { body } = await api('GET', '/devices', { token: res.body.token });
  assert.equal(body.devices.length, 1);
  assert.equal(body.devices[0].seuil_humidite, 35);
  assert.equal(body.devices[0].mode, 'auto');
});

test('le mot de passe est haché et jamais renvoyé', async () => {
  const { email, token } = await newUser();
  const row = db.queryOne('SELECT mot_de_passe_hash FROM users WHERE email = ?', [email]);
  assert.match(row.mot_de_passe_hash, /^(\$2|scrypt:)/);

  const me = await api('GET', '/auth/me', { token });
  assert.equal(me.body.user.email, email);
  assert.ok(!('mot_de_passe_hash' in me.body.user));
});

test("l'inscription refuse les données invalides et les doublons", async () => {
  const { email } = await newUser();
  const register = (body) => api('POST', '/auth/register', { body });
  assert.equal((await register({ nom: 'A', email: 'a@test.local' })).status, 400);
  assert.equal((await register({ nom: 'A', email: 'a@test.local', mot_de_passe: '12345' })).status, 400);
  assert.equal((await register({ nom: 'A', email: email.toUpperCase(), mot_de_passe: 'motdepasse' })).status, 409);
});

test('la connexion répond pareil pour un compte inconnu et un mauvais mot de passe', async () => {
  const { email } = await newUser();
  const login = (mail, mot_de_passe) => api('POST', '/auth/login', { body: { email: mail, mot_de_passe } });
  assert.equal((await login(email, 'motdepasse')).status, 200);

  const wrong = await login(email, 'mauvais');
  const unknown = await login('inconnu@test.local', 'motdepasse');
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong, unknown);
});

test('les routes protégées refusent un jeton absent, falsifié ou expiré', async () => {
  const { token } = await newUser();
  const [header, , signature] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ id: 1, role: 'admin' })).toString('base64url');
  for (const bad of [undefined, 'nimporte.quoi', `${header}.${forged}.${signature}`, signToken({ id: 1 }, -10)]) {
    assert.equal((await api('GET', '/devices', { token: bad })).status, 401);
  }
});

test("l'inscription fonctionne même si la clé de l'appareil par défaut est déjà prise", async () => {
  await newUser();
  const nextId = db.queryOne('SELECT MAX(id) AS id FROM users').id + 1;
  const taken = `esp32-garden-${String(nextId).padStart(2, '0')}`;
  fromDevice(taken, 'data', { soil: 50 }); // un ESP32 s'est déjà annoncé avec cette clé

  const { token, device } = await newUser();
  assert.ok(token);
  assert.notEqual(device.device_key, taken);
});

test("une inscription qui échoue ne laisse pas de compte à moitié créé", async (t) => {
  t.mock.method(console, 'error', () => {});
  const body = { nom: 'Test', email: 'panne@test.local', mot_de_passe: 'motdepasse' };
  db.exec("CREATE TRIGGER panne BEFORE INSERT ON devices BEGIN SELECT RAISE(ABORT, 'panne simulée'); END");
  assert.equal((await api('POST', '/auth/register', { body })).status, 500);
  db.exec('DROP TRIGGER panne');
  assert.equal((await api('POST', '/auth/register', { body })).status, 201);
});
