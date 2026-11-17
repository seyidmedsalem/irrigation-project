import React from 'react';
import { formatTime } from '../utils/date';

export default function MetricsCard({
  temperature = 0,
  humidityAir = 0,
  waterLevelOk = true,
  status = 'online',
  lastSeen = null
}) {
  const isOnline = status === 'online';

  return (
    <div className="grid grid-cols-2 gap-4 h-full">
      {/* 1. Température de l'air */}
      <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-md hover:border-slate-700 transition min-w-0 flex flex-col justify-center">
        <div className="flex items-center justify-between text-slate-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider truncate">Température</span>
          <span className="text-lg">🌡️</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold font-mono text-white">
            {typeof temperature === 'number' ? temperature.toFixed(1) : '--'}
          </span>
          <span className="text-sm font-semibold text-slate-400">°C</span>
        </div>
        <div className="text-[11px] text-slate-500 mt-1">Capteur DHT22</div>
      </div>

      {/* 2. Humidité de l'air */}
      <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-md hover:border-slate-700 transition min-w-0 flex flex-col justify-center">
        <div className="flex items-center justify-between text-slate-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider truncate">Humidité Air</span>
          <span className="text-lg">☁️</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold font-mono text-white">
            {typeof humidityAir === 'number' ? humidityAir.toFixed(1) : '--'}
          </span>
          <span className="text-sm font-semibold text-slate-400">%</span>
        </div>
        <div className="text-[11px] text-slate-500 mt-1">Hygrométrie ambiante</div>
      </div>

      {/* 3. Niveau d'eau du réservoir */}
      <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-md hover:border-slate-700 transition min-w-0 flex flex-col justify-center">
        <div className="flex items-center justify-between text-slate-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider truncate">Réservoir d'eau</span>
          <span className="text-lg">🪣</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`w-3 h-3 rounded-full ${
              waterLevelOk ? 'bg-emerald-500 shadow-sm shadow-emerald-500' : 'bg-rose-500 animate-ping'
            }`}
          />
          <span className={`text-base font-bold ${waterLevelOk ? 'text-emerald-400' : 'text-rose-400'}`}>
            {waterLevelOk ? 'Suffisant' : 'Vide !'}
          </span>
        </div>
        <div className="text-[11px] text-slate-500 mt-1">Flotteur de sécurité</div>
      </div>

      {/* 4. Statut de connexion ESP32 */}
      <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-md hover:border-slate-700 transition min-w-0 flex flex-col justify-center">
        <div className="flex items-center justify-between text-slate-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider truncate">Liaison MQTT</span>
          <span className="text-lg">📡</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`w-3 h-3 rounded-full ${
              isOnline ? 'bg-emerald-500' : 'bg-slate-600'
            }`}
          />
          <span className={`text-base font-bold ${isOnline ? 'text-emerald-400' : 'text-slate-400'}`}>
            {isOnline ? 'En ligne' : 'Hors ligne'}
          </span>
        </div>
        <div className="text-[11px] text-slate-500 mt-1 truncate">
          {lastSeen ? `Vu à ${formatTime(lastSeen)}` : 'ESP32 Wi-Fi'}
        </div>
      </div>
    </div>
  );
}
