import { RotateCcw } from 'lucide-react';
import { HangulSoundMode, NoteTimbre, SoundSettings } from '../audio/vocalSynthEngine';
import { ScaleMode, ScaleNoteInfo } from '../data/keyboardLayout';

interface SoundControlDeckProps {
  settings: SoundSettings;
  onChange: (next: SoundSettings) => void;
  activePitchDigit: string;
  activeNoteInfo: ScaleNoteInfo;
  onResetPitch: () => void;
  onPlayScaleDemo: () => void;
}

const HANGUL_MODE_OPTIONS: { id: HangulSoundMode; label: string }[] = [
  { id: 'speech', label: '글자 발음 (가·마)' },
  { id: 'percussion', label: '입소리 퍼커션' },
];

const SCALE_OPTIONS: { id: ScaleMode; label: string }[] = [
  { id: 'major', label: '장음계' },
  { id: 'minor', label: '단음계' },
  { id: 'pentatonic', label: '5음계' },
];

const TIMBRE_OPTIONS: { id: NoteTimbre; label: string }[] = [
  { id: 'vocal', label: '보컬 허밍' },
  { id: 'marimba', label: '마림바' },
  { id: 'synth', label: '스튜디오 벨' },
];

const OCTAVE_OPTIONS: { value: -1 | 0 | 1; label: string }[] = [
  { value: -1, label: '낮음' },
  { value: 0, label: '기본' },
  { value: 1, label: '높음' },
];

export function SoundControlDeck({
  settings,
  onChange,
  activePitchDigit,
  activeNoteInfo,
  onResetPitch,
  onPlayScaleDemo,
}: SoundControlDeckProps) {
  const update = <K extends keyof SoundSettings>(key: K, value: SoundSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const semiLabel =
    activeNoteInfo.voiceSemitones > 0
      ? `+${activeNoteInfo.voiceSemitones} st`
      : `${activeNoteInfo.voiceSemitones} st`;

  return (
    <div className="rounded-xl border border-hairline bg-surface p-5">
      <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3">
        <h2 className="text-sm font-semibold tracking-tight text-ink">사운드 & 음높이 조절</h2>
        <button
          type="button"
          onClick={onPlayScaleDemo}
          className="rounded-md bg-note-soft px-2.5 py-1 text-xs font-semibold text-note transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0"
        >
          음계 미리듣기
        </button>
      </div>

      {/* Active Pitch from Number Keys */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-canvas px-3 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-medium text-ink-muted">숫자키 음높이</span>
            <span className="text-ink-muted" aria-hidden="true">·</span>
            <span className="font-semibold text-note tabular-nums">
              {activePitchDigit}번 ({activeNoteInfo.solfege})
            </span>
            <span className="text-ink-muted" aria-hidden="true">·</span>
            <span className="font-mono text-[11px] tabular-nums text-ink">
              {semiLabel}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            {settings.pitchLockToNumber
              ? '숫자 1~0을 누르면 다음 한글 발음 높이가 바뀝니다'
              : '한글 발음이 기본 음높이(0 st)로 고정됩니다'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => update('pitchLockToNumber', !settings.pitchLockToNumber)}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              settings.pitchLockToNumber
                ? 'bg-note text-white'
                : 'border border-hairline bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            {settings.pitchLockToNumber ? '연동 켜짐' : '연동 꺼짐'}
          </button>
          <button
            type="button"
            onClick={onResetPitch}
            title="기준 음높이(3번 · 0 st)로 되돌리기"
            className="inline-flex items-center gap-1 rounded-md border border-hairline bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3 w-3" />
            <span>초기화</span>
          </button>
        </div>
      </div>

      {/* Hangul Sound Mode Selector */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-muted whitespace-nowrap">한글 소리</span>
        <div className="flex items-center gap-1 rounded-lg bg-surface-muted p-1">
          {HANGUL_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => update('hangulMode', opt.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                settings.hangulMode === opt.id
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3.5 space-y-3">
        {/* Mechanical Layer Level */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <label htmlFor="slider-mech" className="font-medium text-ink">
              기계식 키감 타건음
            </label>
            <span className="font-mono tabular-nums text-ink-muted">
              {Math.round(settings.mechanicalLevel * 100)}%
            </span>
          </div>
          <input
            id="slider-mech"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.mechanicalLevel * 100)}
            onChange={(e) => update('mechanicalLevel', Number(e.target.value) / 100)}
            className="studio-slider w-full"
          />
        </div>

        {/* Vocal / Speech Level */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <label htmlFor="slider-vocal" className="font-medium text-ink">
              {settings.hangulMode === 'speech' ? '한글 발음 음성' : '한글 입소리 · 퍼커션'}
            </label>
            <span className="font-mono tabular-nums text-ink-muted">
              {Math.round(settings.vocalLevel * 100)}%
            </span>
          </div>
          <input
            id="slider-vocal"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.vocalLevel * 100)}
            onChange={(e) => update('vocalLevel', Number(e.target.value) / 100)}
            className="studio-slider w-full"
          />
        </div>

        {/* Number Note Level */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <label htmlFor="slider-note" className="font-medium text-ink">
              숫자키 음계 볼륨
            </label>
            <span className="font-mono tabular-nums text-ink-muted">
              {Math.round(settings.noteLevel * 100)}%
            </span>
          </div>
          <input
            id="slider-note"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.noteLevel * 100)}
            onChange={(e) => update('noteLevel', Number(e.target.value) / 100)}
            className="studio-slider w-full"
          />
        </div>
      </div>

      {/* Scale Mode, Timbre & Octave Selectors */}
      <div className="mt-4 space-y-2 border-t border-hairline pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted whitespace-nowrap">숫자 음계</span>
          <div className="flex items-center gap-1 rounded-lg bg-surface-muted p-1">
            {SCALE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => update('scaleMode', opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  settings.scaleMode === opt.id
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted whitespace-nowrap">음색 · 옥타브</span>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded-lg bg-surface-muted p-1">
              {TIMBRE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('noteTimbre', opt.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    settings.noteTimbre === opt.id
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-0.5 rounded-lg bg-surface-muted p-1">
              {OCTAVE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('octaveShift', opt.value)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    settings.octaveShift === opt.value
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
