"use client";

import { useEffect, useRef, useState } from "react";

type Point = { label: string; bent: number; bjoern: number };

const H = 150;
const PAD = { top: 12, right: 74, bottom: 24, left: 34 };

/**
 * Kleiner Verlauf des Gesamtstands. Bent: grüne, durchgezogene Linie mit runden Punkten;
 * Björn: rote, gestrichelte Linie mit eckigen Punkten. Namen stehen direkt am Linienende,
 * damit die Unterscheidung nicht nur an der Farbe hängt (Rot/Grün).
 */
export function StandingChart({ points }: { points: Point[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const values = points.flatMap((p) => [p.bent, p.bjoern]);
  let min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  if (max - min < 10) max = min + 10;
  const step = niceStep((max - min) / 3);
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let t = min; t <= max + 1e-9; t += step) ticks.push(t);

  const iw = w - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => PAD.top + ((max - v) / (max - min)) * ih;
  const path = (k: "bent" | "bjoern") => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  // Endbeschriftungen nicht übereinander
  let ly = { bent: y(last.bent), bjoern: y(last.bjoern) };
  if (Math.abs(ly.bent - ly.bjoern) < 14) {
    const mid = (ly.bent + ly.bjoern) / 2;
    const up = last.bent >= last.bjoern ? "bent" : "bjoern";
    ly = up === "bent" ? { bent: mid - 7, bjoern: mid + 7 } : { bent: mid + 7, bjoern: mid - 7 };
  }
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(iw / 48))));

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = points.length === 1 ? 0 : Math.round((px / rect.width) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };
  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="standing-chart" ref={box}>
      <div className="chart-legend" aria-hidden="true">
        <span><svg width="22" height="8"><line x1="1" y1="4" x2="21" y2="4" stroke="var(--bent-light)" strokeWidth="2" /></svg>Bent</span>
        <span><svg width="22" height="8"><line x1="1" y1="4" x2="21" y2="4" stroke="var(--bjoern-light)" strokeWidth="2" strokeDasharray="5 3" /></svg>Björn</span>
      </div>
      <svg width={w} height={H} role="img" aria-label={`Verlauf des Gesamtstands über ${points.length - 1} abgeschlossene Spieltage. Aktuell Bent ${last.bent}, Björn ${last.bjoern}.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--text-faint)" : "var(--line)"} strokeWidth="1" />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="chart-tick">{t}</text>
          </g>
        ))}
        {points.map((p, i) =>
          i % labelEvery === 0 || i === points.length - 1 ? (
            <text key={p.label} x={x(i)} y={H - 6} textAnchor="middle" className="chart-tick">{p.label}</text>
          ) : null,
        )}
        {hp && <line x1={x(hover!)} x2={x(hover!)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--text-faint)" strokeWidth="1" />}
        <path d={path("bent")} fill="none" stroke="var(--bent-light)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d={path("bjoern")} fill="none" stroke="var(--bjoern-light)" strokeWidth="2" strokeDasharray="6 4" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={p.label}>
            <circle cx={x(i)} cy={y(p.bent)} r={hover === i ? 5 : 4} fill="var(--bent-light)" stroke="var(--surface)" strokeWidth="2" />
            <rect x={x(i) - (hover === i ? 5 : 4)} y={y(p.bjoern) - (hover === i ? 5 : 4)} width={hover === i ? 10 : 8} height={hover === i ? 10 : 8} fill="var(--bjoern-light)" stroke="var(--surface)" strokeWidth="2" />
          </g>
        ))}
        <text x={x(points.length - 1) + 10} y={ly.bent + 4} className="chart-end">Bent {last.bent}</text>
        <text x={x(points.length - 1) + 10} y={ly.bjoern + 4} className="chart-end">Björn {last.bjoern}</text>
        <rect x={PAD.left} y={0} width={iw} height={H} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {hp && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(x(hover!) - 70, 0), w - 140), top: 0 }} role="status">
          <strong>{hp.label === "Start" ? "Saisonstart" : `nach ${hp.label}`}</strong>
          <span><i className="dot-bent" /> Bent {hp.bent}</span>
          <span><i className="sq-bjoern" /> Björn {hp.bjoern}</span>
        </div>
      )}
      <details className="chart-table">
        <summary>Als Tabelle</summary>
        <table>
          <thead><tr><th>Stand</th><th>Bent</th><th>Björn</th></tr></thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.label}><td>{p.label === "Start" ? "Saisonstart" : `nach ${p.label}`}</td><td>{p.bent}</td><td>{p.bjoern}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
