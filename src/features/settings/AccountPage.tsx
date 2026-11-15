import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Card,
  FadeRise,
  FadeSwap,
  SegmentedControl,
  Toast,
  type IconName,
  type ToastTone,
} from '@/components';
import { campus } from '@/config/campus';
import { appVersion } from '@/config/app';
import { FavoritesRow } from '@/features/bookmarks/FavoritesRow';
import { useSession } from '@/features/auth/SessionProvider';
import { isAppLanguage, type AppLanguage } from '@/i18n';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useThemePreference } from '@/theme';

import { AccountIdentity } from './AccountIdentity';
import { AccountIndex, type AccountIndexItem } from './AccountIndex';
import { AccountSection } from './AccountSection';
import { ChangePasswordSheet } from './ChangePasswordSheet';
import { SettingsRow } from './SettingsRow';
import { SignOutCard } from './SignOutCard';
import { ThemePreviewPicker } from './ThemePreviewPicker';
import { useLanguageSetting } from './useLanguageSetting';

type SectionKey = 'profile' | 'saved' | 'appearance' | 'language' | 'security' | 'help' | 'session';

type Section = Omit<AccountIndexItem, 'key'> & { key: SectionKey; description: string };

type ToastState = { message: string; tone: ToastTone };

function section(
  key: SectionKey,
  icon: IconName,
  label: string,
  description: string,
): Section {
  return { key, icon, label, description };
}

type AccountPageProps = {
  /** The admin screen already draws its page title; everyone else gets the Akun header here. */
  header?: boolean;
};

/**
 * Akun as a control center (DESIGN.md section 06). Tablet and desktop: a 240px index next to one
 * detail pane, both capped at 1040. Phones: the identity card plus every section in one scannable
 * list, so nothing important hides behind an accordion. All three roles share it; the section list
 * only changes for students (Simpanan and Bantuan).
 */
