import React from 'react';

export default function Navbar({
  user,
  devices = [],
  activeDevice,
  onSelectDevice,
  onOpenSettings,
  onOpenSchedules,
  onOpenAlerts,
  unreadAlertsCount = 0,
  onLogout,
  isLive = false
}) {
  return (
    <header className="sticky top-0 z-40 w-full bg-slate-950/80 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-8 py-3.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand / Logo */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-xl shadow-lg shadow-emerald-500/20">
            🌱
          </div>
          <div>
            <h1 className="text-base font-black tracking-tight text-white flex items-center gap-1.5">
              Smart<span className="text-emerald-400">Irrig</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                IoT ESP32
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Arrosage Intelligent & Supervision Télémétrique
            </p>
          </div>
        </div>

        {/* Device Switcher */}
        {devices.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={activeDevice?.id || ''}
                onChange={(e) => {
                  const dev = devices.find((d) => d.id === Number(e.target.value));
                  if (dev) onSelectDevice(dev);
                }}
                className="appearance-none bg-slate-900 border border-slate-700/80 text-white text-xs font-semibold rounded-xl pl-3 pr-8 py-2 focus:border-emerald-500 focus:outline-none cursor-pointer"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.statut === 'online' ? '🟢' : '⚪'} {d.nom} ({d.device_key})
                  </option>
                ))}
              </select>
              <span className="absolute right-2.5 top-2.5 pointer-events-none text-slate-400 text-xs">
                ▼
              </span>
            </div>
          </div>
        )}

        {/* Navigation Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Indicateur de liaison temps réel (WebSocket) */}
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold ${
              isLive
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
            title={isLive ? 'Les mesures arrivent en direct' : 'Connexion temps réel interrompue'}
          >
            <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
            {isLive ? 'En direct' : 'Hors direct'}
          </span>
          {/* Schedules Modal Button */}
          <button
            onClick={onOpenSchedules}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition"
            title="Gérer les plannings d'arrosage"
          >
            ⏰
          </button>

          {/* Settings Modal Button */}
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition"
            title="Paramètres de l'appareil"
          >
            ⚙️
          </button>

          {/* Alerts Bell Button */}
          <button
            onClick={onOpenAlerts}
            className="relative p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition"
            title="Alertes & Notifications"
          >
            🔔
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-md">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          {/* User profile & Logout */}
          <div className="hidden md:flex items-center pl-2 border-l border-slate-800 gap-2">
            <span className="text-xs font-medium text-slate-300 truncate max-w-[120px]">
              {user?.nom || 'Utilisateur'}
            </span>
            <button
              onClick={onLogout}
              className="text-xs text-slate-400 hover:text-rose-400 font-semibold transition px-2 py-1 rounded-lg hover:bg-slate-900"
              title="Déconnexion"
            >
              Quitter
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
