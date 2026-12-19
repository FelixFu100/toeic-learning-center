import React from 'react';
import { TopicMasterySummary } from '../services/grammarAdaptiveEngine';

interface GrammarRadarChartProps {
  topics: TopicMasterySummary[];
}

/**
 * Pure-SVG Grammar Ability Radar Chart computed strictly from real user attempt data.
 * Undiagnosed topics render at 0% with explicit "待診斷" labels (never fabricated data).
 */
export const GrammarRadarChart: React.FC<GrammarRadarChartProps> = ({ topics }) => {
  const axes = topics.slice(0, 8);
  if (axes.length < 3) return null;

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 92;
  const levels = [25, 50, 75, 100];

  const pointAt = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / axes.length - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const dataPoints = axes.map((t, i) => pointAt(i, t.weightedScore ?? 0));
  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const hasAnyRealData = axes.some((t) => t.weightedScore !== null);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[300px] h-auto overflow-visible">
        {/* Background concentric polygons */}
        {levels.map((lv) => {
          const pts = axes
            .map((_, i) => {
              const p = pointAt(i, lv);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={lv}
              points={pts}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth={lv === 100 ? 1.2 : 0.7}
              strokeDasharray={lv === 100 ? undefined : '2 2'}
              opacity={0.7}
            />
          );
        })}

        {/* Axis lines */}
        {axes.map((_, i) => {
          const end = pointAt(i, 100);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke="var(--border-subtle)"
              strokeWidth={1}
            />
          );
        })}

        {/* Real Mastery Area */}
        {hasAnyRealData && (
          <>
            <polygon
              points={polygonStr}
              fill="rgba(61, 168, 142, 0.24)"
              stroke="#3da88e"
              strokeWidth={2}
            />
            {dataPoints.map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={3.5}
                fill={axes[i].weightedScore === null ? '#7c8798' : '#3da88e'}
              />
            ))}
          </>
        )}

        {/* Axis Labels */}
        {axes.map((t, i) => {
          const lbl = pointAt(i, 122);
          const shortName = t.category.length > 5 ? t.category.slice(0, 5) : t.category;
          const scoreText = t.weightedScore !== null ? `${t.weightedScore}%` : '待診斷';
          return (
            <g key={t.topicId}>
              <text
                x={lbl.x}
                y={lbl.y - 4}
                textAnchor="middle"
                className="fill-[var(--text-primary)] text-[9.5px] font-medium"
              >
                {shortName}
              </text>
              <text
                x={lbl.x}
                y={lbl.y + 8}
                textAnchor="middle"
                className={
                  t.weightedScore === null
                    ? 'fill-[var(--text-muted)] text-[8.5px]'
                    : 'fill-emerald-500 text-[8.5px] font-mono font-semibold'
                }
              >
                {scoreText}
              </text>
            </g>
          );
        })}
      </svg>
      {!hasAnyRealData && (
        <p className="text-xs text-muted-theme text-center mt-1">
          尚無本平台作答樣本，完成「30 題文法診斷測驗」後立即呈現真實能力雷達圖。
        </p>
      )}
    </div>
  );
};
