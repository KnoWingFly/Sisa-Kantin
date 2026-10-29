import { useTranslation } from 'react-i18next';

import { RoleTabs } from '@/components/RoleTabs';

export default function StudentLayout() {
  const { t } = useTranslation();
  return (
    <RoleTabs
      tabs={[
        { name: 'index', title: t('nav.home'), icon: 'house' },
        { name: 'orders', title: t('nav.orders'), icon: 'ticket' },
        { name: 'impact', title: t('nav.impact'), icon: 'leaf' },
      ]}
      hidden={[{ name: 'listing/[id]', title: t('listings.detailTitle'), parent: 'index' }]}
    />
  );
}
