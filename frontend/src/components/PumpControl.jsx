import React, { useState, useEffect } from 'react';
import { MAX_PUMP_SECONDS } from '../utils/pump.js';

export default function PumpControl({
  isPumpActive = false,
  mode = 'auto',
  onTogglePump,
  onToggleMode,
  disabled = false,
  pumpSince = null, // moment (ms) où la pompe a démarré
  pumpDuration = null // durée prévue en secondes, si connue (arrosage manuel)
}) {
  const [duration, setDuration] = useState(15);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(Date.now());

  // Pendant l'arrosage, on rafraîchit le chronomètre toutes les 250 ms
  useEffect(() => {
    if (!isPumpActive) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [isPumpActive]);

  const elapsedSec = isPumpActive && pumpSince ? Math.max(0, (now - pumpSince) / 1000) : 0;
  const remainingSec = pumpDuration ? Math.max(0, Math.ceil(pumpDuration - elapsedSec)) : null;
  const progress = pumpDuration ? Math.min(100, (elapsedSec / pumpDuration) * 100) : null;

  const handlePumpClick = async () => {
    if (loading || disabled) return;
    setLoading(true);
    try {
      if (isPumpActive) {
        await onTogglePump('OFF', 0);
      } else {
        await onTogglePump('ON', duration);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleModeChange = async (newMode) => {
    if (loading || disabled || newMode === mode) return;
    setLoading(true);
    try {
      await onToggleMode(newMode);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-between p-6 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl hover:border-slate-700 transition">
      <div>
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Contrôle de la Pompe
          </span>

          {/* Mode Switcher Auto / Manuel */}
          <div className="inline-flex rounded-lg bg-slate-800/80 p-0.5 border border-slate-700">
            <button
              onClick={() => handleModeChange('auto')}
              disabled={disabled}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                mode === 'auto'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Auto
            </button>
            <button
              onClick={() => handleModeChange('manual')}
              disabled={disabled}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                mode === 'manual'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Manuel
            </button>
          </div>
        </div>

        {/* Status display */}
        <div className="flex items-center gap-4 my-2 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
          <div className="relative">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xl transition-all ${
                isPumpActive
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-lg shadow-emerald-500/20'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              💧
            </div>
            {isPumpActive && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
              </span>
            )}
          </div>

          <div>
            <div className="text-sm font-semibold text-white">
              {isPumpActive ? 'Arrosage en cours...' : 'Pompe à l\'arrêt'}
            </div>
            <div className="text-xs text-slate-400">
              {isPumpActive
                ? 'Électrovanne / relais 5V alimenté'
                : mode === 'auto'
                ? 'Prête à s\'enclencher si sol < seuil'
                : 'En attente d\'une commande manuelle'}
            </div>
          </div>
        </div>

        {/* Chronomètre de l'arrosage en cours */}
        {isPumpActive && (
          <div className="mt-3" aria-live="off">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>{remainingSec !== null ? 'Temps restant' : 'Temps écoulé'}</span>
              <span className="font-mono font-bold text-emerald-400">
                {remainingSec !== null ? `${remainingSec} s` : `${Math.floor(elapsedSec)} s`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full bg-emerald-500 ${progress === null ? 'animate-pulse w-full opacity-40' : ''}`}
                style={progress !== null ? { width: `${progress}%`, transition: 'width 250ms linear' } : undefined}
              />
            </div>
          </div>
        )}

        {/* Manual duration slider */}
        <div className="mt-4">
          <div className="flex justify-between text-xs text-slate-400 mb-1">
            <span>Durée d'arrosage manuel</span>
            <span className="font-mono font-bold text-emerald-400">{duration} secondes</span>
          </div>
          <input
            type="range"
            min="5"
            max={MAX_PUMP_SECONDS}
            step="5"
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            disabled={isPumpActive || disabled}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />
        </div>
      </div>

      {/* Action button */}
      <div className="mt-6">
        <button
          onClick={handlePumpClick}
          disabled={loading || disabled}
          className={`w-full py-3 px-4 rounded-xl font-bold text-sm tracking-wide transition flex items-center justify-center gap-2 shadow-lg ${
            isPumpActive
              ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/30 active:scale-[0.98]'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30 active:scale-[0.98]'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {loading ? (
            <span className="inline-block animate-spin">⏳</span>
          ) : isPumpActive ? (
            <>
              <span>⏹️</span>
              <span>Arrêter l'arrosage</span>
            </>
          ) : (
            <>
              <span>▶️</span>
              <span>Arroser maintenant ({duration}s)</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
