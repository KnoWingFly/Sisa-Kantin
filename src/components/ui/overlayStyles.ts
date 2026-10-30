import { Platform } from 'react-native';

import { makeStyles, webBlur } from '@/theme';

/** Scrim and positioning shared by BottomSheet, Dialog and SidePanel (modal overlays). */
export const useOverlayStyles = makeStyles((t) => ({
  backdrop: {
    flex: 1,
    backgroundColor: t.colors.scrim,
    ...webBlur('scrim'),
  },
  press: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: t.layout.gutter },
  end: { justifyContent: 'flex-end', alignItems: 'center' },
  right: { alignItems: 'flex-end' },
  title: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: t.spacing.sm },
}));

/** RN Web keeps a Modal hidden until a CSS animation ends; none on web avoids a stuck dialog. */
export const MODAL_ANIMATION = Platform.OS === 'web' ? 'none' : 'fade';
