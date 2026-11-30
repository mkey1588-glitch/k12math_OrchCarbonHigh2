import React, { useMemo, useRef, useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import { Sim2DProps, useHiDPICanvas } from './EarlyLabs2D';
import { audioEngine } from '../../../utils/audioEngine';
import {
  clampRectCount,
  clampUpperLimit,
  computeRiemannExperiment,
  INTEGRAL_MAX_B,
  INTEGRAL_MAX_RECTS,
  INTEGRAL_METHOD_LABELS,
  INTEGRAL_METHODS,
  INTEGRAL_MIN_B,
  INTEGRAL_MIN_RECTS,
  IntegrationMethod,
} from '../../../utils/riemannCalc';

// 7. Coordinate Grapher (Quadrant 1, Linear, Systems, Quadratic Projectile, Exponential/Log)
export const CoordinateGrapherSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mode = String(concept.sim2d.presetParams.mode ?? 'linear');

  const [px, setPx] = useState(Number(concept.sim2d.presetParams.x ?? 4));
  const [py, setPy] = useState(Number(concept.sim2d.presetParams.y ?? 3));
  const [m1, setM1] = useState(Number(concept.sim2d.presetParams.m ?? concept.sim2d.presetParams.m1 ?? 1.5));
  const [b1, setB1] = useState(Number(concept.sim2d.presetParams.b ?? concept.sim2d.presetParams.b1 ?? 1));
  const [m2, setM2] = useState(Number(concept.sim2d.presetParams.m2 ?? -1));
  const [b2, setB2] = useState(Number(concept.sim2d.presetParams.b2 ?? 4));
  const [aQuad, setAQuad] = useState(Number(concept.sim2d.presetParams.a ?? -0.5));
  const [bQuad, setBQuad] = useState(Number(concept.sim2d.presetParams.b ?? 2));
  const [cQuad, setCQuad] = useState(Number(concept.sim2d.presetParams.c ?? 2));
  const [expBase, setExpBase] = useState(Number(concept.sim2d.presetParams.base ?? 2));
  const [launchT, setLaunchT] = useState(0);

  useHiDPICanvas(
    canvasRef,
    (ctx, w, h, time) => {
      const range = mode === 'quadrant1' ? 10 : 8;
      const ox = mode === 'quadrant1' ? 48 : w / 2;
      const oy = mode === 'quadrant1' ? h - 38 : h / 2;
      const scale = mode === 'quadrant1' ? Math.min((w - 80) / 10, (h - 70) / 10) : Math.min(w, h) / 17;

      const toX = (x: number) => ox + x * scale;
      const toY = (y: number) => oy - y * scale;

      // Grid lines
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      for (let i = -range; i <= range; i++) {
        if (mode === 'quadrant1' && i < 0) continue;
        ctx.beginPath();
        ctx.moveTo(toX(i), 16);
        ctx.lineTo(toX(i), h - 16);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(20, toY(i));
        ctx.lineTo(w - 20, toY(i));
        ctx.stroke();
      }

      // Axes
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, oy);
      ctx.lineTo(w - 20, oy);
      ctx.moveTo(ox, 16);
      ctx.lineTo(ox, h - 16);
      ctx.stroke();

      if (mode === 'quadrant1') {
        // Walk x then climb y
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(px), toY(0));
        ctx.lineTo(toX(px), toY(py));
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(toX(px), toY(py), 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13px JetBrains Mono, monospace';
        ctx.fillText(`Crane Target: (${px}, ${py})`, toX(px) + 12, toY(py) - 8);
      } else if (mode === 'linear' || mode === 'systems') {
        const drawLine = (m: number, b: number, color: string) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(toX(-8), toY(m * -8 + b));
          ctx.lineTo(toX(8), toY(m * 8 + b));
          ctx.stroke();
        };
        drawLine(m1, b1, '#38bdf8');

        if (mode === 'linear') {
          // Rise/Run triangle between x=0 and x=2
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(toX(0), toY(b1));
          ctx.lineTo(toX(2), toY(b1));
          ctx.lineTo(toX(2), toY(2 * m1 + b1));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 11px JetBrains Mono, monospace';
          ctx.fillText(`Run +2`, toX(1) - 18, toY(b1) + 14);
          ctx.fillText(`Rise ${(2 * m1).toFixed(1)}`, toX(2) + 8, toY(b1 + m1));
        } else {
          drawLine(m2, b2, '#f472b6');
          if (Math.abs(m1 - m2) > 0.001) {
            const ix = (b2 - b1) / (m1 - m2);
            const iy = m1 * ix + b1;
            ctx.fillStyle = '#34d399';
            ctx.beginPath();
            ctx.arc(toX(ix), toY(iy), 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#a7f3d0';
            ctx.font = 'bold 12px JetBrains Mono, monospace';
            ctx.fillText(`Meet: (${ix.toFixed(1)}, ${iy.toFixed(1)})`, toX(ix) + 10, toY(iy) - 8);
          } else {
            ctx.fillStyle = '#fca5a5';
            ctx.font = 'bold 13px Space Grotesk, sans-serif';
            ctx.fillText('Parallel Lines — 0 Intersections!', 24, 28);
          }
        }
      } else if (mode === 'quadratic') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = -8; x <= 8; x += 0.15) {
          const y = aQuad * x * x + bQuad * x + cQuad;
          const sx = toX(x);
          const sy = toY(y);
          if (x === -8) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        // Vertex
        if (Math.abs(aQuad) > 0.01) {
          const vx = -bQuad / (2 * aQuad);
          const vy = aQuad * vx * vx + bQuad * vx + cQuad;
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(toX(vx), toY(vy), 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#bae6fd';
          ctx.font = 'bold 11px JetBrains Mono, monospace';
          ctx.fillText(`Vertex (${vx.toFixed(1)}, ${vy.toFixed(1)})`, toX(vx) + 10, toY(vy) - 8);
        }

        // Flying orb
        const orbX = -4 + ((time * 2.2 + launchT) % 8);
        const orbY = aQuad * orbX * orbX + bQuad * orbX + cQuad;
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(toX(orbX), toY(orbY), 6.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (mode === 'exponential') {
        // y = x mirror line
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(toX(-7), toY(-7));
        ctx.lineTo(toX(7), toY(7));
        ctx.stroke();
        ctx.setLineDash([]);

        // Exponential y = b^x
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 3;
        ctx.beginPath();
        let started = false;
        for (let x = -6; x <= 6; x += 0.1) {
          const y = Math.pow(expBase, x);
          if (y > 9 || y < -9) continue;
          if (!started) {
            ctx.moveTo(toX(x), toY(y));
            started = true;
          } else {
            ctx.lineTo(toX(x), toY(y));
          }
        }
        ctx.stroke();

        // Log mirror y = log_b(x)
        if (expBase !== 1) {
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          started = false;
          for (let x = 0.08; x <= 7.5; x += 0.1) {
            const y = Math.log(x) / Math.log(expBase);
            if (y > 9 || y < -9) continue;
            if (!started) {
              ctx.moveTo(toX(x), toY(y));
              started = true;
            } else {
              ctx.lineTo(toX(x), toY(y));
            }
          }
          ctx.stroke();
        }

        ctx.fillStyle = '#6ee7b7';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.fillText(`y = ${expBase.toFixed(1)}^x`, 24, 26);
        ctx.fillStyle = '#f9a8d4';
        ctx.fillText(`y = log_${expBase.toFixed(1)}(x)`, 24, 44);
      }
    },
    mode === 'quadratic'
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        {mode === 'quadrant1' && (
          <>
            <label className="flex items-center gap-2">
              East x: <strong className="text-cyan-300 font-mono">{px}</strong>
              <input type="range" min={0} max={9} value={px} onChange={(e) => { onInteract(); setPx(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
            <label className="flex items-center gap-2">
              North y: <strong className="text-amber-300 font-mono">{py}</strong>
              <input type="range" min={0} max={9} value={py} onChange={(e) => { onInteract(); setPy(Number(e.target.value)); }} className="accent-amber-400" />
            </label>
          </>
        )}
        {(mode === 'linear' || mode === 'systems') && (
          <>
            <label className="flex items-center gap-2">
              Slope m₁: <strong className="text-cyan-300 font-mono">{m1}</strong>
              <input type="range" min={-3} max={3} step={0.5} value={m1} onChange={(e) => { onInteract(); setM1(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
            <label className="flex items-center gap-2">
              Intercept b₁: <strong className="text-cyan-300 font-mono">{b1}</strong>
              <input type="range" min={-4} max={4} step={0.5} value={b1} onChange={(e) => { onInteract(); setB1(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
            {mode === 'systems' && (
              <>
                <label className="flex items-center gap-2">
                  Slope m₂: <strong className="text-pink-300 font-mono">{m2}</strong>
                  <input type="range" min={-3} max={3} step={0.5} value={m2} onChange={(e) => { onInteract(); setM2(Number(e.target.value)); }} className="accent-pink-400" />
                </label>
                <label className="flex items-center gap-2">
                  Intercept b₂: <strong className="text-pink-300 font-mono">{b2}</strong>
                  <input type="range" min={-4} max={5} step={0.5} value={b2} onChange={(e) => { onInteract(); setB2(Number(e.target.value)); }} className="accent-pink-400" />
                </label>
              </>
            )}
          </>
        )}
        {mode === 'quadratic' && (
          <>
            <label className="flex items-center gap-2">
              a: <strong className="text-amber-300 font-mono">{aQuad}</strong>
              <input type="range" min={-1.5} max={1.5} step={0.25} value={aQuad} onChange={(e) => { onInteract(); setAQuad(Number(e.target.value)); }} className="accent-amber-400" />
            </label>
            <label className="flex items-center gap-2">
              b: <strong className="text-cyan-300 font-mono">{bQuad}</strong>
              <input type="range" min={-4} max={4} step={0.5} value={bQuad} onChange={(e) => { onInteract(); setBQuad(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
            <label className="flex items-center gap-2">
              c: <strong className="text-emerald-300 font-mono">{cQuad}</strong>
              <input type="range" min={-4} max={5} step={0.5} value={cQuad} onChange={(e) => { onInteract(); setCQuad(Number(e.target.value)); }} className="accent-emerald-400" />
            </label>
            <button
              type="button"
              onClick={() => {
                onInteract();
                setLaunchT((t) => t + 1);
              }}
              className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Play className="w-3 h-3" /> Relaunch Orb
            </button>
          </>
        )}
        {mode === 'exponential' && (
          <label className="flex items-center gap-2">
            Base b: <strong className="text-emerald-300 font-mono">{expBase.toFixed(1)}</strong>
            <input type="range" min={0.4} max={3.5} step={0.1} value={expBase} onChange={(e) => { onInteract(); setExpBase(Number(e.target.value)); }} className="accent-emerald-400" />
          </label>
        )}
      </div>
      <canvas ref={canvasRef} className="w-full h-72 rounded-2xl bg-slate-950/85 border border-slate-800" />
    </div>
  );
};

// 8. Conic Sections Eccentricity OR Unit Circle Trig Oscilloscope
export const ConicAndTrigWaveSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mode = String(concept.sim2d.presetParams.mode ?? 'trig_wave');

  const [ecc, setEcc] = useState(Number(concept.sim2d.presetParams.eccentricity ?? 0.6));
  const [amp, setAmp] = useState(Number(concept.sim2d.presetParams.amplitude ?? 1.0));
  const [freq, setFreq] = useState(Number(concept.sim2d.presetParams.frequency ?? 1.5));
  const [phase, setPhase] = useState(Number(concept.sim2d.presetParams.phase ?? 0));

  useHiDPICanvas(
    canvasRef,
    (ctx, w, h, time) => {
      if (mode === 'conic') {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const p = 52; // semi-latus rectum

        ctx.strokeStyle = 'rgba(148,163,184,0.18)';
        ctx.beginPath();
        ctx.moveTo(20, cy);
        ctx.lineTo(w - 20, cy);
        ctx.moveTo(cx, 16);
        ctx.lineTo(cx, h - 16);
        ctx.stroke();

        // Polar conic r(θ) = p / (1 + e cos θ) centered around focus
        ctx.strokeStyle = ecc === 0 ? '#38bdf8' : ecc < 1 ? '#34d399' : ecc === 1 ? '#fbbf24' : '#f472b6';
        ctx.lineWidth = 3;
        ctx.beginPath();
        let started = false;
        for (let t = 0; t <= Math.PI * 2 + 0.02; t += 0.02) {
          const denom = 1 + ecc * Math.cos(t);
          if (Math.abs(denom) < 0.08) {
            started = false;
            continue;
          }
          const r = p / denom;
          if (r < 0 || r > 280) {
            started = false;
            continue;
          }
          const x = cx + r * Math.cos(t);
          const y = cy + r * Math.sin(t);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        // Focus star
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();

        const label =
          ecc === 0 ? 'Circle (e = 0)' : ecc < 1 ? 'Ellipse (0 < e < 1)' : ecc === 1 ? 'Parabola (e = 1)' : 'Hyperbola (e > 1)';
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13px Space Grotesk, sans-serif';
        ctx.fillText(`${label} · e = ${ecc.toFixed(2)}`, 20, 26);
      } else {
        // Unit circle on left + unrolling sine & cosine wave on right
        const circleCx = Math.min(130, w * 0.24);
        const cy = h * 0.52;
        const r = Math.min(72, h * 0.3) * amp;
        const theta = time * freq + phase;

        // Circle
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(circleCx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        const px = circleCx + r * Math.cos(theta);
        const py = cy - r * Math.sin(theta);

        // Radius & sine vertical bar
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(circleCx, cy);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.strokeStyle = '#f472b6';
        ctx.beginPath();
        ctx.moveTo(px, cy);
        ctx.lineTo(px, py);
        ctx.stroke();

        // Wave start X
        const waveStartX = circleCx + 96;
        const waveW = w - waveStartX - 24;
        ctx.strokeStyle = 'rgba(148,163,184,0.25)';
        ctx.beginPath();
        ctx.moveTo(waveStartX, cy);
        ctx.lineTo(w - 20, cy);
        ctx.stroke();

        // Connect circle point to wave origin
        ctx.strokeStyle = 'rgba(244,114,182,0.5)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(waveStartX, py);
        ctx.stroke();
        ctx.setLineDash([]);

        // Sine trace
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= waveW; i += 3) {
          const t = theta - (i / waveW) * Math.PI * 2.5;
          const wy = cy - r * Math.sin(t);
          if (i === 0) ctx.moveTo(waveStartX + i, wy);
          else ctx.lineTo(waveStartX + i, wy);
        }
        ctx.stroke();

        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(waveStartX, py, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px JetBrains Mono, monospace';
        ctx.fillText(
          `y = ${amp.toFixed(1)}·sin(${freq.toFixed(1)}t + ${phase.toFixed(1)})  |  sin=${Math.sin(theta).toFixed(2)}, cos=${Math.cos(theta).toFixed(2)}`,
          20,
          24
        );
      }
    },
    mode !== 'conic'
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        {mode === 'conic' ? (
          <>
            <label className="flex items-center gap-2">
              Eccentricity e: <strong className="text-amber-300 font-mono">{ecc.toFixed(2)}</strong>
              <input type="range" min={0} max={1.6} step={0.05} value={ecc} onChange={(e) => { onInteract(); setEcc(Number(e.target.value)); }} className="accent-amber-400" />
            </label>
            {[
              { lbl: 'Circle (0)', v: 0 },
              { lbl: 'Ellipse (0.65)', v: 0.65 },
              { lbl: 'Parabola (1.0)', v: 1.0 },
              { lbl: 'Hyperbola (1.4)', v: 1.4 },
            ].map((p) => (
              <button
                key={p.lbl}
                type="button"
                onClick={() => {
                  onInteract();
                  setEcc(p.v);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                {p.lbl}
              </button>
            ))}
          </>
        ) : (
          <>
            <label className="flex items-center gap-2">
              Amplitude A: <strong className="text-pink-300 font-mono">{amp.toFixed(1)}</strong>
              <input type="range" min={0.4} max={1.3} step={0.1} value={amp} onChange={(e) => { onInteract(); setAmp(Number(e.target.value)); }} className="accent-pink-400" />
            </label>
            <label className="flex items-center gap-2">
              Freq ω: <strong className="text-cyan-300 font-mono">{freq.toFixed(1)}</strong>
              <input type="range" min={0.5} max={4} step={0.25} value={freq} onChange={(e) => { onInteract(); setFreq(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
            <label className="flex items-center gap-2">
              Phase φ: <strong className="text-amber-300 font-mono">{phase.toFixed(2)}</strong>
              <input type="range" min={0} max={3.14} step={0.314} value={phase} onChange={(e) => { onInteract(); setPhase(Number(e.target.value)); }} className="accent-amber-400" />
            </label>
          </>
        )}
      </div>
      <canvas ref={canvasRef} className="w-full h-72 rounded-2xl bg-slate-950/85 border border-slate-800" />
    </div>
  );
};

// 9. Vector & Matrix 2D Space Warper
export const VectorMatrix2DSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [a, setA] = useState(Number(concept.sim2d.presetParams.a ?? 1.5));
  const [b, setB] = useState(Number(concept.sim2d.presetParams.b ?? 0.5));
  const [c, setC] = useState(Number(concept.sim2d.presetParams.c ?? 0));
  const [d, setD] = useState(Number(concept.sim2d.presetParams.d ?? 1.2));

  const det = a * d - b * c;

  useHiDPICanvas(
    canvasRef,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const unit = 44;
      const tx = (x: number, y: number) => cx + (a * x + b * y) * unit;
      const ty = (x: number, y: number) => cy - (c * x + d * y) * unit;

      // Original faint grid
      ctx.strokeStyle = 'rgba(148,163,184,0.1)';
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * unit, 0);
        ctx.lineTo(cx + i * unit, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, cy - i * unit);
        ctx.lineTo(w, cy - i * unit);
        ctx.stroke();
      }

      // Transformed grid
      ctx.strokeStyle = 'rgba(56,189,248,0.28)';
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(tx(i, -4), ty(i, -4));
        ctx.lineTo(tx(i, 4), ty(i, 4));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx(-4, i), ty(-4, i));
        ctx.lineTo(tx(4, i), ty(4, i));
        ctx.stroke();
      }

      // Warped unit square (determinant parallelogram)
      ctx.fillStyle = det >= 0 ? 'rgba(16,185,129,0.25)' : 'rgba(244,63,94,0.25)';
      ctx.beginPath();
      ctx.moveTo(tx(0, 0), ty(0, 0));
      ctx.lineTo(tx(1, 0), ty(1, 0));
      ctx.lineTo(tx(1, 1), ty(1, 1));
      ctx.lineTo(tx(0, 1), ty(0, 1));
      ctx.closePath();
      ctx.fill();

      // Basis vectors î and ĵ
      const drawArrow = (x2: number, y2: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x2, y2, 5, 0, Math.PI * 2);
        ctx.fill();
      };
      drawArrow(tx(1, 0), ty(1, 0), '#34d399');
      drawArrow(tx(0, 1), ty(0, 1), '#f472b6');

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px JetBrains Mono, monospace';
      ctx.fillText(`î=[${a.toFixed(1)}, ${c.toFixed(1)}]  ĵ=[${b.toFixed(1)}, ${d.toFixed(1)}]  |  det = ${det.toFixed(2)}`, 18, 24);
    },
    false
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        <label className="flex items-center gap-1.5">a:<strong className="font-mono text-emerald-300">{a}</strong><input type="range" min={-2} max={2.5} step={0.25} value={a} onChange={(e) => { onInteract(); setA(Number(e.target.value)); }} className="w-16 accent-emerald-400" /></label>
        <label className="flex items-center gap-1.5">b:<strong className="font-mono text-pink-300">{b}</strong><input type="range" min={-2} max={2.5} step={0.25} value={b} onChange={(e) => { onInteract(); setB(Number(e.target.value)); }} className="w-16 accent-pink-400" /></label>
        <label className="flex items-center gap-1.5">c:<strong className="font-mono text-emerald-300">{c}</strong><input type="range" min={-2} max={2.5} step={0.25} value={c} onChange={(e) => { onInteract(); setC(Number(e.target.value)); }} className="w-16 accent-emerald-400" /></label>
        <label className="flex items-center gap-1.5">d:<strong className="font-mono text-pink-300">{d}</strong><input type="range" min={-2} max={2.5} step={0.25} value={d} onChange={(e) => { onInteract(); setD(Number(e.target.value)); }} className="w-16 accent-pink-400" /></label>
        <button type="button" onClick={() => { onInteract(); setA(0.71); setB(-0.71); setC(0.71); setD(0.71); }} className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 cursor-pointer">Rotate 45°</button>
        <button type="button" onClick={() => { onInteract(); setA(1); setB(1); setC(0.5); setD(0.5); }} className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-200 cursor-pointer">Collapse (det=0)</button>
        <button type="button" onClick={() => { onInteract(); setA(1); setB(0); setC(0); setD(1); }} className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 cursor-pointer">Identity</button>
      </div>
      <canvas ref={canvasRef} className="w-full h-72 rounded-2xl bg-slate-950/85 border border-slate-800" />
    </div>
  );
};

// 10. Geometric Sequence & Infinite Series Convergence
export const SequenceSeriesSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ratio, setRatio] = useState(Number(concept.sim2d.presetParams.r ?? 0.5));
  const [nTerms, setNTerms] = useState(Number(concept.sim2d.presetParams.nTerms ?? 8));

  const infLimit = ratio < 1 ? 1 / (1 - ratio) : Infinity;
  const partialSum = Array.from({ length: nTerms }).reduce<number>((acc, _, k) => acc + Math.pow(ratio, k), 0);

  useHiDPICanvas(
    canvasRef,
    (ctx, w, h) => {
      const padL = 48;
      const padR = 24;
      const padB = 34;
      const padT = 36;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const maxY = Math.max(2.5, Math.min(12, ratio < 1 ? infLimit * 1.15 : partialSum * 1.1));

      // Asymptote line
      if (ratio < 1) {
        const ay = h - padB - (infLimit / maxY) * plotH;
        ctx.strokeStyle = '#fbbf24';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padL, ay);
        ctx.lineTo(w - padR, ay);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.fillText(`Limit S∞ = ${infLimit.toFixed(3)}`, padL + 8, ay - 6);
      }

      // Partial sum staircase bars
      const barW = plotW / nTerms;
      let running = 0;
      for (let i = 0; i < nTerms; i++) {
        running += Math.pow(ratio, i);
        const bh = Math.min(plotH, (running / maxY) * plotH);
        ctx.fillStyle = 'rgba(56,189,248,0.4)';
        ctx.strokeStyle = '#38bdf8';
        ctx.fillRect(padL + i * barW + 3, h - padB - bh, barW - 6, bh);
        ctx.strokeRect(padL + i * barW + 3, h - padB - bh, barW - 6, bh);
      }

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px JetBrains Mono, monospace';
      ctx.fillText(`r = ${ratio.toFixed(2)} | S_${nTerms} = ${partialSum.toFixed(4)}`, padL, 22);
    },
    false
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-5 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        <label className="flex items-center gap-2">
          Ratio r: <strong className="text-amber-300 font-mono">{ratio.toFixed(2)}</strong>
          <input type="range" min={0.2} max={0.9} step={0.05} value={ratio} onChange={(e) => { onInteract(); setRatio(Number(e.target.value)); }} className="accent-amber-400" />
        </label>
        <label className="flex items-center gap-2">
          Terms N: <strong className="text-cyan-300 font-mono">{nTerms}</strong>
          <input type="range" min={2} max={16} step={1} value={nTerms} onChange={(e) => { onInteract(); setNTerms(Number(e.target.value)); }} className="accent-cyan-400" />
        </label>
      </div>
      <canvas ref={canvasRef} className="w-full h-64 rounded-2xl bg-slate-950/85 border border-slate-800" />
    </div>
  );
};

// 11. Probability Galton Board & Bayes Icon Matrix
export const ProbabilityGaltonBayesSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const [bins, setBins] = useState<number[]>(() => [2, 8, 22, 36, 22, 8, 2]);
  const [prevalence, setPrevalence] = useState(Number(concept.sim2d.presetParams.prevalencePct ?? 5));
  const [sensitivity, setSensitivity] = useState(Number(concept.sim2d.presetParams.sensitivityPct ?? 95));
  const [falsePos, setFalsePos] = useState(Number(concept.sim2d.presetParams.falsePosPct ?? 5));

  const dropBalls = (count: number) => {
    audioEngine.playDiscovery();
    onInteract();
    setBins((prev) => {
      const next = [...prev];
      for (let i = 0; i < count; i++) {
        let right = 0;
        for (let step = 0; step < 6; step++) {
          if (Math.random() < 0.5) right++;
        }
        next[right]++;
      }
      return next;
    });
  };

  const maxBin = Math.max(1, ...bins);
  const totalBalls = bins.reduce((a, b) => a + b, 0);

  const bayes = useMemo(() => {
    const p = prevalence / 100;
    const tp = p * (sensitivity / 100);
    const fp = (1 - p) * (falsePos / 100);
    const posterior = tp / Math.max(0.0001, tp + fp);
    return {
      tpCount: Math.round(tp * 100),
      fpCount: Math.round(fp * 100),
      posteriorPct: (posterior * 100).toFixed(1),
    };
  }, [prevalence, sensitivity, falsePos]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Galton Board Bell Curve */}
      <div className="bg-slate-950/85 p-4 rounded-2xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-cyan-300">Galton Peg Bell Curve ({totalBalls} balls)</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => dropBalls(100)}
              className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" /> Drop 100 Balls
            </button>
            <button
              type="button"
              onClick={() => setBins([0, 0, 0, 0, 0, 0, 0])}
              className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
        <div className="h-44 flex items-end justify-between gap-2 pt-4 px-2 border-b border-slate-700">
          {bins.map((cnt, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-[10px] font-mono text-slate-400">{cnt}</span>
              <div
                style={{ height: `${Math.max(4, (cnt / maxBin) * 100)}%` }}
                className="w-full rounded-t-lg bg-gradient-to-t from-indigo-600 to-cyan-400 transition-all duration-300"
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-slate-400 font-mono px-2">
          <span>-3σ</span><span>-2σ</span><span>-1σ</span><span>μ</span><span>+1σ</span><span>+2σ</span><span>+3σ</span>
        </div>
      </div>

      {/* Bayes 100-Case Diagnostic Grid */}
      <div className="bg-slate-950/85 p-4 rounded-2xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-amber-300">Bayes’ 100-Person Diagnostic Grid</span>
          <span className="font-mono font-bold text-emerald-300">P(Sick | +) = {bayes.posteriorPct}%</span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <label>
            Prior {prevalence}%
            <input type="range" min={1} max={40} value={prevalence} onChange={(e) => { onInteract(); setPrevalence(Number(e.target.value)); }} className="w-full accent-amber-400" />
          </label>
          <label>
            Sens {sensitivity}%
            <input type="range" min={60} max={100} value={sensitivity} onChange={(e) => { onInteract(); setSensitivity(Number(e.target.value)); }} className="w-full accent-emerald-400" />
          </label>
          <label>
            False+ {falsePos}%
            <input type="range" min={1} max={25} value={falsePos} onChange={(e) => { onInteract(); setFalsePos(Number(e.target.value)); }} className="w-full accent-rose-400" />
          </label>
        </div>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 100 }).map((_, idx) => {
            const isTP = idx < bayes.tpCount;
            const isFP = !isTP && idx < bayes.tpCount + bayes.fpCount;
            return (
              <div
                key={idx}
                className={`h-3.5 rounded-sm ${
                  isTP ? 'bg-emerald-400' : isFP ? 'bg-rose-500/80' : 'bg-slate-800'
                }`}
                title={isTP ? 'True Positive' : isFP ? 'False Alarm' : 'True Negative'}
              />
            );
          })}
        </div>
        <div className="flex gap-4 text-[10px] text-slate-300">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-emerald-400 rounded-sm inline-block" /> True Pos ({bayes.tpCount})</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-rose-500 rounded-sm inline-block" /> False Alarm ({bayes.fpCount})</span>
        </div>
      </div>
    </div>
  );
};

// 12. Calculus Lab (Derivative Secant-to-Tangent OR Integral Riemann Sum Accumulator)
export const CalculusLabSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const subMode = String(concept.sim2d.presetParams.subMode ?? 'derivative');

  const [xPos, setXPos] = useState(Number(concept.sim2d.presetParams.xPos ?? 1.2));
  const [hStep, setHStep] = useState(Number(concept.sim2d.presetParams.hStep ?? 1.0));
  const [nRects, setNRects] = useState(() =>
    clampRectCount(Number(concept.sim2d.presetParams.nRects ?? 8))
  );
  const [upperB, setUpperB] = useState(() =>
    clampUpperLimit(Number(concept.sim2d.presetParams.upperBound ?? 3.0))
  );
  const initialRule = String(concept.sim2d.presetParams.rule ?? 'midpoint') as IntegrationMethod;
  const [rule, setRule] = useState<IntegrationMethod>(
    INTEGRAL_METHODS.includes(initialRule) ? initialRule : 'midpoint'
  );

  // Smooth curve f(x) = 0.35 x^2 + 0.5
  const f = (x: number) => 0.35 * x * x + 0.5;
  const fPrime = (x: number) => 0.7 * x;

  const riemann = useMemo(
    () => computeRiemannExperiment({ nRects, upperB, method: rule }),
    [nRects, upperB, rule]
  );

  useHiDPICanvas(
    canvasRef,
    (ctx, w, h) => {
      const ox = 48;
      const oy = h - 34;
      const sx = (w - 76) / 4.2;
      const sy = (h - 68) / 6.5;
      const toX = (x: number) => ox + x * sx;
      const toY = (y: number) => oy - y * sy;

      // Subtle gridlines
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= 4; gx++) {
        ctx.beginPath();
        ctx.moveTo(toX(gx), 16);
        ctx.lineTo(toX(gx), oy);
        ctx.stroke();
      }

      // Axes
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, oy);
      ctx.lineTo(w - 20, oy);
      ctx.moveTo(ox, 16);
      ctx.lineTo(ox, h - 16);
      ctx.stroke();

      // Axis ticks
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      for (let gx = 0; gx <= 4; gx++) {
        ctx.fillText(String(gx), toX(gx), oy + 14);
      }
      ctx.textAlign = 'left';

      if (subMode === 'integral') {
        if (riemann.upperB === 0) {
          // Valid zero-width interval marker at x = 0
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(toX(0), oy);
          ctx.lineTo(toX(0), toY(f(0)));
          ctx.stroke();

          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(toX(0), toY(f(0)), 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          for (const slice of riemann.slices) {
            const xL = toX(slice.xLeft);
            const xR = toX(slice.xRight);

            ctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.80)';
            ctx.lineWidth = riemann.nRects > 60 ? 0.6 : 1.1;

            if (riemann.method === 'trapezoid') {
              ctx.beginPath();
              ctx.moveTo(xL, oy);
              ctx.lineTo(xL, toY(slice.yLeft));
              ctx.lineTo(xR, toY(slice.yRight));
              ctx.lineTo(xR, oy);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              const topY = toY(slice.sampleY);
              const rectW = Math.max(0.5, xR - xL);
              const rectH = oy - topY;
              ctx.fillRect(xL, topY, rectW, rectH);
              ctx.strokeRect(xL, topY, rectW, rectH);
            }
          }
        }

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.fillText(
          `${riemann.methodLabel} (N=${riemann.nRects}, ${riemann.intervalText}) ≈ ${riemann.approxFormatted} | Exact=${riemann.exactFormatted} | Err=${riemann.errorFormatted}`,
          20,
          22
        );
      }

      // Function Curve f(x) = 0.35x^2 + 0.5
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = -0.3; x <= 4.0; x += 0.05) {
        const cx = toX(x);
        const cy = toY(f(x));
        if (x <= -0.29) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      if (subMode === 'derivative') {
        const y1 = f(xPos);
        const x2 = xPos + hStep;
        const y2 = f(x2);
        const secSlope = (y2 - y1) / Math.max(0.001, hStep);
        const tanSlope = fPrime(xPos);

        // True Tangent line
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(toX(xPos - 1.2), toY(y1 - 1.2 * tanSlope));
        ctx.lineTo(toX(xPos + 1.5), toY(y1 + 1.5 * tanSlope));
        ctx.stroke();

        // Secant line
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(xPos - 0.8), toY(y1 - 0.8 * secSlope));
        ctx.lineTo(toX(x2 + 0.6), toY(y2 + 0.6 * secSlope));
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(toX(xPos), toY(y1), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(toX(x2), toY(y2), 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px JetBrains Mono, monospace';
        ctx.fillText(
          `x=${xPos.toFixed(1)}, h=${hStep.toFixed(2)} | Secant Δy/Δx = ${secSlope.toFixed(3)} → True Tangent f'(x) = ${tanSlope.toFixed(3)}`,
          24,
          24
        );
      }
    },
    false
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        {subMode === 'derivative' ? (
          <>
            <label htmlFor="deriv-x-slider" className="flex items-center gap-2">
              Point x: <strong className="text-emerald-300 font-mono">{xPos.toFixed(1)}</strong>
              <input
                id="deriv-x-slider"
                aria-label="Point x"
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={xPos}
                onChange={(e) => {
                  onInteract();
                  setXPos(Number(e.target.value));
                }}
                className="accent-emerald-400"
              />
            </label>
            <label htmlFor="deriv-h-slider" className="flex items-center gap-2">
              Step h → 0: <strong className="text-pink-300 font-mono">{hStep.toFixed(2)}</strong>
              <input
                id="deriv-h-slider"
                aria-label="Step h"
                type="range"
                min={0.02}
                max={1.5}
                step={0.02}
                value={hStep}
                onChange={(e) => {
                  onInteract();
                  setHStep(Number(e.target.value));
                }}
                className="accent-pink-400"
              />
            </label>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <label htmlFor="calculus-n-slider" className="text-slate-200 whitespace-nowrap">
                Rectangles N: <strong className="text-cyan-300 font-mono">{riemann.nRects}</strong>
              </label>
              <input
                id="calculus-n-slider"
                aria-label="Rectangles N"
                type="range"
                min={INTEGRAL_MIN_RECTS}
                max={INTEGRAL_MAX_RECTS}
                step={1}
                value={riemann.nRects}
                onChange={(e) => {
                  onInteract();
                  setNRects(clampRectCount(Number(e.target.value)));
                }}
                className="accent-cyan-400 w-28 sm:w-36"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="calculus-b-slider" className="text-slate-200 whitespace-nowrap">
                Upper Limit b: <strong className="text-amber-300 font-mono">{riemann.upperB.toFixed(1)}</strong>
              </label>
              <input
                id="calculus-b-slider"
                aria-label="Upper Limit b"
                type="range"
                min={INTEGRAL_MIN_B}
                max={INTEGRAL_MAX_B}
                step={0.1}
                value={riemann.upperB}
                onChange={(e) => {
                  onInteract();
                  setUpperB(clampUpperLimit(Number(e.target.value)));
                }}
                className="accent-amber-400 w-28 sm:w-36"
              />
            </div>

            <div role="group" aria-label="Approximation Method" className="flex flex-wrap gap-1.5">
              {INTEGRAL_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={rule === m}
                  onClick={() => {
                    onInteract();
                    setRule(m);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300 ${
                    rule === m
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {INTEGRAL_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {subMode === 'integral' && (
        <div
          data-testid="calculus-results"
          className="rounded-2xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-2.5"
        >
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Function</div>
              <div data-testid="calc-function" className="font-mono font-bold text-amber-300 mt-0.5">
                f(x) = {riemann.formulaText}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Interval</div>
              <div data-testid="calc-interval" className="font-mono font-bold text-white mt-0.5">
                {riemann.intervalText}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                {riemann.methodLabel} (N={riemann.nRects})
              </div>
              <div data-testid="calc-approx" className="font-mono font-bold text-cyan-300 mt-0.5">
                {riemann.approxFormatted}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Exact Integral</div>
              <div data-testid="calc-exact" className="font-mono font-bold text-emerald-300 mt-0.5">
                {riemann.exactFormatted}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2 col-span-2 sm:col-span-1">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Absolute Error</div>
              <div data-testid="calc-error" className="font-mono font-bold text-rose-300 mt-0.5">
                {riemann.errorFormatted}
              </div>
            </div>
          </div>

          <p data-testid="calc-explanation" className="text-xs text-slate-300 leading-relaxed">
            {riemann.explanationText}
          </p>
          <div role="status" aria-live="polite" className="sr-only">
            {riemann.liveSummary}
          </div>
        </div>
      )}

      <canvas
        ref={canvasRef}
        aria-label={
          subMode === 'integral'
            ? `Riemann sum visualization of ${riemann.formulaText} on ${riemann.intervalText}`
            : 'Derivative secant and tangent visualization'
        }
        className="w-full h-64 sm:h-72 rounded-2xl bg-slate-950/85 border border-slate-800"
      />
    </div>
  );
};
