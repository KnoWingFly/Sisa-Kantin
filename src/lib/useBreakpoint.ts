import { Platform, useWindowDimensions } from 'react-native';

import { layout } from '@/theme';

export type Breakpoint = 'phone' | 'tablet' | 'desktop';

/**
 * phone: under 768 (bottom bar, full width). tablet: 768 to 1023 (bottom bar, centered capped content).
 * desktop: 1024 and up (sidebar, content up to 1120).
 */
export function useBreakpoint(): { width: number; breakpoint: Breakpoint; wide: boolean } {
  const dims = useWindowDimensions();
  const width =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? Math.max(dims.width, window.innerWidth)
      : dims.width;
  const breakpoint: Breakpoint =
    width >= layout.wideBreakpoint ? 'desktop' : width >= layout.columnBreakpoint ? 'tablet' : 'phone';
  return { width, breakpoint, wide: breakpoint !== 'phone' };
}
