/**
 * Baatein color palette (black & white, matching the logo).
 * Every color used by screens comes from here so Light/Dark can switch.
 */

export const lightPalette = {
  // surfaces
  background: '#FAFAFA',
  surface: '#FFFFFF',
  // text
  foreground: '#171717',
  gray800: '#262626',
  gray700: '#404040',
  gray600: '#525252',
  gray500: '#737373',
  gray400: '#A3A3A3',
  // fills and lines
  gray300: '#D4D4D4',
  gray200: '#E5E5E5',
  gray100: '#F5F5F5',
  // brand: black in light, white in dark
  primary: '#111111',
  onPrimary: '#FFFFFF',
  // status
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',
  success: '#16A34A',
  successSoft: '#DCFCE7',
};

export type Palette = { [K in keyof typeof lightPalette]: string };

export const darkPalette: Palette = {
  background: '#0A0A0A',
  surface: '#141414',
  foreground: '#FAFAFA',
  gray800: '#E5E5E5',
  gray700: '#D4D4D4',
  gray600: '#B8B8B8',
  gray500: '#A3A3A3',
  gray400: '#737373',
  gray300: '#3D3D3D',
  gray200: '#2A2A2A',
  gray100: '#1F1F1F',
  primary: '#FFFFFF',
  onPrimary: '#0A0A0A',
  danger: '#F87171',
  dangerSoft: '#2A1414',
  dangerBorder: '#5C2626',
  success: '#4ADE80',
  successSoft: '#10261A',
};
