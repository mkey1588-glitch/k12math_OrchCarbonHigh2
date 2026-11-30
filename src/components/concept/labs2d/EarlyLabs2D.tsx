import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCw } from 'lucide-react';
import { ConceptNode } from '../../../types/curriculum';
import { audioEngine } from '../../../utils/audioEngine';

export interface Sim2DProps {
  concept: ConceptNode;
  onInteract: () => void;
}

// Helper for crisp HiDPI HTML5 Canvas
export function useHiDPICanvas(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => void,
  animate = true
) {
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;
    const start = performance.now();

    const renderFrame = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);
        drawRef.current(ctx, w, h, (performance.now() - start) / 1000);
        ctx.restore();
      }
      if (animate) raf = requestAnimationFrame(renderFrame);
    };

    renderFrame();
    const ro = new ResizeObserver(renderFrame);
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [canvasRef, animate]);
}

// 1. Counting Ten-Frame / Make-a-Ten / Place Value
export const CountingTenFrameSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const mode = String(concept.sim2d.presetParams.mode ?? 'subitize');
  const [valA, setValA] = useState(Number(concept.sim2d.presetParams.initialA ?? 7));
  const [valB, setValB] = useState(Number(concept.sim2d.presetParams.initialB ?? 5));
  const [bridged, setBridged] = useState(false);

  if (mode === 'place_value') {
    const tens = Math.floor(valA / 10);
    const ones = valA % 10;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-300 font-semibold">Total Gems:</span>
            <span className="text-2xl font-bold font-mono text-emerald-300">{valA}</span>
            <span className="text-xs font-mono text-amber-300 bg-amber-500/15 px-2.5 py-1 rounded-lg">
              = {tens} Tens ({tens * 10}) + {ones} Ones ({ones})
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onInteract();
                setValA((v) => Math.max(0, v - 1));
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
            >
              −1 Gem
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playCorrect(1);
                onInteract();
                setValA((v) => Math.min(99, v + 1));
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 text-xs font-bold cursor-pointer"
            >
              +1 Gem (Watch 10s Auto-Bundle!)
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onInteract();
                setValA((v) => Math.min(99, v + 10));
              }}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 text-xs font-bold cursor-pointer"
            >
              +10 Cart
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-950/80 p-5 rounded-2xl border border-slate-800 min-h-[240px]">
          <div>
            <div className="text-xs font-bold text-cyan-300 mb-2">TENS CARTS ({tens} × 10 = {tens * 10})</div>
            <div className="flex flex-wrap gap-3">
              {Array.from({ length: tens }).map((_, idx) => (
                <div
                  key={idx}
                  className="w-9 h-36 rounded-xl bg-cyan-500/20 border-2 border-cyan-400 flex flex-col justify-between p-1"
                >
                  {Array.from({ length: 10 }).map((__, k) => (
                    <div key={k} className="h-2 rounded-sm bg-cyan-300/80" />
                  ))}
                </div>
              ))}
              {tens === 0 && <div className="text-xs text-slate-500 italic">0 full carts</div>}
            </div>
          </div>
          <div>
            <div className="text-xs font-bold text-amber-300 mb-2">LOOSE ONES ({ones} × 1 = {ones})</div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: ones }).map((_, idx) => (
                <div
                  key={idx}
                  className="w-8 h-8 rounded-lg bg-amber-400/30 border-2 border-amber-300 flex items-center justify-center text-sm"
                >
                  💎
                </div>
              ))}
              {ones === 0 && <div className="text-xs text-slate-500 italic">0 loose gems (bundled!)</div>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const total = valA + (mode === 'make_ten' ? valB : 0);
  const needToTen = Math.max(0, 10 - valA);
  const moved = bridged ? Math.min(valB, needToTen) : 0;
  const shownA = valA + moved;
  const shownB = mode === 'make_ten' ? valB - moved : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-xs text-slate-300 flex items-center gap-2">
            Tray A: <strong className="text-emerald-300 font-mono">{valA}</strong>
            <input
              type="range"
              min={0}
              max={10}
              value={valA}
              onChange={(e) => {
                setBridged(false);
                onInteract();
                setValA(Number(e.target.value));
              }}
              className="accent-emerald-400"
            />
          </label>
          {mode === 'make_ten' && (
            <label className="text-xs text-slate-300 flex items-center gap-2">
              Tray B: <strong className="text-amber-300 font-mono">{valB}</strong>
              <input
                type="range"
                min={0}
                max={9}
                value={valB}
                onChange={(e) => {
                  setBridged(false);
                  onInteract();
                  setValB(Number(e.target.value));
                }}
                className="accent-amber-400"
              />
            </label>
          )}
        </div>

        {mode === 'make_ten' && (
          <button
            type="button"
            onClick={() => {
              audioEngine.playDiscovery();
              onInteract();
              setBridged((b) => !b);
            }}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            {bridged ? 'Reset Split' : 'Bridge to 10!'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-950/80 p-5 rounded-2xl border border-slate-800">
        <div>
          <div className="text-xs font-bold text-emerald-300 mb-2">
            Ten-Frame A ({shownA}/10) {shownA === 10 ? '✨ FULL 10!' : `· ${10 - shownA} empty`}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 10 }).map((_, idx) => {
              const isOriginal = idx < valA;
              const isMoved = !isOriginal && idx < shownA;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    onInteract();
                    setBridged(false);
                    setValA(idx + 1 === valA ? idx : idx + 1);
                  }}
                  className={`h-12 rounded-xl border-2 text-xl flex items-center justify-center transition cursor-pointer ${
                    isOriginal
                      ? 'bg-emerald-500/30 border-emerald-400'
                      : isMoved
                      ? 'bg-amber-400/35 border-amber-300 scale-105'
                      : 'bg-slate-900 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {isOriginal ? '🐞' : isMoved ? '🍓' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {mode === 'make_ten' ? (
          <div>
            <div className="text-xs font-bold text-amber-300 mb-2">Ten-Frame B ({shownB} remaining)</div>
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-12 rounded-xl border-2 text-xl flex items-center justify-center transition ${
                    idx < shownB
                      ? 'bg-amber-400/30 border-amber-400'
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  {idx < shownB ? '🍓' : ''}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center p-4">
            <div className="text-5xl font-bold font-mono text-emerald-300">{valA}</div>
            <div className="text-sm text-slate-300 mt-2">
              {valA <= 5
                ? `${valA} glowing fireflies`
                : `Full Top Row (5) + ${valA - 5} Bottom = ${valA}`}
            </div>
            <div className="text-xs text-amber-300 mt-1">{10 - valA} more needed to reach 10!</div>
          </div>
        )}
      </div>

      {mode === 'make_ten' && (
        <div className="text-center text-sm font-mono text-slate-200 bg-slate-900/80 py-2.5 rounded-xl border border-slate-800">
          {valA} + {valB} = ({valA} + {needToTen}) + {Math.max(0, valB - needToTen)} ={' '}
          <strong className="text-emerald-300">{total}</strong>
        </div>
      )}
    </div>
  );
};

// 2. Number Line Jumps (Whole, Decimals, Signed Integers)
export const NumberLineJumpSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mode = String(concept.sim2d.presetParams.mode ?? 'positive');
  const min = Number(concept.sim2d.presetParams.min ?? 0);
  const max = Number(concept.sim2d.presetParams.max ?? 24);
  const isDec = mode === 'decimals';

  const [startVal, setStartVal] = useState(Number(concept.sim2d.presetParams.start ?? 2));
  const [stepSize, setStepSize] = useState(Number(concept.sim2d.presetParams.stepSize ?? 4));
  const [jumps, setJumps] = useState(Number(concept.sim2d.presetParams.jumps ?? 3));

  const endVal = Number((startVal + stepSize * jumps).toFixed(2));

  useHiDPICanvas(
    canvasRef,
    (ctx, w, h, time) => {
      const pad = 42;
      const axisY = h * 0.68;
      const toX = (v: number) => pad + ((v - min) / (max - min)) * (w - pad * 2);

      // Background grid
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      const tickStep = isDec ? 0.1 : max - min > 25 ? 5 : 2;
      for (let t = min; t <= max + 0.0001; t += tickStep) {
        const x = toX(t);
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, h - 20);
        ctx.stroke();
      }

      // Main axis
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pad - 12, axisY);
      ctx.lineTo(w - pad + 12, axisY);
      ctx.stroke();

      // Zero marker highlight
      if (min <= 0 && max >= 0) {
        const zx = toX(0);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(zx, axisY - 16);
        ctx.lineTo(zx, axisY + 16);
        ctx.stroke();
      }

      // Ticks & labels
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      for (let t = min; t <= max + 0.0001; t += tickStep) {
        const x = toX(t);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, axisY - 7);
        ctx.lineTo(x, axisY + 7);
        ctx.stroke();
        ctx.fillText(isDec ? t.toFixed(1) : `${Math.round(t)}`, x, axisY + 24);
      }

      // Jump Arcs
      const animProgress = (time * 0.6) % 1;
      let cur = startVal;
      for (let i = 0; i < jumps; i++) {
        const nxt = cur + stepSize;
        const x1 = toX(cur);
        const x2 = toX(nxt);
        const midX = (x1 + x2) / 2;
        const arcH = Math.min(110, Math.max(35, Math.abs(x2 - x1) * 0.55));
        ctx.strokeStyle = stepSize >= 0 ? '#34d399' : '#f472b6';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x1, axisY);
        ctx.quadraticCurveTo(midX, axisY - arcH, x2, axisY);
        ctx.stroke();

        ctx.fillStyle = stepSize >= 0 ? '#6ee7b7' : '#f9a8d4';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.fillText(`${stepSize >= 0 ? '+' : ''}${isDec ? stepSize.toFixed(2) : stepSize}`, midX, axisY - arcH * 0.58);
        cur = nxt;
      }

      // Animated frog/pod marker
      const totalSpan = endVal - startVal;
      const curPos = startVal + totalSpan * animProgress;
      const bx = toX(curPos);
      const localT = (animProgress * jumps) % 1;
      const by = axisY - Math.sin(localT * Math.PI) * 32;

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(toX(startVal), axisY, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px Space Grotesk, sans-serif';
      ctx.fillText(`Landing: ${isDec ? endVal.toFixed(2) : endVal}`, w / 2, 28);
    },
    true
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        <label className="flex flex-col gap-1">
          <span className="text-slate-300">
            Start Position: <strong className="text-cyan-300 font-mono">{startVal}</strong>
          </span>
          <input
            type="range"
            min={min}
            max={max}
            step={isDec ? 0.05 : 1}
            value={startVal}
            onChange={(e) => {
              onInteract();
              setStartVal(Number(e.target.value));
            }}
            className="accent-cyan-400"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-slate-300">
            Jump Size: <strong className="text-emerald-300 font-mono">{stepSize >= 0 ? `+${stepSize}` : stepSize}</strong>
          </span>
          <input
            type="range"
            min={isDec ? -0.3 : -8}
            max={isDec ? 0.3 : 8}
            step={isDec ? 0.05 : 1}
            value={stepSize}
            onChange={(e) => {
              onInteract();
              setStepSize(Number(e.target.value));
            }}
            className="accent-emerald-400"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-slate-300">
            Jumps Count: <strong className="text-amber-300 font-mono">{jumps}</strong>
          </span>
          <input
            type="range"
            min={1}
            max={6}
            step={1}
            value={jumps}
            onChange={(e) => {
              onInteract();
              setJumps(Number(e.target.value));
            }}
            className="accent-amber-400"
          />
        </label>
      </div>
      <canvas ref={canvasRef} className="w-full h-64 rounded-2xl bg-slate-950/85 border border-slate-800" />
    </div>
  );
};

// 3. Area Array / Distributive / Factors Grid
export const AreaArrayGridSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const mode = String(concept.sim2d.presetParams.mode ?? 'array');
  const [rows, setRows] = useState(Number(concept.sim2d.presetParams.rows ?? 4));
  const [cols, setCols] = useState(Number(concept.sim2d.presetParams.cols ?? 6));
  const [splitAt, setSplitAt] = useState(Number(concept.sim2d.presetParams.splitAt ?? 4));
  const [targetN, setTargetN] = useState(Number(concept.sim2d.presetParams.targetN ?? 12));

  if (mode === 'factors') {
    const isFactor = targetN % rows === 0;
    const quotient = Math.floor(targetN / rows);
    const rem = targetN % rows;
    const allFactors: number[] = [];
    for (let i = 1; i <= targetN; i++) if (targetN % i === 0) allFactors.push(i);

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
          <label className="flex items-center gap-2">
            Test Number N: <strong className="text-amber-300 font-mono text-sm">{targetN}</strong>
            <input
              type="range"
              min={4}
              max={24}
              value={targetN}
              onChange={(e) => {
                onInteract();
                setTargetN(Number(e.target.value));
              }}
              className="accent-amber-400"
            />
          </label>
          <label className="flex items-center gap-2">
            Try Rows: <strong className="text-cyan-300 font-mono text-sm">{rows}</strong>
            <input
              type="range"
              min={1}
              max={12}
              value={rows}
              onChange={(e) => {
                onInteract();
                setRows(Number(e.target.value));
              }}
              className="accent-cyan-400"
            />
          </label>
          <span
            className={`px-3 py-1 rounded-lg font-bold ${
              isFactor ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {isFactor
              ? `✓ Clean Rectangle! ${rows} × ${quotient} = ${targetN}`
              : `✗ Remainder ${rem} (${rows} is NOT a factor)`}
          </span>
        </div>

        <div className="bg-slate-950/80 p-5 rounded-2xl border border-slate-800 flex flex-col items-center justify-center min-h-[220px]">
          <div className="flex flex-col gap-1.5">
            {Array.from({ length: rows }).map((_, r) => (
              <div key={r} className="flex gap-1.5">
                {Array.from({ length: quotient + (r < rem ? 1 : 0) }).map((__, c) => {
                  const isExtra = c >= quotient;
                  return (
                    <div
                      key={c}
                      className={`w-7 h-7 rounded-md border flex items-center justify-center text-[10px] font-bold ${
                        isExtra
                          ? 'bg-rose-500/35 border-rose-400 text-rose-200'
                          : isFactor
                          ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                          : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                      }`}
                    >
                      ⚙
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="mt-4 text-xs text-slate-300">
            All factors of {targetN}: <strong className="text-cyan-300">[{allFactors.join(', ')}]</strong> ·{' '}
            <strong className={allFactors.length === 2 ? 'text-amber-300' : 'text-emerald-300'}>
              {allFactors.length === 2 ? 'PRIME NUMBER!' : 'COMPOSITE NUMBER'}
            </strong>
          </div>
        </div>
      </div>
    );
  }

  const safeSplit = Math.min(cols - 1, Math.max(1, splitAt));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        <label className="flex items-center gap-2">
          Rows: <strong className="text-cyan-300 font-mono">{rows}</strong>
          <input
            type="range"
            min={2}
            max={9}
            value={rows}
            onChange={(e) => {
              onInteract();
              setRows(Number(e.target.value));
            }}
            className="accent-cyan-400"
          />
        </label>
        <label className="flex items-center gap-2">
          Cols: <strong className="text-emerald-300 font-mono">{cols}</strong>
          <input
            type="range"
            min={2}
            max={12}
            value={cols}
            onChange={(e) => {
              onInteract();
              setCols(Number(e.target.value));
            }}
            className="accent-emerald-400"
          />
        </label>
        {mode === 'distributive' && (
          <label className="flex items-center gap-2">
            Laser Split: <strong className="text-amber-300 font-mono">{safeSplit} + {cols - safeSplit}</strong>
            <input
              type="range"
              min={1}
              max={Math.max(1, cols - 1)}
              value={safeSplit}
              onChange={(e) => {
                onInteract();
                setSplitAt(Number(e.target.value));
              }}
              className="accent-amber-400"
            />
          </label>
        )}
        <button
          type="button"
          onClick={() => {
            audioEngine.playClick();
            onInteract();
            setRows(cols);
            setCols(rows);
          }}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 font-bold flex items-center gap-1 cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
        </button>
      </div>

      <div className="bg-slate-950/85 p-5 rounded-2xl border border-slate-800 flex flex-col items-center justify-center min-h-[230px]">
        <div className="flex flex-col gap-1.5">
          {Array.from({ length: rows }).map((_, r) => (
            <div key={r} className="flex gap-1.5">
              {Array.from({ length: cols }).map((__, c) => {
                const isRight = mode === 'distributive' && c >= safeSplit;
                return (
                  <div
                    key={c}
                    className={`w-7 h-7 rounded-md border transition-colors ${
                      isRight
                        ? 'bg-amber-400/35 border-amber-300'
                        : 'bg-cyan-500/30 border-cyan-400'
                    } ${mode === 'distributive' && c === safeSplit ? 'ml-2' : ''}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-4 text-sm font-mono text-white">
          {mode === 'distributive' ? (
            <>
              {rows} × {cols} = ({rows} × {safeSplit}) + ({rows} × {cols - safeSplit}) ={' '}
              <span className="text-cyan-300">{rows * safeSplit}</span> +{' '}
              <span className="text-amber-300">{rows * (cols - safeSplit)}</span> ={' '}
              <strong className="text-emerald-300">{rows * cols}</strong>
            </>
          ) : (
            <>
              {rows} rows × {cols} columns = <strong className="text-emerald-300">{rows * cols}</strong>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// 4. Fraction Visual & Stained-Glass Multiplication
export const FractionVisualSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const initialMode = String(concept.sim2d.presetParams.mode ?? 'equivalence');
  const [subMode, setSubMode] = useState<'equivalence' | 'add' | 'multiply'>(
    initialMode === 'multiply' ? 'multiply' : 'equivalence'
  );
  const [numA, setNumA] = useState(Number(concept.sim2d.presetParams.numA ?? 1));
  const [denA, setDenA] = useState(Number(concept.sim2d.presetParams.denA ?? 2));
  const [numB, setNumB] = useState(Number(concept.sim2d.presetParams.numB ?? 2));
  const [denB, setDenB] = useState(Number(concept.sim2d.presetParams.denB ?? 3));
  const [eqMult, setEqMult] = useState(Number(concept.sim2d.presetParams.multK ?? 2));

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const lcmDen = (denA * denB) / gcd(denA, denB);
  const sumNum = numA * (lcmDen / denA) + numB * (lcmDen / denB);
  const shadedPct = ((numA / denA) * 100).toFixed(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
        <div role="group" aria-label="Fraction Lab Mode" className="flex flex-wrap gap-1.5">
          {(['equivalence', 'add', 'multiply'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={subMode === m}
              onClick={() => {
                onInteract();
                setSubMode(m);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                subMode === m ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {m === 'equivalence' ? 'Equivalence Slicer' : m === 'add' ? 'Common-Unit Add' : 'Area Multiply'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          {subMode === 'equivalence' ? (
            <>
              <div className="flex items-center gap-1.5">
                <label htmlFor="fraction-numerator" className="text-slate-200 whitespace-nowrap">
                  Numerator: <strong className="text-cyan-300 font-mono">{numA}</strong>
                </label>
                <input
                  id="fraction-numerator"
                  aria-label="Numerator"
                  type="range"
                  min={1}
                  max={denA}
                  value={Math.min(numA, denA)}
                  onChange={(e) => {
                    onInteract();
                    setNumA(Number(e.target.value));
                  }}
                  className="w-20 accent-cyan-400"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label htmlFor="fraction-denominator" className="text-slate-200 whitespace-nowrap">
                  Denominator: <strong className="text-cyan-300 font-mono">{denA}</strong>
                </label>
                <input
                  id="fraction-denominator"
                  aria-label="Denominator"
                  type="range"
                  min={2}
                  max={8}
                  value={denA}
                  onChange={(e) => {
                    onInteract();
                    const d = Number(e.target.value);
                    setDenA(d);
                    if (numA > d) setNumA(d);
                  }}
                  className="w-20 accent-cyan-400"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label htmlFor="fraction-multiplier" className="text-slate-200 whitespace-nowrap">
                  Multiplier: <strong className="text-amber-300 font-mono">×{eqMult}</strong>
                </label>
                <input
                  id="fraction-multiplier"
                  aria-label="Equivalence Multiplier"
                  type="range"
                  min={1}
                  max={4}
                  value={eqMult}
                  onChange={(e) => {
                    onInteract();
                    setEqMult(Number(e.target.value));
                  }}
                  className="w-20 accent-amber-400"
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-cyan-300 font-mono font-bold">A: {numA}/{denA}</span>
                <input
                  aria-label="First Fraction Numerator"
                  type="range"
                  min={1}
                  max={denA}
                  value={Math.min(numA, denA)}
                  onChange={(e) => {
                    onInteract();
                    setNumA(Number(e.target.value));
                  }}
                  className="w-16 accent-cyan-400"
                />
                <input
                  aria-label="First Fraction Denominator"
                  type="range"
                  min={2}
                  max={6}
                  value={denA}
                  onChange={(e) => {
                    onInteract();
                    const d = Number(e.target.value);
                    setDenA(d);
                    if (numA > d) setNumA(d);
                  }}
                  className="w-16 accent-cyan-400"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-amber-300 font-mono font-bold">B: {numB}/{denB}</span>
                <input
                  aria-label="Second Fraction Numerator"
                  type="range"
                  min={1}
                  max={denB}
                  value={Math.min(numB, denB)}
                  onChange={(e) => {
                    onInteract();
                    setNumB(Number(e.target.value));
                  }}
                  className="w-16 accent-amber-400"
                />
                <input
                  aria-label="Second Fraction Denominator"
                  type="range"
                  min={2}
                  max={6}
                  value={denB}
                  onChange={(e) => {
                    onInteract();
                    const d = Number(e.target.value);
                    setDenB(d);
                    if (numB > d) setNumB(d);
                  }}
                  className="w-16 accent-amber-400"
                />
              </div>
            </>
          )}
        </div>
      </div>

      <div className="bg-slate-950/85 p-5 rounded-2xl border border-slate-800 min-h-[230px] flex flex-col items-center justify-center gap-4">
        {subMode === 'equivalence' && (
          <div data-testid="fraction-equivalence-panel" className="w-full max-w-md space-y-4">
            <div className="text-xs font-mono text-center text-slate-200 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2">
              <strong className="text-cyan-300">{numA}/{denA}</strong> ={' '}
              <strong className="text-amber-300">{numA * eqMult}/{denA * eqMult}</strong>{' '}
              <span className="text-emerald-300">({shadedPct}% of the same 1 whole)</span>
            </div>

            <div>
              <div className="text-xs text-cyan-300 font-bold mb-1">
                Original Fraction: {numA}/{denA}
              </div>
              <div
                data-testid="equiv-whole-base"
                className="relative w-full h-10 rounded-xl overflow-hidden border border-cyan-500/40 bg-slate-900"
              >
                <div
                  data-testid="equiv-shaded-base"
                  style={{ width: `${(numA / denA) * 100}%` }}
                  className="h-full bg-cyan-500/50 transition-all duration-150"
                />
                <div
                  className="absolute inset-0 grid pointer-events-none"
                  style={{ gridTemplateColumns: `repeat(${denA}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: denA }).map((_, i) => (
                    <div key={i} className="border-r last:border-r-0 border-slate-950/80" />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs text-amber-300 font-bold mb-1">
                Equivalent Cut (×{eqMult}): {numA * eqMult}/{denA * eqMult} (EXACT same shaded width!)
              </div>
              <div
                data-testid="equiv-whole-scaled"
                className="relative w-full h-10 rounded-xl overflow-hidden border border-amber-400/40 bg-slate-900"
              >
                <div
                  data-testid="equiv-shaded-scaled"
                  style={{ width: `${((numA * eqMult) / (denA * eqMult)) * 100}%` }}
                  className="h-full bg-amber-400/55 transition-all duration-150"
                />
                <div
                  className="absolute inset-0 grid pointer-events-none"
                  style={{ gridTemplateColumns: `repeat(${denA * eqMult}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: denA * eqMult }).map((_, i) => (
                    <div key={i} className="border-r last:border-r-0 border-slate-950/80" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {subMode === 'add' && (
          <div className="w-full max-w-md space-y-3">
            <div className="text-xs text-slate-300">
              Convert both to common denominator <strong className="text-emerald-300">{lcmDen}</strong>:
            </div>
            <div className="flex h-9 rounded-lg overflow-hidden border border-slate-700">
              {Array.from({ length: lcmDen }).map((_, i) => (
                <div key={i} className={`flex-1 border-r border-slate-900 ${i < numA * (lcmDen / denA) ? 'bg-cyan-500/60' : 'bg-slate-900'}`} />
              ))}
            </div>
            <div className="flex h-9 rounded-lg overflow-hidden border border-slate-700">
              {Array.from({ length: lcmDen }).map((_, i) => (
                <div key={i} className={`flex-1 border-r border-slate-900 ${i < numB * (lcmDen / denB) ? 'bg-amber-400/60' : 'bg-slate-900'}`} />
              ))}
            </div>
            <div className="text-sm font-mono font-bold text-center text-emerald-300">
              {numA}/{denA} + {numB}/{denB} = {numA * (lcmDen / denA)}/{lcmDen} + {numB * (lcmDen / denB)}/{lcmDen} = {sumNum}/{lcmDen}
            </div>
          </div>
        )}

        {subMode === 'multiply' && (
          <div className="flex flex-col items-center gap-3">
            <div
              className="grid gap-1 p-2 rounded-xl bg-slate-900 border border-slate-700"
              style={{ gridTemplateColumns: `repeat(${denA}, 38px)` }}
            >
              {Array.from({ length: denB }).map((_, r) =>
                Array.from({ length: denA }).map((__, c) => {
                  const inA = c < numA;
                  const inB = r < numB;
                  const both = inA && inB;
                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`h-9 rounded-md border ${
                        both
                          ? 'bg-emerald-400/70 border-emerald-200'
                          : inA
                          ? 'bg-cyan-500/25 border-cyan-500/40'
                          : inB
                          ? 'bg-amber-400/25 border-amber-400/40'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    />
                  );
                })
              )}
            </div>
            <div className="text-sm font-mono text-white">
              ({numA}/{denA}) × ({numB}/{denB}) ={' '}
              <strong className="text-emerald-300">
                {numA * numB}/{denA * denB}
              </strong>{' '}
              overlapping green panes!
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// 5. Geometry Builder 2D (Polygons, Circle π Unroller, Pythagoras, SOH-CAH-TOA)
export const GeometryBuilder2DSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mode = String(concept.sim2d.presetParams.mode ?? 'polygon');

  const [sides, setSides] = useState(Number(concept.sim2d.presetParams.sides ?? 4));
  const [angleDeg, setAngleDeg] = useState(Number(concept.sim2d.presetParams.angleDeg ?? 35));
  const [radius, setRadius] = useState(Number(concept.sim2d.presetParams.radius ?? 4));
  const [unroll, setUnroll] = useState(Number(concept.sim2d.presetParams.unroll ?? 1));
  const [legA, setLegA] = useState(Number(concept.sim2d.presetParams.legA ?? 3));
  const [legB, setLegB] = useState(Number(concept.sim2d.presetParams.legB ?? 4));
  const [scale, setScale] = useState(Number(concept.sim2d.presetParams.scale ?? 1.4));

  useHiDPICanvas(
    canvasRef,
    (ctx, w, h) => {
      ctx.fillStyle = '#e2e8f0';
      if (mode === 'polygon') {
        const cx = w / 2;
        const cy = h / 2;
        const r = Math.min(w, h) * 0.32;
        const rot = (angleDeg * Math.PI) / 180;
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
          const a = rot + (i / sides) * Math.PI * 2;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.stroke();

        for (let i = 0; i < sides; i++) {
          const a = rot + (i / sides) * Math.PI * 2;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px Space Grotesk, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${sides} Sides · ${sides} Corners (Vertices)`, cx, 28);
      } else if (mode === 'circle_pi') {
        const rPx = 24 + radius * 6;
        const circPx = 2 * Math.PI * rPx;
        const startX = 60 + unroll * Math.min(w - 140, circPx * 0.65);
        const cy = h * 0.45;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(startX, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        // Diameter bar
        ctx.strokeStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(startX - rPx, cy);
        ctx.lineTo(startX + rPx, cy);
        ctx.stroke();
        // Unrolled ribbon
        const lineY = cy + rPx + 24;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(60, lineY);
        ctx.lineTo(60 + unroll * Math.min(w - 100, circPx * 0.65), lineY);
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13px JetBrains Mono, monospace';
        ctx.fillText(
          `d = ${2 * radius} m | C = πd ≈ ${(2 * Math.PI * radius).toFixed(2)} m | C/d = ${(Math.PI).toFixed(4)}`,
          24,
          28
        );
      } else if (mode === 'pythagoras') {
        const unit = 18;
        const aPx = legA * unit;
        const bPx = legB * unit;
        const ox = w * 0.42;
        const oy = h * 0.64;

        // Triangle
        ctx.fillStyle = 'rgba(139, 92, 246, 0.35)';
        ctx.strokeStyle = '#c4b5fd';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + bPx, oy);
        ctx.lineTo(ox, oy - aPx);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Square on vertical leg a
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.strokeStyle = '#38bdf8';
        ctx.fillRect(ox - aPx, oy - aPx, aPx, aPx);
        ctx.strokeRect(ox - aPx, oy - aPx, aPx, aPx);

        // Square on horizontal leg b
        ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
        ctx.strokeStyle = '#34d399';
        ctx.fillRect(ox, oy, bPx, bPx);
        ctx.strokeRect(ox, oy, bPx, bPx);

        const cVal = Math.hypot(legA, legB);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13px JetBrains Mono, monospace';
        ctx.fillText(
          `a² (${legA * legA}) + b² (${legB * legB}) = c² (${(legA * legA + legB * legB)}) → c = ${cVal.toFixed(2)}`,
          24,
          26
        );
      } else {
        // trig_similarity
        const rad = (angleDeg * Math.PI) / 180;
        const hyp = 75 * scale;
        const adj = hyp * Math.cos(rad);
        const opp = hyp * Math.sin(rad);
        const ox = w * 0.26;
        const oy = h * 0.78;

        ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + adj, oy);
        ctx.lineTo(ox + adj, oy - opp);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px JetBrains Mono, monospace';
        ctx.fillText(
          `θ=${angleDeg}° · Scale=${scale.toFixed(1)}× | sin(θ)=${Math.sin(rad).toFixed(3)} · cos(θ)=${Math.cos(rad).toFixed(3)} · tan(θ)=${Math.tan(rad).toFixed(3)}`,
          20,
          26
        );
      }
    },
    false
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        {mode === 'polygon' && (
          <>
            <label className="flex items-center gap-2">
              Sides: <strong className="text-emerald-300 font-mono">{sides}</strong>
              <input type="range" min={3} max={12} value={sides} onChange={(e) => { onInteract(); setSides(Number(e.target.value)); }} className="accent-emerald-400" />
            </label>
            <label className="flex items-center gap-2">
              Rotate: <strong className="text-amber-300 font-mono">{angleDeg}°</strong>
              <input type="range" min={0} max={360} value={angleDeg} onChange={(e) => { onInteract(); setAngleDeg(Number(e.target.value)); }} className="accent-amber-400" />
            </label>
          </>
        )}
        {mode === 'circle_pi' && (
          <>
            <label className="flex items-center gap-2">
              Radius r: <strong className="text-cyan-300 font-mono">{radius} m</strong>
              <input type="range" min={2} max={8} value={radius} onChange={(e) => { onInteract(); setRadius(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
            <label className="flex items-center gap-2">
              Unroll Ribbon: <strong className="text-emerald-300 font-mono">{Math.round(unroll * 100)}%</strong>
              <input type="range" min={0} max={1} step={0.05} value={unroll} onChange={(e) => { onInteract(); setUnroll(Number(e.target.value)); }} className="accent-emerald-400" />
            </label>
          </>
        )}
        {mode === 'pythagoras' && (
          <>
            <label className="flex items-center gap-2">
              Leg a: <strong className="text-cyan-300 font-mono">{legA}</strong>
              <input type="range" min={2} max={6} value={legA} onChange={(e) => { onInteract(); setLegA(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
            <label className="flex items-center gap-2">
              Leg b: <strong className="text-emerald-300 font-mono">{legB}</strong>
              <input type="range" min={2} max={7} value={legB} onChange={(e) => { onInteract(); setLegB(Number(e.target.value)); }} className="accent-emerald-400" />
            </label>
          </>
        )}
        {mode === 'trig_similarity' && (
          <>
            <label className="flex items-center gap-2">
              Angle θ: <strong className="text-pink-300 font-mono">{angleDeg}°</strong>
              <input type="range" min={10} max={75} value={angleDeg} onChange={(e) => { onInteract(); setAngleDeg(Number(e.target.value)); }} className="accent-pink-400" />
            </label>
            <label className="flex items-center gap-2">
              Similarity Scale k: <strong className="text-cyan-300 font-mono">{scale.toFixed(1)}×</strong>
              <input type="range" min={0.6} max={2.4} step={0.1} value={scale} onChange={(e) => { onInteract(); setScale(Number(e.target.value)); }} className="accent-cyan-400" />
            </label>
          </>
        )}
      </div>
      <canvas ref={canvasRef} className="w-full h-64 rounded-2xl bg-slate-950/85 border border-slate-800" />
    </div>
  );
};

// 6. Ratio Mixer OR Algebraic Balance Scale
export const RatioAndBalanceSim: React.FC<Sim2DProps> = ({ concept, onInteract }) => {
  const subMode = String(concept.sim2d.presetParams.subMode ?? 'ratio');
  const [a, setA] = useState(Number(concept.sim2d.presetParams.a ?? 3));
  const [b, setB] = useState(Number(concept.sim2d.presetParams.b ?? 2));
  const [scale, setScale] = useState(Number(concept.sim2d.presetParams.scale ?? 2));

  // Balance scale state: coeffA * x + constB = targetC
  const [coeffA, setCoeffA] = useState(Number(concept.sim2d.presetParams.coeffA ?? 2));
  const [constB, setConstB] = useState(Number(concept.sim2d.presetParams.constB ?? 4));
  const [targetC, setTargetC] = useState(Number(concept.sim2d.presetParams.targetC ?? 14));
  const [guessX, setGuessX] = useState(3);

  if (subMode === 'balance') {
    const trueX = (targetC - constB) / Math.max(1, coeffA);
    const leftMass = coeffA * guessX + constB;
    const diff = targetC - leftMass;
    const tiltDeg = Math.max(-18, Math.min(18, diff * 1.8));
    const balanced = Math.abs(diff) < 0.01;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
          <div className="font-mono font-bold text-sm text-white">
            Equation:{' '}
            <span className="text-cyan-300">
              {coeffA}x {constB >= 0 ? `+ ${constB}` : `− ${Math.abs(constB)}`} = {targetC}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {constB !== 0 && (
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  onInteract();
                  setTargetC((t) => t - constB);
                  setConstB(0);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400/20 text-amber-200 border border-amber-400/40 font-bold cursor-pointer"
              >
                {constB > 0 ? `−${constB} Both Sides` : `+${Math.abs(constB)} Both Sides`}
              </button>
            )}
            {coeffA > 1 && (
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  onInteract();
                  setTargetC((t) => t / coeffA);
                  setConstB((c) => c / coeffA);
                  setCoeffA(1);
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 font-bold cursor-pointer"
              >
                ÷{coeffA} Both Sides
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCoeffA(2);
                setConstB(4);
                setTargetC(14);
                setGuessX(3);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="bg-slate-950/85 p-5 rounded-2xl border border-slate-800 flex flex-col items-center justify-center min-h-[230px]">
          <div className="w-full max-w-md mb-4">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Test Crate Mass x:</span>
              <span className={`font-mono font-bold ${balanced ? 'text-emerald-300' : 'text-amber-300'}`}>
                x = {guessX} kg ({balanced ? 'BALANCED!' : `Left=${leftMass} vs Right=${targetC}`})
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={guessX}
              onChange={(e) => {
                onInteract();
                setGuessX(Number(e.target.value));
              }}
              className="w-full accent-emerald-400"
            />
          </div>

          <div
            className="w-80 h-3 rounded-full transition-transform duration-300 flex justify-between items-end px-4 relative"
            style={{
              transform: `rotate(${tiltDeg}deg)`,
              backgroundColor: balanced ? '#10b981' : '#8b5cf6',
            }}
          >
            <div className="-translate-y-4 bg-slate-900 border border-cyan-400 rounded-xl px-3 py-2 text-xs font-mono text-cyan-200">
              {coeffA}x {constB !== 0 ? `+ ${constB}` : ''} = {leftMass}
            </div>
            <div className="-translate-y-4 bg-slate-900 border border-amber-400 rounded-xl px-3 py-2 text-xs font-mono text-amber-200">
              {targetC} kg
            </div>
          </div>
          <div className="w-0 h-0 border-l-[16px] border-r-[16px] border-b-[28px] border-l-transparent border-r-transparent border-b-slate-500 mt-1" />
          <div className="text-xs text-slate-400 mt-3">
            True solution: x = <strong className="text-emerald-300">{trueX}</strong>
          </div>
        </div>
      </div>
    );
  }

  const total = (a + b) * scale;
  const pctA = Math.round((a / (a + b)) * 100);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
        <label className="flex items-center gap-2">
          Cyan Fuel A: <strong className="text-cyan-300 font-mono">{a}</strong>
          <input type="range" min={1} max={6} value={a} onChange={(e) => { onInteract(); setA(Number(e.target.value)); }} className="accent-cyan-400" />
        </label>
        <label className="flex items-center gap-2">
          Violet Stabilizer B: <strong className="text-violet-300 font-mono">{b}</strong>
          <input type="range" min={1} max={6} value={b} onChange={(e) => { onInteract(); setB(Number(e.target.value)); }} className="accent-violet-400" />
        </label>
        <label className="flex items-center gap-2">
          Batch Scale: <strong className="text-amber-300 font-mono">{scale}×</strong>
          <input type="range" min={1} max={5} value={scale} onChange={(e) => { onInteract(); setScale(Number(e.target.value)); }} className="accent-amber-400" />
        </label>
      </div>

      <div className="bg-slate-950/85 p-5 rounded-2xl border border-slate-800 flex flex-col items-center gap-4">
        <div className="w-full max-w-lg h-12 rounded-xl overflow-hidden border border-slate-700 flex">
          <div style={{ width: `${pctA}%` }} className="bg-cyan-500/60 flex items-center justify-center text-xs font-bold text-white">
            {a * scale} L ({pctA}%)
          </div>
          <div style={{ width: `${100 - pctA}%` }} className="bg-violet-500/60 flex items-center justify-center text-xs font-bold text-white">
            {b * scale} L ({100 - pctA}%)
          </div>
        </div>
        <div className="text-sm font-mono text-slate-200">
          Ratio <strong className="text-cyan-300">{a}:{b}</strong> = Scaled{' '}
          <strong className="text-amber-300">{a * scale}:{b * scale}</strong> ({total} L total) · Unit Rate ={' '}
          <strong className="text-emerald-300">{(a / b).toFixed(2)} A per 1 B</strong>
        </div>
      </div>
    </div>
  );
};
