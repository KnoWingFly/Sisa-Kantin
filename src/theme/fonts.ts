import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from 'expo-font';

import { fontFiles } from './tokens';

/**
 * Loads the brand font weights (the icon font loads itself on first use). Returns [done, loaded]: `done` turns true when
 * loading finished either way; `loaded` is false on failure, and the theme then uses system fonts.
 */
export function useAppFonts(): [done: boolean, loaded: boolean] {
  const [loaded, error] = useFonts({
    [fontFiles.regular]: PlusJakartaSans_400Regular,
    [fontFiles.medium]: PlusJakartaSans_500Medium,
    [fontFiles.semibold]: PlusJakartaSans_600SemiBold,
    [fontFiles.bold]: PlusJakartaSans_700Bold,
    [fontFiles.extrabold]: PlusJakartaSans_800ExtraBold,
  });
  return [loaded || error !== null, loaded];
}
