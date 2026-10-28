import { render, screen, userEvent } from '@testing-library/react-native';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { LanguageToggle } from '@/features/settings/LanguageToggle';
import i18n, { setAppLanguage } from '@/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';

function Harness() {
  const { t } = useTranslation();
  return (
    <>
      <Text>{t('settings.title')}</Text>
      <LanguageToggle onChange={(language) => void setAppLanguage(language)} />
    </>
  );
}

describe('LanguageToggle', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
  });

  it('defaults to Indonesian and switches the UI to English', async () => {
    const user = userEvent.setup();
    await render(<Harness />);
    expect(screen.getByText('Pengaturan')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Bahasa Indonesia' })).toBeChecked();

    await user.press(screen.getByRole('radio', { name: 'English' }));

    expect(await screen.findByText('Settings')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(await AsyncStorage.getItem('app.language')).toBe('en');
  });
});
