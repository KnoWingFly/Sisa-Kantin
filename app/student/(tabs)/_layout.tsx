import { useTranslation } from 'react-i18next';

import { RoleTabs } from '@/components/RoleTabs';

export default function StudentLayout() {
  const { t } = useTranslation();
  return (
    <RoleTabs
      tabs={[
        { name: 'index', title: t('nav.home') },
        { name: 'orders', title: t('nav.orders') },
        { name: 'impact', title: t('nav.impact') },
      ]}
    />
  );
}
