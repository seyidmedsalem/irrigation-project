const crypto = require('crypto');
let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET doit être défini (variable d\'environnement) en production.');
  }
  // En développement : secret aléatoire temporaire (les sessions expirent à chaque redémarrage)
  JWT_SECRET = crypto.randomBytes(48).toString('hex');
  console.warn('⚠️  JWT_SECRET non défini : utilisation d\'un secret temporaire. Définissez-le dans backend/.env');
}

// Helper pour signer et vérifier des tokens JWT en utilisant jsonwebtoken ou le module crypto natif
function signToken(payload, expiresInSeconds = 7 * 24 * 3600) {
  try {
    const jwt = require('jsonwebtoken');
    return jwt.sign(payload, JWT_SECRET, { expiresIn: expiresInSeconds });
  } catch {
    // Fallback natif sans dépendance externe
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const fullPayload = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
    const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${fullPayload}`).digest('base64url');
    return `${header}.${fullPayload}.${signature}`;
  }
}

function verifyToken(token) {
  try {
    const jwt = require('jsonwebtoken');
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    // Si jwt échoue ou module non installé, vérifier signature manuellement
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const [header, payload, signature] = parts;
      const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
      if (signature !== expectedSig) return null;

      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
        return null; // Expiré
      }
      return decoded;
    } catch {
      return null;
    }
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Accès non autorisé : Token manquant ou invalide' });
  }

  const token = authHeader.split(' ')[1];
  const decoded = verifyToken(token);

  if (!decoded) {
    return res.status(401).json({ error: 'Session expirée ou token invalide' });
  }

  req.user = decoded;
  next();
}

module.exports = {
  authMiddleware,
  signToken,
  verifyToken
};
