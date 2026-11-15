import { useTranslation } from 'react-i18next';

import { Screen } from '@/components';
import { useDocumentTitle } from '@/lib/useDocumentTitle';

import { AccountPage } from './AccountPage';

/** Akun for students and canteen staff (DESIGN.md section 06). */
export function SettingsScreen() {
  const { t } = useTranslation();
  useDocumentTitle(t('settings.account'));
  return (
    <Screen>
      <AccountPage />
    </Screen>
  );
}
