import { Platform } from 'react-native';

import { blur } from './tokens';

/** Web-only backdrop blur for translucent surfaces; an empty style on native. */
export function webBlur(kind: keyof typeof blur = 'dock'): object {
  return Platform.OS === 'web' ? { backdropFilter: blur[kind] } : {};
}
