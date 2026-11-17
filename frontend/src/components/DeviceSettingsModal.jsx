import React, { useState, useEffect } from 'react';

export default function DeviceSettingsModal({
  isOpen,
  onClose,
  device,
  onUpdateDevice,
  onDeleteDevice
}) {
  const [nom, setNom] = useState('');
  const [emplacement, setEmplacement] = useState('');
  const [threshold, setThreshold] = useState(35);
  const [mode, setMode] = useState('auto');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (device) {
      setNom(device.nom || '');
      setEmplacement(device.emplacement || '');
      setThreshold(device.seuil_humidite || 35);
      setMode(device.mode || 'auto');
    }
  }, [device]);

  if (!isOpen || !device) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateDevice(device.id, {
        nom,
        emplacement,
        seuil_humidite: Number(threshold),
        mode
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 overflow-hidden">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">⚙️</span>
            <h3 className="text-lg font-bold text-white">Paramètres de l'Appareil</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
              Nom de l'appareil
            </label>
            <input
              type="text"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
              Emplacement
            </label>
            <input
              type="text"
              value={emplacement}
              onChange={(e) => setEmplacement(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
              Identifiant Unique MQTT (device_key)
            </label>
            <input
              type="text"
              value={device.device_key}
              disabled
              className="w-full px-3 py-2 bg-slate-950/60 border border-slate-800/80 rounded-xl text-slate-400 font-mono text-xs cursor-not-allowed"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Utilisé dans les topics MQTT : <code className="text-emerald-400 font-mono">irrigation/{device.device_key}/...</code>
            </p>
          </div>

          {/* Moisture Threshold slider */}
          <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-semibold uppercase text-slate-400">
                Seuil d'arrosage automatique
              </span>
              <span className="font-mono font-bold text-emerald-400 text-sm">
                {threshold} %
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="70"
              step="1"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 mt-2"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>Sec (10%)</span>
              <span>Recommandé (30-40%)</span>
              <span>Humide (70%)</span>
            </div>
          </div>

          {/* Mode */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1.5">
              Mode de fonctionnement
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('auto')}
                className={`py-2 px-3 text-xs font-semibold rounded-xl border transition ${
                  mode === 'auto'
                    ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500'
                    : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                🤖 Automatique
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`py-2 px-3 text-xs font-semibold rounded-xl border transition ${
                  mode === 'manual'
                    ? 'bg-amber-600/20 text-amber-400 border-amber-500'
                    : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                👤 Manuel
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm tracking-wide transition shadow-lg shadow-emerald-600/20 active:scale-[0.98]"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
