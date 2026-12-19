import { Platform, TextStyle, ViewStyle } from 'react-native';

/** 일소장 톤 (2안 · 연한 크림 틴트 + 화이트 카드 + 바이브런트 오렌지) */
export const color = {
  bg: '#FFF5EB',
  surface: '#FFFFFF',
  surfaceAlt: '#FFF9F3',
  surfaceSunken: '#F9EEE3',

  ink: '#1F242B',
  inkSoft: '#4B525A',
  muted: '#8C9098',

  line: '#F0E4D8',
  lineStrong: '#E3D2C1',

  brand: '#FF6B00',
  brandDeep: '#D95A00',
  brandSoft: '#FFF1E6',

  accent: '#FF6B00',
  accentDark: '#C94F00',
  accentSoft: '#FFF1E6',

  green: '#0E9F6E',
  greenSoft: '#E6F7F1',

  blue: '#2563EB',
  blueSoft: '#EAF0FF',

  amber: '#B45309',
  amberSoft: '#FFF6E5',

  red: '#D92D20',
  redSoft: '#FEECEB',

  purple: '#7A5AF8',
  purpleSoft: '#F1EDFF',
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const space = {
  x1: 4,
  x2: 8,
  x3: 12,
  x4: 16,
  x5: 20,
  x6: 24,
  x7: 32,
} as const;

export const font = {
  h1: { fontSize: 24, fontWeight: '800', letterSpacing: -0.6 } as TextStyle,
  h2: { fontSize: 19, fontWeight: '800', letterSpacing: -0.4 } as TextStyle,
  h3: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 } as TextStyle,
  body: { fontSize: 14.5, fontWeight: '500', lineHeight: 21 } as TextStyle,
  small: { fontSize: 12.5, fontWeight: '500', lineHeight: 18 } as TextStyle,
  tiny: { fontSize: 11, fontWeight: '600' } as TextStyle,
  number: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5 } as TextStyle,
} as const;

export const shadow = {
  card: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#B9835A',
      shadowOpacity: 0.12,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    android: { elevation: 2 },
    web: { boxShadow: '0 4px 14px rgba(191,138,96,0.12)' } as ViewStyle,
    default: {},
  }) as ViewStyle,
  sheet: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#3A2412',
      shadowOpacity: 0.18,
      shadowRadius: 28,
      shadowOffset: { width: 0, height: -6 },
    },
    android: { elevation: 12 },
    web: { boxShadow: '0 -10px 40px rgba(58,36,18,0.20)' } as ViewStyle,
    default: {},
  }) as ViewStyle,
  tabBar: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#B9835A',
      shadowOpacity: 0.10,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: -2 },
    },
    android: { elevation: 8 },
    web: { boxShadow: '0 -2px 18px rgba(191,138,96,0.12)' } as ViewStyle,
    default: {},
  }) as ViewStyle,
  fab: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#C94F00',
      shadowOpacity: 0.32,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 8 },
    web: { boxShadow: '0 8px 20px rgba(201,79,0,0.30)' } as ViewStyle,
    default: {},
  }) as ViewStyle,
};

/** 필터/뱃지 색 조합 */
export type Tone = 'accent' | 'green' | 'blue' | 'gray' | 'amber' | 'red' | 'navy' | 'purple';

export const toneStyles: Record<Tone, { bg: string; fg: string; border: string }> = {
  accent: { bg: color.accentSoft, fg: color.accentDark, border: '#FFD9C2' },
  green: { bg: color.greenSoft, fg: color.green, border: '#BFEBDC' },
  blue: { bg: color.blueSoft, fg: color.blue, border: '#CFDCFF' },
  gray: { bg: color.surfaceSunken, fg: color.inkSoft, border: color.line },
  amber: { bg: color.amberSoft, fg: color.amber, border: '#F8E0B6' },
  red: { bg: color.redSoft, fg: color.red, border: '#F7CFCB' },
  navy: { bg: color.brandSoft, fg: color.accentDark, border: '#FFD9C2' },
  purple: { bg: color.purpleSoft, fg: color.purple, border: '#DED5FF' },
};
