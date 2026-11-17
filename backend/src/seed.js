const db = require('./config/db');
const crypto = require('crypto');

function hashPassword(password) {
  try {
    const bcrypt = require('bcryptjs');
    return bcrypt.hashSync(password, 10);
  } catch {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `scrypt:${salt}:${hash}`;
  }
}

console.log('[SEED] Initialisation et injection des données de test...');

// 1. Initialiser la structure de la base
db.initDatabase();

// 2. Créer ou récupérer l'utilisateur de démonstration
let demoUser = db.queryOne('SELECT id FROM users WHERE email = ?', ['admin@irrigation.io']);
let userId;

if (!demoUser) {
  const pwdHash = hashPassword('password123');
  const res = db.run(
    'INSERT INTO users (nom, email, mot_de_passe_hash, role) VALUES (?, ?, ?, ?)',
    ['Professeur IoT', 'admin@irrigation.io', pwdHash, 'admin']
  );
  userId = res.lastInsertRowid;
  console.log(`[SEED] Utilisateur créé : admin@irrigation.io / password123 (ID: ${userId})`);
} else {
  userId = demoUser.id;
  console.log(`[SEED] Utilisateur existant (ID: ${userId})`);
}

// 3. Créer ou récupérer l'appareil de démonstration
let demoDevice = db.queryOne('SELECT id FROM devices WHERE device_key = ?', ['esp32-garden-01']);
let deviceId;

if (!demoDevice) {
  const res = db.run(
    'INSERT INTO devices (user_id, nom, device_key, emplacement, seuil_humidite, mode, statut, derniere_connexion) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)',
    [userId, 'Potager & Serre Connectée', 'esp32-garden-01', 'Balcon / Serre Sud', 35.0, 'auto', 'online']
  );
  deviceId = res.lastInsertRowid;
  console.log(`[SEED] Appareil créé : esp32-garden-01 (ID: ${deviceId})`);
} else {
  deviceId = demoDevice.id;
  console.log(`[SEED] Appareil existant (ID: ${deviceId})`);
}

// 4. Injecter des mesures historiques sur les dernières 48 heures si la table est vide
const existingCount = db.queryOne('SELECT COUNT(*) as count FROM measurements WHERE device_id = ?', [deviceId]);
if (existingCount.count < 10) {
  console.log('[SEED] Génération de 48 mesures historiques pour les graphiques...');
  const now = Date.now();
  for (let i = 48; i >= 0; i--) {
    const timestampMs = now - (i * 60 * 60 * 1000); // 1 mesure par heure
    const isoDate = new Date(timestampMs).toISOString().replace('T', ' ').substring(0, 19);

    // Humidité simulant un cycle d'arrosage réaliste
    const cycle = (i % 12);
    const soil = +(28 + Math.sin(cycle / 2) * 15 + Math.random() * 4).toFixed(1);
    const temp = +(19 + Math.sin(i / 4) * 6 + Math.random() * 2).toFixed(1);
    const hum = +(50 + Math.cos(i / 4) * 15 + Math.random() * 3).toFixed(1);

    db.run(
      'INSERT INTO measurements (device_id, humidite_sol, temperature, humidite_air, horodatage) VALUES (?, ?, ?, ?, ?)',
      [deviceId, soil, temp, hum, isoDate]
    );
  }
  console.log('[SEED] 48 mesures injectées avec succès.');
}

// 5. Injecter des logs d'arrosage
const logsCount = db.queryOne('SELECT COUNT(*) as count FROM irrigation_logs WHERE device_id = ?', [deviceId]);
if (logsCount.count === 0) {
  console.log('[SEED] Injection des journaux d\'arrosage passés...');
  const logs = [
    { offsetHours: 36, duration: 25, trigger: 'auto', status: 'TERMINE' },
    { offsetHours: 24, duration: 15, trigger: 'planning', status: 'TERMINE' },
    { offsetHours: 12, duration: 30, trigger: 'manuel', status: 'TERMINE' },
    { offsetHours: 3, duration: 20, trigger: 'auto', status: 'TERMINE' }
  ];

  for (const l of logs) {
    const startDate = new Date(Date.now() - l.offsetHours * 3600 * 1000).toISOString().replace('T', ' ').substring(0, 19);
    const endDate = new Date(Date.now() - l.offsetHours * 3600 * 1000 + l.duration * 1000).toISOString().replace('T', ' ').substring(0, 19);

    db.run(
      'INSERT INTO irrigation_logs (device_id, debut, fin, duree, declencheur, statut) VALUES (?, ?, ?, ?, ?, ?)',
      [deviceId, startDate, endDate, l.duration, l.trigger, l.status]
    );
  }
}

// 6. Injecter des plannings
const schedulesCount = db.queryOne('SELECT COUNT(*) as count FROM schedules WHERE device_id = ?', [deviceId]);
if (schedulesCount.count === 0) {
  console.log('[SEED] Injection des plannings d\'arrosage recommandés...');
  db.run(
    'INSERT INTO schedules (device_id, heure, jours, duree, actif) VALUES (?, ?, ?, ?, ?)',
    [deviceId, '07:00', '1,2,3,4,5,6,7', 20, 1]
  );
  db.run(
    'INSERT INTO schedules (device_id, heure, jours, duree, actif) VALUES (?, ?, ?, ?, ?)',
    [deviceId, '20:30', '1,3,5', 15, 1]
  );
}

// 7. Injecter des alertes d'exemple
const alertsCount = db.queryOne('SELECT COUNT(*) as count FROM alerts WHERE device_id = ?', [deviceId]);
if (alertsCount.count === 0) {
  console.log('[SEED] Injection des alertes de test...');
  const pastDate1 = new Date(Date.now() - 12 * 3600 * 1000).toISOString().replace('T', ' ').substring(0, 19);
  const pastDate2 = new Date(Date.now() - 1 * 3600 * 1000).toISOString().replace('T', ' ').substring(0, 19);

  db.run(
    'INSERT INTO alerts (device_id, type, message, lue, horodatage) VALUES (?, ?, ?, ?, ?)',
    [deviceId, 'sol_trop_sec', 'Humidité du sol descendue sous le seuil critique (28% < 35%).', 1, pastDate1]
  );
  db.run(
    'INSERT INTO alerts (device_id, type, message, lue, horodatage) VALUES (?, ?, ?, ?, ?)',
    [deviceId, 'info', 'Système d\'arrosage démarré avec succès. Surveillance active.', 0, pastDate2]
  );
}

console.log('======================================================');
console.log('  SEED TERMINÉ AVEC SUCCÈS !');
console.log('  Email de test : admin@irrigation.io');
console.log('  Mot de passe  : password123');
console.log('  Appareil      : esp32-garden-01');
console.log('======================================================');
