// La base SQLite stocke les dates en UTC au format "AAAA-MM-JJ HH:MM:SS" (sans fuseau).
// Sans le "Z", le navigateur les lirait comme une heure locale : on le rajoute ici.
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const text = String(value);
  const isSqlite = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text);
  const date = new Date(isSqlite ? text.replace(' ', 'T') + 'Z' : text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value) {
  const d = parseDate(value);
  return d ? d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '--';
}

export function formatTime(value) {
  const d = parseDate(value);
  return d ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '--';
}

// "il y a 5 min", "il y a 2 h"...
export function formatRelative(value) {
  const d = parseDate(value);
  if (!d) return '--';
  const sec = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (sec < 60) return "à l'instant";
  if (sec < 3600) return `il y a ${Math.floor(sec / 60)} min`;
  if (sec < 86400) return `il y a ${Math.floor(sec / 3600)} h`;
  return `il y a ${Math.floor(sec / 86400)} j`;
}

export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${m} min ${rest} s` : `${m} min`;
}
