import React from 'react';

const STYLES = {
  success: 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200',
  error: 'border-rose-500/40 bg-rose-950/90 text-rose-200',
  warning: 'border-amber-500/40 bg-amber-950/90 text-amber-200',
  info: 'border-slate-600 bg-slate-800/95 text-slate-100'
};

const ICONS = { success: '✅', error: '⛔', warning: '⚠️', info: 'ℹ️' };

// Petites notifications empilées en bas à droite de l'écran
export default function Toasts({ toasts = [], onDismiss }) {
  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[min(22rem,calc(100vw-2rem))]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-2 px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-medium backdrop-blur ${STYLES[t.type] || STYLES.info}`}
        >
          <span aria-hidden="true">{ICONS[t.type] || ICONS.info}</span>
          <span className="flex-1 leading-relaxed">{t.message}</span>
          <button
            onClick={() => onDismiss(t.id)}
            className="opacity-60 hover:opacity-100 transition"
            aria-label="Fermer la notification"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
