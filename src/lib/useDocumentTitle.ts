import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

/** Web: sets the browser tab title to "<screen title> · Sisa Kantin". No-op on native. */
export function useDocumentTitle(title: string | undefined) {
  const { t } = useTranslation();
  const brand = t('common.brand');
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !title) return;
    document.title = t('common.documentTitle', { title, brand });
  }, [title, brand, t]);
}
