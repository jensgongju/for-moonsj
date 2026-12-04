import { Copy, Check, Play, RotateCcw, Sparkles } from 'lucide-react';
import { ChangeEvent, KeyboardEvent, RefObject, useState } from 'react';

interface MemoEditorProps {
  text: string;
  onTextChange: (next: string) => void;
  onEditorInput: (
    next: string,
    inputData: string | null,
    inputType: string,
    cursorIndex: number | null
  ) => void;
  onPhysicalKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  onUnlockAudio: () => void;
  onReadMemo: () => void;
  ttsNotice: string | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  strokeCount: number;
  virtualInputEnabled: boolean;
  onToggleVirtualInput: () => void;
}

const SAMPLE_PHRASES = [
  {
    label: '가 · 마 구분 테스트',
    content: '마 가 나 다 라 마 바 사 아 자 차 카 타 파 하',
  },
  {
    label: '음높이 연주 메모',
    content: '1 가 2 가 3 가 4 가 5 가 — 도레미파솔로 올라갑니다.',
  },
];

export function MemoEditor({
  text,
  onTextChange,
  onEditorInput,
  onPhysicalKeyDown,
  onUnlockAudio,
  onReadMemo,
  ttsNotice,
  textareaRef,
  strokeCount,
  virtualInputEnabled,
  onToggleVirtualInput,
}: MemoEditorProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const native = e.nativeEvent as InputEvent | undefined;
    onEditorInput(
      e.target.value,
      native && typeof native.data === 'string' ? native.data : null,
      native && typeof native.inputType === 'string' ? native.inputType : '',
      e.target.selectionStart
    );
  };

  const charCount = text.replace(/\s/g, '').length;
  const lineCount = text ? text.split('\n').length : 0;

  return (
    <section
      id="editor"
      className="flex flex-1 flex-col justify-between rounded-xl border border-hairline bg-surface p-5 md:p-6"
    >
      {/* Editor Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink text-balance md:text-2xl">
            자유 타이핑 연주 메모
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
            <span>한글 자판 = 정확한 글자 발음</span>
            <span aria-hidden="true">·</span>
            <span>숫자 키 1–0 = 음계 & 발음 높이 조절</span>
            <span aria-hidden="true">·</span>
            <span>공백 제외 {charCount}자</span>
            <span aria-hidden="true">·</span>
            <span>{lineCount}줄</span>
            <span aria-hidden="true">·</span>
            <span>타건 {strokeCount}회</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReadMemo}
            disabled={!text.trim()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-vocal px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            <span>전체 읽기</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!text}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? '복사됨' : '복사'}</span>
          </button>
          <button
            type="button"
            onClick={() => onTextChange('')}
            disabled={!text}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>비우기</span>
          </button>
        </div>
      </div>

      {/* Main Freeform Textarea */}
      <div className="relative my-4 flex flex-1 flex-col">
        <textarea
          ref={textareaRef}
          autoFocus
          value={text}
          onChange={handleChange}
          onKeyDown={onPhysicalKeyDown}
          onPointerDown={onUnlockAudio}
          onFocus={onUnlockAudio}
          placeholder="여기에 자유롭게 글을 적어보세요.&#10;'마', '가', '나'를 치면 또렷한 한국어 발음이 나고, 숫자 키(1~0)를 누르면 뒤따르는 글자 발음의 음높이도 함께 조절됩니다."
          aria-label="자유 타이핑 연주 메모장"
          spellCheck={false}
          className="min-h-[260px] w-full flex-1 resize-none rounded-lg border border-hairline bg-canvas/70 p-4 text-base leading-relaxed text-ink placeholder:text-ink-muted/70 focus:border-ink focus:bg-surface focus:outline-none"
        />
        {ttsNotice && (
          <p className="mt-2 text-xs text-amber-800">{ttsNotice}</p>
        )}
      </div>

      {/* Quick Sample Prompts & Virtual Keyboard Typing Mode */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_PHRASES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                onTextChange(text ? `${text}\n${sample.content}` : sample.content);
                textareaRef.current?.focus();
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-surface-muted px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-hairline whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5 text-vocal" />
              <span>{sample.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleVirtualInput}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            virtualInputEnabled
              ? 'border-ink bg-ink text-white'
              : 'border-hairline bg-surface text-ink-muted hover:text-ink'
          }`}
        >
          <span>화면 자판 클릭 시 글 입력: {virtualInputEnabled ? '켜짐' : '소리만'}</span>
        </button>
      </div>
    </section>
  );
}
