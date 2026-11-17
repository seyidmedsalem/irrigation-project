const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const dbPath = process.env.DB_FILE || path.join(__dirname, '../../database.sqlite');
const dbDir = path.dirname(path.resolve(dbPath));

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new DatabaseSync(path.resolve(dbPath));

// Enable foreign keys and WAL mode for better concurrency
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function initDatabase() {
  db.exec(`
    -- Table Utilisateurs
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      mot_de_passe_hash TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Table Appareils / Microcontrôleurs
    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      nom TEXT NOT NULL,
      device_key TEXT UNIQUE NOT NULL,
      emplacement TEXT DEFAULT 'Jardin',
      seuil_humidite REAL DEFAULT 35.0,
      mode TEXT DEFAULT 'auto',
      statut TEXT DEFAULT 'offline',
      derniere_connexion DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Table Mesures télémétriques
    CREATE TABLE IF NOT EXISTS measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL,
      humidite_sol REAL NOT NULL,
      temperature REAL,
      humidite_air REAL,
      horodatage DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
    );

    -- Table Historique des arrosages
    CREATE TABLE IF NOT EXISTS irrigation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL,
      debut DATETIME DEFAULT CURRENT_TIMESTAMP,
      fin DATETIME,
      duree INTEGER DEFAULT 0,
      declencheur TEXT DEFAULT 'auto',
      statut TEXT DEFAULT 'EN_COURS',
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
    );

    -- Table Plannings d'arrosage
    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL,
      heure TEXT NOT NULL,
      jours TEXT DEFAULT '1,2,3,4,5,6,7',
      duree INTEGER DEFAULT 15,
      actif INTEGER DEFAULT 1,
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
    );

    -- Table Alertes
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      lue INTEGER DEFAULT 0,
      horodatage DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
    );

    -- Index pour optimiser les requêtes temporelles
    CREATE INDEX IF NOT EXISTS idx_measurements_device_date ON measurements(device_id, horodatage DESC);
    CREATE INDEX IF NOT EXISTS idx_irrigation_logs_device_date ON irrigation_logs(device_id, debut DESC);
    CREATE INDEX IF NOT EXISTS idx_alerts_device_date ON alerts(device_id, horodatage DESC);
  `);

  console.log('[DATABASE] Schéma SQLite initialisé avec succès (' + dbPath + ')');
}

// Helper methods with sanitized parameter handling
const dbHelper = {
  db,
  initDatabase,
  queryAll: (sql, params = []) => {
    const stmt = db.prepare(sql);
    return stmt.all(...params);
  },
  queryOne: (sql, params = []) => {
    const stmt = db.prepare(sql);
    return stmt.get(...params);
  },
  run: (sql, params = []) => {
    const stmt = db.prepare(sql);
    const result = stmt.run(...params);
    return {
      changes: result.changes,
      lastInsertRowid: Number(result.lastInsertRowid)
    };
  },
  exec: (sql) => {
    db.exec(sql);
  }
};

module.exports = dbHelper;
