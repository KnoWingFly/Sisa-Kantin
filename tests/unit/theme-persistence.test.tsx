import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import '@/i18n';

import { ThemeToggle } from '@/features/settings/ThemeToggle';
import { loadThemePreference, THEME_STORAGE_KEY } from '@/theme/preference';
import { ThemeProvider, useTheme } from '@/theme';

function Probe() {
  const theme = useTheme();
  return <Text testID="scheme">{`${theme.scheme} ${theme.colors.bg}`}</Text>;
}

function Harness({ initial }: { initial: 'system' | 'light' | 'dark' }) {
  return (
    <ThemeProvider initialPreference={initial} fontsLoaded={false}>
      <ThemeToggle />
      <Probe />
    </ThemeProvider>
  );
}

describe('theme preference', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('switches to dark, applies dark tokens and saves the choice on the device', async () => {
    const user = userEvent.setup();
    await render(<Harness initial="light" />);
    expect(screen.getByTestId('scheme')).toHaveTextContent('light #F4F7FD');
    expect(screen.getByRole('radio', { name: 'Terang' })).toBeChecked();

    await user.press(screen.getByRole('radio', { name: 'Gelap' }));

    expect(screen.getByTestId('scheme')).toHaveTextContent('dark #0B0D11');
    expect(screen.getByRole('radio', { name: 'Gelap' })).toBeChecked();
    expect(await AsyncStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(await loadThemePreference()).toBe('dark');
  });

  it('restores a saved preference on the next start', async () => {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const initial = await loadThemePreference();
    await render(<Harness initial={initial} />);
    expect(screen.getByTestId('scheme')).toHaveTextContent('dark #0B0D11');
  });

  it('falls back to the system setting when nothing valid is stored', async () => {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(await loadThemePreference()).toBe('system');
    await AsyncStorage.removeItem(THEME_STORAGE_KEY);
    expect(await loadThemePreference()).toBe('system');
  });
});
