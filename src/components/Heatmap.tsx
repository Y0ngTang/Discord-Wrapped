import { useState } from 'react';
import { WEEKDAY_LABELS, formatHourKST, formatNumber } from '../utils/format';

interface HeatmapProps {
  heatmap: number[][];
  accent?: 'indigo' | 'custom';
  accentColor?: string;
  compact?: boolean;
}

export function Heatmap({
  heatmap,
  accent = 'indigo',
  accentColor = '#818cf8',
  compact = false,
}: HeatmapProps) {
  const [hovered, setHovered] = useState<{ wd: number; hr: number; count: number } | null>(null);

  let maxVal = 0;
  for (const row of heatmap) {
    for (const v of row) {
      if (v > maxVal) maxVal = v;
    }
  }

  const getCellStyle = (value: number): React.CSSProperties => {
    if (value <= 0 || maxVal === 0) {
      return { backgroundColor: 'rgba(255,255,255,0.045)' };
    }
    const ratio = value / maxVal;
    const alpha = 0.16 + Math.pow(ratio, 0.78) * 0.84;
    if (accent === 'custom') {
      return {
        backgroundColor: accentColor,
        opacity: alpha,
      };
    }
    return {
      backgroundColor: `rgba(129, 140, 248, ${alpha.toFixed(3)})`,
    };
  };

  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-zinc-400">
        <span className="tabular-nums">
          {hovered ? (
            <>
              <span className="font-semibold text-zinc-100">
                {WEEKDAY_LABELS[hovered.wd]}요일 {formatHourKST(hovered.hr)} ({hovered.hr}:00)
              </span>{' '}
              · {formatNumber(hovered.count)}건
            </>
          ) : (
            '칸에 마우스를 올리면 시간대별 메시지 수를 볼 수 있어요 (KST)'
          )}
        </span>
        <div className="hidden items-center gap-1.5 sm:flex">
          <span>적음</span>
          {[0.08, 0.28, 0.52, 0.78, 1].map((level) => (
            <span
              key={level}
              className="h-2.5 w-2.5 rounded-[3px]"
              style={
                accent === 'custom'
                  ? { backgroundColor: accentColor, opacity: level }
                  : { backgroundColor: `rgba(129, 140, 248, ${level})` }
              }
            />
          ))}
          <span>많음</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className={compact ? 'min-w-[440px]' : 'min-w-[560px]'}>
          <div className="mb-1 grid grid-cols-[28px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] text-zinc-500">
            <div />
            {hours.map((hr) => (
              <div key={hr} className="text-center tabular-nums">
                {hr % 3 === 0 ? hr : ''}
              </div>
            ))}
          </div>

          <div className="space-y-1">
            {heatmap.map((row, wd) => (
              <div key={wd} className="grid grid-cols-[28px_repeat(24,minmax(0,1fr))] items-center gap-1">
                <div className="text-xs font-medium text-zinc-400">{WEEKDAY_LABELS[wd]}</div>
                {row.map((val, hr) => {
                  const isActive = hovered?.wd === wd && hovered?.hr === hr;
                  return (
                    <button
                      type="button"
                      key={hr}
                      aria-label={`${WEEKDAY_LABELS[wd]}요일 ${hr}시 ${val}건`}
                      onMouseEnter={() => setHovered({ wd, hr, count: val })}
                      onFocus={() => setHovered({ wd, hr, count: val })}
                      onMouseLeave={() => setHovered(null)}
                      onBlur={() => setHovered(null)}
                      className={`${compact ? 'h-4 sm:h-5' : 'h-6 sm:h-7'} rounded-[4px] transition-transform duration-100 focus:outline-none ${
                        isActive ? 'z-10 scale-110 ring-1 ring-white/80' : ''
                      }`}
                      style={getCellStyle(val)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
