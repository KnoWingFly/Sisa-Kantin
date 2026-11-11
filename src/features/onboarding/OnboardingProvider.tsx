import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { clearOnboardingSeen, saveOnboardingSeen } from './storage';

type OnboardingContextValue = {
  /** True once the slides were finished or skipped on this device. */
  seen: boolean;
  /** Marks the guide as seen for this session and stores it for the next launch. */
  markSeen: () => Promise<void>;
  /** Debug only: forgets completion so the next entry shows the guide again. */
  resetSeen: () => Promise<void>;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

/**
 * Holds the onboarding flag. The value is read once during the root boot, before any route
 * renders, so the first-launch gate never flashes the wrong screen.
 */
export function OnboardingProvider({
  initialSeen,
  children,
}: PropsWithChildren<{ initialSeen: boolean }>) {
  const [seen, setSeen] = useState(initialSeen);

  const markSeen = useCallback(async () => {
    setSeen(true);
    await saveOnboardingSeen();
  }, []);

  const resetSeen = useCallback(async () => {
    setSeen(false);
    await clearOnboardingSeen();
  }, []);

  const value = useMemo(
    () => ({ seen, markSeen, resetSeen }),
    [markSeen, resetSeen, seen],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingContextValue {
  const value = use(OnboardingContext);
  if (!value) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return value;
}
