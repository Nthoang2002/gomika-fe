// Small SVG charts in the DevSport style: blue line with soft area, blue columns, donut.
import { compact } from "./kit";

export interface Point {
  label: string;
  value: number;
}

function ticks(max: number) {
  const top = max <= 0 ? 1 : max;
  return [0, 0.25, 0.5, 0.75, 1].map((f) => top * f);
}

export function LineChart({ points, height = 220 }: { points: Point[]; height?: number }) {
  const width = 640;
  const pad = { l: 44, r: 12, t: 12, b: 26 };
  const max = Math.max(0, ...points.map((p) => p.value));
  const top = max <= 0 ? 1 : max * 1.1;
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length <= 1 ? w / 2 : (i * w) / (points.length - 1));
  const y = (v: number) => pad.t + h - (v / top) * h;
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = points.length ? `${line} L${x(points.length - 1)},${pad.t + h} L${x(0)},${pad.t + h} Z` : "";
  const every = Math.max(1, Math.ceil(points.length / 8));
  return (
    <svg className="ds-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Biểu đồ doanh thu theo ngày">
      {ticks(top).map((t) => (
        <g key={t}>
          <line className="grid" x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} />
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end">
            {compact(t)}
          </text>
        </g>
      ))}
      <path d={area} fill="#2563eb" opacity="0.08" />
      <path d={line} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={p.label + i}>
          <circle cx={x(i)} cy={y(p.value)} r="3" fill="#fff" stroke="#2563eb" strokeWidth="2">
            <title>
              {p.label}: {p.value.toLocaleString("vi-VN")} ₫
            </title>
          </circle>
          {i % every === 0 && (
            <text x={x(i)} y={height - 8} textAnchor="middle">
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function ColumnChart({ points, height = 240 }: { points: Point[]; height?: number }) {
  const width = 640;
  const pad = { l: 44, r: 8, t: 20, b: 26 };
  const max = Math.max(0, ...points.map((p) => p.value));
  const top = max <= 0 ? 1 : max * 1.15;
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  const slot = points.length ? w / points.length : w;
  const bar = Math.max(4, Math.min(34, slot * 0.6));
  const y = (v: number) => pad.t + h - (v / top) * h;
  const every = Math.max(1, Math.ceil(points.length / 10));
  return (
    <svg className="ds-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Biểu đồ cột doanh thu">
      {ticks(top).map((t) => (
        <g key={t}>
          <line className="grid" x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} />
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end">
            {compact(t)}
          </text>
        </g>
      ))}
      {points.map((p, i) => {
        const cx = pad.l + slot * i + slot / 2;
        return (
          <g key={p.label + i}>
            <rect x={cx - bar / 2} y={y(p.value)} width={bar} height={pad.t + h - y(p.value)} rx="4" fill="#2563eb">
              <title>
                {p.label}: {p.value.toLocaleString("vi-VN")} ₫
              </title>
            </rect>
            {points.length <= 16 && p.value > 0 && (
              <text x={cx} y={y(p.value) - 5} textAnchor="middle">
                {compact(p.value)}
              </text>
            )}
            {i % every === 0 && (
              <text x={cx} y={height - 8} textAnchor="middle">
                {p.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export const DONUT_COLORS = ["#2563eb", "#1e3a8a", "#60a5fa", "#93c5fd", "#cbd5e1", "#0ea5e9", "#64748b"];

export function Donut({ parts, center }: { parts: Point[]; center: string }) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  const r = 60;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 180 180" style={{ width: "min(200px, 100%)", display: "block", margin: "0 auto" }} role="img" aria-label="Tỷ trọng doanh thu theo danh mục">
      <circle cx="90" cy="90" r={r} fill="none" stroke="#eef2f6" strokeWidth="26" />
      {total > 0 &&
        parts.map((p, i) => {
          const len = (p.value / total) * c;
          const el = (
            <circle
              key={p.label}
              cx="90"
              cy="90"
              r={r}
              fill="none"
              stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
              strokeWidth="26"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 90 90)"
            >
              <title>{p.label}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
      <text x="90" y="86" textAnchor="middle" style={{ fontSize: 11, fill: "#64748b" }}>
        Tổng
      </text>
      <text x="90" y="104" textAnchor="middle" style={{ fontSize: 15, fontWeight: 700, fill: "#0f1f36" }}>
        {center}
      </text>
    </svg>
  );
}
