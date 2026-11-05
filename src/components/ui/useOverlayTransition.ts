import { useEffect, useState } from 'react';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion } from '@/theme';

import { easeOut, useMotionEnabled } from './useMotion';

/**
 * Open/close progress (0 to 1) for a modal overlay. `rendered` turns true as soon as it should show
 * and stays true until the closing animation has finished, so the Modal never vanishes mid-way.
 * Opening takes `enterMs` (ease-out), closing `motion.base`; both are instant with reduced motion.
 * If the overlay unmounts mid-animation, Reanimated cancels it and the callback skips the update.
 */
export function useOverlayTransition(visible: boolean, enterMs: number = motion.slow) {
  const animate = useMotionEnabled();
  const [rendered, setRendered] = useState(visible);
  // Mount as soon as it should show (state update during render, React's documented pattern).
  if (visible && !rendered) setRendered(true);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      progress.set(animate ? withTiming(1, { duration: enterMs, easing: easeOut }) : 1);
      return;
    }
    const finish = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(setRendered, false);
    };
    progress.set(withTiming(0, { duration: animate ? motion.base : 0, easing: easeOut }, finish));
  }, [visible, animate, enterMs, progress]);

  return { rendered, progress, animate };
}