export function AccountPage({ header = true }: AccountPageProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { profile } = useSession();
  const { wide } = useBreakpoint();
  const { preference, setPreference } = useThemePreference();
  const { changeLanguage, saving, saveError } = useLanguageSetting();
  const [active, setActive] = useState<SectionKey>('profile');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const student = profile?.role === 'student';
  const language: AppLanguage = isAppLanguage(i18n.language) ? i18n.language : 'id';

  const sections: Section[] = [
    section('profile', 'user-round', t('settings.sections.profile'), t('settings.sectionDescriptions.profile')),
    ...(student ? [section('saved', 'heart', t('settings.sections.saved'), t('settings.sectionDescriptions.saved'))] : []),
    section('appearance', 'palette', t('settings.sections.appearance'), t('settings.sectionDescriptions.appearance')),
    section('language', 'languages', t('settings.sections.language'), t('settings.sectionDescriptions.language')),
    section('security', 'shield-check', t('settings.sections.security'), t('settings.sectionDescriptions.security')),
    ...(student ? [section('help', 'life-buoy', t('settings.sections.help'), t('settings.sectionDescriptions.help'))] : []),
    section('session', 'log-out', t('settings.sections.session'), t('settings.sectionDescriptions.session')),
  ];

  const showToast = (message: string, tone: ToastTone = 'success') => setToast({ message, tone });

  function renderSection(key: SectionKey, hideHeader = false) {
    const section = sections.find((item) => item.key === key);
    if (!section) return null;
    switch (key) {
      case 'profile':
        return (
          <AccountSection
            icon={section.icon}
            title={section.label}
            description={section.description}
            hideHeader={hideHeader}
            testID="section-profile"
          >
            <AccountIdentity onToast={showToast} />
          </AccountSection>
        );
      case 'saved':
        return (
          <AccountSection
            icon={section.icon}
            title={section.label}
            description={section.description}
            flush
            hideHeader={hideHeader}
            testID="section-saved"
          >
            <FavoritesRow />
          </AccountSection>
        );
      case 'appearance':
        return (
          <AccountSection
            icon={section.icon}
            title={section.label}
            description={section.description}
            hideHeader={hideHeader}
            testID="section-appearance"
          >
            <ThemePreviewPicker value={preference} onChange={setPreference} />
            <AppText variant="labelSm" color="textMuted">
              {t('settings.themeBody')}
            </AppText>
          </AccountSection>
        );
      case 'language':
        return (
          <AccountSection
            icon={section.icon}
            title={section.label}
            description={section.description}
            hideHeader={hideHeader}
            testID="section-language"
          >
            <View style={styles.languageBlock} testID="row-language">
              <SegmentedControl
                label={t('settings.language')}
                options={[
                  {
                    value: 'id',
                    label: t('settings.languageId'),
                    shortLabel: t('settings.languageIdShort'),
                    testID: 'language-id',
                  },
                  {
                    value: 'en',
                    label: t('settings.languageEn'),
                    shortLabel: t('settings.languageEnShort'),
                    testID: 'language-en',
                  },
                ]}
                value={language}
                onChange={(next) => void changeLanguage(next)}
                disabled={saving}
              />
              <AppText variant="labelSm" color={saveError ? 'danger' : 'textMuted'}>
                {saveError
                  ? t('settings.languageSaveError')
                  : saving
                    ? t('common.loading')
                    : t('settings.languageBody')}
              </AppText>
            </View>
          </AccountSection>
        );
      case 'security':
        return (
          <AccountSection
            icon={section.icon}
            title={section.label}
            description={section.description}
            flush
            hideHeader={hideHeader}
            testID="section-security"
          >
            <SettingsRow
              icon="lock-keyhole"
              label={t('settings.changePassword')}
              description={t('settings.passwordHint')}
              onPress={() => setPasswordOpen(true)}
              testID="row-password"
            />
          </AccountSection>
        );
      case 'help':
        return (
          <AccountSection
            icon={section.icon}
            title={section.label}
            description={section.description}
            flush
            hideHeader={hideHeader}
            testID="section-help"
          >
            <SettingsRow
              icon="book-open"
              label={t('onboarding.viewGuide')}
              onPress={() =>
                router.push({ pathname: '/onboarding', params: { from: 'account' } })
              }
              testID="row-guide"
            />
          </AccountSection>
        );
      case 'session':
        return <SignOutCard onError={(message) => showToast(message, 'danger')} />;
      default:
        return null;
    }
  }

  return (
    <View style={[styles.page, header ? null : styles.pageEmbedded]}>
      {toast ? (
        <Toast
          key={toast.message}
          message={toast.message}
          tone={toast.tone}
          onHide={() => setToast(null)}
        />
      ) : null}

      {header ? (
        <View style={styles.header}>
          <AppText variant="metricLg" role="heading" aria-level={1}>
            {t('settings.account')}
          </AppText>
          <AppText variant="bodyMedium" color="textMuted">
            {t('settings.accountSubtitle')}
          </AppText>
        </View>
      ) : null}

      {wide ? (
        <FadeRise style={styles.split}>
          <View style={styles.index}>
            <AccountIndex
              items={sections}
              active={active}
              onSelect={(key) => setActive(key as SectionKey)}
              label={t('settings.account')}
            />
          </View>
          <View style={styles.pane}>
            <FadeSwap swapKey={active}>{renderSection(active)}</FadeSwap>
          </View>
        </FadeRise>
      ) : (
        <>
          <FadeRise index={0}>
            <Card padding="xl">
              <AccountIdentity onToast={showToast} />
            </Card>
          </FadeRise>
          {sections
            .filter((section) => section.key !== 'profile')
            .map((section, index) => (
              <FadeRise key={section.key} index={index + 1}>
                {renderSection(section.key, true)}
              </FadeRise>
            ))}
        </>
      )}

      <View style={styles.footer}>
        <AppText variant="captionXs" color="textMuted" align="center">
          {t('settings.aboutLine', { campus: campus.shortName })}
        </AppText>
        {appVersion ? (
          <AppText variant="captionXs" color="textMuted" align="center">
            {t('settings.version', { version: appVersion })}
          </AppText>
        ) : null}
      </View>

      <ChangePasswordSheet
        visible={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        onChanged={() => showToast(t('settings.passwordChanged'))}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  page: {
    width: '100%',
    maxWidth: t.layout.accountWideWidth,
    alignSelf: 'center',
    gap: t.spacing.xl,
  },
  // Under the admin page heading the content starts on the same left edge as the title.
  pageEmbedded: { alignSelf: 'flex-start' },
  header: { gap: t.spacing.xs },
  split: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.xl,
    width: '100%',
  },
  index: { width: t.layout.accountIndexWidth, flexShrink: 0 },
  pane: { flex: 1, minWidth: 0 },
  languageBlock: { gap: t.spacing.md },
  footer: { alignItems: 'center', gap: t.spacing.xs, paddingTop: t.spacing.md },
}));
