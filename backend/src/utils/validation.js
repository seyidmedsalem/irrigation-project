// Limite de sécurité de l'ESP32 (MAX_PUMP_RUN_MS dans le firmware)
const MAX_PUMP_SECONDS = 30;
const DEFAULT_PUMP_SECONDS = 15;

const MODES = ['auto', 'manual'];

/** Renvoie un message d'erreur, ou null si les réglages fournis sont valides. */
function configError({ seuil, mode }) {
  if (seuil !== undefined) {
    const isNumber = typeof seuil === 'number' || (typeof seuil === 'string' && seuil.trim() !== '');
    if (!isNumber || !(Number(seuil) >= 0 && Number(seuil) <= 100)) {
      return 'Le seuil d\'humidité doit être un nombre entre 0 et 100.';
    }
  }
  if (mode !== undefined && !MODES.includes(mode)) {
    return 'Le mode doit être "auto" ou "manual".';
  }
  return null;
}

/** Heure au format HH:MM, de 00:00 à 23:59. */
function isValidTime(heure) {
  return typeof heure === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(heure);
}

/** Ramène une durée d'arrosage entre `min` et la limite de l'ESP32 ; 15 s si elle est absente ou illisible. */
function pumpSeconds(value, min) {
  const seconds = Number(value);
  return seconds ? Math.min(Math.max(seconds, min), MAX_PUMP_SECONDS) : DEFAULT_PUMP_SECONDS;
}

module.exports = { MAX_PUMP_SECONDS, configError, isValidTime, pumpSeconds };
