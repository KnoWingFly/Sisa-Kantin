import { useState } from 'react';

import { useSession } from '@/features/auth/SessionProvider';
import { saveLanguagePreference } from '@/features/profile/api';
import { setAppLanguage, type AppLanguage } from '@/i18n';

/** Switches the UI language now and saves it to the profile when signed in. */
export function useLanguageSetting() {
  const { profile } = useSession();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  async function changeLanguage(language: AppLanguage) {
    setSaveError(false);
    await setAppLanguage(language);
    if (!profile) return;
    setSaving(true);
    try {
      await saveLanguagePreference(profile.id, language);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  return { changeLanguage, saving, saveError };
}
