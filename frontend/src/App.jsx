import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './context/AuthContext';
import { io } from 'socket.io-client';
import { api } from './services/api';

import Navbar from './components/Navbar';
import SoilGauge from './components/SoilGauge';
import PumpControl from './components/PumpControl';
import MetricsCard from './components/MetricsCard';
import HistoryChart from './components/HistoryChart';
import IrrigationLogsTable from './components/IrrigationLogsTable';
import SchedulesModal from './components/SchedulesModal';
import DeviceSettingsModal from './components/DeviceSettingsModal';
import AlertsList from './components/AlertsList';
import StatsSummary from './components/StatsSummary';
import Toasts from './components/Toasts';

export default function App() {
  const { user, login, register, logout, isAuthenticated, loading: authLoading } = useAuth();

  // Auth Form State
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authError, setAuthError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Application Data State
  const [devices, setDevices] = useState([]);
  const [activeDevice, setActiveDevice] = useState(null);
  const [measurements, setMeasurements] = useState([]);
  const [latestData, setLatestData] = useState(null);
  const [logs, setLogs] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);
  const [weather, setWeather] = useState(null);

  // UI Modals State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSchedulesOpen, setIsSchedulesOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [timeframe, setTimeframe] = useState('24h');
  const [isPumpActive, setIsPumpActive] = useState(false);
  const [pumpSince, setPumpSince] = useState(null);
  const [pumpDuration, setPumpDuration] = useState(null);
  const [stats, setStats] = useState(null);
  const [waterLevelOk, setWaterLevelOk] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [toasts, setToasts] = useState([]);
  const timeframeRef = useRef(timeframe);
  timeframeRef.current = timeframe;

  // Notifications éphémères (remplacent les fenêtres alert())
  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => dismissToast(id), 5000);
  }, [dismissToast]);

  // Met à jour l'état de la pompe + le chronomètre associé
  const applyPumpState = useCallback((active, duration = null) => {
    setIsPumpActive((wasActive) => {
      if (active && !wasActive) {
        setPumpSince(Date.now());
        setPumpDuration(duration);
      } else if (active && duration !== null) {
        // Le message temps réel peut arriver avant la réponse de l'API :
        // on complète alors la durée prévue sans relancer le chronomètre.
        setPumpDuration(duration);
      }
      if (!active) {
        setPumpSince(null);
        setPumpDuration(null);
      }
      return active;
    });
  }, []);

  const loadStats = useCallback(async (deviceId) => {
    if (!deviceId) return;
    try {
      setStats(await api.getStats(deviceId));
    } catch {
      // Les statistiques sont secondaires : on garde les anciennes en cas d'échec
    }
  }, []);

  // 1. Fetch user devices
  const loadDevices = useCallback(async () => {
    try {
      const res = await api.getDevices();
      setDevices(res.devices || []);
      if (res.devices && res.devices.length > 0 && !activeDevice) {
        setActiveDevice(res.devices[0]);
      }
    } catch (err) {
      console.error('Erreur chargement appareils:', err);
    }
  }, [activeDevice]);

  // 2. Fetch active device telemetry & details
  const loadDeviceData = useCallback(async (deviceId) => {
    if (!deviceId) return;
    try {
      const [measRes, latestRes, logsRes, schedRes, alertsRes, weatherRes] = await Promise.all([
        api.getMeasurements(deviceId, timeframe).catch(() => ({ measurements: [] })),
        api.getLatestMeasurement(deviceId).catch(() => ({ measurement: null })),
        api.getIrrigationLogs(deviceId).catch(() => ({ logs: [] })),
        api.getSchedules(deviceId).catch(() => ({ schedules: [] })),
        api.getAlerts().catch(() => ({ alerts: [], unreadCount: 0 })),
        api.getWeather().catch(() => null)
      ]);

      setMeasurements(measRes.measurements || []);
      setLatestData(latestRes.measurement);
      setLogs(logsRes.logs || []);
      setSchedules(schedRes.schedules || []);
      setAlerts(alertsRes.alerts || []);
      setUnreadAlertsCount(alertsRes.unreadCount || 0);
      if (weatherRes) setWeather(weatherRes);
      loadStats(deviceId);
    } catch (err) {
      console.error('Erreur chargement données appareil:', err);
    }
  }, [timeframe, loadStats]);

  // Initial load when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadDevices();
    }
  }, [isAuthenticated, loadDevices]);

  // Reload telemetry when active device or timeframe changes
  useEffect(() => {
    if (activeDevice) {
      loadDeviceData(activeDevice.id);
    }
  }, [activeDevice, timeframe, loadDeviceData]);

  // 3. Real-time updates via Socket.io / WebSocket
  useEffect(() => {
    let socket;
    try {
      {
        socket = io(import.meta.env?.VITE_API_BASE_URL?.replace('/api', '') || 'http://localhost:5001');

        socket.on('disconnect', () => setIsLive(false));

        socket.on('connect', () => {
          setIsLive(true);
          if (activeDevice) {
            socket.emit('subscribe:device', activeDevice.device_key);
          }
        });

        socket.on('measurement:new', ({ deviceId, data }) => {
          // deviceId contient la clé de l'appareil (device_key) envoyée par le backend
          if (!activeDevice || activeDevice.device_key === deviceId) {
            setLatestData((prev) => ({
              ...prev,
              humidite_sol: data.soil,
              temperature: data.temp,
              humidite_air: data.hum,
              horodatage: data.timestamp
            }));

            // Seule la vue "1h (direct)" ajoute chaque mesure au graphique ;
            // les autres périodes affichent des moyennes calculées par le backend.
            if (timeframeRef.current === '1h') {
              setMeasurements((prev) => [
                ...prev.slice(-299),
                {
                  horodatage: data.timestamp,
                  humidite_sol: data.soil,
                  temperature: data.temp,
                  humidite_air: data.hum
                }
              ]);
            }

            if (data.waterLevelOk !== undefined) {
              setWaterLevelOk(data.waterLevelOk);
            }
            if (data.pumpActive !== undefined) {
              applyPumpState(data.pumpActive);
            }
          }
        });

        socket.on('pump:state', ({ deviceId, state }) => {
          if (activeDevice && activeDevice.device_key !== deviceId) return;
          applyPumpState(state === 'ON');
          // Recharger le journal d'arrosage et le résumé 24 h
          if (activeDevice) {
            api.getIrrigationLogs(activeDevice.id).then((res) => setLogs(res.logs || [])).catch(() => {});
            loadStats(activeDevice.id);
          }
        });

        socket.on('device:status', ({ deviceId, status }) => {
          setDevices((prev) =>
            prev.map((d) => (d.device_key === deviceId ? { ...d, statut: status } : d))
          );
          if (activeDevice?.device_key === deviceId) {
            setActiveDevice((prev) => (prev ? { ...prev, statut: status } : null));
          }
        });

        socket.on('alert:new', (newAlert) => {
          setAlerts((prev) => [newAlert, ...prev]);
          setUnreadAlertsCount((c) => c + 1);
          notify(newAlert.message, 'warning');
        });
      }
    } catch (e) {
      console.warn('Socket.io non initialisé en local:', e);
    }

    return () => {
      if (socket) socket.disconnect();
    };
    // On ne recrée la connexion que si l'appareil sélectionné change réellement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDevice?.id, activeDevice?.device_key, applyPumpState, loadStats, notify]);

  // Rafraîchissement périodique des vues agrégées (graphique + résumé)
  useEffect(() => {
    if (!activeDevice?.id) return undefined;
    const timer = setInterval(() => {
      if (timeframeRef.current !== '1h') {
        api.getMeasurements(activeDevice.id, timeframeRef.current)
          .then((res) => setMeasurements(res.measurements || []))
          .catch(() => {});
      }
      loadStats(activeDevice.id);
    }, 60000);
    return () => clearInterval(timer);
  }, [activeDevice?.id, loadStats]);

  // Handlers
  const handleTogglePump = async (cmd, duration) => {
    if (!activeDevice) return;
    try {
      const res = await api.controlPump(activeDevice.id, cmd, duration);
      applyPumpState(cmd === 'ON', cmd === 'ON' ? duration : null);
      if (res.mqttSent === false) {
        notify("Commande enregistrée, mais l'appareil n'est pas joignable (broker MQTT déconnecté).", 'warning');
      } else {
        notify(cmd === 'ON' ? `Arrosage lancé pour ${duration} secondes.` : 'Arrosage arrêté.', 'success');
      }
    } catch (err) {
      notify(`Erreur : ${err.message}`, 'error');
    }
  };

  const handleToggleMode = async (mode) => {
    if (!activeDevice) return;
    try {
      await api.updateConfig(activeDevice.id, { mode });
      setActiveDevice({ ...activeDevice, mode });
      notify(mode === 'auto' ? 'Mode automatique activé.' : 'Mode manuel activé.', 'success');
    } catch (err) {
      notify(`Erreur : ${err.message}`, 'error');
    }
  };

  const handleUpdateDevice = async (id, data) => {
    try {
      const res = await api.updateDevice(id, data);
      setActiveDevice(res.device);
      setDevices(devices.map((d) => (d.id === id ? res.device : d)));
      notify('Paramètres enregistrés.', 'success');
    } catch (err) {
      notify(`Erreur : ${err.message}`, 'error');
    }
  };

  const handleCreateSchedule = async (scheduleData) => {
    if (!activeDevice) return;
    try {
      const res = await api.createSchedule(activeDevice.id, scheduleData);
      setSchedules([...schedules, res.schedule]);
    } catch (err) {
      notify(`Erreur : ${err.message}`, 'error');
    }
  };

  const handleToggleSchedule = async (scheduleId, actif) => {
    if (!activeDevice) return;
    try {
      const res = await api.updateSchedule(activeDevice.id, scheduleId, { actif });
      setSchedules(schedules.map((s) => (s.id === scheduleId ? res.schedule : s)));
    } catch (err) {
      notify(`Erreur : ${err.message}`, 'error');
    }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    if (!activeDevice) return;
    try {
      await api.deleteSchedule(activeDevice.id, scheduleId);
      setSchedules(schedules.filter((s) => s.id !== scheduleId));
    } catch (err) {
      notify(`Erreur : ${err.message}`, 'error');
    }
  };

  const handleMarkAlertRead = async (alertId) => {
    try {
      await api.markAlertRead(alertId);
      setAlerts(alerts.map((a) => (a.id === alertId ? { ...a, lue: 1 } : a)));
      setUnreadAlertsCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAlertsRead = async () => {
    try {
      await api.markAllAlertsRead();
      setAlerts(alerts.map((a) => ({ ...a, lue: 1 })));
      setUnreadAlertsCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportCsv = async () => {
    if (!activeDevice) return;
    try {
      const blob = await api.downloadCsv(activeDevice.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `mesures_${activeDevice.device_key}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      notify('Export CSV téléchargé.', 'success');
    } catch (err) {
      notify(`Erreur : ${err.message}`, 'error');
    }
  };

  // Auth Submit
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSubmittingAuth(true);
    try {
      if (authMode === 'login') {
        await login(authEmail, authPassword);
      } else {
        await register(authName, authEmail, authPassword);
      }
    } catch (err) {
      setAuthError(err.message || "Erreur d'authentification");
    } finally {
      setSubmittingAuth(false);
    }
  };

  const fillDemoAccount = () => {
    setAuthEmail('admin@irrigation.io');
    setAuthPassword('password123');
  };

  // If loading auth state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex items-center gap-3">
          <span className="animate-spin text-2xl">🌱</span>
          <span className="text-sm font-semibold">Initialisation du système...</span>
        </div>
      </div>
    );
  }

  // If unauthenticated: Show Auth Screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl">
          <div className="text-center mb-6">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-3xl shadow-xl shadow-emerald-500/20 mb-3">
              🌱
            </div>
            <h2 className="text-2xl font-black text-white">SmartIrrig IoT</h2>
            <p className="text-xs text-slate-400 mt-1">
              Supervision et arrosage intelligent automatisé
            </p>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs text-center font-medium">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Nom complet</label>
                <input
                  type="text"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  required
                  placeholder="Jean Dupont"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Adresse Email</label>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
                placeholder="admin@irrigation.io"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Mot de passe</label>
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm tracking-wide transition shadow-lg shadow-emerald-600/25 active:scale-[0.98]"
            >
              {submittingAuth
                ? 'Connexion en cours...'
                : authMode === 'login'
                ? 'Se connecter au Dashboard'
                : 'Créer mon compte'}
            </button>
          </form>

          {/* Quick Demo Fill Button */}
          <div className="mt-4 pt-4 border-t border-slate-800 text-center">
            <button
              type="button"
              onClick={fillDemoAccount}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold"
            >
              ⚡ Remplir avec le compte démo (admin@irrigation.io)
            </button>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setAuthError('');
              }}
              className="text-xs text-slate-400 hover:text-white"
            >
              {authMode === 'login'
                ? 'Pas encore de compte ? S\'inscrire'
                : 'Déjà un compte ? Se connecter'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Dashboard View
  const currentSoil = latestData?.humidite_sol ?? 42.5;
  const currentTemp = latestData?.temperature ?? 24.2;
  const currentHum = latestData?.humidite_air ?? 56.0;

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Navbar
        user={user}
        devices={devices}
        activeDevice={activeDevice}
        onSelectDevice={setActiveDevice}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenSchedules={() => setIsSchedulesOpen(true)}
        onOpenAlerts={() => setIsAlertsOpen(true)}
        unreadAlertsCount={unreadAlertsCount}
        onLogout={logout}
        isLive={isLive}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 space-y-6">
        {/* Weather & Advice Banner */}
        {weather && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 to-slate-900 border border-emerald-500/20 shadow-md">
            <div className="flex items-center gap-3">
              <span className="text-2xl">☀️</span>
              <div>
                <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  Météo locale ({weather.location})
                </div>
                <div className="text-sm font-semibold text-white">
                  {weather.temp}°C, {weather.condition} — {weather.advice}
                </div>
              </div>
            </div>
            <div className="mt-2 sm:mt-0 text-xs font-mono px-3 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              Risque de pluie : {weather.rainProbability}%
            </div>
          </div>
        )}

        {/* Top Row: Soil Gauge, Pump Control & Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Soil Moisture Gauge */}
          <SoilGauge
            value={currentSoil}
            threshold={activeDevice?.seuil_humidite || 35}
            isPumpActive={isPumpActive}
          />

          {/* Pump Control Card */}
          <PumpControl
            isPumpActive={isPumpActive}
            mode={activeDevice?.mode || 'auto'}
            onTogglePump={handleTogglePump}
            onToggleMode={handleToggleMode}
            pumpSince={pumpSince}
            pumpDuration={pumpDuration}
          />

          {/* Key Metrics */}
          <div className="lg:col-span-1">
            <MetricsCard
              temperature={currentTemp}
              humidityAir={currentHum}
              waterLevelOk={waterLevelOk}
              status={activeDevice?.statut || 'online'}
              lastSeen={activeDevice?.derniere_connexion}
            />
          </div>
        </div>

        {/* Résumé des dernières 24 heures */}
        <StatsSummary stats={stats} />

        {/* Middle Row: Historical Line Chart with Filters & CSV Export */}
        <HistoryChart
          measurements={measurements}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          onExportCsv={handleExportCsv}
          threshold={activeDevice?.seuil_humidite || 35}
        />

        {/* Bottom Row: Irrigation Logs Table */}
        <IrrigationLogsTable logs={logs} />
      </main>

      {/* Modals & Drawers */}
      <DeviceSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        device={activeDevice}
        onUpdateDevice={handleUpdateDevice}
      />

      <SchedulesModal
        isOpen={isSchedulesOpen}
        onClose={() => setIsSchedulesOpen(false)}
        schedules={schedules}
        onCreateSchedule={handleCreateSchedule}
        onToggleSchedule={handleToggleSchedule}
        onDeleteSchedule={handleDeleteSchedule}
      />

      <Toasts toasts={toasts} onDismiss={dismissToast} />

      <AlertsList
        isOpen={isAlertsOpen}
        onClose={() => setIsAlertsOpen(false)}
        alerts={alerts}
        onMarkRead={handleMarkAlertRead}
        onMarkAllRead={handleMarkAllAlertsRead}
      />
    </div>
  );
}
