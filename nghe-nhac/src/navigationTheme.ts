// Colors the navigation itself uses, for example behind screens that slide.
import { DarkTheme, type Theme } from 'expo-router';

import { colors } from './theme';

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.sheet,
    text: colors.text,
    border: colors.border,
  },
};

/** For screens inside a tab, where the picture behind the tabs should show through. */
export const seeThroughTheme: Theme = {
  ...navigationTheme,
  colors: { ...navigationTheme.colors, background: 'transparent' },
};
