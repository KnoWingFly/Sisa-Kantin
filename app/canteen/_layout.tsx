import { useTranslation } from 'react-i18next';

import { RoleTabs } from '@/components/RoleTabs';

export default function CanteenLayout() {
  const { t } = useTranslation();
  return <RoleTabs tabs={[{ name: 'index', title: t('nav.dashboard') }]} />;
}
