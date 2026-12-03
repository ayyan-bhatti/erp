"use client";

import { useMemo, useState } from "react";
import { compact, money } from "@/lib/format";

export interface Series { key: string; label: string; color: string }

/**
 * Grouped column chart. Columns are capped at 24px, rounded only at the data end,
 * separated by a 2px surface gap, on hairline gridlines. Hover shows the exact values.
 */
export function ColumnChart({ data, series, height = 240 }: { data: { label: string; values: Record<string, number> }[]; series: Series[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const pad = { l: 48, r: 8, t: 12, b: 28 };
  const innerW = W - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;

  const { ticks, max } = useMemo(() => {
    const top = Math.max(1, ...data.flatMap((d) => series.map((s) => d.values[s.key] ?? 0)));
    const raw = top / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
    const max = step * Math.ceil(top / step);
    const ticks: number[] = [];
    for (let v = 0; v <= max + 1e-9; v += step) ticks.push(v);
    return { ticks, max };
  }, [data, series]);

  const band = innerW / Math.max(1, data.length);
  const gap = 2;
  const barW = Math.min(24, (band * 0.6 - gap * (series.length - 1)) / series.length);
  const groupW = barW * series.length + gap * (series.length - 1);
  const y = (v: number) => pad.t + innerH - (v / max) * innerH;
  const r = Math.min(4, barW / 2);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full" role="img" aria-label={`Chart of ${series.map((s) => s.label).join(" and ")} by month`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#ece9e3" strokeWidth={1} />
            <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[10.5px] [font-variant-numeric:tabular-nums]">{compact(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = pad.l + band * i + (band - groupW) / 2;
          return (
            <g key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + band * i} y={pad.t} width={band} height={innerH} fill={hover === i ? "#f4f2ee" : "transparent"} />
              {series.map((s, si) => {
                const v = Math.max(0, d.values[s.key] ?? 0);
                const h = (v / max) * innerH;
                const x = x0 + si * (barW + gap);
                const top = pad.t + innerH - h;
                if (h <= 0) return null;
                const rr = Math.min(r, h);
                // Rounded top, square baseline
                const path = `M${x},${pad.t + innerH} V${top + rr} Q${x},${top} ${x + rr},${top} H${x + barW - rr} Q${x + barW},${top} ${x + barW},${top + rr} V${pad.t + innerH} Z`;
                return <path key={s.key} d={path} fill={s.color} />;
              })}
              <text x={pad.l + band * i + band / 2} y={height - 8} textAnchor="middle" className="fill-ink-3 text-[11px]">{d.label}</text>
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#cec8bf" strokeWidth={1} />
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-[170px] rounded-md border border-line bg-surface px-3 py-2 text-[12.5px] shadow-lg"
          style={{ left: `clamp(0px, calc(${((pad.l + band * hover + band / 2) / W) * 100}% - 85px), calc(100% - 180px))` }}
        >
          <p className="mb-1 font-medium text-ink">{data[hover].label}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center justify-between gap-4 text-ink-2">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: s.color }} />{s.label}</span>
              <span className="num text-ink">{money(data[hover].values[s.key] ?? 0)}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-ink-2">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

/** Thin segmented bar: one whole split into parts (e.g. receivables by age). */
export function SegBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  if (!total) return <div className="h-2 rounded-full bg-sunken" />;
  return (
    <div className="flex h-2 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label} ${money(p.value)}`).join(", ")}>
      {parts.filter((p) => p.value > 0).map((p) => (
        <div key={p.label} title={`${p.label}: ${money(p.value)}`} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
      ))}
    </div>
  );
}
