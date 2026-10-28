import { StyleSheet, Text } from 'react-native';

import { colors, typography } from '@/theme';

export function Title({ children, subtitle }: { children: string; subtitle?: string }) {
  return (
    <>
      <Text style={styles.title} role="heading" aria-level={1}>
        {children}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted },
});
