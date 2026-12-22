// Black-green look with mint accents for the whole app.
export const colors = {
  /** Almost black. The picture behind the tabs (AppBackdrop) fades into it. */
  background: '#030907',
  /** The tab bar, and screens that slide over the others: lighter, so their edge shows. */
  sheet: '#091611',
  /** Song rows, cards and text fields. */
  card: '#0D1814',
  cardPressed: '#15261F',
  border: '#293D35',
  /** Mint, for icons and labels of buttons and for whatever is selected or moving. */
  primary: '#53E9B4',
  /** Text and icons on mint. */
  onPrimary: '#04140E',
  /** Dark green behind mint icons and labels, and the thin line around it. */
  primarySoft: '#07291E',
  primaryBorder: '#14533D',
  /** The lit edge of the mini player. */
  primaryEdge: '#2C8A69',
  /** The part of a progress bar still to come. */
  track: '#1E5F47',
  /** Behind the music note of a song without a cover. */
  coverTile: '#152F24',
  text: '#FFFFFF',
  textSecondary: '#AEB8B4',
  /** Icons and labels that are not selected, and dark buttons. */
  icon: '#D3DAD7',
  /** Only for placeholders and decoration, too dark for text people need to read. */
  textMuted: '#74827C',
  warning: '#FBBF24',
  danger: '#FF8A8A',
  /** Dark red behind error messages. */
  dangerSoft: '#2B1214',
} as const;

export const gradients = {
  /** Main buttons, from top to bottom. White labels sit in the middle, where it is dark enough. */
  button: ['#4DB08D', '#2A8563', '#1A7152', '#13704E'],
  /** Mini player, from left to right. */
  bar: ['#0D2A1F', '#081511'],
} as const;

/** Song backgrounds are made dark enough for text at this opacity (see color/palette.ts). */
export const SECONDARY_TEXT_OPACITY = 0.85;

/** White text and controls on a song's own background color (Now Playing and lyrics). */
export const onColor = {
  text: '#FFFFFF',
  textSecondary: `rgba(255, 255, 255, ${SECONDARY_TEXT_OPACITY})`,
  /** Opacity of lyric lines not sung yet. */
  lineUpcoming: 0.6,
  /** Opacity of lyric lines already sung. */
  linePast: 0.5,
  pill: 'rgba(255, 255, 255, 0.18)',
  track: 'rgba(255, 255, 255, 0.3)',
  /** Solid white buttons, and the text on them. */
  button: '#FFFFFF',
  buttonText: '#0F172A',
} as const;

/** Where a control sits: on the app's own dark screens, or on a song's color. */
export type Surface = 'app' | 'color';

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const shadows = {
  /** Mint light around things that float over the dark. */
  glow: {
    shadowColor: '#2BD69A',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  cover: {
    shadowColor: '#000000',
    shadowOpacity: 0.4,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
} as const;
