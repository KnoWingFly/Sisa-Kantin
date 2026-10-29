import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Screen, Title } from '@/components';

import { confirmPickup } from './api';
import { ConfirmPickupForm } from './ConfirmPickupForm';

export function ConfirmPickupScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return (
    <Screen width="form">
      <Title subtitle={t('confirm.subtitle')}>{t('confirm.title')}</Title>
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
