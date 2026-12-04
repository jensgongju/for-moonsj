import { Volume2, VolumeX } from 'lucide-react';
import { KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { koreanVoice } from './audio/koreanVoiceEngine';
import {
  DEFAULT_SOUND_SETTINGS,
  SoundSettings,
  vocalSynth,
} from './audio/vocalSynthEngine';
import { MemoEditor } from './components/MemoEditor';
import { SoundControlDeck } from './components/SoundControlDeck';
import { SoundReferenceSection } from './components/SoundReferenceSection';
import { TactileKeyboard } from './components/TactileKeyboard';
import { ActiveSoundEvent, VocalMouthVisualizer } from './components/VocalMouthVisualizer';
import {
  ALL_KEY_MAP,
  appendVirtualInput,
  backspaceVirtualInput,
  CHAR_TO_KEY_MAP,
  CONSONANT_SPEECH_MAP,
  detectTypedKeyFromTextDiff,
  extractChangedHangulForSpeech,
  getResolvedJamo,
  getScaledNoteInfo,
  KeyDefinition,
  NUMBER_KEYS,
} from './data/keyboardLayout';

const STORAGE_MEMO_KEY = 'vocalkey_memo_text_v1';
const STORAGE_SETTINGS_KEY = 'vocalkey_sound_settings_v1';
const DEFAULT_PITCH_CODE = 'Digit3';

function resolveKeyFromEvent(e: { key: string; code: string; shiftKey: boolean }): {
  keyDef: KeyDefinition;
  shift: boolean;
} | null {
  if (e.key && CHAR_TO_KEY_MAP[e.key]) {
    return CHAR_TO_KEY_MAP[e.key];
  }
  if (e.code && ALL_KEY_MAP[e.code]) {
    return { keyDef: ALL_KEY_MAP[e.code], shift: e.shiftKey };
  }
  return null;
}

export default function App() {
  const [memoText, setMemoText] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_MEMO_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const [settings, setSettings] = useState<SoundSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (saved) {
        return { ...DEFAULT_SOUND_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore invalid localStorage payload
    }
    return DEFAULT_SOUND_SETTINGS;
  });

  const [activeCodes, setActiveCodes] = useState<Set<string>>(() => new Set());
  const [activePitchCode, setActivePitchCode] = useState<string>(DEFAULT_PITCH_CODE);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [shiftActive, setShiftActive] = useState(false);
  const [virtualInputEnabled, setVirtualInputEnabled] = useState(true);
  const [strokeCount, setStrokeCount] = useState(0);
  const [lastEvent, setLastEvent] = useState<ActiveSoundEvent | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const memoTextRef = useRef<string>(memoText);
  const eventIdRef = useRef(0);
  const activeTimersRef = useRef<Record<string, number>>({});
  const lastKeyDownSoundAtRef = useRef(0);

  const activeNoteInfo = getScaledNoteInfo(
    activePitchCode,
    settings.scaleMode,
    settings.octaveShift
  );
  const activePitchDigit = activePitchCode.replace('Digit', '');

  useEffect(() => {
    memoTextRef.current = memoText;
    try {
      localStorage.setItem(STORAGE_MEMO_KEY, memoText);
    } catch {
      // Ignore storage quota errors
    }
  }, [memoText]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    koreanVoice.setErrorHandler(setTtsNotice);
    return () => {
      koreanVoice.setErrorHandler(null);
    };
  }, []);

  const handleUnlockAudio = useCallback(() => {
    vocalSynth.unlock(settings);
    void koreanVoice.prewarmCoreSyllables(settings);
  }, [settings]);

  // Pre-unlock Web Audio and warm core Korean syllables on first user pointer/touch gesture
  useEffect(() => {
    const unlockOnGesture = () => {
      handleUnlockAudio();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockOnGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('touchstart', unlockOnGesture);
    };
  }, [handleUnlockAudio]);

  const flashKeyVisual = useCallback((code: string, durationMs = 140) => {
    setActiveCodes((prev) => {
      const next = new Set(prev);
      next.add(code);
      return next;
    });

    if (activeTimersRef.current[code]) {
      window.clearTimeout(activeTimersRef.current[code]);
    }

    activeTimersRef.current[code] = window.setTimeout(() => {
      setActiveCodes((prev) => {
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
    }, durationMs);
  }, []);

  const triggerKeySound = useCallback(
    (
      keyDef: KeyDefinition,
      withShift: boolean,
      options?: { deferHangulToComposedText?: boolean; skipPitchLock?: boolean }
    ) => {
      const resolvedLabel = getResolvedJamo(keyDef, withShift);
      let eventLabel = resolvedLabel;
      let customRole: string | undefined;

      if (keyDef.category === 'note') {
        const noteInfo = getScaledNoteInfo(
          keyDef.code,
          settings.scaleMode,
          settings.octaveShift
        );
        vocalSynth.playNumberNote(keyDef, settings, noteInfo.frequency);
        if (settings.pitchLockToNumber && !options?.skipPitchLock) {
          setActivePitchCode(keyDef.code);
        }
        eventLabel = `${resolvedLabel} (${noteInfo.solfege})`;
        const semiText = `${noteInfo.voiceSemitones >= 0 ? '+' : ''}${noteInfo.voiceSemitones} st`;
        customRole = settings.pitchLockToNumber
          ? `발음 음높이 ${semiText}`
          : `${noteInfo.noteName} 음계`;
      } else if (
        keyDef.code === 'Space' ||
        keyDef.code === 'Enter' ||
        keyDef.code === 'Backspace'
      ) {
        if (keyDef.code === 'Space' || keyDef.code === 'Backspace') {
          koreanVoice.cancelPending();
        }
        vocalSynth.playSpecialKey(keyDef.code, settings);
      } else if (settings.hangulMode === 'speech') {
        vocalSynth.playMechanicalOnly(keyDef, settings);
        if (!options?.deferHangulToComposedText && settings.enabled) {
          const speakable = CONSONANT_SPEECH_MAP[resolvedLabel] ?? resolvedLabel;
          koreanVoice.speakSyllable(
            speakable,
            settings,
            activeNoteInfo.voiceSemitones,
            {
              fallback: {
                cho: keyDef.category === 'vowel' ? null : resolvedLabel,
                jung: keyDef.category === 'vowel' ? resolvedLabel : null,
                jong: null,
                isStandaloneConsonant: keyDef.category !== 'vowel',
              },
            }
          );
          customRole = keyDef.category === 'vowel' ? '모음 발음' : '자음 발음';
        }
      } else {
        const semi = settings.pitchLockToNumber ? activeNoteInfo.voiceSemitones : 0;
        vocalSynth.playHangulKey(keyDef, resolvedLabel, settings, semi);
      }

      flashKeyVisual(keyDef.code);
      setStrokeCount((c) => c + 1);
      eventIdRef.current += 1;
      setLastEvent({
        id: eventIdRef.current,
        keyDef,
        label: eventLabel,
        customRole,
        timestamp: performance.now(),
      });
    },
    [activeNoteInfo.voiceSemitones, flashKeyVisual, settings]
  );

  const speakHangulTransition = useCallback(
    (prevText: string, nextText: string, cursorIndex?: number | null) => {
      if (!settings.enabled || settings.hangulMode !== 'speech') return;

      const target = extractChangedHangulForSpeech(
        prevText,
        nextText,
        cursorIndex ?? undefined
      );
      if (!target) return;

      const effectiveSemi = settings.pitchLockToNumber ? activeNoteInfo.voiceSemitones : 0;
      koreanVoice.speakSyllable(target.speakText, settings, activeNoteInfo.voiceSemitones, {
        isStandaloneConsonant: target.isStandaloneConsonant,
        delayMs: target.isStandaloneConsonant ? 115 : 0,
        fallback: {
          cho: target.cho,
          jung: target.jung,
          jong: target.jong,
          isStandaloneConsonant: target.isStandaloneConsonant,
        },
      });

      if (target.visualKeyDef) {
        const semiLabel = `${effectiveSemi >= 0 ? '+' : ''}${effectiveSemi} st`;
        eventIdRef.current += 1;
        setLastEvent({
          id: eventIdRef.current,
          keyDef: target.visualKeyDef,
          label: target.speakText,
          customRole: target.isStandaloneConsonant
            ? '자음 대기 발음'
            : `글자 발음 (${semiLabel})`,
          timestamp: performance.now(),
        });
      }
    },
    [activeNoteInfo.voiceSemitones, settings]
  );

  // Physical keydown inside the memo textarea
  const handleTextareaKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.repeat) return;

      const resolved = resolveKeyFromEvent(e);
      if (!resolved) return;

      handleUnlockAudio();
      lastKeyDownSoundAtRef.current = performance.now();
      triggerKeySound(resolved.keyDef, resolved.shift, {
        deferHangulToComposedText: settings.hangulMode === 'speech',
      });
    },
    [handleUnlockAudio, settings.hangulMode, triggerKeySound]
  );

  // Handles composed Hangul speech ("가" -> "가") and mobile/IME keydown fallback
  const handleEditorInput = useCallback(
    (
      nextText: string,
      inputData: string | null,
      inputType: string,
      cursorIndex: number | null
    ) => {
      const prevText = memoTextRef.current;
      memoTextRef.current = nextText;
      setMemoText(nextText);

      if (inputType === 'insertFromPaste') return;
      if (Math.abs(nextText.length - prevText.length) > 2) return;

      const now = performance.now();
      const hadRecentKeyDown = now - lastKeyDownSoundAtRef.current < 75;

      if (!hadRecentKeyDown) {
        const detected = detectTypedKeyFromTextDiff(prevText, nextText, inputData);
        if (detected) {
          handleUnlockAudio();
          triggerKeySound(detected.keyDef, detected.shift, {
            deferHangulToComposedText: settings.hangulMode === 'speech',
          });
        }
      }

      speakHangulTransition(prevText, nextText, cursorIndex);
    },
    [handleUnlockAudio, settings.hangulMode, speakHangulTransition, triggerKeySound]
  );

  // Global physical keyboard listener when focus is outside textarea / inputs
  useEffect(() => {
    const handleWindowKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setShiftActive(true);
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.repeat) return;

      const resolved = resolveKeyFromEvent(e);
      if (!resolved) return;

      if (resolved.keyDef.code === 'Space') {
        e.preventDefault();
      }

      handleUnlockAudio();
      lastKeyDownSoundAtRef.current = performance.now();
      triggerKeySound(resolved.keyDef, resolved.shift);
    };

    const handleWindowKeyUp = (e: globalThis.KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setShiftActive(false);
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    window.addEventListener('keyup', handleWindowKeyUp);
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown);
      window.removeEventListener('keyup', handleWindowKeyUp);
    };
  }, [handleUnlockAudio, triggerKeySound]);

  // Virtual on-screen key click: always plays sound, and optionally composes into memo
  const handleVirtualKeyTrigger = useCallback(
    (keyDef: KeyDefinition, insertTextIfEnabled = true) => {
      handleUnlockAudio();
      const canCompose = insertTextIfEnabled && virtualInputEnabled;

      triggerKeySound(keyDef, shiftActive, {
        deferHangulToComposedText: canCompose && settings.hangulMode === 'speech',
      });

      if (canCompose) {
        const prevText = memoTextRef.current;
        let nextText = prevText;

        if (keyDef.code === 'Backspace') {
          nextText = backspaceVirtualInput(prevText);
        } else if (keyDef.code === 'Space') {
          nextText = prevText + ' ';
        } else if (keyDef.code === 'Enter') {
          nextText = prevText + '\n';
        } else {
          const charToInsert = getResolvedJamo(keyDef, shiftActive);
          nextText = appendVirtualInput(prevText, charToInsert);
        }

        memoTextRef.current = nextText;
        setMemoText(nextText);
        speakHangulTransition(prevText, nextText);
      }

      if (shiftActive && keyDef.shiftPrimary) {
        setShiftActive(false);
      }
    },
    [
      handleUnlockAudio,
      settings.hangulMode,
      shiftActive,
      speakHangulTransition,
      triggerKeySound,
      virtualInputEnabled,
    ]
  );

  const handleAuditionOnly = useCallback(
    (keyDef: KeyDefinition) => {
      handleUnlockAudio();
      triggerKeySound(keyDef, false, { skipPitchLock: true });
    },
    [handleUnlockAudio, triggerKeySound]
  );

  const handlePlayScaleDemo = useCallback(() => {
    handleUnlockAudio();
    const demoKeys = [0, 1, 2, 3, 4, 5, 6, 7];
    demoKeys.forEach((idx, step) => {
      window.setTimeout(() => {
        const keyDef = NUMBER_KEYS[idx];
        if (keyDef) {
          triggerKeySound(keyDef, false, { skipPitchLock: true });
        }
      }, step * 160);
    });
  }, [handleUnlockAudio, triggerKeySound]);

  const handleReadMemo = useCallback(() => {
    handleUnlockAudio();
    void koreanVoice.speakFullText(
      memoTextRef.current,
      settings,
      activeNoteInfo.voiceSemitones
    );
  }, [activeNoteInfo.voiceSemitones, handleUnlockAudio, settings]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-hairline bg-surface">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-8 px-4 py-3.5 md:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#editor"
            className="text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            VocalKey
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="주요 메뉴"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-muted"
          >
            <a
              href="#editor"
              className="transition-colors hover:text-ink whitespace-nowrap shrink-0"
            >
              에디터
            </a>
            <a
              href="#sound-map"
              className="transition-colors hover:text-ink whitespace-nowrap shrink-0"
            >
              자모 소리표
            </a>
            <a
              href="#guide"
              className="transition-colors hover:text-ink whitespace-nowrap shrink-0"
            >
              연주 팁
            </a>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                const nextEnabled = !settings.enabled;
                if (nextEnabled) {
                  vocalSynth.unlock({ ...settings, enabled: true });
                  void koreanVoice.prewarmCoreSyllables({ ...settings, enabled: true });
                } else {
                  koreanVoice.cancelPending();
                }
                setSettings((prev) => ({ ...prev, enabled: nextEnabled }));
              }}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                settings.enabled
                  ? 'bg-ink text-white hover:bg-neutral-800'
                  : 'border border-hairline bg-canvas text-ink hover:bg-surface-muted'
              }`}
            >
              {settings.enabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>사운드 켜짐</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  <span>사운드 꺼짐</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="mx-auto max-w-[1240px] space-y-6 px-4 py-6 md:px-8 md:py-8">
        {/* Two-Zone Sandbox Stage: Left Memo Editor + Right Vocal Stage & Mixer */}
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="flex flex-col lg:col-span-7">
            <MemoEditor
              text={memoText}
              onTextChange={setMemoText}
              onEditorInput={handleEditorInput}
              onPhysicalKeyDown={handleTextareaKeyDown}
              onUnlockAudio={handleUnlockAudio}
              onReadMemo={handleReadMemo}
              ttsNotice={ttsNotice}
              textareaRef={textareaRef}
              strokeCount={strokeCount}
              virtualInputEnabled={virtualInputEnabled}
              onToggleVirtualInput={() => setVirtualInputEnabled((v) => !v)}
            />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5">
            <VocalMouthVisualizer
              lastEvent={lastEvent}
              soundEnabled={settings.enabled}
            />
            <SoundControlDeck
              settings={settings}
              onChange={setSettings}
              activePitchDigit={activePitchDigit}
              activeNoteInfo={activeNoteInfo}
              onResetPitch={() => setActivePitchCode(DEFAULT_PITCH_CODE)}
              onPlayScaleDemo={handlePlayScaleDemo}
            />
          </div>
        </div>

        {/* Interactive Tactile Visual Keyboard */}
        <TactileKeyboard
          activeCodes={activeCodes}
          activePitchCode={activePitchCode}
          pitchLockEnabled={settings.pitchLockToNumber}
          scaleMode={settings.scaleMode}
          octaveShift={settings.octaveShift}
          shiftActive={shiftActive}
          onToggleShift={() => setShiftActive((s) => !s)}
          onTriggerKey={(keyDef) => handleVirtualKeyTrigger(keyDef, true)}
        />

        {/* Reference Sound Map & Playing Guide */}
        <SoundReferenceSection onAuditionKey={handleAuditionOnly} />
      </main>

      {/* Minimal Studio Footer */}
      <footer className="mt-10 border-t border-hairline bg-surface">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-ink-muted md:px-8">
          <span>VocalKey · 입소리 타건 스튜디오</span>
          <span>숫자 키(1–0)는 음계와 발음 음높이를 조절하고, 한글 자판은 또렷한 글자 발음과 타건으로 울립니다</span>
        </div>
      </footer>
    </div>
  );
}
