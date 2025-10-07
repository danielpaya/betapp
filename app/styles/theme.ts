// añade a tu tipo Theme
export type Theme = {
  background: string;
  card: string;
  text: string;
  subtext: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  divider: string;
  accent: string;
  danger: string;
  coinbg: string;
  isDark: boolean;        // <- NUEVO
};

// en lightTheme
export const lightTheme: Theme = {
  background: '#F3F4F6',
  card: '#FFFFFF',
  text: '#0F172A',
  subtext: '#6B7280',
  primary: '#437057',
  primaryDark: '#2F5249',
  primarySoft: '#97B067',
  divider: '#E5E7EB',
  accent: '#F59E0B',
  danger: '#DC2626',
  coinbg: '#EAB308',
  isDark: false,          // <- NUEVO
};

// en darkTheme
export const darkTheme: Theme = {
  background: '#0f1a2a',
  card: '#13223a',
  text: '#E5E7EB',
  subtext: '#9CA3AF',
  primary: '#97B067',
  primaryDark: '#70915c',
  primarySoft: '#8fb378',
  divider: '#1f2d46',
  accent: '#F59E0B',
  danger: '#F87171',
  coinbg: '#977c0dff',
  isDark: true,           // <- NUEVO
};
