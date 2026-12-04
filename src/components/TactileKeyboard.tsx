import {
  getResolvedJamo,
  getScaledNoteInfo,
  HANGUL_ROW_1,
  HANGUL_ROW_2,
  HANGUL_ROW_3,
  KeyDefinition,
  NUMBER_KEYS,
  ScaleMode,
  SPECIAL_KEYS,
} from '../data/keyboardLayout';

interface TactileKeyboardProps {
  activeCodes: Set<string>;
  activePitchCode: string;
  pitchLockEnabled: boolean;
  scaleMode: ScaleMode;
  octaveShift: -1 | 0 | 1;
  shiftActive: boolean;
  onToggleShift: () => void;
  onTriggerKey: (keyDef: KeyDefinition) => void;
}

export function TactileKeyboard({
  activeCodes,
  activePitchCode,
  pitchLockEnabled,
  scaleMode,
  octaveShift,
  shiftActive,
  onToggleShift,
  onTriggerKey,
}: TactileKeyboardProps) {
  const renderKeyCap = (keyDef: KeyDefinition, isNoteRow = false) => {
    const isPressed = activeCodes.has(keyDef.code);
    const isSelectedPitch = isNoteRow && pitchLockEnabled && activePitchCode === keyDef.code;
    const displayLabel = getResolvedJamo(keyDef, shiftActive);
    const noteInfo = isNoteRow ? getScaledNoteInfo(keyDef.code, scaleMode, octaveShift) : null;

    const baseSurface = isNoteRow
      ? isPressed
        ? 'bg-note text-white border-amber-700 shadow-none translate-y-[3px]'
        : isSelectedPitch
          ? 'bg-amber-100 text-ink border-note ring-2 ring-note/40 shadow-[0_3px_0_#D97706]'
          : 'bg-note-soft text-ink border-amber-200 shadow-[0_3px_0_#E5C27D] hover:bg-amber-100/70'
      : keyDef.category === 'vowel'
        ? isPressed
          ? 'bg-vocal text-white border-red-800 shadow-none translate-y-[3px]'
          : 'bg-surface text-ink border-hairline shadow-[0_3px_0_#D8D8D0] hover:bg-vocal-soft/60'
        : isPressed
          ? 'bg-ink text-white border-ink shadow-none translate-y-[3px]'
          : 'bg-surface text-ink border-hairline shadow-[0_3px_0_#D2D2C8] hover:bg-surface-muted/70';

    return (
      <button
        key={keyDef.code}
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onTriggerKey(keyDef);
        }}
        title={
          noteInfo
            ? `${displayLabel} · ${noteInfo.solfege} (${noteInfo.noteName}, ${noteInfo.voiceSemitones >= 0 ? '+' : ''}${noteInfo.voiceSemitones} st)`
            : `${displayLabel} · ${keyDef.detail}`
        }
        className={`relative flex h-14 min-w-0 flex-1 select-none flex-col items-center justify-between rounded-lg border px-1.5 py-1.5 transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vocal md:h-16 md:px-2 ${baseSurface}`}
      >
        {/* Top Row: Secondary legend & optional Shift variant */}
        <div className="flex w-full items-center justify-between text-[10px] leading-none">
          <span
            className={`font-mono ${
              isPressed
                ? 'text-white/80'
                : isNoteRow
                  ? 'text-amber-800/80'
                  : 'text-ink-muted'
            }`}
          >
            {noteInfo ? noteInfo.noteName : keyDef.secondary}
          </span>
          {keyDef.shiftPrimary && (
            <span
              className={`font-medium ${
                isPressed ? 'text-white/90' : 'text-vocal/80'
              }`}
            >
              {keyDef.shiftPrimary}
            </span>
          )}
        </div>

        {/* Center Primary Jamo or Number */}
        <span className="text-base font-bold leading-none md:text-lg">
          {displayLabel}
        </span>

        {/* Bottom Quiet Role Hint */}
        <span
          className={`w-full truncate text-center text-[10px] leading-none ${
            isPressed
              ? 'text-white/90'
              : isNoteRow
                ? 'font-semibold text-amber-900'
                : 'text-ink-muted'
          }`}
        >
          {noteInfo ? noteInfo.solfege : keyDef.soundRole}
        </span>
      </button>
    );
  };

  return (
    <section
      aria-label="한글 및 숫자 연주 화상 키보드"
      className="rounded-xl border border-hairline bg-surface-muted/70 p-3.5 md:p-5"
    >
      {/* Legend Row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-ink-muted">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">인터랙티브 건반</span>
          <span aria-hidden="true">·</span>
          <span>윗줄 숫자 1–0: 멜로디 음계</span>
          <span aria-hidden="true">·</span>
          <span>한글 자음: 입소리 퍼커션</span>
          <span aria-hidden="true">·</span>
          <span>한글 모음: 입모양 포먼트 공명</span>
        </div>
        <span className="hidden font-mono text-[11px] text-ink-muted sm:inline">
          직접 클릭하거나 키보드로 입력하세요
        </span>
      </div>

      <div className="space-y-2">
        {/* Row 0: Number Notes (1-0) */}
        <div className="grid grid-cols-10 gap-1.5 md:gap-2">
          {NUMBER_KEYS.map((keyDef) => renderKeyCap(keyDef, true))}
        </div>

        {/* Row 1: Hangul Top Row */}
        <div className="grid grid-cols-10 gap-1.5 md:gap-2">
          {HANGUL_ROW_1.map((keyDef) => renderKeyCap(keyDef, false))}
        </div>

        {/* Row 2: Hangul Home Row (9 keys + slight offset balance) */}
        <div className="mx-auto flex w-full max-w-[94%] gap-1.5 md:gap-2">
          {HANGUL_ROW_2.map((keyDef) => renderKeyCap(keyDef, false))}
        </div>

        {/* Row 3: Shift + 7 bottom Hangul keys + Backspace */}
        <div className="flex items-stretch gap-1.5 md:gap-2">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onToggleShift();
            }}
            aria-pressed={shiftActive}
            className={`flex h-14 w-16 shrink-0 select-none flex-col items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-transform duration-75 md:h-16 md:w-24 ${
              shiftActive
                ? 'translate-y-[3px] border-vocal bg-vocal text-white shadow-none'
                : 'border-hairline bg-surface text-ink shadow-[0_3px_0_#D2D2C8] hover:bg-surface-muted'
            }`}
          >
            <span>Shift</span>
            <span className={`mt-0.5 text-[10px] font-normal ${shiftActive ? 'text-white/85' : 'text-ink-muted'}`}>
              쌍자음
            </span>
          </button>

          <div className="grid flex-1 grid-cols-7 gap-1.5 md:gap-2">
            {HANGUL_ROW_3.map((keyDef) => renderKeyCap(keyDef, false))}
          </div>

          {SPECIAL_KEYS.filter((k) => k.code === 'Backspace').map((keyDef) => {
            const isPressed = activeCodes.has(keyDef.code);
            return (
              <button
                key={keyDef.code}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onTriggerKey(keyDef);
                }}
                className={`flex h-14 w-20 shrink-0 select-none flex-col items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-transform duration-75 md:h-16 md:w-28 ${
                  isPressed
                    ? 'translate-y-[3px] border-ink bg-ink text-white shadow-none'
                    : 'border-hairline bg-surface text-ink shadow-[0_3px_0_#D2D2C8] hover:bg-surface-muted'
                }`}
              >
                <span>{keyDef.primary}</span>
                <span className={`mt-0.5 text-[10px] font-normal ${isPressed ? 'text-white/80' : 'text-ink-muted'}`}>
                  {keyDef.soundRole}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 4: Space & Enter */}
        <div className="flex items-stretch justify-center gap-2 pt-0.5">
          {SPECIAL_KEYS.filter((k) => k.code === 'Space' || k.code === 'Enter').map((keyDef) => {
            const isPressed = activeCodes.has(keyDef.code);
            const isSpace = keyDef.code === 'Space';
            return (
              <button
                key={keyDef.code}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onTriggerKey(keyDef);
                }}
                className={`flex h-12 select-none items-center justify-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-transform duration-75 md:h-13 ${
                  isSpace ? 'flex-1 max-w-md' : 'w-32 md:w-44'
                } ${
                  isPressed
                    ? 'translate-y-[3px] border-ink bg-ink text-white shadow-none'
                    : 'border-hairline bg-surface text-ink shadow-[0_3px_0_#D2D2C8] hover:bg-surface-muted'
                }`}
              >
                <span>{keyDef.primary}</span>
                <span className={isPressed ? 'text-white/60' : 'text-ink-muted'} aria-hidden="true">
                  ·
                </span>
                <span className={`font-normal ${isPressed ? 'text-white/85' : 'text-ink-muted'}`}>
                  {keyDef.soundRole}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
