export type KeyCategory =
  | 'note'
  | 'bilabial'
  | 'alveolar'
  | 'sibilant'
  | 'velar'
  | 'vowel'
  | 'special';

export interface MouthPosture {
  /** 0 (closed) to 1 (wide open) */
  openness: number;
  /** 0.45 (pursed) to 1.2 (wide smile) */
  width: number;
  /** 0 (flat/sharp) to 1 (round 'o') */
  roundness: number;
  /** 0 (neutral) to 1 (tongue tip raised) */
  tongueLift: number;
  /** Visual resonance color accent */
  tone: 'vocal' | 'note' | 'neutral';
}

export type ScaleMode = 'major' | 'minor' | 'pentatonic';

export interface ScaleNoteInfo {
  solfege: string;
  noteName: string;
  frequency: number;
  /** Semitone offset relative to natural voice pitch (0 st = normal pitch) */
  voiceSemitones: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function midiToName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[midi % 12]}${octave}`;
}

export const SCALE_PRESETS: Record<
  ScaleMode,
  { label: string; midis: number[]; solfeges: string[]; voiceSemitones: number[] }
> = {
  major: {
    label: '도레미 장음계',
    midis: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76], // C4..E5
    solfeges: ['도', '레', '미', '파', '솔', '라', '시', "도'", "레'", "미'"],
    voiceSemitones: [-4, -2, 0, 1, 3, 5, 7, 8, 10, 11],
  },
  minor: {
    label: '감성 단음계',
    midis: [60, 62, 63, 65, 67, 68, 70, 72, 74, 75], // C4..Eb5
    solfeges: ['도', '레', '미♭', '파', '솔', '라♭', '시♭', "도'", "레'", "미'♭"],
    voiceSemitones: [-4, -2, -1, 1, 3, 4, 6, 8, 10, 11],
  },
  pentatonic: {
    label: '5음계 펜타토닉',
    midis: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79], // A3..G5
    solfeges: ['라₀', '도', '레', '미', '솔', '라', "도'", "레'", "미'", "솔'"],
    voiceSemitones: [-5, -2, 0, 2, 5, 7, 9, 10, 11, 12],
  },
};

export function getScaledNoteInfo(
  digitCode: string,
  scaleMode: ScaleMode,
  octaveShift: -1 | 0 | 1
): ScaleNoteInfo {
  const indexMap: Record<string, number> = {
    Digit1: 0,
    Digit2: 1,
    Digit3: 2,
    Digit4: 3,
    Digit5: 4,
    Digit6: 5,
    Digit7: 6,
    Digit8: 7,
    Digit9: 8,
    Digit0: 9,
  };
  const idx = indexMap[digitCode] ?? 2;
  const preset = SCALE_PRESETS[scaleMode];
  const midi = preset.midis[idx] + octaveShift * 12;
  const voiceSemitones = Math.max(-7, Math.min(12, preset.voiceSemitones[idx] + octaveShift * 3));
  return {
    solfege: preset.solfeges[idx],
    noteName: midiToName(midi),
    frequency: midiToFreq(midi),
    voiceSemitones,
  };
}

export interface KeyDefinition {
  code: string;
  row: 0 | 1 | 2 | 3 | 4;
  category: KeyCategory;
  /** Primary display label (Hangul jamo or digit) */
  primary: string;
  /** Shifted variant if applicable (e.g. ㅃ) */
  shiftPrimary?: string;
  /** QWERTY or note subtitle */
  secondary: string;
  /** Sound character short label */
  soundRole: string;
  /** Articulation or scale description */
  detail: string;
  /** Musical frequency for number keys (Hz) */
  frequency?: number;
  /** Solfege name for number keys */
  solfege?: string;
  /** Note name (C4..E5) */
  noteName?: string;
  /** Target mouth visual shape */
  mouth: MouthPosture;
  /** Width multiplier for keyboard grid */
  widthUnits?: number;
}

export const NUMBER_KEYS: KeyDefinition[] = [
  {
    code: 'Digit1',
    row: 0,
    category: 'note',
    primary: '1',
    secondary: 'C4',
    solfege: '도',
    noteName: 'C4',
    frequency: 261.63,
    soundRole: '도 · C4',
    detail: '낮은 도 음정 (261.6Hz)',
    mouth: { openness: 0.42, width: 0.72, roundness: 0.8, tongueLift: 0.1, tone: 'note' },
  },
  {
    code: 'Digit2',
    row: 0,
    category: 'note',
    primary: '2',
    secondary: 'D4',
    solfege: '레',
    noteName: 'D4',
    frequency: 293.66,
    soundRole: '레 · D4',
    detail: '레 음정 (293.7Hz)',
    mouth: { openness: 0.48, width: 0.85, roundness: 0.6, tongueLift: 0.2, tone: 'note' },
  },
  {
    code: 'Digit3',
    row: 0,
    category: 'note',
    primary: '3',
    secondary: 'E4',
    solfege: '미',
    noteName: 'E4',
    frequency: 329.63,
    soundRole: '미 · E4',
    detail: '미 음정 (329.6Hz)',
    mouth: { openness: 0.36, width: 1.05, roundness: 0.35, tongueLift: 0.3, tone: 'note' },
  },
  {
    code: 'Digit4',
    row: 0,
    category: 'note',
    primary: '4',
    secondary: 'F4',
    solfege: '파',
    noteName: 'F4',
    frequency: 349.23,
    soundRole: '파 · F4',
    detail: '파 음정 (349.2Hz)',
    mouth: { openness: 0.65, width: 0.82, roundness: 0.5, tongueLift: 0.1, tone: 'note' },
  },
  {
    code: 'Digit5',
    row: 0,
    category: 'note',
    primary: '5',
    secondary: 'G4',
    solfege: '솔',
    noteName: 'G4',
    frequency: 392.0,
    soundRole: '솔 · G4',
    detail: '솔 음정 (392.0Hz)',
    mouth: { openness: 0.54, width: 0.68, roundness: 0.85, tongueLift: 0.15, tone: 'note' },
  },
  {
    code: 'Digit6',
    row: 0,
    category: 'note',
    primary: '6',
    secondary: 'A4',
    solfege: '라',
    noteName: 'A4',
    frequency: 440.0,
    soundRole: '라 · A4',
    detail: '라 음정 (440.0Hz)',
    mouth: { openness: 0.78, width: 0.9, roundness: 0.45, tongueLift: 0.1, tone: 'note' },
  },
  {
    code: 'Digit7',
    row: 0,
    category: 'note',
    primary: '7',
    secondary: 'B4',
    solfege: '시',
    noteName: 'B4',
    frequency: 493.88,
    soundRole: '시 · B4',
    detail: '시 음정 (493.9Hz)',
    mouth: { openness: 0.4, width: 1.12, roundness: 0.25, tongueLift: 0.4, tone: 'note' },
  },
  {
    code: 'Digit8',
    row: 0,
    category: 'note',
    primary: '8',
    secondary: 'C5',
    solfege: '높은도',
    noteName: 'C5',
    frequency: 523.25,
    soundRole: '도\' · C5',
    detail: '한 옥타브 높은 도 (523.3Hz)',
    mouth: { openness: 0.56, width: 0.74, roundness: 0.82, tongueLift: 0.2, tone: 'note' },
  },
  {
    code: 'Digit9',
    row: 0,
    category: 'note',
    primary: '9',
    secondary: 'D5',
    solfege: '높은레',
    noteName: 'D5',
    frequency: 587.33,
    soundRole: '레\' · D5',
    detail: '높은 레 음정 (587.3Hz)',
    mouth: { openness: 0.6, width: 0.95, roundness: 0.55, tongueLift: 0.3, tone: 'note' },
  },
  {
    code: 'Digit0',
    row: 0,
    category: 'note',
    primary: '0',
    secondary: 'E5',
    solfege: '높은미',
    noteName: 'E5',
    frequency: 659.25,
    soundRole: '미\' · E5',
    detail: '높은 미 음정 (659.3Hz)',
    mouth: { openness: 0.45, width: 1.15, roundness: 0.3, tongueLift: 0.45, tone: 'note' },
  },
];

export const HANGUL_ROW_1: KeyDefinition[] = [
  {
    code: 'KeyQ',
    row: 1,
    category: 'bilabial',
    primary: 'ㅂ',
    shiftPrimary: 'ㅃ',
    secondary: 'Q',
    soundRole: '입술 킥',
    detail: '양순 파열음 · 기계식 타건 + 묵직한 입술 킥',
    mouth: { openness: 0.14, width: 0.78, roundness: 0.2, tongueLift: 0.05, tone: 'vocal' },
  },
  {
    code: 'KeyW',
    row: 1,
    category: 'sibilant',
    primary: 'ㅈ',
    shiftPrimary: 'ㅉ',
    secondary: 'W',
    soundRole: '경구개 슬랩',
    detail: '파찰음 · 날카로운 스위치 + 혀면 스냅',
    mouth: { openness: 0.24, width: 1.02, roundness: 0.15, tongueLift: 0.75, tone: 'vocal' },
  },
  {
    code: 'KeyE',
    row: 1,
    category: 'alveolar',
    primary: 'ㄷ',
    shiftPrimary: 'ㄸ',
    secondary: 'E',
    soundRole: '혀끝 림샷',
    detail: '치조 파열음 · 혀끝 톡 튕기는 목탁 스냅',
    mouth: { openness: 0.28, width: 0.9, roundness: 0.25, tongueLift: 0.85, tone: 'vocal' },
  },
  {
    code: 'KeyR',
    row: 1,
    category: 'velar',
    primary: 'ㄱ',
    shiftPrimary: 'ㄲ',
    secondary: 'R',
    soundRole: '목울림 팝',
    detail: '연구개음 · 혀뿌리 탄성 물방울 톡',
    mouth: { openness: 0.38, width: 0.84, roundness: 0.45, tongueLift: 0.35, tone: 'vocal' },
  },
  {
    code: 'KeyT',
    row: 1,
    category: 'sibilant',
    primary: 'ㅅ',
    shiftPrimary: 'ㅆ',
    secondary: 'T',
    soundRole: '치찰 하이햇',
    detail: '마찰음 · 치아 사이 바람 빠지는 하이햇',
    mouth: { openness: 0.18, width: 1.1, roundness: 0.1, tongueLift: 0.6, tone: 'vocal' },
  },
  {
    code: 'KeyY',
    row: 1,
    category: 'vowel',
    primary: 'ㅛ',
    secondary: 'Y',
    soundRole: '요 포먼트',
    detail: '이중모음 · 부드러운 입술 오므림 공명',
    mouth: { openness: 0.52, width: 0.62, roundness: 0.92, tongueLift: 0.25, tone: 'vocal' },
  },
  {
    code: 'KeyU',
    row: 1,
    category: 'vowel',
    primary: 'ㅕ',
    secondary: 'U',
    soundRole: '여 포먼트',
    detail: '이중모음 · 이완된 열린 공명',
    mouth: { openness: 0.68, width: 0.86, roundness: 0.4, tongueLift: 0.2, tone: 'vocal' },
  },
  {
    code: 'KeyI',
    row: 1,
    category: 'vowel',
    primary: 'ㅑ',
    secondary: 'I',
    soundRole: '야 포먼트',
    detail: '이중모음 · 활짝 여는 밝은 공명',
    mouth: { openness: 0.88, width: 0.95, roundness: 0.35, tongueLift: 0.15, tone: 'vocal' },
  },
  {
    code: 'KeyO',
    row: 1,
    category: 'vowel',
    primary: 'ㅐ',
    shiftPrimary: 'ㅒ',
    secondary: 'O',
    soundRole: '애 포먼트',
    detail: '전설 모음 · 가로로 트인 밝은 발성',
    mouth: { openness: 0.62, width: 1.08, roundness: 0.2, tongueLift: 0.3, tone: 'vocal' },
  },
  {
    code: 'KeyP',
    row: 1,
    category: 'vowel',
    primary: 'ㅔ',
    shiftPrimary: 'ㅖ',
    secondary: 'P',
    soundRole: '에 포먼트',
    detail: '전설 모음 · 단정한 중저 개구 공명',
    mouth: { openness: 0.5, width: 1.05, roundness: 0.22, tongueLift: 0.38, tone: 'vocal' },
  },
];

export const HANGUL_ROW_2: KeyDefinition[] = [
  {
    code: 'KeyA',
    row: 2,
    category: 'bilabial',
    primary: 'ㅁ',
    secondary: 'A',
    soundRole: '입술 비음 험',
    detail: '양순 비음 · 다문 입술에서 울리는 따뜻한 험',
    mouth: { openness: 0.06, width: 0.86, roundness: 0.15, tongueLift: 0.05, tone: 'vocal' },
  },
  {
    code: 'KeyS',
    row: 2,
    category: 'alveolar',
    primary: 'ㄴ',
    secondary: 'S',
    soundRole: '혀끝 톡',
    detail: '치조 비음 · 혀끝이 윗잇몸을 두드리는 톡음',
    mouth: { openness: 0.22, width: 0.92, roundness: 0.2, tongueLift: 0.9, tone: 'vocal' },
  },
  {
    code: 'KeyD',
    row: 2,
    category: 'velar',
    primary: 'ㅇ',
    secondary: 'D',
    soundRole: '목청 공명',
    detail: '후두·비음 · 부드럽고 둥근 목청 바텀 공명',
    mouth: { openness: 0.44, width: 0.78, roundness: 0.65, tongueLift: 0.15, tone: 'vocal' },
  },
  {
    code: 'KeyF',
    row: 2,
    category: 'alveolar',
    primary: 'ㄹ',
    secondary: 'F',
    soundRole: '혀떨림 셰이커',
    detail: '유음 · 혀끝이 연속으로 굴러가는 3연타 셰이커',
    mouth: { openness: 0.34, width: 0.94, roundness: 0.3, tongueLift: 0.95, tone: 'vocal' },
  },
  {
    code: 'KeyG',
    row: 2,
    category: 'velar',
    primary: 'ㅎ',
    secondary: 'G',
    soundRole: '숨결 호기',
    detail: '후두 마찰음 · 입에서 부드럽게 번지는 숨소리',
    mouth: { openness: 0.56, width: 0.88, roundness: 0.5, tongueLift: 0.05, tone: 'vocal' },
  },
  {
    code: 'KeyH',
    row: 2,
    category: 'vowel',
    primary: 'ㅗ',
    secondary: 'H',
    soundRole: '오 포먼트',
    detail: '원순 모음 · 동그랗게 모아 부는 깊은 공명',
    mouth: { openness: 0.5, width: 0.56, roundness: 0.96, tongueLift: 0.15, tone: 'vocal' },
  },
  {
    code: 'KeyJ',
    row: 2,
    category: 'vowel',
    primary: 'ㅓ',
    secondary: 'J',
    soundRole: '어 포먼트',
    detail: '평순 모음 · 편안하게 벌어진 중모음 공명',
    mouth: { openness: 0.64, width: 0.82, roundness: 0.42, tongueLift: 0.15, tone: 'vocal' },
  },
  {
    code: 'KeyK',
    row: 2,
    category: 'vowel',
    primary: 'ㅏ',
    secondary: 'K',
    soundRole: '아 포먼트',
    detail: '저모음 · 가장 시원하게 열리는 중심 발성',
    mouth: { openness: 0.92, width: 0.92, roundness: 0.38, tongueLift: 0.05, tone: 'vocal' },
  },
  {
    code: 'KeyL',
    row: 2,
    category: 'vowel',
    primary: 'ㅣ',
    secondary: 'L',
    soundRole: '이 포먼트',
    detail: '전설 고모음 · 양옆으로 당겨지는 맑은 고음 공명',
    mouth: { openness: 0.26, width: 1.18, roundness: 0.1, tongueLift: 0.55, tone: 'vocal' },
  },
];

export const HANGUL_ROW_3: KeyDefinition[] = [
  {
    code: 'KeyZ',
    row: 3,
    category: 'velar',
    primary: 'ㅋ',
    secondary: 'Z',
    soundRole: '거친 목팝',
    detail: '거센 연구개음 · 톡 터지는 목울림 + 강한 기식',
    mouth: { openness: 0.48, width: 0.86, roundness: 0.45, tongueLift: 0.3, tone: 'vocal' },
  },
  {
    code: 'KeyX',
    row: 3,
    category: 'alveolar',
    primary: 'ㅌ',
    secondary: 'X',
    soundRole: '혀끝 스네어',
    detail: '거센 치조음 · 혀끝 파열과 타이트한 스네어',
    mouth: { openness: 0.36, width: 0.95, roundness: 0.25, tongueLift: 0.85, tone: 'vocal' },
  },
  {
    code: 'KeyC',
    row: 3,
    category: 'sibilant',
    primary: 'ㅊ',
    secondary: 'C',
    soundRole: '오픈 칙',
    detail: '거센 파찰음 · 시원하게 흩어지는 오픈 하이햇',
    mouth: { openness: 0.32, width: 1.06, roundness: 0.2, tongueLift: 0.7, tone: 'vocal' },
  },
  {
    code: 'KeyV',
    row: 3,
    category: 'bilabial',
    primary: 'ㅍ',
    secondary: 'V',
    soundRole: '입술 푸하',
    detail: '거센 양순음 · 입술에서 터지는 바람 파열 퍼커션',
    mouth: { openness: 0.3, width: 0.72, roundness: 0.5, tongueLift: 0.05, tone: 'vocal' },
  },
  {
    code: 'KeyB',
    row: 3,
    category: 'vowel',
    primary: 'ㅠ',
    secondary: 'B',
    soundRole: '유 포먼트',
    detail: '이중모음 · 좁고 둥근 입술의 깊은 울림',
    mouth: { openness: 0.32, width: 0.48, roundness: 1.0, tongueLift: 0.25, tone: 'vocal' },
  },
  {
    code: 'KeyN',
    row: 3,
    category: 'vowel',
    primary: 'ㅜ',
    secondary: 'N',
    soundRole: '우 포먼트',
    detail: '원순 고모음 · 앞으로 모은 저주파 입술 공명',
    mouth: { openness: 0.28, width: 0.46, roundness: 1.0, tongueLift: 0.15, tone: 'vocal' },
  },
  {
    code: 'KeyM',
    row: 3,
    category: 'vowel',
    primary: 'ㅡ',
    secondary: 'M',
    soundRole: '으 포먼트',
    detail: '평순 고모음 · 좁고 평평한 안정적 콧노래 공명',
    mouth: { openness: 0.18, width: 1.06, roundness: 0.12, tongueLift: 0.3, tone: 'vocal' },
  },
];

export const SPECIAL_KEYS: KeyDefinition[] = [
  {
    code: 'Backspace',
    row: 4,
    category: 'special',
    primary: '지우기',
    secondary: 'Backspace',
    soundRole: '흡기 클릭',
    detail: '짧게 숨을 들이마시는 역클릭 타건',
    mouth: { openness: 0.16, width: 0.7, roundness: 0.4, tongueLift: 0.1, tone: 'neutral' },
    widthUnits: 1.8,
  },
  {
    code: 'Space',
    row: 4,
    category: 'special',
    primary: '띄어쓰기',
    secondary: 'Space',
    soundRole: '바텀 떰프',
    detail: '스페이스바 스테빌라이저의 묵직한 저음 떰프',
    mouth: { openness: 0.2, width: 0.85, roundness: 0.5, tongueLift: 0.05, tone: 'neutral' },
    widthUnits: 4.8,
  },
  {
    code: 'Enter',
    row: 4,
    category: 'special',
    primary: '줄바꿈',
    secondary: 'Enter',
    soundRole: '종지 차임',
    detail: '줄바꿈 리턴 래치 + 부드러운 5도 마무리음',
    mouth: { openness: 0.48, width: 0.9, roundness: 0.6, tongueLift: 0.1, tone: 'note' },
    widthUnits: 2.0,
  },
];

export const ALL_KEY_MAP: Record<string, KeyDefinition> = [
  ...NUMBER_KEYS,
  ...HANGUL_ROW_1,
  ...HANGUL_ROW_2,
  ...HANGUL_ROW_3,
  ...SPECIAL_KEYS,
].reduce<Record<string, KeyDefinition>>((acc, item) => {
  acc[item.code] = item;
  return acc;
}, {});

export const CHAR_TO_KEY_MAP: Record<string, { keyDef: KeyDefinition; shift: boolean }> = (() => {
  const map: Record<string, { keyDef: KeyDefinition; shift: boolean }> = {};
  for (const keyDef of [...NUMBER_KEYS, ...HANGUL_ROW_1, ...HANGUL_ROW_2, ...HANGUL_ROW_3]) {
    map[keyDef.primary] = { keyDef, shift: false };
    if (keyDef.shiftPrimary) {
      map[keyDef.shiftPrimary] = { keyDef, shift: true };
    }
    // Also map lowercase/uppercase English QWERTY characters for non-Korean IME mode if needed
    if (keyDef.category !== 'note') {
      map[keyDef.secondary.toLowerCase()] = { keyDef, shift: false };
      map[keyDef.secondary.toUpperCase()] = { keyDef, shift: true };
    }
  }
  return map;
})();

export function getResolvedJamo(keyDef: KeyDefinition, shiftPressed: boolean): string {
  if (shiftPressed && keyDef.shiftPrimary) {
    return keyDef.shiftPrimary;
  }
  return keyDef.primary;
}

// --- Hangul 2-Bulsik Syllable Composition Helper for Virtual Keyboard Input ---

const CHOSEONG_LIST = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

const JUNGSEONG_LIST = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
];

const JONGSEONG_LIST = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

const COMPOUND_VOWELS: Record<string, string> = {
  'ㅗㅏ': 'ㅘ',
  'ㅗㅐ': 'ㅙ',
  'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ',
  'ㅜㅔ': 'ㅞ',
  'ㅜㅣ': 'ㅟ',
  'ㅡㅣ': 'ㅢ',
};

const COMPOUND_FINALS: Record<string, string> = {
  'ㄱㅅ': 'ㄳ',
  'ㄴㅈ': 'ㄵ',
  'ㄴㅎ': 'ㄶ',
  'ㄹㄱ': 'ㄺ',
  'ㄹㅁ': 'ㄻ',
  'ㄹㅂ': 'ㄼ',
  'ㄹㅅ': 'ㄽ',
  'ㄹㅌ': 'ㄾ',
  'ㄹㅍ': 'ㄿ',
  'ㄹㅎ': 'ㅀ',
  'ㅂㅅ': 'ㅄ',
};

const SPLIT_COMPOUND_FINALS: Record<string, [string, string]> = {
  'ㄳ': ['ㄱ', 'ㅅ'],
  'ㄵ': ['ㄴ', 'ㅈ'],
  'ㄶ': ['ㄴ', 'ㅎ'],
  'ㄺ': ['ㄹ', 'ㄱ'],
  'ㄻ': ['ㄹ', 'ㅁ'],
  'ㄼ': ['ㄹ', 'ㅂ'],
  'ㄽ': ['ㄹ', 'ㅅ'],
  'ㄾ': ['ㄹ', 'ㅌ'],
  'ㄿ': ['ㄹ', 'ㅍ'],
  'ㅀ': ['ㄹ', 'ㅎ'],
  'ㅄ': ['ㅂ', 'ㅅ'],
};

const SPLIT_COMPOUND_VOWELS: Record<string, [string, string]> = {
  'ㅘ': ['ㅗ', 'ㅏ'],
  'ㅙ': ['ㅗ', 'ㅐ'],
  'ㅚ': ['ㅗ', 'ㅣ'],
  'ㅝ': ['ㅜ', 'ㅓ'],
  'ㅞ': ['ㅜ', 'ㅔ'],
  'ㅟ': ['ㅜ', 'ㅣ'],
  'ㅢ': ['ㅡ', 'ㅣ'],
};

function composeHangulChar(choIdx: number, jungIdx: number, jongIdx = 0): string {
  return String.fromCharCode(0xac00 + choIdx * 21 * 28 + jungIdx * 28 + jongIdx);
}

export function decomposeHangulChar(
  ch: string
): { cho: string; jung: string; jong: string } | null {
  if (!ch) return null;
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const offset = code - 0xac00;
    const choIdx = Math.floor(offset / (21 * 28));
    const jungIdx = Math.floor((offset % (21 * 28)) / 28);
    const jongIdx = offset % 28;
    return {
      cho: CHOSEONG_LIST[choIdx],
      jung: JUNGSEONG_LIST[jungIdx],
      jong: JONGSEONG_LIST[jongIdx],
    };
  }
  return null;
}

export const CONSONANT_SPEECH_MAP: Record<string, string> = {
  'ㄱ': '그',
  'ㄲ': '끄',
  'ㄴ': '느',
  'ㄷ': '드',
  'ㄸ': '뜨',
  'ㄹ': '르',
  'ㅁ': '므',
  'ㅂ': '브',
  'ㅃ': '쁘',
  'ㅅ': '스',
  'ㅆ': '쓰',
  'ㅇ': '응',
  'ㅈ': '즈',
  'ㅉ': '쯔',
  'ㅊ': '츠',
  'ㅋ': '크',
  'ㅌ': '트',
  'ㅍ': '프',
  'ㅎ': '흐',
};

export interface HangulSpeechTarget {
  /** Text to speak (e.g. "가", "한", "아", "그") */
  speakText: string;
  /** True if only a single consonant was typed so far (before vowel) */
  isStandaloneConsonant: boolean;
  /** Decomposed parts if it is a syllable */
  cho: string | null;
  jung: string | null;
  jong: string | null;
  /** KeyDefinition matching the vowel or consonant for mouth visualization */
  visualKeyDef: KeyDefinition | null;
}

/**
 * Extracts the exact Hangul syllable or jamo that was just typed/composed
 * so typing "가" speaks "가", typing "한" speaks "한", etc.
 */
export function extractChangedHangulForSpeech(
  prevText: string,
  nextText: string,
  cursorIndex?: number
): HangulSpeechTarget | null {
  if (!nextText || nextText.length < prevText.length) {
    return null;
  }

  const targetIdx =
    typeof cursorIndex === 'number' && cursorIndex > 0 && cursorIndex <= nextText.length
      ? cursorIndex - 1
      : nextText.length - 1;
  const lastNext = nextText[targetIdx];
  const lastPrev = prevText[Math.min(targetIdx, Math.max(0, prevText.length - 1))] ?? '';

  // Ignore trailing space, newline, punctuation, or digits
  if (!lastNext || /[\s0-9.,!?;:'"()\-_]/.test(lastNext)) {
    return null;
  }

  // Case 1: Composed Hangul syllable (가..힣)
  const parts = decomposeHangulChar(lastNext);
  if (parts) {
    // Only skip if syllable didn't change at all (e.g., cursor/unrelated edit)
    if (nextText === prevText) return null;

    // Visual mouth shape follows vowel (unless closed bilabial final ㅁ)
    const baseVowel = SPLIT_COMPOUND_VOWELS[parts.jung]?.[1] ?? parts.jung;
    const visualKeyDef =
      CHAR_TO_KEY_MAP[baseVowel]?.keyDef ??
      CHAR_TO_KEY_MAP[parts.cho]?.keyDef ??
      null;

    return {
      speakText: lastNext,
      isStandaloneConsonant: false,
      cho: parts.cho,
      jung: parts.jung,
      jong: parts.jong || null,
      visualKeyDef,
    };
  }

  // Case 2: Standalone Hangul consonant (ㄱ..ㅎ)
  if (CONSONANT_SPEECH_MAP[lastNext]) {
    if (lastNext === lastPrev && nextText.length === prevText.length) return null;
    return {
      speakText: CONSONANT_SPEECH_MAP[lastNext],
      isStandaloneConsonant: true,
      cho: lastNext,
      jung: null,
      jong: null,
      visualKeyDef: CHAR_TO_KEY_MAP[lastNext]?.keyDef ?? null,
    };
  }

  // Case 3: Standalone Hangul vowel (ㅏ..ㅣ)
  if (JUNGSEONG_LIST.includes(lastNext)) {
    const baseVowel = SPLIT_COMPOUND_VOWELS[lastNext]?.[1] ?? lastNext;
    return {
      speakText: lastNext,
      isStandaloneConsonant: false,
      cho: null,
      jung: lastNext,
      jong: null,
      visualKeyDef: CHAR_TO_KEY_MAP[baseVowel]?.keyDef ?? null,
    };
  }

  return null;
}

/**
 * Fallback detector for mobile / IME environments where keydown e.code is missing or Unidentified.
 * Infers the exact newly typed Hangul jamo, digit, or special key by comparing text before & after input.
 */
export function detectTypedKeyFromTextDiff(
  prevText: string,
  nextText: string,
  inputData?: string | null
): { keyDef: KeyDefinition; shift: boolean } | null {
  // 1. Direct single character from InputEvent.data (if it's a jamo or digit)
  if (inputData && inputData.length === 1) {
    if (inputData === ' ') return { keyDef: ALL_KEY_MAP.Space, shift: false };
    if (inputData === '\n') return { keyDef: ALL_KEY_MAP.Enter, shift: false };
    if (CHAR_TO_KEY_MAP[inputData]) return CHAR_TO_KEY_MAP[inputData];
  }

  if (nextText.length < prevText.length) {
    return { keyDef: ALL_KEY_MAP.Backspace, shift: false };
  }

  const lastNext = nextText[nextText.length - 1];
  const lastPrev = prevText[prevText.length - 1] ?? '';

  if (!lastNext) return null;
  if (lastNext === ' ' && nextText.length > prevText.length) {
    return { keyDef: ALL_KEY_MAP.Space, shift: false };
  }
  if (lastNext === '\n' && nextText.length > prevText.length) {
    return { keyDef: ALL_KEY_MAP.Enter, shift: false };
  }

  // If the last character itself is a single jamo or digit
  if (CHAR_TO_KEY_MAP[lastNext]) {
    return CHAR_TO_KEY_MAP[lastNext];
  }

  // Check if lastNext is a composed Hangul syllable
  const nextParts = decomposeHangulChar(lastNext);
  if (!nextParts) return null;

  const prevParts = decomposeHangulChar(lastPrev);

  let inferredJamo: string | null = null;

  if (nextText.length === prevText.length) {
    // Same string length -> updated the trailing syllable in-place
    if (prevParts) {
      if (nextParts.jong && nextParts.jong !== prevParts.jong) {
        const splitFinal = SPLIT_COMPOUND_FINALS[nextParts.jong];
        inferredJamo = splitFinal ? splitFinal[1] : nextParts.jong;
      } else if (nextParts.jung !== prevParts.jung) {
        const splitVowel = SPLIT_COMPOUND_VOWELS[nextParts.jung];
        inferredJamo = splitVowel ? splitVowel[1] : nextParts.jung;
      } else {
        inferredJamo = nextParts.jung;
      }
    } else {
      // e.g. 'ㅎ' -> '하'
      inferredJamo = nextParts.jung;
    }
  } else {
    // Length increased: either new syllable started with cho+jung (e.g. '한' -> '하느' from 'ㅡ'),
    // or a standalone syllable was appended.
    if (prevParts && prevParts.jong && nextText.length === prevText.length + 1) {
      inferredJamo = nextParts.jung;
    } else if (nextParts.jong) {
      const splitFinal = SPLIT_COMPOUND_FINALS[nextParts.jong];
      inferredJamo = splitFinal ? splitFinal[1] : nextParts.jong;
    } else if (nextParts.jung) {
      inferredJamo = nextParts.jung;
    } else {
      inferredJamo = nextParts.cho;
    }
  }

  if (inferredJamo && CHAR_TO_KEY_MAP[inferredJamo]) {
    return CHAR_TO_KEY_MAP[inferredJamo];
  }
  return null;
}

export function appendVirtualInput(currentText: string, char: string): string {
  if (!currentText) return char;

  const isConsonant = CHOSEONG_LIST.includes(char);
  const isVowel = JUNGSEONG_LIST.includes(char);
  if (!isConsonant && !isVowel) {
    return currentText + char;
  }

  const lastChar = currentText[currentText.length - 1];
  const lastCode = lastChar.charCodeAt(0);
  const prefix = currentText.slice(0, -1);

  // Case 1: Last char is a single choseong consonant + incoming vowel -> combine syllable
  const singleChoIdx = CHOSEONG_LIST.indexOf(lastChar);
  if (singleChoIdx !== -1 && isVowel) {
    const jungIdx = JUNGSEONG_LIST.indexOf(char);
    return prefix + composeHangulChar(singleChoIdx, jungIdx, 0);
  }

  // Case 2: Last char is a single vowel + incoming vowel -> compound vowel
  const singleJungIdx = JUNGSEONG_LIST.indexOf(lastChar);
  if (singleJungIdx !== -1 && isVowel) {
    const combined = COMPOUND_VOWELS[lastChar + char];
    if (combined) {
      return prefix + combined;
    }
  }

  // Case 3: Last char is a composed Hangul syllable
  if (lastCode >= 0xac00 && lastCode <= 0xd7a3) {
    const offset = lastCode - 0xac00;
    const choIdx = Math.floor(offset / (21 * 28));
    const jungIdx = Math.floor((offset % (21 * 28)) / 28);
    const jongIdx = offset % 28;

    if (jongIdx === 0) {
      if (isVowel) {
        const curVowel = JUNGSEONG_LIST[jungIdx];
        const combinedVowel = COMPOUND_VOWELS[curVowel + char];
        if (combinedVowel) {
          return prefix + composeHangulChar(choIdx, JUNGSEONG_LIST.indexOf(combinedVowel), 0);
        }
        return currentText + char;
      }
      if (isConsonant) {
        const nextJongIdx = JONGSEONG_LIST.indexOf(char);
        if (nextJongIdx > 0) {
          return prefix + composeHangulChar(choIdx, jungIdx, nextJongIdx);
        }
        return currentText + char;
      }
    } else {
      const curJong = JONGSEONG_LIST[jongIdx];
      if (isConsonant) {
        const combinedFinal = COMPOUND_FINALS[curJong + char];
        if (combinedFinal) {
          return prefix + composeHangulChar(choIdx, jungIdx, JONGSEONG_LIST.indexOf(combinedFinal));
        }
        return currentText + char;
      }
      if (isVowel) {
        const jungNewIdx = JUNGSEONG_LIST.indexOf(char);
        const splitPair = SPLIT_COMPOUND_FINALS[curJong];
        if (splitPair) {
          const [stayFinal, moveCho] = splitPair;
          const prevSyllable = composeHangulChar(choIdx, jungIdx, JONGSEONG_LIST.indexOf(stayFinal));
          const nextSyllable = composeHangulChar(CHOSEONG_LIST.indexOf(moveCho), jungNewIdx, 0);
          return prefix + prevSyllable + nextSyllable;
        }
        const moveChoIdx = CHOSEONG_LIST.indexOf(curJong);
        if (moveChoIdx !== -1) {
          const prevSyllable = composeHangulChar(choIdx, jungIdx, 0);
          const nextSyllable = composeHangulChar(moveChoIdx, jungNewIdx, 0);
          return prefix + prevSyllable + nextSyllable;
        }
      }
    }
  }

  return currentText + char;
}

export function backspaceVirtualInput(currentText: string): string {
  if (!currentText) return '';
  const lastChar = currentText[currentText.length - 1];
  const lastCode = lastChar.charCodeAt(0);
  const prefix = currentText.slice(0, -1);

  if (lastCode >= 0xac00 && lastCode <= 0xd7a3) {
    const offset = lastCode - 0xac00;
    const choIdx = Math.floor(offset / (21 * 28));
    const jungIdx = Math.floor((offset % (21 * 28)) / 28);
    const jongIdx = offset % 28;

    if (jongIdx > 0) {
      const curJong = JONGSEONG_LIST[jongIdx];
      const splitFinal = SPLIT_COMPOUND_FINALS[curJong];
      if (splitFinal) {
        return prefix + composeHangulChar(choIdx, jungIdx, JONGSEONG_LIST.indexOf(splitFinal[0]));
      }
      return prefix + composeHangulChar(choIdx, jungIdx, 0);
    }

    const curJung = JUNGSEONG_LIST[jungIdx];
    const splitVowel = SPLIT_COMPOUND_VOWELS[curJung];
    if (splitVowel) {
      return prefix + composeHangulChar(choIdx, JUNGSEONG_LIST.indexOf(splitVowel[0]), 0);
    }
    return prefix + CHOSEONG_LIST[choIdx];
  }

  return prefix;
}
