import React from 'react';

export default function SoilGauge({ value = 0, threshold = 35, isPumpActive = false }) {
  // Clamp value between 0 and 100
  const clamped = Math.min(Math.max(Number(value) || 0, 0), 100);

  // SVG Gauge calculations (Semi-circle 180 degrees)
  const radius = 85;
  const strokeWidth = 14;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;
  const thresholdOffset = circumference - (threshold / 100) * circumference;

  // Status color determination
  let statusText = 'Humidité Idéale';
  let statusColor = 'text-emerald-400';
  let strokeColor = '#10b981'; // emerald-500

  if (clamped < threshold) {
    statusText = 'Sol Trop Sec (Besoin d\'arrosage)';
    statusColor = 'text-rose-400';
    strokeColor = '#f43f5e'; // rose-500
  } else if (clamped > 75) {
    statusText = 'Sol Fortement Humide';
    statusColor = 'text-sky-400';
    strokeColor = '#0284c7'; // sky-600
  }

  return (
    <div className="relative flex flex-col items-center justify-center p-6 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl overflow-hidden group hover:border-slate-700 transition">
      {/* Background ambient glow when pump is on */}
      {isPumpActive && (
        <div className="absolute inset-0 bg-emerald-500/10 animate-pulse pointer-events-none rounded-2xl" />
      )}

      <div className="flex items-center justify-between w-full mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          Humidité du Sol
        </span>
        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
          Seuil : {threshold}%
        </span>
      </div>

      <div className="relative flex items-center justify-center my-2">
        <svg width="220" height="130" viewBox="0 0 220 130" className="overflow-visible">
          {/* Background Track */}
          <path
            d="M 25 115 A 85 85 0 0 1 195 115"
            fill="none"
            stroke="#1e293b"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Active Level Arc */}
          <path
            d="M 25 115 A 85 85 0 0 1 195 115"
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>

        {/* Center Value */}
        <div className="absolute bottom-1 flex flex-col items-center">
          <div className="flex items-baseline">
            <span className="text-4xl font-black tracking-tight text-white font-mono">
              {clamped.toFixed(1)}
            </span>
            <span className="text-xl font-bold text-slate-400 ml-0.5">%</span>
          </div>
          <span className={`text-xs font-medium mt-0.5 ${statusColor}`}>
            {statusText}
          </span>
        </div>
      </div>

      {/* Footer details */}
      <div className="w-full grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-800/80 text-center text-xs">
        <div>
          <div className="text-slate-500">Sec</div>
          <div className="font-semibold text-rose-400">&lt; {threshold}%</div>
        </div>
        <div>
          <div className="text-slate-500">Optimal</div>
          <div className="font-semibold text-emerald-400">{threshold}% - 70%</div>
        </div>
        <div>
          <div className="text-slate-500">Saturé</div>
          <div className="font-semibold text-sky-400">&gt; 70%</div>
        </div>
      </div>
    </div>
  );
}
