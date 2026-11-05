import { useEffect, useRef, useState } from 'react';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { useTheme, type ColorTokens, type TypeStyleName } from '@/theme';

import { AppText } from './AppText';
import { useMotionEnabled } from './useMotion';

type CountUpProps = {
  value: number;
  /** Formats the shown number with src/lib/format.ts, e.g. formatRupiah. */
  format: (value: number) => string;
  variant?: TypeStyleName;
  color?: keyof ColorTokens;
  style?: StyleProp<TextStyle>;
  align?: 'left' | 'center' | 'right';
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  testID?: string;
};

/**
 * A number that counts up from 0 once per mount, the first time it is above zero (DESIGN.md
 * section 6). Later changes (refetch, Realtime) show the new value at once and never restart it;
 * a change mid-count is absorbed. Tabular numbers; screen readers always get the final value;
 * reduced motion shows the final value at once.
 */
export function CountUp({
  value,
  format,
  variant = 'display',
  color,
  style,
  align,
  numberOfLines,
  adjustsFontSizeToFit,
  testID,
}: CountUpProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const ready = value > 0;
  const latest = useRef(value);
  const started = useRef(false);
  // The number being shown while counting; null when not counting.
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    latest.current = value;
  }, [value]);

  useEffect(() => {
    if (!ready || !motionEnabled || started.current) return;
    started.current = true;
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const progress = Math.min(1, (Date.now() - start) / theme.motion.countUpMs);
      if (progress >= 1) {
        setShown(null);
        return;
      }
      // Ease out cubic: fast start, gentle landing.
      const eased = 1 - (1 - progress) ** 3;
      setShown(Math.round(latest.current * eased));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setShown(null);
    };
  }, [ready, motionEnabled, theme.motion.countUpMs]);

  return (
    <AppText
      variant={variant}
      color={color}
      style={[styles.tabular, style]}
      align={align}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      accessibilityLabel={format(value)}
      testID={testID}
    >
      {format(shown ?? value)}
    </AppText>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
});
