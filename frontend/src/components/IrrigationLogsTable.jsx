import React from 'react';
import { formatDateTime, formatDuration } from '../utils/date';

export default function IrrigationLogsTable({ logs = [] }) {
  const getTriggerBadge = (trigger) => {
    switch (trigger?.toLowerCase()) {
      case 'auto':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            🤖 Automatique (Seuil)
          </span>
        );
      case 'manuel':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
            👤 Manuel (Web)
          </span>
        );
      case 'planning':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
            ⏰ Planning Programmé
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {trigger}
          </span>
        );
    }
  };

  return (
    <div className="p-6 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl hover:border-slate-700 transition">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <span>📜</span>
            Journal des Arrosages
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Historique détaillé des activations de la pompe
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700">
          {logs.length} cycle{logs.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 uppercase font-semibold tracking-wider">
              <th className="pb-3 pl-1">Début</th>
              <th className="pb-3">Durée</th>
              <th className="pb-3">Déclencheur</th>
              <th className="pb-3 pr-1 text-right">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-medium">
            {logs.length === 0 ? (
              <tr>
                <td colSpan="4" className="py-8 text-center text-slate-500">
                  Aucun arrosage enregistré pour le moment.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 pl-1 text-slate-300 whitespace-nowrap">
                    {formatDateTime(log.debut)}
                  </td>
                  <td className="py-3 font-mono font-bold text-emerald-400">
                    {log.statut === 'EN_COURS' ? 'En cours…' : formatDuration(log.duree)}
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    {getTriggerBadge(log.declencheur)}
                  </td>
                  <td className="py-3 pr-1 text-right">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        log.statut === 'EN_COURS'
                          ? 'bg-amber-500/20 text-amber-300 animate-pulse'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {log.statut === 'EN_COURS' ? 'En Cours' : 'Terminé'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
