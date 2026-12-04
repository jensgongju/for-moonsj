import { useEffect, useRef, useState } from 'react';
import { vocalSynth } from '../audio/vocalSynthEngine';
import { KeyDefinition, MouthPosture } from '../data/keyboardLayout';

export interface ActiveSoundEvent {
  id: number;
  keyDef: KeyDefinition;
  label: string;
  customRole?: string;
  timestamp: number;
}

interface VocalMouthVisualizerProps {
  lastEvent: ActiveSoundEvent | null;
  soundEnabled: boolean;
}

const RESTING_POSTURE: MouthPosture = {
  openness: 0.08,
  width: 0.88,
  roundness: 0.28,
  tongueLift: 0.05,
  tone: 'neutral',
};

export function VocalMouthVisualizer({ lastEvent, soundEnabled }: VocalMouthVisualizerProps) {
  const [renderState, setRenderState] = useState<{
    openness: number;
    width: number;
    roundness: number;
    tongueLift: number;
    rms: number;
    waveform: number[];
    pulse: number;
  }>({
    ...RESTING_POSTURE,
    rms: 0,
    waveform: new Array(28).fill(0),
    pulse: 0,
  });

  const currentRef = useRef({ ...RESTING_POSTURE, pulse: 0 });
  const lastEventRef = useRef<ActiveSoundEvent | null>(lastEvent);

  useEffect(() => {
    lastEventRef.current = lastEvent;
    if (lastEvent) {
      currentRef.current.pulse = 1;
    }
  }, [lastEvent]);

  useEffect(() => {
    let rafId = 0;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = () => {
      const now = performance.now();
      const evt = lastEventRef.current;
      const ageMs = evt ? now - evt.timestamp : 9999;
      const isFresh = ageMs < 240;

      const target = isFresh && evt ? evt.keyDef.mouth : RESTING_POSTURE;
      const { rms, waveform } = vocalSynth.getTelemetry();

      const lerpRate = prefersReduced ? 0.45 : isFresh ? 0.32 : 0.14;
      const cur = currentRef.current;

      cur.openness += (Math.max(target.openness, rms * 0.7) - cur.openness) * lerpRate;
      cur.width += (target.width - cur.width) * lerpRate;
      cur.roundness += (target.roundness - cur.roundness) * lerpRate;
      cur.tongueLift += (target.tongueLift - cur.tongueLift) * lerpRate;
      cur.pulse = Math.max(0, cur.pulse * 0.88);

      setRenderState({
        openness: cur.openness,
        width: cur.width,
        roundness: cur.roundness,
        tongueLift: cur.tongueLift,
        rms,
        waveform,
        pulse: cur.pulse,
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const cx = 140;
  const cy = 78;
  const halfW = 54 * renderState.width * (1 - renderState.roundness * 0.22);
  const openH = 4 + renderState.openness * 34 + renderState.rms * 14;
  const upperLift = openH * 0.36;
  const lowerDrop = openH * 0.64;

  // Sculptural lip paths
  const leftX = cx - halfW;
  const rightX = cx + halfW;
  const bowDip = 4.5 - renderState.roundness * 2.2;
  const upperLipThickness = 8.5 + renderState.roundness * 2.5;
  const lowerLipThickness = 11.5 + renderState.roundness * 3.0;

  const cavityPath = [
    `M ${leftX} ${cy}`,
    `Q ${cx - halfW * 0.45} ${cy - upperLift * 1.15}, ${cx} ${cy - upperLift * 0.92}`,
    `Q ${cx + halfW * 0.45} ${cy - upperLift * 1.15}, ${rightX} ${cy}`,
    `Q ${cx + halfW * 0.48} ${cy + lowerDrop * 1.12}, ${cx} ${cy + lowerDrop}`,
    `Q ${cx - halfW * 0.48} ${cy + lowerDrop * 1.12}, ${leftX} ${cy}`,
    'Z',
  ].join(' ');

  const upperLipPath = [
    `M ${leftX - 4} ${cy + 1}`,
    `C ${cx - halfW * 0.55} ${cy - upperLift - upperLipThickness}, ${cx - halfW * 0.2} ${cy - upperLift - upperLipThickness - 2}, ${cx} ${cy - upperLift - upperLipThickness + bowDip}`,
    `C ${cx + halfW * 0.2} ${cy - upperLift - upperLipThickness - 2}, ${cx + halfW * 0.55} ${cy - upperLift - upperLipThickness}, ${rightX + 4} ${cy + 1}`,
    `Q ${cx + halfW * 0.45} ${cy - upperLift * 1.15}, ${cx} ${cy - upperLift * 0.92}`,
    `Q ${cx - halfW * 0.45} ${cy - upperLift * 1.15}, ${leftX - 4} ${cy + 1}`,
    'Z',
  ].join(' ');

  const lowerLipPath = [
    `M ${leftX - 3} ${cy + 1}`,
    `Q ${cx - halfW * 0.48} ${cy + lowerDrop * 1.12}, ${cx} ${cy + lowerDrop}`,
    `Q ${cx + halfW * 0.48} ${cy + lowerDrop * 1.12}, ${rightX + 3} ${cy + 1}`,
    `C ${cx + halfW * 0.52} ${cy + lowerDrop + lowerLipThickness}, ${cx + halfW * 0.22} ${cy + lowerDrop + lowerLipThickness + 2}, ${cx} ${cy + lowerDrop + lowerLipThickness}`,
    `C ${cx - halfW * 0.22} ${cy + lowerDrop + lowerLipThickness + 2}, ${cx - halfW * 0.52} ${cy + lowerDrop + lowerLipThickness}, ${leftX - 3} ${cy + 1}`,
    'Z',
  ].join(' ');

  const tongueTopY = cy + lowerDrop * (0.68 - renderState.tongueLift * 0.52);
  const tonguePath = [
    `M ${cx - halfW * 0.52} ${cy + lowerDrop * 0.95}`,
    `Q ${cx} ${tongueTopY}, ${cx + halfW * 0.52} ${cy + lowerDrop * 0.95}`,
    `Q ${cx} ${cy + lowerDrop * 1.18}, ${cx - halfW * 0.52} ${cy + lowerDrop * 0.95}`,
    'Z',
  ].join(' ');

  const isNote = lastEvent?.keyDef.category === 'note' || lastEvent?.keyDef.code === 'Enter';
  const accentStroke = isNote ? '#D97706' : '#D93829';

  // Waveform polyline
  const wavePoints = renderState.waveform
    .map((val, idx) => {
      const x = 24 + (idx / (renderState.waveform.length - 1)) * 232;
      const y = 142 + val * 16;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const ringRadius = 48 + renderState.pulse * 32 + renderState.rms * 24;
  const ringOpacity = Math.min(0.45, renderState.pulse * 0.35 + renderState.rms * 0.35);

  return (
    <div className="flex flex-col justify-between rounded-xl border border-hairline bg-surface p-5">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-ink">입소리 공명 스테이지</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {soundEnabled
              ? '자모 조음과 숫자 음높이에 맞춰 입모양이 반응합니다'
              : '사운드가 꺼져 있습니다 · 상단 버튼으로 켜세요'}
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-ink-muted">
          {lastEvent ? lastEvent.keyDef.secondary : '대기'}
        </span>
      </div>

      {/* Expressive Vocal Mouth SVG Stage */}
      <div className="relative my-3 flex items-center justify-center rounded-lg bg-canvas py-2">
        <svg
          viewBox="0 0 280 164"
          className="h-40 w-full max-w-[280px]"
          role="img"
          aria-label="실시간 입소리 반응 비주얼라이저"
        >
          {/* Subtle acoustic resonance rings */}
          <circle
            cx={cx}
            cy={cy}
            r={ringRadius}
            fill="none"
            stroke={accentStroke}
            strokeWidth="1.25"
            strokeOpacity={ringOpacity}
          />
          <circle
            cx={cx}
            cy={cy}
            r={ringRadius * 0.72}
            fill="none"
            stroke={accentStroke}
            strokeWidth="1"
            strokeOpacity={ringOpacity * 0.6}
          />

          {/* Oral cavity */}
          <path d={cavityPath} fill="#2A1212" />

          {/* Subtle upper teeth hint when mouth opens */}
          {renderState.openness > 0.24 && (
            <path
              d={`M ${cx - halfW * 0.56} ${cy - upperLift * 0.72} Q ${cx} ${cy - upperLift * 0.45}, ${cx + halfW * 0.56} ${cy - upperLift * 0.72} L ${cx + halfW * 0.48} ${cy - upperLift * 0.12} Q ${cx} ${cy - upperLift * 0.05}, ${cx - halfW * 0.48} ${cy - upperLift * 0.12} Z`}
              fill="#FAF8F5"
              fillOpacity={Math.min(0.92, (renderState.openness - 0.2) * 1.4)}
            />
          )}

          {/* Tongue curve inside cavity */}
          {openH > 8 && (
            <path d={tonguePath} fill="#C95954" fillOpacity="0.92" />
          )}

          {/* Sculptural Upper & Lower Lips */}
          <path
            d={upperLipPath}
            fill={isNote ? '#B45309' : '#B92B20'}
            stroke="#171715"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d={lowerLipPath}
            fill={isNote ? '#D97706' : '#D93829'}
            stroke="#171715"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />

          {/* Live Acoustic Waveform Ribbon */}
          <polyline
            fill="none"
            stroke={accentStroke}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.35 + renderState.rms * 0.65}
            points={wavePoints}
          />
        </svg>
      </div>

      {/* Active Sound Readout (Clean unboxed metadata with · separator) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-xs">
        {lastEvent ? (
          <div className="flex items-center gap-2 text-ink">
            <span
              className={`font-semibold ${
                isNote ? 'text-note' : 'text-vocal'
              }`}
            >
              {lastEvent.label}
            </span>
            <span className="text-ink-muted" aria-hidden="true">·</span>
            <span className="font-medium">{lastEvent.customRole ?? lastEvent.keyDef.soundRole}</span>
            <span className="text-ink-muted" aria-hidden="true">·</span>
            <span className="text-ink-muted truncate max-w-[200px]">{lastEvent.keyDef.detail}</span>
          </div>
        ) : (
          <span className="text-ink-muted">키보드를 두드리면 소리와 입모양이 실시간으로 반응합니다</span>
        )}
      </div>
    </div>
  );
}
