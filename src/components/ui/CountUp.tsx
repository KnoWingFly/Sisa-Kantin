import { useEffect, useRef, useState } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

import { useTheme, type ColorTokens, type TypeStyleName } from '@/theme';

import { AppText } from './AppText';
import { useMotionEnabled } from './useMotion';

type CountUpProps = {
  value: number;
  /** Formats the shown number, e.g. formatRupiah. */
  format: (value: number) => string;
  variant?: TypeStyleName;
  color?: keyof ColorTokens;
  style?: StyleProp<TextStyle>;
  testID?: string;
};

/**
 * A number that counts up once from 0 (DESIGN.md section 6). Screen readers always get the
 * final value; with reduced motion the final value shows at once.
 */
export function CountUp({
  value,
  format,
  variant = 'display',
  color,
  style,
  testID,
}: CountUpProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const animate = motionEnabled && value > 0;
  const [shown, setShown] = useState(0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (!animate) return;
    const start = Date.now();
    const tick = () => {
      const progress = Math.min(1, (Date.now() - start) / theme.motion.countUpMs);
      // Ease out cubic: fast start, gentle landing.
      const eased = 1 - (1 - progress) ** 3;
      setShown(Math.round(value * eased));
      if (progress < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [value, animate, theme.motion.countUpMs]);

  return (
    <AppText
      variant={variant}
      color={color}
      style={style}
      accessibilityLabel={format(value)}
      testID={testID}
    >
      {format(animate ? shown : value)}
    </AppText>
  );
}
