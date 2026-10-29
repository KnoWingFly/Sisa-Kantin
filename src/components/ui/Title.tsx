import { View } from 'react-native';

import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles } from '@/theme';

import { AppText } from './AppText';

/** Page heading (h1) with an optional subtitle kept close to it. */
export function Title({ children, subtitle }: { children: string; subtitle?: string }) {
  useDocumentTitle(children);
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <AppText variant="title1" role="heading" aria-level={1}>
        {children}
      </AppText>
      {subtitle ? <AppText color="textMuted">{subtitle}</AppText> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({ group: { gap: t.spacing.xs } }));
