export interface RealWorldCalcResult {
  primaryResult: string;
  breakdown: string;
}

export function computeRealWorldScenario(
  computeId: string,
  val1: number,
  val2: number = 0
): RealWorldCalcResult {
  switch (computeId) {
    case 'k_counting':
      return {
        primaryResult: `${Math.floor(val1 / 5)} full groups of 5 + ${val1 % 5} single fireflies`,
        breakdown: `${val1} fireflies fill ${Math.floor(val1 / 10)} whole ten-frame(s) and ${val1 % 10} extra glow spots.`,
      };
    case 'k_shapes': {
      const blocks = Math.round(val1);
      const corners = blocks * 4;
      return {
        primaryResult: `${blocks} cubes (${blocks * 6} flat square faces)`,
        breakdown: `Your castle tower stands ${blocks} stories tall with ${corners} top/bottom corner points!`,
      };
    }
    case 'g1_make_ten': {
      const need = Math.max(0, 10 - val1);
      const leftover = Math.max(0, val2 - need);
      const total = val1 + val2;
      return {
        primaryResult: `${total} berries total`,
        breakdown: `${val1} + ${val2} → take ${need} from ${val2} to make 10, leaving ${leftover} → 10 + ${leftover} = ${total}.`,
      };
    }
    case 'g1_place_value': {
      const tens = Math.floor(val1 / 10);
      const ones = val1 % 10;
      return {
        primaryResult: `${tens} Crystal Cart(s) of 10 + ${ones} loose gem(s)`,
        breakdown: `${val1} = (${tens} × 10) + (${ones} × 1). Bundling by 10 makes counting huge treasures effortless!`,
      };
    }
    case 'g2_measure': {
      const cmTotal = Math.round(val1 * val2);
      return {
        primaryResult: `${cmTotal} cm bridged`,
        breakdown: `${val1} equal frog leaps of ${val2} cm each land on tick mark ${cmTotal} cm.`,
      };
    }
    case 'g2_arrays': {
      const total = val1 * val2;
      return {
        primaryResult: `${total} bento compartments`,
        breakdown: `${val1} rows × ${val2} columns = ${total} equal spaces (same total as ${val2} × ${val1}!).`,
      };
    }
    case 'g3_mult_div': {
      const area = val1 * val2;
      return {
        primaryResult: `${area} cargo pods (${val1} × ${val2})`,
        breakdown: `If you split ${area} pods equally across ${val1} skyship bays, each bay holds exactly ${val2} pods (${area} ÷ ${val1} = ${val2}).`,
      };
    }
    case 'g3_fractions': {
      const pct = Math.round((val1 / Math.max(1, val2)) * 100);
      return {
        primaryResult: `${val1}/${val2} of a flask (${pct}%)`,
        breakdown: `1 whole flask cut into ${val2} equal parts gives unit size 1/${val2}; taking ${val1} parts fills ${val1}/${val2} = ${(val1 / Math.max(1, val2)).toFixed(2)}.`,
      };
    }
    case 'g4_factors': {
      const n = Math.max(2, Math.round(val1));
      const factors: number[] = [];
      for (let i = 1; i <= n; i++) {
        if (n % i === 0) factors.push(i);
      }
      const isPrime = factors.length === 2;
      return {
        primaryResult: isPrime
          ? `${n} is PRIME (only 1 × ${n})`
          : `${n} has ${factors.length} factors`,
        breakdown: `Valid gear teeth/rectangles for ${n}: [${factors.join(', ')}].`,
      };
    }
    case 'g4_decimals': {
      const deg = Math.round((val1 / 100) * 360);
      return {
        primaryResult: `${(val1 / 100).toFixed(2)} turn = ${deg}°`,
        breakdown: `${val1} hundredths of a full 360° compass sweep rotates the skyship rudder by ${deg} degrees.`,
      };
    }
    case 'g5_fraction_ops': {
      const w = val1 / 8;
      const h = val2 / 6;
      const area = (val1 * val2) / 48;
      return {
        primaryResult: `${val1 * val2}/48 = ${(area * 100).toFixed(1)}% glass area`,
        breakdown: `(${val1}/8) × (${val2}/6) = ${val1 * val2}/48 of the window pane (${w.toFixed(2)} × ${h.toFixed(2)}).`,
      };
    }
    case 'g5_volume': {
      const vol = val1 * val2 * 4;
      return {
        primaryResult: `${vol} m³ container volume`,
        breakdown: `Base footprint (${val1} × ${val2} = ${val1 * val2} m²) stacked 4 layers high holds ${vol} cubic units.`,
      };
    }
    case 'g6_ratios': {
      const total = val1 + val2;
      const perLiter = (val1 / Math.max(1, val2)).toFixed(2);
      return {
        primaryResult: `${val1}:${val2} ratio (${perLiter} fuel per stabilizer)`,
        breakdown: `Total mixture = ${total} L. Scaling by 5× keeps the exact color/burn ratio: ${val1 * 5} L : ${val2 * 5} L.`,
      };
    }
    case 'g6_integers': {
      const diff = Math.abs(val1 - val2);
      return {
        primaryResult: `${diff} m altitude span (|${val1} − (${val2})|)`,
        breakdown: `Moving from ${val2} m to ${val1} m crosses sea level (0 m) with net change ${val1 - val2 >= 0 ? '+' : ''}${val1 - val2} m.`,
      };
    }
    case 'g7_equations': {
      const xVal = ((val2 - 4) / Math.max(1, val1)).toFixed(2);
      return {
        primaryResult: `x = ${xVal} kg per mystery crate`,
        breakdown: `Solving ${val1}x + 4 = ${val2}: subtract 4 from both pans (${val1}x = ${val2 - 4}), then divide by ${val1}.`,
      };
    }
    case 'g7_circles': {
      const circ = (2 * Math.PI * val1).toFixed(2);
      const area = (Math.PI * val1 * val1).toFixed(2);
      return {
        primaryResult: `C = ${circ} m | Area = ${area} m²`,
        breakdown: `Radius r = ${val1} m → 1 wheel spin rolls 2πr = ${circ} m; landing disc covers πr² = ${area} m².`,
      };
    }
    case 'g8_linear': {
      const dist = val1 * val2 + 12;
      return {
        primaryResult: `${dist.toFixed(1)} km position at t = ${val2} hr`,
        breakdown: `y = ${val1}t + 12: starting at Mile 12, cruising at ${val1} km/h (slope m) adds ${val1 * val2} km.`,
      };
    }
    case 'g8_pythagoras': {
      const c = Math.hypot(val1, val2);
      return {
        primaryResult: `Cable length c = ${c.toFixed(2)} m`,
        breakdown: `√(${val1}² + ${val2}²) = √(${val1 * val1 + val2 * val2}) = ${c.toFixed(2)} m direct diagonal zip-line.`,
      };
    }
    case 'g8_systems': {
      // Drone A: y = 2t + val1, Drone B: y = -1t + val2 => 3t = val2 - val1
      const tMeet = (val2 - val1) / 3;
      const altMeet = 2 * tMeet + val1;
      return {
        primaryResult: `Rendezvous at t = ${tMeet.toFixed(2)} s, Alt = ${altMeet.toFixed(1)} m`,
        breakdown: `Drone A (2t + ${val1}) intercepts Drone B (-t + ${val2}) when 3t = ${val2 - val1}.`,
      };
    }
    case 'g9_quadratics': {
      // h(t) = -5t^2 + v0*t + 2
      const tPeak = val1 / 10;
      const hPeak = -5 * tPeak * tPeak + val1 * tPeak + 2;
      const tLand = (val1 + Math.sqrt(val1 * val1 + 40)) / 10;
      return {
        primaryResult: `Max Height ${hPeak.toFixed(1)} m at t = ${tPeak.toFixed(2)} s`,
        breakdown: `h(t) = -5t² + ${val1}t + 2 hits peak at vertex t = -b/(2a) and lands at t ≈ ${tLand.toFixed(2)} s.`,
      };
    }
    case 'g9_exponentials': {
      const pop = 100 * Math.pow(1 + val1 / 100, val2);
      const doubling = val1 > 0 ? (Math.log(2) / Math.log(1 + val1 / 100)).toFixed(1) : '∞';
      return {
        primaryResult: `${Math.round(pop).toLocaleString()} cells (doubles every ${doubling} hrs)`,
        breakdown: `100 × (1 + ${(val1 / 100).toFixed(2)})^${val2} grows multiplicatively rather than linearly.`,
      };
    }
    case 'g10_trig': {
      const rad = (val1 * Math.PI) / 180;
      const height = val2 * Math.tan(rad);
      return {
        primaryResult: `Tower Height = ${height.toFixed(2)} m`,
        breakdown: `Opposite = Adjacent × tan(${val1}°) = ${val2} × ${Math.tan(rad).toFixed(3)} = ${height.toFixed(2)} m.`,
      };
    }
    case 'g10_conics': {
      const e = val1;
      const type =
        e === 0
          ? 'Perfect Circle (e = 0)'
          : e < 1
          ? 'Bound Ellipse (0 < e < 1)'
          : e === 1
          ? 'Escape Parabola (e = 1)'
          : 'Flyby Hyperbola (e > 1)';
      return {
        primaryResult: type,
        breakdown: `Eccentricity e = ${e.toFixed(2)} measures how strongly the conic orbit stretches away from a circle.`,
      };
    }
    case 'g11_waves': {
      const freq = val2;
      const period = (1 / Math.max(0.1, freq)).toFixed(2);
      return {
        primaryResult: `Peak ±${val1} V | Period T = ${period} s`,
        breakdown: `y(t) = ${val1}·sin(2π·${freq}·t) completes ${freq} full unit-circle rotations every second.`,
      };
    }
    case 'g11_matrices': {
      // Scale x by val1, shear by val2 => det = val1 * 1
      const det = val1 * 1.5;
      return {
        primaryResult: `Area Multiplier |det(A)| = ${Math.abs(det).toFixed(2)}×`,
        breakdown: `Basis î=[${val1}, 0], ĵ=[${val2}, 1.5] transforms a 1 m² hologram tile into ${Math.abs(det).toFixed(2)} m².`,
      };
    }
    case 'g11_series': {
      const r = val1;
      const infSum = 1 / (1 - r);
      const s5 = (1 - Math.pow(r, 5)) / (1 - r);
      return {
        primaryResult: `Infinite Sum S∞ = ${infSum.toFixed(3)} (S₅ = ${s5.toFixed(3)})`,
        breakdown: `Even with infinitely many fractal steps (1 + ${r} + ${r}² + ...), because |r| < 1, total height converges to 1/(1−r).`,
      };
    }
    case 'g12_bayes': {
      // Prior prevalence val1%, sensitivity 95%, false positive rate 5%
      const prev = val1 / 100;
      const tp = prev * 0.95;
      const fp = (1 - prev) * 0.05;
      const post = (tp / (tp + fp)) * 100;
      return {
        primaryResult: `True Risk P(Disease | +) = ${post.toFixed(1)}%`,
        breakdown: `Out of 1,000 people: ${(prev * 950).toFixed(1)} true positives vs ${((1 - prev) * 50).toFixed(1)} false alarms!`,
      };
    }
    case 'g12_derivatives': {
      // Position s(t) = 2t^2 + 3t => velocity v(t) = 4t + 3
      const pos = 2 * val1 * val1 + 3 * val1;
      const vel = 4 * val1 + 3;
      return {
        primaryResult: `Instant Velocity v(${val1}) = ${vel.toFixed(1)} m/s`,
        breakdown: `At t = ${val1} s, position is ${pos.toFixed(1)} m and slope ds/dt = 4t + 3 = ${vel.toFixed(1)} m/s.`,
      };
    }
    case 'g12_integrals': {
      // Flow rate r(t) = 10 + 2t => Integral from 0 to T is 10T + T^2
      const volume = 10 * val1 + val1 * val1;
      const rateNow = 10 + 2 * val1;
      return {
        primaryResult: `Accumulated Volume = ${volume.toFixed(1)} ML`,
        breakdown: `Integrating flow rate r(t)=10+2t from 0 to ${val1} hr yields 10(${val1}) + ${val1}² = ${volume.toFixed(1)} ML (current rate: ${rateNow} ML/hr).`,
      };
    }
    default:
      return {
        primaryResult: `${val1}`,
        breakdown: 'Adjust parameters to test live mathematical behavior.',
      };
  }
}
