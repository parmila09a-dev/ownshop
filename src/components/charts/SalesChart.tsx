"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatMoney } from "@/lib/money";

type Point = { day: string; sales: number; profit: number; bills: number };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function labelFor(key: string, monthly: boolean) {
  const [, m, d] = key.split("-").map(Number);
  return monthly ? MONTHS[m - 1] : `${d} ${MONTHS[m - 1]}`;
}

/** Round the axis max up to a clean 1/2/2.5/5 × 10ⁿ step. */
function niceMax(v: number) {
  if (v <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= v) return m * exp;
  return 10 * exp;
}

const compact = (n: number) =>
  n >= 1e7 ? `${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : `${Math.round(n)}`;

/**
 * Sales (columns) with gross profit (line) on one ₹ axis. Long ranges are
 * bucketed by month so columns stay readable.
 */
export function SalesChart({ data, height = 240 }: { data: Point[]; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { points, monthly } = useMemo(() => {
    if (data.length <= 62) return { points: data, monthly: false };
    const byMonth = new Map<string, Point>();
    for (const p of data) {
      const k = p.day.slice(0, 7) + "-01";
      const cur = byMonth.get(k) ?? { day: k, sales: 0, profit: 0, bills: 0 };
      cur.sales += p.sales;
      cur.profit += p.profit;
      cur.bills += p.bills;
      byMonth.set(k, cur);
    }
    return { points: [...byMonth.values()], monthly: true };
  }, [data]);

  const pad = { top: 12, right: 8, bottom: 26, left: 44 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(...points.map((p) => Math.max(p.sales, p.profit)), 0));
  const minV = Math.min(0, ...points.map((p) => p.profit));
  const min = minV < 0 ? -niceMax(-minV) : 0;
  const y = (v: number) => pad.top + innerH - ((v - min) / (max - min)) * innerH;
  const band = points.length ? innerW / points.length : 0;
  const barW = Math.max(2, Math.min(24, band * 0.6));
  const cx = (i: number) => pad.left + band * i + band / 2;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => min + (max - min) * t);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(innerW / 56))));
  const empty = points.every((p) => p.sales === 0 && p.profit === 0);

  const linePath = points.map((p, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${y(p.profit).toFixed(1)}`).join(" ");
  const h = hover != null ? points[hover] : null;

  return (
    <div>
      <div className="mb-2 flex items-center gap-4 text-[12px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-[3px]" style={{ background: "var(--chart-1)" }} /> Sales
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3.5 rounded" style={{ background: "var(--chart-2)" }} /> Profit
        </span>
        {monthly && <span className="text-ink-3">(by month)</span>}
      </div>
      <div ref={ref} className="relative w-full select-none" style={{ height }} onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label="Sales and profit over time">
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={t === 0 ? "var(--chart-axis)" : "var(--chart-grid)"}
                  strokeWidth={1}
                />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="tabular fill-ink-3 text-[11px]">
                  {compact(t)}
                </text>
              </g>
            ))}
            {points.map((p, i) => {
              const top = y(Math.max(p.sales, 0));
              const base = y(0);
              const hgt = Math.max(0, base - top);
              const r = Math.min(4, hgt, barW / 2);
              const x = cx(i) - barW / 2;
              // Rounded data-end, square at the baseline.
              const d = `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${base} Z`;
              return (
                <g key={p.day}>
                  {hgt > 0 && <path d={d} fill="var(--chart-1)" opacity={hover == null || hover === i ? 1 : 0.45} />}
                  {i % labelEvery === 0 && (
                    <text x={cx(i)} y={height - 8} textAnchor="middle" className="fill-ink-3 text-[11px]">
                      {labelFor(p.day, monthly)}
                    </text>
                  )}
                </g>
              );
            })}
            {!empty && points.length > 1 && (
              <path d={linePath} fill="none" stroke="var(--chart-2)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            )}
            {h && hover != null && (
              <>
                <line x1={cx(hover)} x2={cx(hover)} y1={pad.top} y2={pad.top + innerH} stroke="var(--chart-axis)" strokeWidth={1} />
                <circle cx={cx(hover)} cy={y(h.profit)} r={4.5} fill="var(--chart-2)" stroke="var(--surface)" strokeWidth={2} />
              </>
            )}
            {/* Hit targets: full-height bands, wider than the marks */}
            {points.map((p, i) => (
              <rect
                key={p.day}
                x={pad.left + band * i}
                y={pad.top}
                width={band}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onTouchStart={() => setHover(i)}
              />
            ))}
          </svg>
        )}
        {empty && width > 0 && (
          <div className="absolute inset-0 grid place-items-center text-sm text-ink-3">No sales in this period yet</div>
        )}
        {h && hover != null && (
          <div
            className="pointer-events-none absolute top-1 z-10 min-w-40 rounded-xl border border-line bg-surface px-3 py-2 text-[12px] shadow-pop"
            style={{
              left: Math.min(Math.max(cx(hover) - 80, 0), Math.max(0, width - 170)),
            }}
          >
            <div className="mb-1 font-medium text-ink">
              {monthly ? labelFor(h.day, true) + " " + h.day.slice(0, 4) : labelFor(h.day, false)}
            </div>
            <div className="flex justify-between gap-4 text-ink-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-[2px]" style={{ background: "var(--chart-1)" }} />
                Sales
              </span>
              <span className="tabular text-ink">{formatMoney(h.sales)}</span>
            </div>
            <div className="flex justify-between gap-4 text-ink-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-2.5 rounded" style={{ background: "var(--chart-2)" }} />
                Profit
              </span>
              <span className="tabular text-ink">{formatMoney(h.profit)}</span>
            </div>
            <div className="flex justify-between gap-4 text-ink-3">
              <span>Bills</span>
              <span className="tabular">{h.bills}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
