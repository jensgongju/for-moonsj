import { SoundSettings, vocalSynth } from './vocalSynthEngine';

export interface VoicePlaybackFallback {
  cho: string | null;
  jung: string | null;
  jong: string | null;
  isStandaloneConsonant: boolean;
}

class KoreanVoiceEngine {
  private bufferCache = new Map<string, AudioBuffer>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private koVoice: SpeechSynthesisVoice | null = null;
  private voicesChecked = false;
  private generation = 0;
  private pendingConsonantTimer: number | null = null;
  private speakTimer: number | null = null;
  private prewarmed = false;
  private apiUnavailable = false;
  private onErrorCallback: ((message: string | null) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.refreshVoices();
      });
    }
  }

  public setErrorHandler(handler: ((message: string | null) => void) | null): void {
    this.onErrorCallback = handler;
  }

  private refreshVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return;

    this.voicesChecked = true;
    const koVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ko'));
    if (koVoices.length > 0) {
      this.koVoice =
        koVoices.find((v) => /yuna|sora|google|heami|natural/i.test(v.name)) ?? koVoices[0];
    }
  }

  public cancelPending(): void {
    this.generation += 1;
    if (this.pendingConsonantTimer !== null) {
      window.clearTimeout(this.pendingConsonantTimer);
      this.pendingConsonantTimer = null;
    }
    if (this.speakTimer !== null) {
      window.clearTimeout(this.speakTimer);
      this.speakTimer = null;
    }
    vocalSynth.stopActiveVoice();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
    }
  }

  private async fetchAndDecodeTts(
    text: string,
    settings: SoundSettings
  ): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(text);
    if (cached) return cached;

    const existing = this.inFlight.get(text);
    if (existing) return existing;

    const task = (async () => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });

        if (!res.ok) {
          let errMsg = `음성 서버 응답 오류 (${res.status})`;
          try {
            const errJson = (await res.json()) as { error?: string; code?: string };
            if (errJson.code === 'API_KEY_MISSING') {
              errMsg = 'Gemini API 키가 설정되지 않아 기본 합성 발음으로 동작합니다.';
              this.apiUnavailable = true;
            } else if (res.status === 429) {
              errMsg = '음성 요청이 많아 잠시 기본 발음으로 전환되었습니다.';
            } else if (errJson.error) {
              errMsg = errJson.error;
            }
          } catch {
            // ignore JSON parse failure
          }
          this.onErrorCallback?.(errMsg);
          return null;
        }

        const data = (await res.json()) as { audioBase64?: string };
        if (!data.audioBase64) return null;

        this.onErrorCallback?.(null);
        const trimmed = await vocalSynth.decodeAndTrimWav(data.audioBase64, settings);
        if (trimmed) {
          if (this.bufferCache.size >= 400) {
            const firstKey = this.bufferCache.keys().next().value;
            if (firstKey !== undefined) {
              this.bufferCache.delete(firstKey);
            }
          }
          this.bufferCache.set(text, trimmed);
        }
        return trimmed;
      } catch {
        this.onErrorCallback?.('네트워크 연결 확인 중 · 기본 발음으로 동작합니다.');
        return null;
      } finally {
        this.inFlight.delete(text);
      }
    })();

    this.inFlight.set(text, task);
    return task;
  }

  /**
   * Politely pre-warms core Korean syllables sequentially after first user gesture
   * so common pairs like '가' and '마' play instantaneously with 0ms latency.
   */
  public async prewarmCoreSyllables(settings: SoundSettings): Promise<void> {
    if (this.prewarmed || this.apiUnavailable) return;
    this.prewarmed = true;

    try {
      const statusRes = await fetch('/api/tts/status');
      if (!statusRes.ok) return;
      const status = (await statusRes.json()) as { ready?: boolean };
      if (!status.ready) {
        this.apiUnavailable = true;
        return;
      }
    } catch {
      return;
    }

    const core = ['가', '마', '나', '다', '라', '바', '사', '아', '자', '하'];
    for (const syllable of core) {
      if (this.apiUnavailable) break;
      if (!this.bufferCache.has(syllable)) {
        await this.fetchAndDecodeTts(syllable, settings);
      }
    }
  }

  private speakViaBrowserFallback(
    text: string,
    volume: number,
    pitchSemitones: number,
    fallback?: VoicePlaybackFallback
  ): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (!this.voicesChecked) {
        this.refreshVoices();
      }
      if (!this.voicesChecked || this.koVoice) {
        const synth = window.speechSynthesis;
        if (this.speakTimer !== null) {
          window.clearTimeout(this.speakTimer);
        }
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
        this.speakTimer = window.setTimeout(() => {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'ko-KR';
          if (this.koVoice) utterance.voice = this.koVoice;
          utterance.rate = 1.1;
          utterance.pitch = Math.max(0.5, Math.min(2, Math.pow(2, pitchSemitones / 12)));
          utterance.volume = Math.max(0.05, Math.min(1, volume));
          synth.speak(utterance);
        }, 12);
        return;
      }
    }

    if (fallback && !fallback.isStandaloneConsonant) {
      vocalSynth.playSyllableVocalSynthesis(
        fallback.cho,
        fallback.jung,
        fallback.jong,
        {
          enabled: true,
          hangulMode: 'speech',
          scaleMode: 'major',
          pitchLockToNumber: true,
          mechanicalLevel: 0.4,
          vocalLevel: volume,
          noteLevel: 0.85,
          reverbMix: 0.2,
          noteTimbre: 'vocal',
          octaveShift: 0,
        },
        pitchSemitones
      );
    }
  }

  /**
   * Speaks a single Korean syllable or jamo crisply with the active number-key pitch offset.
   */
  public speakSyllable(
    text: string,
    settings: SoundSettings,
    pitchSemitones: number,
    options?: {
      isStandaloneConsonant?: boolean;
      delayMs?: number;
      fallback?: VoicePlaybackFallback;
    }
  ): void {
    if (!settings.enabled || !text || settings.vocalLevel <= 0.01) return;

    if (this.pendingConsonantTimer !== null) {
      window.clearTimeout(this.pendingConsonantTimer);
      this.pendingConsonantTimer = null;
    }

    const activeGen = ++this.generation;
    const effectivePitch = settings.pitchLockToNumber ? pitchSemitones : 0;

    const executePlay = () => {
      if (activeGen !== this.generation) return;

      const cached = this.bufferCache.get(text);
      if (cached) {
        vocalSynth.playVoiceAudioBuffer(cached, settings, effectivePitch);
        return;
      }

      if (this.apiUnavailable) {
        this.speakViaBrowserFallback(
          text,
          settings.vocalLevel,
          effectivePitch,
          options?.fallback
        );
        return;
      }

      void this.fetchAndDecodeTts(text, settings).then((buffer) => {
        if (activeGen !== this.generation) return;
        if (buffer) {
          vocalSynth.playVoiceAudioBuffer(buffer, settings, effectivePitch);
        } else {
          this.speakViaBrowserFallback(
            text,
            settings.vocalLevel,
            effectivePitch,
            options?.fallback
          );
        }
      });
    };

    if (options?.isStandaloneConsonant && options.delayMs) {
      this.pendingConsonantTimer = window.setTimeout(() => {
        this.pendingConsonantTimer = null;
        executePlay();
      }, options.delayMs);
    } else {
      executePlay();
    }
  }

  /**
   * Reads the entire memo text cleanly through Gemini TTS (or fallback) at the current pitch.
   */
  public async speakFullText(
    fullText: string,
    settings: SoundSettings,
    pitchSemitones: number
  ): Promise<void> {
    const clean = fullText.trim().slice(0, 180);
    if (!clean || !settings.enabled) return;

    const activeGen = ++this.generation;
    const effectivePitch = settings.pitchLockToNumber ? pitchSemitones : 0;

    if (!this.apiUnavailable) {
      const buffer = await this.fetchAndDecodeTts(clean, settings);
      if (activeGen !== this.generation) return;
      if (buffer) {
        vocalSynth.playVoiceAudioBuffer(buffer, settings, effectivePitch);
        return;
      }
    }

    this.speakViaBrowserFallback(clean, settings.vocalLevel, effectivePitch);
  }
}

export const koreanVoice = new KoreanVoiceEngine();
