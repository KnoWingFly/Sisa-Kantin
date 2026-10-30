import AsyncStorage from '@react-native-async-storage/async-storage';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { Platform } from 'react-native';

import { enResource, idResource } from './resources';

export const SUPPORTED_LANGUAGES = ['id', 'en'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: AppLanguage = 'id';

const STORAGE_KEY = 'app.language';

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export const resources = {
  id: { translation: idResource },
  en: { translation: enResource },
} as const;

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: [...SUPPORTED_LANGUAGES],
  interpolation: { escapeValue: false },
});

// Keeps <html lang> in sync on web so screen readers pronounce text correctly.
i18n.on('languageChanged', (language) => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.documentElement.lang = language;
  }
});

/** Applies the language saved on this device, if any. */
export async function loadStoredLanguage(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (isAppLanguage(stored) && stored !== i18n.language) {
      await i18n.changeLanguage(stored);
    }
  } catch {
    // Storage unavailable (private mode, etc.): keep the default language.
  }
}

/** Switches the UI language and remembers it on this device. */
export async function setAppLanguage(language: AppLanguage): Promise<void> {
  await i18n.changeLanguage(language);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Non-fatal: the language still applies for this session.
  }
}

export default i18n;
