/** Tokens do design "Memórias" — os mesmos de src/index.css na versão web. */
export const colors = {
  cream: '#F5EAD8',
  sand: '#EBDDC5',
  ink: '#201E1D',
  terra: '#C67139',
  terraText: '#8F5129',
  sage: '#7A8A5E',
  sageText: '#586444',
  sageSoft: '#DCE3CC',
  terraSoft: '#F3DCC9',
  divider: '#E0D3BE',
  paper: '#FFF9F0',
  muted: '#6B6156',
  book: '#F0E3CE',
  white: '#FFFFFF',
  overlay: 'rgba(32,30,29,0.45)',
} as const;

export const fonts = {
  display: 'Baloo2_600SemiBold',
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
} as const;

export const radius = {
  card: 28,
  field: 16,
  pill: 999,
} as const;

export const space = (n: number) => n * 4;
