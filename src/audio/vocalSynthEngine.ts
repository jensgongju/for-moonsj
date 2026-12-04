import { KeyDefinition, ScaleMode } from '../data/keyboardLayout';

export type NoteTimbre = 'vocal' | 'marimba' | 'synth';
export type HangulSoundMode = 'speech' | 'percussion';

export interface SoundSettings {
  enabled: boolean;
  hangulMode: HangulSoundMode;
  scaleMode: ScaleMode;
  pitchLockToNumber: boolean;
  mechanicalLevel: number; // 0 to 1
  vocalLevel: number; // 0 to 1
  noteLevel: number; // 0 to 1
  reverbMix: number; // 0 to 1
  noteTimbre: NoteTimbre;
  octaveShift: -1 | 0 | 1;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  enabled: true,
  hangulMode: 'speech',
  scaleMode: 'major',
  pitchLockToNumber: true,
  mechanicalLevel: 0.52,
  vocalLevel: 0.96,
  noteLevel: 0.85,
  reverbMix: 0.22,
  noteTimbre: 'vocal',
  octaveShift: 0,
};

interface FormantTriple {
  f1: number;
  f2: number;
  f3: number;
  glideFromF1?: number;
  glideFromF2?: number;
}

const VOWEL_FORMANTS: Record<string, FormantTriple> = {
  'ㅏ': { f1: 760, f2: 1180, f3: 2550 },
  'ㅑ': { f1: 730, f2: 1200, f3: 2600, glideFromF1: 320, glideFromF2: 2220 },
  'ㅓ': { f1: 580, f2: 960, f3: 2450 },
  'ㅕ': { f1: 560, f2: 990, f3: 2500, glideFromF1: 320, glideFromF2: 2180 },
  'ㅗ': { f1: 460, f2: 820, f3: 2400 },
  'ㅛ': { f1: 450, f2: 840, f3: 2450, glideFromF1: 310, glideFromF2: 2150 },
  'ㅜ': { f1: 330, f2: 860, f3: 2300 },
  'ㅠ': { f1: 320, f2: 890, f3: 2350, glideFromF1: 300, glideFromF2: 2200 },
  'ㅡ': { f1: 390, f2: 1480, f3: 2450 },
  'ㅣ': { f1: 300, f2: 2280, f3: 2950 },
  'ㅐ': { f1: 600, f2: 1850, f3: 2650 },
  'ㅒ': { f1: 580, f2: 1890, f3: 2700, glideFromF1: 320, glideFromF2: 2340 },
  'ㅔ': { f1: 490, f2: 1960, f3: 2680 },
  'ㅖ': { f1: 480, f2: 1990, f3: 2720, glideFromF1: 320, glideFromF2: 2360 },
  'ㅘ': { f1: 750, f2: 1160, f3: 2520, glideFromF1: 460, glideFromF2: 820 },
  'ㅙ': { f1: 590, f2: 1830, f3: 2640, glideFromF1: 460, glideFromF2: 820 },
  'ㅚ': { f1: 480, f2: 1920, f3: 2620, glideFromF1: 460, glideFromF2: 820 },
  'ㅝ': { f1: 580, f2: 970, f3: 2440, glideFromF1: 330, glideFromF2: 860 },
  'ㅞ': { f1: 490, f2: 1940, f3: 2660, glideFromF1: 330, glideFromF2: 860 },
  'ㅟ': { f1: 310, f2: 2220, f3: 2880, glideFromF1: 330, glideFromF2: 860 },
  'ㅢ': { f1: 310, f2: 2220, f3: 2880, glideFromF1: 390, glideFromF2: 1480 },
};

class VocalSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private waveBuffer = new Float32Array(256);
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceGain: GainNode | null = null;

  private ensureContext(settings: SoundSettings): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 16;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.96;

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 1.0;

      this.wetBus = this.ctx.createGain();
      this.wetBus.gain.value = settings.reverbMix * 0.42;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;

      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.createRoomImpulse(this.ctx, 0.72, 2.8);

      this.dryBus.connect(compressor);
      this.wetBus.connect(convolver);
      convolver.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.whiteNoiseBuffer = this.createWhiteNoiseBuffer(this.ctx, 1.5);
      this.pinkNoiseBuffer = this.createPinkNoiseBuffer(this.ctx, 1.5);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.wetBus) {
      this.wetBus.gain.setTargetAtTime(settings.reverbMix * 0.42, this.ctx.currentTime, 0.03);
    }
    return this.ctx;
  }

  public unlock(settings: SoundSettings): void {
    this.ensureContext(settings);
  }

  public async decodeAndTrimWav(
    base64Audio: string,
    settings: SoundSettings
  ): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext(settings);
    if (!ctx) return null;

    const binary = atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
    const sampleRate = decoded.sampleRate;
    const channelData = decoded.getChannelData(0);

    // Find first audible sample (keep 5ms pre-roll so initial consonant 'ㅁ'/'ㄱ' is never clipped)
    const threshold = 0.012;
    let startIdx = 0;
    for (let i = 0; i < channelData.length; i++) {
      if (Math.abs(channelData[i]) > threshold) {
        startIdx = Math.max(0, i - Math.floor(sampleRate * 0.005));
        break;
      }
    }

    // Find last audible sample (keep 18ms tail)
    let endIdx = channelData.length - 1;
    for (let i = channelData.length - 1; i > startIdx; i--) {
      if (Math.abs(channelData[i]) > threshold * 0.7) {
        endIdx = Math.min(channelData.length - 1, i + Math.floor(sampleRate * 0.018));
        break;
      }
    }

    const trimmedLength = Math.max(1, endIdx - startIdx + 1);
    const trimmed = ctx.createBuffer(decoded.numberOfChannels, trimmedLength, sampleRate);
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      const src = decoded.getChannelData(ch);
      const dst = trimmed.getChannelData(ch);
      dst.set(src.subarray(startIdx, startIdx + trimmedLength));
    }
    return trimmed;
  }

  public stopActiveVoice(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.activeVoiceGain && this.activeVoiceSource) {
      try {
        this.activeVoiceGain.gain.cancelScheduledValues(now);
        this.activeVoiceGain.gain.setValueAtTime(
          Math.max(0.0001, this.activeVoiceGain.gain.value),
          now
        );
        this.activeVoiceGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
        this.activeVoiceSource.stop(now + 0.018);
      } catch {
        // Ignore if source already stopped
      }
    }
    this.activeVoiceSource = null;
    this.activeVoiceGain = null;
  }

  public playVoiceAudioBuffer(
    buffer: AudioBuffer,
    settings: SoundSettings,
    pitchSemitones = 0
  ): void {
    if (!settings.enabled || settings.vocalLevel <= 0.01) return;
    const ctx = this.ensureContext(settings);
    if (!ctx) return;

    this.stopActiveVoice();

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const clampedSemitones = Math.max(-7, Math.min(12, pitchSemitones));
    source.playbackRate.setValueAtTime(Math.pow(2, clampedSemitones / 12), now);

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(settings.vocalLevel * 1.25, now + 0.004);

    source.connect(voiceGain);
    this.routeNode(voiceGain, 0.12);

    this.activeVoiceSource = source;
    this.activeVoiceGain = voiceGain;

    source.onended = () => {
      if (this.activeVoiceSource === source) {
        this.activeVoiceSource = null;
        this.activeVoiceGain = null;
      }
    };

    source.start(now);
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.85;
    }
    return buffer;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const sample = (b0 + b1 + b2 + white * 0.1848) * 0.35;
      data[i] = Math.max(-1, Math.min(1, sample));
    }
    return buffer;
  }

  private createRoomImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        channel[i] = (Math.random() * 2 - 1) * env * 0.6;
      }
    }
    return impulse;
  }

  private routeNode(node: AudioNode, sendWet = 0.26): void {
    if (!this.dryBus || !this.wetBus) return;
    node.connect(this.dryBus);
    if (sendWet > 0) {
      const send = node.context.createGain();
      send.gain.value = sendWet;
      node.connect(send);
      send.connect(this.wetBus);
    }
  }

  /**
   * Tactile mechanical switch click + PBT keycap "thock"
   */
  private playMechanicalLayer(
    ctx: AudioContext,
    now: number,
    level: number,
    weight: 'light' | 'medium' | 'heavy' = 'medium'
  ): void {
    if (level <= 0.01 || !this.whiteNoiseBuffer) return;

    const jitter = 0.96 + Math.random() * 0.08;
    const clickGain = ctx.createGain();
    const clickSource = ctx.createBufferSource();
    clickSource.buffer = this.whiteNoiseBuffer;

    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime((weight === 'heavy' ? 1650 : 2800) * jitter, now);
    clickFilter.Q.value = 1.6;

    const clickVol = level * (weight === 'heavy' ? 0.24 : 0.18);
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(clickVol, now + 0.0015);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);

    clickSource.connect(clickFilter);
    clickFilter.connect(clickGain);
    this.routeNode(clickGain, 0.08);
    clickSource.start(now, Math.random() * 0.4, 0.025);

    const osc = ctx.createOscillator();
    const thockGain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = weight === 'heavy' ? 160 : weight === 'light' ? 265 : 215;
    osc.frequency.setValueAtTime(baseFreq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, now + 0.032);

    thockGain.gain.setValueAtTime(0.0001, now);
    thockGain.gain.linearRampToValueAtTime(level * 0.2, now + 0.002);
    thockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(thockGain);
    this.routeNode(thockGain, 0.05);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  /**
   * Number Keys (1-0): Clear Musical Notes with human-vocal or studio instrument character
   */
  public playNumberNote(
    keyDef: KeyDefinition,
    settings: SoundSettings,
    frequencyOverride?: number
  ): void {
    if (!settings.enabled) return;
    const ctx = this.ensureContext(settings);
    if (!ctx) return;

    const now = ctx.currentTime;
    const baseFreq =
      frequencyOverride ?? (keyDef.frequency ?? 440) * Math.pow(2, settings.octaveShift);

    this.playMechanicalLayer(ctx, now, settings.mechanicalLevel * 0.45, 'light');

    const level = settings.noteLevel;
    if (level <= 0.01) return;

    if (settings.noteTimbre === 'vocal') {
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseFreq * 0.985, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.025);

      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(baseFreq, now);

      lfo.frequency.value = 5.4;
      lfoGain.gain.setValueAtTime(0, now);
      lfoGain.gain.linearRampToValueAtTime(baseFreq * 0.009, now + 0.14);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfoGain.connect(subOsc.frequency);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(560 + (baseFreq - 260) * 0.35, now);
      f1.Q.value = 3.2;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(1120 + (baseFreq - 260) * 0.45, now);
      f2.Q.value = 4.0;

      const formantMix = ctx.createGain();
      formantMix.gain.value = 1.15;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.45;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(level * 0.46, now + 0.018);
      env.gain.exponentialRampToValueAtTime(level * 0.25, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(formantMix);
      f2.connect(formantMix);
      formantMix.connect(env);
      subOsc.connect(subGain);
      subGain.connect(env);

      if (this.pinkNoiseBuffer) {
        const breath = ctx.createBufferSource();
        breath.buffer = this.pinkNoiseBuffer;
        const breathFilter = ctx.createBiquadFilter();
        breathFilter.type = 'bandpass';
        breathFilter.frequency.value = 1350;
        breathFilter.Q.value = 1.8;
        const breathGain = ctx.createGain();
        breathGain.gain.setValueAtTime(0.0001, now);
        breathGain.gain.linearRampToValueAtTime(level * 0.12, now + 0.01);
        breathGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        breath.connect(breathFilter);
        breathFilter.connect(breathGain);
        this.routeNode(breathGain, 0.32);
        breath.start(now, Math.random() * 0.4, 0.09);
      }

      this.routeNode(env, 0.4);
      osc.start(now);
      subOsc.start(now);
      lfo.start(now);
      osc.stop(now + 0.6);
      subOsc.stop(now + 0.6);
      lfo.stop(now + 0.6);
      return;
    }

    if (settings.noteTimbre === 'marimba') {
      const fundamental = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const fundGain = ctx.createGain();
      const overGain = ctx.createGain();

      fundamental.type = 'sine';
      fundamental.frequency.setValueAtTime(baseFreq, now);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(baseFreq * 4, now);

      fundGain.gain.setValueAtTime(0.0001, now);
      fundGain.gain.linearRampToValueAtTime(level * 0.48, now + 0.004);
      fundGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.linearRampToValueAtTime(level * 0.16, now + 0.002);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      fundamental.connect(fundGain);
      overtone.connect(overGain);
      this.routeNode(fundGain, 0.36);
      this.routeNode(overGain, 0.2);

      fundamental.start(now);
      overtone.start(now);
      fundamental.stop(now + 0.5);
      overtone.stop(now + 0.09);
      return;
    }

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 2, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.26;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(baseFreq * 6, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 2.2, now + 0.35);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(level * 0.4, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    this.routeNode(env, 0.44);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.55);
    osc2.stop(now + 0.55);
  }

  /**
   * Mechanical switch click only (used alongside Korean TTS voice so typing feels tactile without masking speech)
   */
  public playMechanicalOnly(keyDef: KeyDefinition, settings: SoundSettings): void {
    if (!settings.enabled) return;
    const ctx = this.ensureContext(settings);
    if (!ctx) return;

    const now = ctx.currentTime;
    const weight =
      keyDef.category === 'bilabial' ? 'heavy' : keyDef.category === 'vowel' ? 'light' : 'medium';
    // Keep mechanical click crisp & light in speech mode so initial consonant ('ㅁ'/'ㄱ') is never masked
    this.playMechanicalLayer(ctx, now, settings.mechanicalLevel * 0.62, weight);
  }

  /**
   * Synthesized Korean CV/CVC vocal fallback when OS/browser lacks TTS or offline
   */
  public playSyllableVocalSynthesis(
    cho: string | null,
    jung: string | null,
    jong: string | null,
    settings: SoundSettings,
    pitchSemitones = 0
  ): void {
    if (!settings.enabled) return;
    const ctx = this.ensureContext(settings);
    if (!ctx) return;

    const now = ctx.currentTime;
    const level = settings.vocalLevel;
    if (level <= 0.01) return;

    let vowelOffset = 0;
    if (cho && cho !== 'ㅇ') {
      const isTense = ['ㅃ', 'ㅉ', 'ㄸ', 'ㄲ', 'ㅆ'].includes(cho);
      this.playConsonantMouthPercussion(ctx, now, cho, isTense, level * 0.72);
      vowelOffset = 0.032;
    }

    if (jung) {
      this.playVowelFormant(ctx, now + vowelOffset, jung, level, pitchSemitones);
    }

    if (jong) {
      this.playConsonantMouthPercussion(ctx, now + vowelOffset + 0.14, jong, false, level * 0.45);
    }
  }

  /**
   * Hangul Jamo Keys: Mechanical click + expressive mouth percussion & rich vowel formants
   */
  public playHangulKey(
    keyDef: KeyDefinition,
    resolvedJamo: string,
    settings: SoundSettings,
    pitchSemitones = 0
  ): void {
    if (!settings.enabled) return;
    const ctx = this.ensureContext(settings);
    if (!ctx) return;

    const now = ctx.currentTime;
    const isTense = ['ㅃ', 'ㅉ', 'ㄸ', 'ㄲ', 'ㅆ'].includes(resolvedJamo);
    const weight =
      keyDef.category === 'bilabial' ? 'heavy' : keyDef.category === 'vowel' ? 'light' : 'medium';

    // 1. Tactile Mechanical Key Layer
    this.playMechanicalLayer(ctx, now, settings.mechanicalLevel, weight);

    // 2. Mouth Percussion / Formant Layer
    const vLevel = settings.vocalLevel;
    if (vLevel <= 0.01) return;

    if (keyDef.category === 'vowel') {
      this.playVowelFormant(ctx, now, resolvedJamo, vLevel, pitchSemitones);
      return;
    }

    this.playConsonantMouthPercussion(ctx, now, resolvedJamo, isTense, vLevel);
  }

  private playVowelFormant(
    ctx: AudioContext,
    now: number,
    jamo: string,
    level: number,
    pitchSemitones = 0
  ): void {
    const formant = VOWEL_FORMANTS[jamo] ?? VOWEL_FORMANTS['ㅏ'];
    const glottal = ctx.createOscillator();
    const glottal2 = ctx.createOscillator();
    const bodySine = ctx.createOscillator();

    glottal.type = 'sawtooth';
    glottal2.type = 'triangle';
    bodySine.type = 'sine';

    // Audible singing/speaking fundamental pitch shifted by active semitones
    const ratio = Math.pow(2, Math.max(-7, Math.min(12, pitchSemitones)) / 12);
    const pitch = (212 + Math.random() * 14) * ratio;
    glottal.frequency.setValueAtTime(pitch * 1.03, now);
    glottal.frequency.exponentialRampToValueAtTime(pitch * 0.94, now + 0.19);

    glottal2.frequency.setValueAtTime(pitch * 2.0, now);
    glottal2.frequency.exponentialRampToValueAtTime(pitch * 1.88, now + 0.19);

    bodySine.frequency.setValueAtTime(pitch, now);
    bodySine.frequency.exponentialRampToValueAtTime(pitch * 0.94, now + 0.19);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    if (formant.glideFromF1) {
      f1.frequency.setValueAtTime(formant.glideFromF1, now);
      f1.frequency.exponentialRampToValueAtTime(formant.f1, now + 0.065);
    } else {
      f1.frequency.setValueAtTime(formant.f1, now);
    }
    f1.Q.value = 3.2;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    if (formant.glideFromF2) {
      f2.frequency.setValueAtTime(formant.glideFromF2, now);
      f2.frequency.exponentialRampToValueAtTime(formant.f2, now + 0.065);
    } else {
      f2.frequency.setValueAtTime(formant.f2, now);
    }
    f2.Q.value = 3.8;

    const f3 = ctx.createBiquadFilter();
    f3.type = 'bandpass';
    f3.frequency.setValueAtTime(formant.f3, now);
    f3.Q.value = 4.2;

    const f1Gain = ctx.createGain();
    f1Gain.gain.value = 1.65;
    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 1.35;
    const f3Gain = ctx.createGain();
    f3Gain.gain.value = 0.55;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.24;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(level * 0.56, now + 0.014);
    env.gain.exponentialRampToValueAtTime(level * 0.34, now + 0.095);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    glottal.connect(f1);
    glottal.connect(f2);
    glottal.connect(f3);
    glottal2.connect(f2);

    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f3.connect(f3Gain);
    bodySine.connect(bodyGain);

    f1Gain.connect(env);
    f2Gain.connect(env);
    f3Gain.connect(env);
    bodyGain.connect(env);

    // Subtle vocal air shimmer on vowel onset
    if (this.pinkNoiseBuffer) {
      const air = ctx.createBufferSource();
      air.buffer = this.pinkNoiseBuffer;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.value = formant.f2;
      airFilter.Q.value = 2.0;
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, now);
      airGain.gain.linearRampToValueAtTime(level * 0.14, now + 0.008);
      airGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      air.connect(airFilter);
      airFilter.connect(airGain);
      this.routeNode(airGain, 0.25);
      air.start(now, Math.random() * 0.3, 0.08);
    }

    this.routeNode(env, 0.32);
    glottal.start(now);
    glottal2.start(now);
    bodySine.start(now);
    glottal.stop(now + 0.24);
    glottal2.stop(now + 0.24);
    bodySine.stop(now + 0.24);
  }

  private playConsonantMouthPercussion(
    ctx: AudioContext,
    now: number,
    jamo: string,
    isTense: boolean,
    level: number
  ): void {
    const intensity = isTense ? 1.18 : 1.0;

    // 1. Bilabials (ㅂ/ㅃ/ㅍ/ㅁ): Punchy lip kick, aspirated lip burst, nasal hum
    if (jamo === 'ㅂ' || jamo === 'ㅃ') {
      const osc = ctx.createOscillator();
      const pop = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(isTense ? 280 : 230, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.09);

      pop.type = 'triangle';
      pop.frequency.setValueAtTime(isTense ? 640 : 520, now);
      pop.frequency.exponentialRampToValueAtTime(160, now + 0.035);

      const popGain = ctx.createGain();
      popGain.gain.value = 0.45;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.62 * intensity, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);

      osc.connect(gain);
      pop.connect(popGain);
      popGain.connect(gain);
      this.routeNode(gain, 0.16);
      osc.start(now);
      pop.start(now);
      osc.stop(now + 0.125);
      pop.stop(now + 0.05);
      return;
    }

    if (jamo === 'ㅍ') {
      const osc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.065);
      kickGain.gain.setValueAtTime(0.0001, now);
      kickGain.gain.linearRampToValueAtTime(level * 0.44, now + 0.003);
      kickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(kickGain);
      this.routeNode(kickGain, 0.15);
      osc.start(now);
      osc.stop(now + 0.08);

      if (this.whiteNoiseBuffer) {
        const puff = ctx.createBufferSource();
        puff.buffer = this.whiteNoiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1800, now);
        filter.frequency.exponentialRampToValueAtTime(820, now + 0.1);
        filter.Q.value = 1.2;
        const pGain = ctx.createGain();
        pGain.gain.setValueAtTime(0.0001, now);
        pGain.gain.linearRampToValueAtTime(level * 0.52, now + 0.006);
        pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);
        puff.connect(filter);
        filter.connect(pGain);
        this.routeNode(pGain, 0.28);
        puff.start(now, Math.random() * 0.3, 0.135);
      }
      return;
    }

    if (jamo === 'ㅁ') {
      // Audible closed-lip nasal hum ("음~")
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(192, now);
      osc.frequency.exponentialRampToValueAtTime(168, now + 0.16);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(384, now);
      osc2.frequency.exponentialRampToValueAtTime(336, now + 0.16);

      const h2Gain = ctx.createGain();
      h2Gain.gain.value = 0.35;

      filter.type = 'lowpass';
      filter.frequency.value = 580;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.58, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      osc.connect(filter);
      osc2.connect(h2Gain);
      h2Gain.connect(filter);
      filter.connect(gain);
      this.routeNode(gain, 0.26);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.19);
      osc2.stop(now + 0.19);
      return;
    }

    // 2. Alveolars (ㄷ/ㄸ/ㅌ/ㄴ/ㄹ): Tongue rimshot, tight snare, nasal tap, rolled trill
    if (jamo === 'ㄷ' || jamo === 'ㄸ') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(isTense ? 980 : 820, now);
      osc1.frequency.exponentialRampToValueAtTime(310, now + 0.045);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(isTense ? 440 : 360, now);
      osc2.frequency.exponentialRampToValueAtTime(165, now + 0.05);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.52 * intensity, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      osc1.connect(gain);
      osc2.connect(gain);
      this.routeNode(gain, 0.22);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.08);
      osc2.stop(now + 0.08);
      return;
    }

    if (jamo === 'ㅌ') {
      const osc = ctx.createOscillator();
      const bGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(135, now + 0.055);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(level * 0.44, now + 0.002);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(bGain);
      this.routeNode(bGain, 0.18);
      osc.start(now);
      osc.stop(now + 0.075);

      if (this.whiteNoiseBuffer) {
        const snap = ctx.createBufferSource();
        snap.buffer = this.whiteNoiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2650;
        filter.Q.value = 1.3;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.0001, now);
        sGain.gain.linearRampToValueAtTime(level * 0.54, now + 0.002);
        sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        snap.connect(filter);
        filter.connect(sGain);
        this.routeNode(sGain, 0.28);
        snap.start(now, Math.random() * 0.3, 0.11);
      }
      return;
    }

    if (jamo === 'ㄴ') {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.095);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(520, now);
      osc2.frequency.exponentialRampToValueAtTime(380, now + 0.095);

      const h2 = ctx.createGain();
      h2.gain.value = 0.32;

      filter.type = 'bandpass';
      filter.frequency.value = 540;
      filter.Q.value = 1.6;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.52, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(filter);
      osc2.connect(h2);
      h2.connect(filter);
      filter.connect(gain);
      this.routeNode(gain, 0.24);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.12);
      osc2.stop(now + 0.12);
      return;
    }

    if (jamo === 'ㄹ') {
      [0, 0.028, 0.056].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(560 + idx * 65, t);
        osc.frequency.exponentialRampToValueAtTime(240, t + 0.024);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(level * (0.44 - idx * 0.08), t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
        osc.connect(gain);
        this.routeNode(gain, 0.24);
        osc.start(t);
        osc.stop(t + 0.03);
      });
      return;
    }

    // 3. Sibilants / Affricates (ㅅ/ㅆ/ㅈ/ㅉ/ㅊ): Full-scale crisp white-noise hi-hat, slap, chaff
    if (jamo === 'ㅅ' || jamo === 'ㅆ') {
      if (!this.whiteNoiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = isTense ? 5800 : 4600;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = isTense ? 7200 : 5800;
      bp.Q.value = 1.4;
      const gain = ctx.createGain();
      const dur = isTense ? 0.095 : 0.075;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.46 * intensity, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(hp);
      hp.connect(bp);
      bp.connect(gain);
      this.routeNode(gain, 0.24);
      src.start(now, Math.random() * 0.3, dur + 0.01);
      return;
    }

    if (jamo === 'ㅈ' || jamo === 'ㅉ') {
      const osc = ctx.createOscillator();
      const tGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isTense ? 480 : 390, now);
      osc.frequency.exponentialRampToValueAtTime(185, now + 0.038);
      tGain.gain.setValueAtTime(0.0001, now);
      tGain.gain.linearRampToValueAtTime(level * 0.42, now + 0.002);
      tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      osc.connect(tGain);
      this.routeNode(tGain, 0.16);
      osc.start(now);
      osc.stop(now + 0.055);

      if (this.whiteNoiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.whiteNoiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 3900;
        bp.Q.value = 1.6;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(level * 0.42 * intensity, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
        src.connect(bp);
        bp.connect(gain);
        this.routeNode(gain, 0.24);
        src.start(now, Math.random() * 0.3, 0.075);
      }
      return;
    }

    if (jamo === 'ㅊ') {
      if (!this.whiteNoiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(4800, now);
      bp.frequency.exponentialRampToValueAtTime(3000, now + 0.12);
      bp.Q.value = 1.25;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.52, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      src.connect(bp);
      bp.connect(gain);
      this.routeNode(gain, 0.3);
      src.start(now, Math.random() * 0.3, 0.15);
      return;
    }

    // 4. Velars & Glottals (ㄱ/ㄲ/ㅋ/ㅇ/ㅎ): Glottal pop, hollow throat bloom, warm vocal breath
    if (jamo === 'ㄱ' || jamo === 'ㄲ' || jamo === 'ㅋ') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const startF = jamo === 'ㅋ' ? 720 : isTense ? 650 : 560;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.06);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.54 * intensity, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(gain);
      this.routeNode(gain, 0.22);
      osc.start(now);
      osc.stop(now + 0.09);

      if (jamo === 'ㅋ' && this.whiteNoiseBuffer) {
        const air = ctx.createBufferSource();
        air.buffer = this.whiteNoiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2100;
        bp.Q.value = 1.4;
        const aGain = ctx.createGain();
        aGain.gain.setValueAtTime(0.0001, now);
        aGain.gain.linearRampToValueAtTime(level * 0.4, now + 0.004);
        aGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
        air.connect(bp);
        bp.connect(aGain);
        this.routeNode(aGain, 0.25);
        air.start(now, Math.random() * 0.3, 0.095);
      }
      return;
    }

    if (jamo === 'ㅇ') {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.13);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(380, now);
      osc2.frequency.exponentialRampToValueAtTime(290, now + 0.13);

      const h2 = ctx.createGain();
      h2.gain.value = 0.28;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.52, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);

      osc.connect(gain);
      osc2.connect(h2);
      h2.connect(gain);
      this.routeNode(gain, 0.28);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.16);
      osc2.stop(now + 0.16);
      return;
    }

    // 'ㅎ' Warm vocal breath exhale ("하~")
    if (this.pinkNoiseBuffer) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.pinkNoiseBuffer;
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = 820;
      f1.Q.value = 2.0;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = 1580;
      f2.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * 0.56, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.165);

      breath.connect(f1);
      breath.connect(f2);
      f1.connect(gain);
      f2.connect(gain);
      this.routeNode(gain, 0.36);
      breath.start(now, Math.random() * 0.3, 0.18);
    }
  }

  public playSpecialKey(code: 'Space' | 'Enter' | 'Backspace', settings: SoundSettings): void {
    if (!settings.enabled) return;
    const ctx = this.ensureContext(settings);
    if (!ctx) return;

    const now = ctx.currentTime;

    if (code === 'Space') {
      this.playMechanicalLayer(ctx, now, settings.mechanicalLevel * 1.15, 'heavy');
      if (settings.vocalLevel > 0.01) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(68, now + 0.095);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(settings.vocalLevel * 0.4, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);
        osc.connect(gain);
        this.routeNode(gain, 0.18);
        osc.start(now);
        osc.stop(now + 0.125);
      }
      return;
    }

    if (code === 'Enter') {
      this.playMechanicalLayer(ctx, now, settings.mechanicalLevel, 'heavy');
      const level = Math.max(settings.noteLevel, settings.vocalLevel) * 0.75;
      if (level > 0.01) {
        [392.0, 523.25].forEach((freq, idx) => {
          const t = now + idx * 0.045;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(level * 0.24, t + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
          osc.connect(gain);
          this.routeNode(gain, 0.35);
          osc.start(t);
          osc.stop(t + 0.3);
        });
      }
      return;
    }

    this.playMechanicalLayer(ctx, now, settings.mechanicalLevel * 0.85, 'light');
    if (this.whiteNoiseBuffer && settings.vocalLevel > 0.01) {
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.055);
      bp.Q.value = 2.0;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(settings.vocalLevel * 0.28, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      src.connect(bp);
      bp.connect(gain);
      this.routeNode(gain, 0.15);
      src.start(now, Math.random() * 0.3, 0.075);
    }
  }

  public getTelemetry(): { rms: number; waveform: number[] } {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      return { rms: 0, waveform: new Array(28).fill(0) };
    }
    this.analyser.getFloatTimeDomainData(this.waveBuffer);
    let sumSq = 0;
    for (let i = 0; i < this.waveBuffer.length; i++) {
      sumSq += this.waveBuffer[i] * this.waveBuffer[i];
    }
    const rms = Math.min(1, Math.sqrt(sumSq / this.waveBuffer.length) * 3.6);

    const samples = 28;
    const step = Math.floor(this.waveBuffer.length / samples);
    const waveform: number[] = [];
    for (let i = 0; i < samples; i++) {
      waveform.push(Math.max(-1, Math.min(1, this.waveBuffer[i * step] * 3.0)));
    }
    return { rms, waveform };
  }
}

export const vocalSynth = new VocalSynthEngine();
