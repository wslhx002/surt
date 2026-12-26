export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceSoft: string;
  ink: string;
  muted: string;
  subtle: string;
  primary: string;
  primaryDark: string;
  border: string;
  borderStrong: string;
  danger: string;
  dangerSoft: string;
  success: string;
  code: string;
  onPrimary: string;
  controlTrack: string;
  controlThumb: string;
}

export const lightColors: ThemeColors = {
  background: '#F5F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#FAFAFD',
  surfaceSoft: '#ECECFF',
  ink: '#191B26',
  muted: '#73788C',
  subtle: '#8B90A2',
  primary: '#5B5FEF',
  primaryDark: '#4649D6',
  border: '#E4E6EF',
  borderStrong: '#CFD3E2',
  danger: '#CF4255',
  dangerSoft: '#FFF0F2',
  success: '#168A72',
  code: '#222532',
  onPrimary: '#FFFFFF',
  controlTrack: '#E9EBF3',
  controlThumb: '#FFFFFF',
};

export const darkColors: ThemeColors = {
  background: '#15171F',
  surface: '#232733',
  surfaceAlt: '#1D202A',
  surfaceSoft: '#2B3040',
  ink: '#F2F3F8',
  muted: '#8A90A3',
  subtle: '#9AA0B2',
  primary: '#7C93FF',
  primaryDark: '#6279E8',
  border: '#2F3442',
  borderStrong: '#4A5165',
  danger: '#D18A7C',
  dangerSoft: '#33262B',
  success: '#4FBF9F',
  code: '#101218',
  onPrimary: '#FFFFFF',
  controlTrack: '#2A2E3B',
  controlThumb: '#3D4354',
};

export const DEFAULT_THEME_MODE: ThemeMode = 'dark';

export function getThemeColors(mode: ThemeMode): ThemeColors {
  return mode === 'dark' ? darkColors : lightColors;
}
