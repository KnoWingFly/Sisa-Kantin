import { View } from 'react-native';

import { makeStyles, type Theme } from '@/theme';

import { AppText } from './AppText';

type AvatarProps = {
  name: string;
  size?: keyof Theme['layout']['avatar'];
  /** Light circle on a gradient header. */
  onHero?: boolean;
  testID?: string;
};

/**
 * Up to two initials of a display name on a soft circle. Text in parentheses is a note, not a name
 * ("Budi (Demo)" -> "B", never "B("); empty names fall back to "?".
 */
export function initialsOf(name: string): string {
  const withoutNotes = name.replace(/[（(][^)）]*[)）]/g, ' ');
  const words = withoutNotes.trim().split(/\s+/).filter(Boolean);
  const letters = words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('');
  return letters.toUpperCase() || '?';
}

export function Avatar({ name, size = 'md', onHero = false, testID }: AvatarProps) {
  const styles = useStyles();
  return (
    <View
      style={[styles.base, styles[size], onHero ? styles.hero : null]}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      <AppText
        variant={size === 'lg' ? 'titleLg' : 'labelMd'}
        color={onHero ? 'primary' : 'primaryText'}
      >
        {initialsOf(name)}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
  },
  hero: { backgroundColor: t.colors.onHero },
  sm: { width: t.layout.avatar.sm, height: t.layout.avatar.sm },
  md: { width: t.layout.avatar.md, height: t.layout.avatar.md },
  lg: { width: t.layout.avatar.lg, height: t.layout.avatar.lg },
}));
