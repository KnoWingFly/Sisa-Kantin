import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

import { saveThemePreference, type ThemePreference } from './preference';
import {
  buildTypography,
  darkColors,
  elevation,
  floating,
  barShadow,
  dockShadow,
  layout,
  lightColors,
  motion,
  opacity,
  radius,
  spacing,
  type ColorTokens,
} from './tokens';

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  scheme: ColorScheme;
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  layout: typeof layout;
  motion: typeof motion;
  opacity: typeof opacity;
  type: ReturnType<typeof buildTypography>;
  /** Card elevation for the current scheme (flat in light, hairline in dark). */
  elevation: (typeof elevation)[ColorScheme];
  /** The one floating card per screen. */
  floating: (typeof floating)[ColorScheme];
  /** Upward shadow under the bottom bar. */
  barShadow: (typeof barShadow)[ColorScheme];
  /** Shadow under the floating navigation dock. */
  dockShadow: (typeof dockShadow)[ColorScheme];
};

const themeCache = new Map<string, Theme>();

/** Returns a stable theme object per scheme and font state, so style caches can key on it. */
export function getTheme(scheme: ColorScheme, fontsLoaded: boolean): Theme {
  const key = `${scheme}:${fontsLoaded ? 'fonts' : 'system'}`;
  let theme = themeCache.get(key);
  if (!theme) {
    theme = {
      scheme,
      colors: scheme === 'dark' ? darkColors : lightColors,
      spacing,
      radius,
      layout,
      motion,
      opacity,
      type: buildTypography(fontsLoaded),
      elevation: elevation[scheme],
      floating: floating[scheme],
      barShadow: barShadow[scheme],
      dockShadow: dockShadow[scheme],
    };
    themeCache.set(key, theme);
  }
  return theme;
}

type ThemeContextValue = {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

type ThemeProviderProps = PropsWithChildren<{
  initialPreference: ThemePreference;
  fontsLoaded: boolean;
}>;

export function ThemeProvider({ initialPreference, fontsLoaded, children }: ThemeProviderProps) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(initialPreference);
  const scheme: ColorScheme =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const theme = getTheme(scheme, fontsLoaded);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void saveThemePreference(next);
  }, []);

  useEffect(() => {
    applyWebDocumentTheme(theme);
  }, [theme]);

  const value = useMemo(
    () => ({ theme, preference, setPreference }),
    [theme, preference, setPreference],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Renders children in a fixed scheme without touching the saved preference or the page
 * (used by the dev component gallery to show light and dark side by side).
 */
export function ThemeScope({ scheme, children }: PropsWithChildren<{ scheme: ColorScheme }>) {
  const parent = useContext(ThemeContext);
  const fontsLoaded = parent?.theme.type.body.fontFamily !== undefined;
  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: getTheme(scheme, fontsLoaded),
      preference: parent?.preference ?? 'system',
      setPreference: parent?.setPreference ?? (() => undefined),
    }),
    [scheme, fontsLoaded, parent],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Falls back to the light theme outside a provider (isolated component tests). */
export function useTheme(): Theme {
  return useContext(ThemeContext)?.theme ?? getTheme('light', false);
}

export function useThemePreference(): Pick<ThemeContextValue, 'preference' | 'setPreference'> {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemePreference must be used inside ThemeProvider');
  return { preference: ctx.preference, setPreference: ctx.setPreference };
}

/**
 * Creates a hook that returns a StyleSheet built from the current theme. Each theme gets its own
 * cached sheet, so switching themes never rebuilds styles more than once.
 */
type StyleObject = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends StyleObject>(factory: (theme: Theme) => S & StyleObject) {
  const cache = new WeakMap<Theme, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const theme = useTheme();
    let sheet = cache.get(theme);
    if (!sheet) {
      sheet = StyleSheet.create(factory(theme));
      cache.set(theme, sheet);
    }
    return sheet;
  };
}

/** Web: page background, native form controls, browser chrome color and the focus ring follow the theme. */
function applyWebDocumentTheme(theme: Theme) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.colorScheme = theme.scheme;
  root.style.backgroundColor = theme.colors.bg;
  root.style.setProperty('--focus-ring', theme.colors.primaryBright);
  root.setAttribute('translate', 'no');
  root.classList.add('notranslate');
  if (document.body) {
    document.body.style.backgroundColor = theme.colors.bg;
    document.body.classList.add('notranslate');
  }
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = theme.scheme === 'dark' ? theme.colors.bg : theme.colors.primary;

  let googleMeta = document.querySelector<HTMLMetaElement>('meta[name="google"]');
  if (!googleMeta) {
    googleMeta = document.createElement('meta');
    googleMeta.name = 'google';
    googleMeta.content = 'notranslate';
    document.head.appendChild(googleMeta);
  }
}
