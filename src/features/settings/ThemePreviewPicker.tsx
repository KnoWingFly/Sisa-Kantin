import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, PopOnChange, PressableScale } from '@/components';
import { THEME_PREFERENCES, ThemeScope, makeStyles, useTheme, type ThemePreference } from '@/theme';

type ThemePreviewPickerProps = {
  value: ThemePreference;
  onChange: (value: ThemePreference) => void;
};

const LABEL_KEY = {
  system: 'settings.themeSystem',
  light: 'settings.themeLight',
  dark: 'settings.themeDark',
} as const satisfies Record<ThemePreference, string>;

/**
 * Three real previews instead of a text list: each tile draws a miniature app in the scheme it
 * applies, and "Sistem" shows both halves so the split behavior is visible before the tap. One tap
 * applies the theme; the check pops in with a settle spring (reduced motion: no pop).
 */
export function ThemePreviewPicker({ value, onChange }: ThemePreviewPickerProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View
      style={styles.options}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('settings.theme')}
      testID="row-theme"
    >
      {THEME_PREFERENCES.map((option) => {
        const selected = option === value;
        const label = t(LABEL_KEY[option]);
        return (
          <PressableScale
            key={option}
            containerStyle={styles.optionWrap}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: selected }}
            onPress={() => {
              if (!selected) onChange(option);
            }}
            style={[styles.option, selected ? styles.optionSelected : null]}
            testID={`theme-${option}`}
          >
            <View style={styles.preview}>
              {option === 'system' ? (
                <View style={styles.split}>
                  <View style={styles.half}>
                    <ThemeScope scheme="light">
                      <MiniApp />
                    </ThemeScope>
                  </View>
                  <View style={[styles.half, styles.halfDivider]}>
                    <ThemeScope scheme="dark">
                      <MiniApp />
                    </ThemeScope>
                  </View>
                </View>
              ) : (
                <ThemeScope scheme={option}>
                  <MiniApp />
                </ThemeScope>
              )}
            </View>
            <View style={styles.caption}>
              <AppText
                variant="labelMd"
                color={selected ? 'primaryText' : 'textMuted'}
                numberOfLines={1}
                style={styles.captionLabel}
              >
                {label}
              </AppText>
              <View style={[styles.check, selected ? styles.checkOn : null]}>
                {selected ? (
                  <PopOnChange trigger={selected} popOnMount from={theme.motion.pulseScale}>
                    <Icon name="check" size="xs" color="onPrimary" />
                  </PopOnChange>
                ) : null}
              </View>
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** A tiny page: rail, title and two lines, all in the surrounding ThemeScope's colors. */
function MiniApp() {
  const styles = useStyles();
  return (
    <View style={styles.mini}>
      <View style={styles.miniRail}>
        <View style={styles.miniDot} />
        <View style={styles.miniRailLine} />
        <View style={styles.miniRailLine} />
      </View>
      <View style={styles.miniBody}>
        <View style={styles.miniTitle} />
        <View style={styles.miniLine} />
        <View style={styles.miniLineShort} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  options: { flexDirection: 'row', gap: t.spacing.sm },
  optionWrap: { flex: 1, minWidth: 0 },
  option: {
    gap: t.spacing.sm,
    padding: t.spacing.xs,
    borderRadius: t.radius.button,
    borderWidth: t.layout.hairline * 2,
    borderColor: t.colors.border,
  },
  // A ring in the accent plus the pop check: selection never relies on color alone.
  optionSelected: { borderColor: t.colors.primary },
  preview: {
    height: t.layout.avatar.lg,
    borderRadius: t.radius.thumb,
    overflow: 'hidden',
  },
  split: { flex: 1, flexDirection: 'row' },
  half: { flex: 1, minWidth: 0 },
  halfDivider: { borderLeftWidth: t.layout.hairline, borderLeftColor: t.colors.borderInput },
  mini: {
    flex: 1,
    flexDirection: 'row',
    gap: t.spacing.xs,
    padding: t.spacing.xs,
    backgroundColor: t.colors.bg,
  },
  miniRail: {
    width: '22%',
    gap: t.spacing.xs / 2,
    padding: t.spacing.xs / 2,
    borderRadius: t.radius.badge,
    backgroundColor: t.colors.surface,
  },
  miniDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
  },
  miniRailLine: {
    height: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  miniBody: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2, paddingTop: t.spacing.xs / 2 },
  miniTitle: {
    width: '70%',
    height: t.spacing.sm,
    borderRadius: t.radius.badge,
    backgroundColor: t.colors.primary,
  },
  miniLine: {
    width: '100%',
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  miniLineShort: {
    width: '60%',
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  caption: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  captionLabel: { flex: 1, minWidth: 0 },
  check: {
    width: t.layout.icon.md,
    height: t.layout.icon.md,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.borderInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
}));
