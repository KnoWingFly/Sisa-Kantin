import { useTranslation } from 'react-i18next';

import { AccountPage } from '@/features/settings/AccountPage';

import { AdminPage } from './AdminPage';

/** Akun admin: the shared control center under the admin page heading (DESIGN.md section 09). */
export function AdminAccountScreen() {
  const { t } = useTranslation();
  return (
    <AdminPage title={t('admin.account.title')} subtitle={t('admin.account.subtitle')}>
      <AccountPage header={false} />
    </AdminPage>
  );
}
