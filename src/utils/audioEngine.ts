import { CognitiveStageId } from '../types/curriculum';

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private lastTickTime = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopAmbient();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    slideToFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors in restricted environments
    }
  }

  public playHover() {
    const now = performance.now();
    if (now - this.lastTickTime < 75) return;
    this.lastTickTime = now;
    this.playTone(680, 0.045, 'sine', 0.025, 0, 820);
  }

  public playClick() {
    this.playTone(520, 0.07, 'triangle', 0.055, 0, 640);
  }

  public playLensSwitch() {
    this.playTone(440, 0.1, 'sine', 0.04, 0);
    this.playTone(660, 0.14, 'triangle', 0.04, 0.04);
  }

  public playSliderTick() {
    const now = performance.now();
    if (now - this.lastTickTime < 50) return;
    this.lastTickTime = now;
    this.playTone(900, 0.025, 'sine', 0.018);
  }

  public playCorrect(streak = 1) {
    const base = 440 * Math.pow(1.06, Math.min(streak, 8));
    this.playTone(base, 0.14, 'triangle', 0.07, 0);
    this.playTone(base * 1.25, 0.16, 'triangle', 0.07, 0.07);
    this.playTone(base * 1.5, 0.24, 'sine', 0.08, 0.14);
  }

  public playWrong() {
    this.playTone(210, 0.18, 'sawtooth', 0.045, 0, 155);
    this.playTone(165, 0.22, 'triangle', 0.04, 0.08, 130);
  }

  public playDiscovery() {
    this.playTone(523.25, 0.14, 'sine', 0.05, 0);
    this.playTone(659.25, 0.14, 'sine', 0.05, 0.07);
    this.playTone(783.99, 0.2, 'triangle', 0.06, 0.14);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, 'triangle', 0.075, idx * 0.09);
    });
  }

  public startAmbient(stage: CognitiveStageId) {
    this.stopAmbient();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const baseFreqs: Record<CognitiveStageId, number> = {
      sprout_k2: 196,
      builder_35: 220,
      navigator_68: 164.81,
      architect_912: 146.83,
    };
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreqs[stage], ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.015, ctx.currentTime + 1.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.ambientOsc = osc;
      this.ambientGain = gain;
    } catch {
      // Ignore
    }
  }

  public stopAmbient() {
    try {
      if (this.ambientOsc && this.ambientGain && this.ctx) {
        this.ambientGain.gain.linearRampToValueAtTime(
          0.0001,
          this.ctx.currentTime + 0.2
        );
        this.ambientOsc.stop(this.ctx.currentTime + 0.25);
      }
    } catch {
      // Ignore
    }
    this.ambientOsc = null;
    this.ambientGain = null;
  }
}

export const audioEngine = new ProceduralAudioEngine();
