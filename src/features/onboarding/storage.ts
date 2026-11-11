import AsyncStorage from '@react-native-async-storage/async-storage';

// v2: the guide was revised, so it is shown once more on existing devices. The old key is left
// alone instead of rewritten; it is simply never read again.
export const ONBOARDING_STORAGE_KEY = 'app.onboardingSeen.v2';

/**
 * Whether the three onboarding slides were finished or skipped on this device. Storage failures
 * fall back to "not seen" so a first-time user still gets the guide.
 */
export async function loadOnboardingSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY)) === '1';
  } catch {
    return false;
  }
}

/** Persists completion; the UI continues even when storage is unavailable. */
export async function saveOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch {
    // Non-fatal: the flag still applies for this session.
  }
}

/** Debug helper: forgets completion so the guide can be shown again. */
export async function clearOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_STORAGE_KEY);
  } catch {
    // Non-fatal: the in-memory flag is still reset by the provider.
  }
}
