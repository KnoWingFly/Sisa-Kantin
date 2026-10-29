import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Screen, ScreenHeader } from '@/components';

import { confirmPickup } from './api';
import { ConfirmPickupForm } from './ConfirmPickupForm';

export function ConfirmPickupScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return (
    <Screen width="form">
      <ScreenHeader title={t('confirm.title')} subtitle={t('confirm.subtitle')} />
      <ConfirmPickupForm
        confirm={async (code) => {
          const result = await confirmPickup(code);
          void queryClient.invalidateQueries({ queryKey: ['canteen'] });
          return result;
        }}
      />
    </Screen>
  );
}
