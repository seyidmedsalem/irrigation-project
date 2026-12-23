import React, { useState } from 'react';
import { MAX_PUMP_SECONDS } from '../utils/pump.js';

const DAYS_NAMES = [
  { id: '1', label: 'Lun' },
  { id: '2', label: 'Mar' },
  { id: '3', label: 'Mer' },
  { id: '4', label: 'Jeu' },
  { id: '5', label: 'Ven' },
  { id: '6', label: 'Sam' },
  { id: '7', label: 'Dim' }
];

export default function SchedulesModal({
  isOpen,
  onClose,
  schedules = [],
  onCreateSchedule,
  onToggleSchedule,
  onDeleteSchedule
}) {
  const [heure, setHeure] = useState('07:00');
  const [duree, setDuree] = useState(20);
  const [selectedDays, setSelectedDays] = useState(['1', '2', '3', '4', '5', '6', '7']);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const toggleDay = (dayId) => {
    if (selectedDays.includes(dayId)) {
      if (selectedDays.length > 1) {
        setSelectedDays(selectedDays.filter((d) => d !== dayId));
      }
    } else {
      setSelectedDays([...selectedDays, dayId]);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreateSchedule({
        heure,
        jours: selectedDays.sort().join(','),
        duree: Number(duree),
        actif: 1
      });
      setHeure('07:00');
      setDuree(20);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 overflow-hidden">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">⏰</span>
            <h3 className="text-lg font-bold text-white">Plannings d'Arrosage Automatisés</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            ✕
          </button>
        </div>

        {/* Existing schedules list */}
        <div className="mt-4 max-h-56 overflow-y-auto space-y-2.5 pr-1">
          {schedules.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-4">
              Aucun créneau programmé. Ajoutez-en un ci-dessous.
            </p>
          ) : (
            schedules.map((s) => {
              const days = s.jours.split(',').map((d) => d.trim());
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 hover:border-slate-700 transition"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={Boolean(s.actif)}
                      onChange={() => onToggleSchedule(s.id, !s.actif)}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-0 cursor-pointer accent-emerald-500"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold text-white">{s.heure}</span>
                        <span className="text-xs text-emerald-400 font-semibold font-mono">
                          ({s.duree}s)
                        </span>
                      </div>
                      <div className="flex gap-1 mt-1">
                        {DAYS_NAMES.map((d) => (
                          <span
                            key={d.id}
                            className={`text-[10px] px-1 rounded ${
                              days.includes(d.id)
                                ? 'bg-slate-800 text-slate-200 font-semibold'
                                : 'text-slate-600'
                            }`}
                          >
                            {d.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => onDeleteSchedule(s.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition"
                    title="Supprimer ce créneau"
                  >
                    🗑️
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Add new schedule form */}
        <form onSubmit={handleCreate} className="mt-5 pt-4 border-t border-slate-800">
          <h4 className="text-xs font-semibold uppercase text-slate-400 mb-3">
            Ajouter un nouveau créneau
          </h4>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Heure de déclenchement</label>
              <input
                type="time"
                value={heure}
                onChange={(e) => setHeure(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Durée (secondes)</label>
              <input
                type="number"
                min="5"
                max={MAX_PUMP_SECONDS}
                value={duree}
                onChange={(e) => setDuree(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs text-slate-400 mb-1.5">Jours d'activation</label>
            <div className="grid grid-cols-7 gap-1">
              {DAYS_NAMES.map((d) => {
                const isSelected = selectedDays.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    className={`py-1.5 text-xs font-semibold rounded-lg border transition ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm tracking-wide transition shadow-lg shadow-emerald-600/20 active:scale-[0.98]"
          >
            {submitting ? 'Ajout en cours...' : 'Ajouter le créneau'}
          </button>
        </form>
      </div>
    </div>
  );
}
