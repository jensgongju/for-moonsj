import { Volume2 } from 'lucide-react';
import { ALL_KEY_MAP, KeyDefinition } from '../data/keyboardLayout';

interface SoundReferenceSectionProps {
  onAuditionKey: (keyDef: KeyDefinition) => void;
}

interface SoundGroupCard {
  title: string;
  subtitle: string;
  description: string;
  sampleCodes: string[];
  accentType: 'vocal' | 'note';
}

const SOUND_GROUPS: SoundGroupCard[] = [
  {
    title: '양순음 · 입술 퍼커션',
    subtitle: 'ㅂ · ㅃ · ㅍ · ㅁ',
    description: '두 입술이 맞부딪혀 터지는 비트박스 킥, 공기 파열음, 닫힌 입 비음 험을 냅니다.',
    sampleCodes: ['KeyQ', 'KeyV', 'KeyA'],
    accentType: 'vocal',
  },
  {
    title: '치조음 · 혀끝 리듬',
    subtitle: 'ㄷ · ㄸ · ㅌ · ㄴ · ㄹ',
    description: '혀끝으로 잇몸을 치는 우드 림샷과 스네어, ㄹ에서는 3연타 혀떨림 셰이커가 울립니다.',
    sampleCodes: ['KeyE', 'KeyX', 'KeyF'],
    accentType: 'vocal',
  },
  {
    title: '치찰·파찰음 · 하이햇',
    subtitle: 'ㅅ · ㅆ · ㅈ · ㅉ · ㅊ',
    description: '치아 사이로 바람이 새어 나가는 맑은 치찰음으로 하이햇과 브러시 리듬을 만듭니다.',
    sampleCodes: ['KeyT', 'KeyW', 'KeyC'],
    accentType: 'vocal',
  },
  {
    title: '연구개·후두음 · 목울림',
    subtitle: 'ㄱ · ㄲ · ㅋ · ㅇ · ㅎ',
    description: '여린입천장의 탄성 팝과 ㅇ의 깊은 저음 공명, ㅎ의 따뜻한 숨결 호기를 더합니다.',
    sampleCodes: ['KeyR', 'KeyD', 'KeyG'],
    accentType: 'vocal',
  },
  {
    title: '모음 · 입모양 포먼트',
    subtitle: 'ㅏ · ㅓ · ㅗ · ㅜ · ㅡ · ㅣ',
    description: '각 모음의 실제 성도 공명 주파수(F1/F2)를 합성해 입에서 울리는 듯한 모음 음색을 냅니다.',
    sampleCodes: ['KeyK', 'KeyH', 'KeyN', 'KeyL'],
    accentType: 'vocal',
  },
  {
    title: '숫자 키 · 도레미 음계',
    subtitle: '1(도) ~ 0(높은 미)',
    description: '글 중간이나 문장 끝에 숫자를 누르면 C4~E5 10개 음계가 보컬 허밍·마림바 등으로 울립니다.',
    sampleCodes: ['Digit1', 'Digit3', 'Digit5', 'Digit8'],
    accentType: 'note',
  },
];

export function SoundReferenceSection({ onAuditionKey }: SoundReferenceSectionProps) {
  return (
    <div className="space-y-12 pt-4">
      {/* Sound Map Grid */}
      <section id="sound-map" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-ink">자모 · 숫자 소리표</h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              조음 기관의 위치에 따라 서로 다른 기계식 타건감과 입소리 퍼커션이 매핑되어 있습니다.
            </p>
          </div>
          <span className="text-xs text-ink-muted">아래 자모 버튼을 누르면 소리를 바로 들어볼 수 있습니다</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SOUND_GROUPS.map((group) => (
            <div
              key={group.title}
              className="flex flex-col justify-between rounded-xl border border-hairline bg-surface p-5"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">{group.title}</h3>
                  <span
                    className={`font-mono text-xs font-medium ${
                      group.accentType === 'note' ? 'text-note' : 'text-vocal'
                    }`}
                  >
                    {group.subtitle}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">{group.description}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
                {group.sampleCodes.map((code) => {
                  const keyDef = ALL_KEY_MAP[code];
                  if (!keyDef) return null;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onAuditionKey(keyDef)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="h-3 w-3 text-ink-muted" />
                      <span>{keyDef.primary}</span>
                      <span className="text-ink-muted" aria-hidden="true">·</span>
                      <span className="text-ink-muted">{keyDef.soundRole}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial Playing Guide */}
      <section id="guide" className="rounded-xl border border-hairline bg-surface p-6">
        <h2 className="text-base font-bold tracking-tight text-ink">리듬감 있게 연주하며 쓰는 팁</h2>
        <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-vocal">01. 한/영 전환 없이 바로 소리</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              한글 조합 입력(IME) 중에도 물리 키 위치를 인식하므로 초성·중성·종성을 누를 때마다 빠짐없이 타건음과 입소리가 납니다.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-note">02. 문장 사이 숫자 음계 포인트</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              메모 중간에 1(도)부터 0(높은 미)까지 숫자 키를 섞어 치면 타건 리듬 위에 맑은 보컬 허밍 멜로디가 자연스럽게 얹힙니다.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-ink">03. 내 취향의 타건 비율 맞추기</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              기계식 키감을 강조하고 싶다면 타건음 슬라이더를 높이고, 사람 목소리 같은 리듬을 원하면 입소리·퍼커션 비중을 올려보세요.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
