import { useTranslation } from 'react-i18next';

import { RoleTabs } from '@/components/RoleTabs';

export default function AdminLayout() {
  const { t } = useTranslation();
  return (
    <RoleTabs tabs={[{ name: 'index', title: t('nav.campusImpact'), icon: 'chart-column' }]} />
  );
}
