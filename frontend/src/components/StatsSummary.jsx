import React from 'react';
import { formatDuration, formatRelative } from '../utils/date';

const TRIGGER_LABELS = { auto: 'automatique', manuel: 'manuel', planning: 'planning' };

function Tile({ icon, label, value, unit, hint }) {
  return (
    <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-md hover:border-slate-700 transition min-w-0">
      <div className="flex items-center justify-between text-slate-400 mb-2">
        <span className="text-xs font-semibold uppercase tracking-wider truncate">{label}</span>
        <span className="text-lg" aria-hidden="true">{icon}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold font-mono text-white">{value}</span>
        {unit && <span className="text-sm font-semibold text-slate-400">{unit}</span>}
      </div>
      <div className="text-[11px] text-slate-500 mt-1 truncate">{hint}</div>
    </div>
  );
}

// Résumé des dernières 24 heures calculé par le backend (GET /devices/:id/stats)
export default function StatsSummary({ stats }) {
  if (!stats) return null;

  const { soil, irrigation, lastIrrigation } = stats;
  const hasSoil = soil && soil.count > 0;

  return (
    <section aria-label="Résumé des dernières 24 heures">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
        Résumé des dernières 24 heures
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile
          icon="🚿"
          label="Arrosages"
          value={irrigation.count}
          hint={`Durée totale : ${formatDuration(irrigation.totalSeconds)}`}
        />
        <Tile
          icon="💧"
          label="Eau utilisée"
          value={irrigation.estimatedLiters}
          unit="L"
          hint={`Estimation (pompe ${irrigation.flowLitersPerMin} L/min)`}
        />
        <Tile
          icon="🌱"
          label="Humidité moyenne"
          value={hasSoil ? soil.avg : '--'}
          unit={hasSoil ? '%' : ''}
          hint={hasSoil ? `Min ${soil.min}% · Max ${soil.max}%` : 'Aucune mesure sur la période'}
        />
        <Tile
          icon="🕒"
          label="Dernier arrosage"
          value={lastIrrigation ? formatRelative(lastIrrigation.debut) : '--'}
          hint={
            lastIrrigation
              ? `Déclenchement ${TRIGGER_LABELS[lastIrrigation.declencheur] || lastIrrigation.declencheur}`
              : 'Aucun arrosage enregistré'
          }
        />
      </div>
    </section>
  );
}
