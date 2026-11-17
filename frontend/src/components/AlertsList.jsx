import React from 'react';
import { formatDateTime } from '../utils/date';

export default function AlertsList({
  isOpen,
  onClose,
  alerts = [],
  onMarkRead,
  onMarkAllRead
}) {
  if (!isOpen) return null;

  const getAlertIcon = (type) => {
    switch (type) {
      case 'reservoir_vide':
        return '🪣';
      case 'capteur_deconnecte':
        return '📡';
      case 'sol_trop_sec':
        return '🥀';
      default:
        return 'ℹ️';
    }
  };

  const getAlertColor = (type) => {
    switch (type) {
      case 'reservoir_vide':
      case 'sol_trop_sec':
        return 'border-rose-500/30 bg-rose-500/5 text-rose-300';
      case 'capteur_deconnecte':
        return 'border-amber-500/30 bg-amber-500/5 text-amber-300';
      default:
        return 'border-slate-700 bg-slate-800/40 text-slate-300';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end p-4 pt-16 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-5 overflow-hidden">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">🔔</span>
            <h3 className="text-base font-bold text-white">Centre d'Alertes</h3>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition text-xs"
          >
            ✕
          </button>
        </div>

        {alerts.length > 0 && (
          <div className="flex justify-end pt-2 pb-1">
            <button
              onClick={onMarkAllRead}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold"
            >
              Tout marquer comme lu
            </button>
          </div>
        )}

        <div className="mt-2 max-h-96 overflow-y-auto space-y-2 pr-1">
          {alerts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <span>Aucune alerte. Tout fonctionne normalement.</span>
            </div>
          ) : (
            alerts.map((al) => (
              <div
                key={al.id}
                onClick={() => !al.lue && onMarkRead(al.id)}
                className={`p-3 rounded-xl border text-xs transition cursor-pointer ${getAlertColor(al.type)} ${
                  !al.lue ? 'font-medium shadow-sm' : 'opacity-60'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="text-base mt-0.5">{getAlertIcon(al.type)}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-bold text-[11px] uppercase tracking-wider text-slate-200">
                        {al.device_nom || 'Système'}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {formatDateTime(al.horodatage)}
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{al.message}</p>
                  </div>
                  {!al.lue && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 self-center" />
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
