const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5001/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('irrigation_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  if (response.status === 401) {
    localStorage.removeItem('irrigation_token');
    localStorage.removeItem('irrigation_user');
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Erreur serveur (${response.status})`);
  }

  return data;
}

export const api = {
  // Auth
  login: (email, mot_de_passe) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, mot_de_passe }) }),
  register: (nom, email, mot_de_passe) => request('/auth/register', { method: 'POST', body: JSON.stringify({ nom, email, mot_de_passe }) }),
  getMe: () => request('/auth/me'),

  // Devices
  getDevices: () => request('/devices'),
  getDevice: (id) => request(`/devices/${id}`),
  createDevice: (data) => request('/devices', { method: 'POST', body: JSON.stringify(data) }),
  updateDevice: (id, data) => request(`/devices/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDevice: (id) => request(`/devices/${id}`, { method: 'DELETE' }),

  // Telemetry & Measurements
  getMeasurements: (id, timeframe = '24h') => request(`/devices/${id}/measurements?timeframe=${timeframe}`),
  getStats: (id) => request(`/devices/${id}/stats`),
  getLatestMeasurement: (id) => request(`/devices/${id}/measurements/latest`),
  // L'export est protégé par le token : on télécharge le fichier via fetch
  // (un simple lien ouvert dans un nouvel onglet n'enverrait pas l'en-tête Authorization).
  downloadCsv: async (id) => {
    const token = localStorage.getItem('irrigation_token');
    const response = await fetch(`${API_BASE_URL}/devices/${id}/measurements/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      throw new Error(`Export impossible (${response.status})`);
    }
    return response.blob();
  },

  // Pump & Config
  controlPump: (id, cmd, duration = 15) => request(`/devices/${id}/pump`, { method: 'POST', body: JSON.stringify({ cmd, duration }) }),
  updateConfig: (id, config) => request(`/devices/${id}/config`, { method: 'PUT', body: JSON.stringify(config) }),
  getIrrigationLogs: (id) => request(`/devices/${id}/irrigations`),

  // Schedules
  getSchedules: (id) => request(`/devices/${id}/schedules`),
  createSchedule: (id, schedule) => request(`/devices/${id}/schedules`, { method: 'POST', body: JSON.stringify(schedule) }),
  updateSchedule: (id, scheduleId, schedule) => request(`/devices/${id}/schedules/${scheduleId}`, { method: 'PUT', body: JSON.stringify(schedule) }),
  deleteSchedule: (id, scheduleId) => request(`/devices/${id}/schedules/${scheduleId}`, { method: 'DELETE' }),

  // Alerts
  getAlerts: () => request('/alerts'),
  markAlertRead: (id) => request(`/alerts/${id}/read`, { method: 'PUT' }),
  markAllAlertsRead: () => request('/alerts/read-all', { method: 'POST' }),

  // Weather bonus
  getWeather: () => request('/weather')
};
