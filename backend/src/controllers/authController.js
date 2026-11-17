const crypto = require('crypto');
const db = require('../config/db');
const { signToken } = require('../middlewares/auth');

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

function comparePassword(password, storedHash) {
  try {
    const bcrypt = require('bcryptjs');
    if (storedHash.startsWith('$2')) {
      return bcrypt.compareSync(password, storedHash);
    }
  } catch {
    // Continue to fallback check
  }

  if (storedHash.startsWith('scrypt:')) {
    const [, salt, originalHash] = storedHash.split(':');
    const testHash = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(testHash), Buffer.from(originalHash));
  }

  return false;
}

const authController = {
  register: (req, res) => {
    try {
      const { nom, email, mot_de_passe } = req.body;

      if (!nom || !email || !mot_de_passe) {
        return res.status(400).json({ error: 'Tous les champs (nom, email, mot de passe) sont obligatoires.' });
      }

      if (mot_de_passe.length < 6) {
        return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
      }

      const existingUser = db.queryOne('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()]);
      if (existingUser) {
        return res.status(409).json({ error: 'Cet email est déjà associé à un compte.' });
      }

      const hashedPassword = hashPassword(mot_de_passe);
      const result = db.run(
        'INSERT INTO users (nom, email, mot_de_passe_hash, role) VALUES (?, ?, ?, ?)',
        [nom.trim(), email.toLowerCase().trim(), hashedPassword, 'user']
      );

      const userId = result.lastInsertRowid;

      // Création automatique d'un appareil par défaut pour l'utilisateur
      const defaultDeviceKey = `esp32-garden-${userId.toString().padStart(2, '0')}`;
      db.run(
        'INSERT INTO devices (user_id, nom, device_key, emplacement, seuil_humidite, mode, statut) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [userId, 'Jardin Principal', defaultDeviceKey, 'Extérieur Sud', 35.0, 'auto', 'offline']
      );

      const token = signToken({ id: userId, email: email.toLowerCase().trim(), nom: nom.trim(), role: 'user' });

      return res.status(201).json({
        message: 'Inscription réussie',
        token,
        user: { id: userId, nom: nom.trim(), email: email.toLowerCase().trim(), role: 'user' }
      });
    } catch (err) {
      console.error('[AUTH ERROR] Register:', err);
      return res.status(500).json({ error: 'Erreur interne du serveur lors de l\'inscription.' });
    }
  },

  login: (req, res) => {
    try {
      const { email, mot_de_passe } = req.body;

      if (!email || !mot_de_passe) {
        return res.status(400).json({ error: 'Veuillez saisir votre email et votre mot de passe.' });
      }

      const user = db.queryOne('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
      if (!user) {
        return res.status(401).json({ error: 'Identifiants incorrects.' });
      }

      const isMatch = comparePassword(mot_de_passe, user.mot_de_passe_hash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Identifiants incorrects.' });
      }

      const token = signToken({ id: user.id, email: user.email, nom: user.nom, role: user.role });

      return res.json({
        message: 'Connexion réussie',
        token,
        user: { id: user.id, nom: user.nom, email: user.email, role: user.role }
      });
    } catch (err) {
      console.error('[AUTH ERROR] Login:', err);
      return res.status(500).json({ error: 'Erreur interne lors de la connexion.' });
    }
  },

  me: (req, res) => {
    try {
      const user = db.queryOne('SELECT id, nom, email, role, date_creation FROM users WHERE id = ?', [req.user.id]);
      if (!user) {
        return res.status(404).json({ error: 'Utilisateur non trouvé.' });
      }
      return res.json({ user });
    } catch (err) {
      return res.status(500).json({ error: 'Erreur lors de la récupération du profil.' });
    }
  }
};

module.exports = authController;
