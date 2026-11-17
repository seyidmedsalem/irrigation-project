import React, { useState } from 'react';
import { parseDate, formatDateTime } from '../utils/date';

export default function HistoryChart({
  measurements = [],
  timeframe = '24h',
  onTimeframeChange,
  onExportCsv,
  threshold = 35
}) {
  const [activeMetric, setActiveMetric] = useState('soil'); // 'soil' | 'temp' | 'hum'
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const data = measurements || [];

  // Determine bounds
  const getMetricValue = (item) => {
    if (activeMetric === 'soil') return item.humidite_sol;
    if (activeMetric === 'temp') return item.temperature;
    return item.humidite_air;
  };

  const metricLabel = activeMetric === 'soil' ? 'Humidité du Sol (%)' : activeMetric === 'temp' ? 'Température (°C)' : 'Humidité Air (%)';
  const metricColor = activeMetric === 'soil' ? '#10b981' : activeMetric === 'temp' ? '#f59e0b' : '#0284c7';

  // SVG dimensions
  const width = 800;
  const height = 260;
  const padding = { top: 20, right: 30, bottom: 40, left: 45 };

  let points = [];
  let pathD = '';
  let areaD = '';

  // Échelle verticale : 0-100 % pour les humidités, 0 -> maximum arrondi pour la température
  const values = data.map(getMetricValue).filter(v => v !== null && v !== undefined);
  const minVal = 0;
  const maxVal = activeMetric === 'temp' ? Math.max(40, Math.ceil(Math.max(...values, 0) / 10) * 10) : 100;

  if (data.length > 1) {

    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    points = data.map((d, index) => {
      const val = getMetricValue(d) || 0;
      const x = padding.left + (index / (data.length - 1)) * chartW;
      const y = padding.top + chartH - ((val - minVal) / (maxVal - minVal || 1)) * chartH;
      return { x, y, val, date: d.horodatage };
    });

    pathD = `M ${points.map(p => `${p.x},${p.y}`).join(' L ')}`;
    areaD = `${pathD} L ${points[points.length - 1].x},${height - padding.bottom} L ${points[0].x},${height - padding.bottom} Z`;
  }

  return (
    <div className="p-6 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl hover:border-slate-700 transition">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <span>📈</span>
            Historique & Analyse des Mesures
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Évolution temporelle captée par l'ESP32
          </p>
        </div>

        {/* Filters and Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Selector */}
          <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700 text-xs">
            <button
              onClick={() => setActiveMetric('soil')}
              className={`px-3 py-1 font-medium rounded-md transition ${
                activeMetric === 'soil' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Humidité Sol
            </button>
            <button
              onClick={() => setActiveMetric('temp')}
              className={`px-3 py-1 font-medium rounded-md transition ${
                activeMetric === 'temp' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Température
            </button>
            <button
              onClick={() => setActiveMetric('hum')}
              className={`px-3 py-1 font-medium rounded-md transition ${
                activeMetric === 'hum' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Humidité Air
            </button>
          </div>

          {/* Timeframe Selector */}
          <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700 text-xs">
            {['1h', '24h', '7d', '30d'].map((tf) => (
              <button
                key={tf}
                onClick={() => onTimeframeChange(tf)}
                className={`px-2.5 py-1 font-medium rounded-md transition ${
                  timeframe === tf ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf === '1h' ? '1h (direct)' : tf === '24h' ? '24h' : tf === '7d' ? '7j' : '30j'}
              </button>
            ))}
          </div>

          {/* CSV Export Button */}
          <button
            onClick={onExportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            title="Télécharger l'historique au format CSV"
          >
            <span>📥</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* SVG Chart */}
      <div className="relative w-full overflow-hidden">
        {data.length < 2 ? (
          <div className="flex flex-col items-center justify-center h-56 text-slate-500 text-sm">
            <span>Aucune donnée suffisante pour tracer la courbe sur cette période.</span>
            <span className="text-xs text-slate-600 mt-1">Les mesures apparaîtront dès la première transmission MQTT.</span>
          </div>
        ) : (
          <div className="w-full">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-64 overflow-visible"
              onMouseLeave={() => setHoveredPoint(null)}
            >
              <defs>
                <linearGradient id={`grad-${activeMetric}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={metricColor} stopOpacity="0.35" />
                  <stop offset="100%" stopColor={metricColor} stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[0, 25, 50, 75, 100].map((gridPercent) => {
                const chartH = height - padding.top - padding.bottom;
                const y = padding.top + chartH - (gridPercent / 100) * chartH;
                return (
                  <g key={gridPercent}>
                    <line
                      x1={padding.left}
                      y1={y}
                      x2={width - padding.right}
                      y2={y}
                      stroke="#334155"
                      strokeDasharray="4 4"
                      strokeOpacity="0.3"
                    />
                    <text
                      x={padding.left - 8}
                      y={y + 4}
                      fill="#64748b"
                      fontSize="10"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {activeMetric === 'temp' ? `${((gridPercent / 100) * maxVal).toFixed(0)}°` : `${gridPercent}%`}
                    </text>
                  </g>
                );
              })}

              {/* Moisture Threshold Line (if viewing soil moisture) */}
              {activeMetric === 'soil' && (
                <g>
                  {(() => {
                    const chartH = height - padding.top - padding.bottom;
                    const threshY = padding.top + chartH - (threshold / 100) * chartH;
                    return (
                      <>
                        <line
                          x1={padding.left}
                          y1={threshY}
                          x2={width - padding.right}
                          y2={threshY}
                          stroke="#f43f5e"
                          strokeDasharray="5 5"
                          strokeWidth="1.5"
                          strokeOpacity="0.7"
                        />
                        <text
                          x={width - padding.right + 5}
                          y={threshY + 3}
                          fill="#f43f5e"
                          fontSize="10"
                          fontWeight="bold"
                        >
                          Seuil {threshold}%
                        </text>
                      </>
                    );
                  })()}
                </g>
              )}

              {/* Gradient Area Fill */}
              <path d={areaD} fill={`url(#grad-${activeMetric})`} />

              {/* Main Line */}
              <path
                d={pathD}
                fill="none"
                stroke={metricColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive Data Points */}
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={hoveredPoint === p ? 6 : points.length > 80 ? 1.5 : 3}
                  fill={metricColor}
                  stroke="#0f172a"
                  strokeWidth="2"
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredPoint(p)}
                />
              ))}

              {/* X Axis Time Labels */}
              {points.length > 0 && [0, Math.floor(points.length / 2), points.length - 1].map((idx) => {
                const pt = points[idx];
                if (!pt) return null;
                const d = parseDate(pt.date);
                if (!d) return null;
                const label = `${d.getDate()}/${d.getMonth() + 1} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
                return (
                  <text
                    key={idx}
                    x={pt.x}
                    y={height - 10}
                    fill="#64748b"
                    fontSize="10"
                    textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
                  >
                    {label}
                  </text>
                );
              })}
            </svg>

            {/* Hover Tooltip */}
            {hoveredPoint && (
              <div
                className="absolute bg-slate-800/95 border border-slate-700 text-xs px-3 py-1.5 rounded-lg shadow-xl pointer-events-none transform -translate-x-1/2 -translate-y-full"
                style={{
                  left: `${(hoveredPoint.x / width) * 100}%`,
                  top: `${(hoveredPoint.y / height) * 100}%`
                }}
              >
                <div className="font-bold text-white">
                  {hoveredPoint.val} {activeMetric === 'temp' ? '°C' : '%'}
                </div>
                <div className="text-[10px] text-slate-400">
                  {formatDateTime(hoveredPoint.date)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
