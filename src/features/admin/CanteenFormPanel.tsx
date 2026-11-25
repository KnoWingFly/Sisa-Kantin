import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ScrollViewInstance } from 'react-native';

import { AppText, Button, Icon, PressableScale, SidePanel, Switch } from '@/components';
import { isLoginId } from '@/config/auth';
import { PasswordStrength } from '@/features/auth/PasswordStrength';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { AdminField } from './AdminField';
import { adminKeys, createCanteen, updateCanteen, type CreatedCanteen } from './api';
import { CanteenPreview } from './canteens/CanteenPreview';
import { FormSection } from './canteens/FormSection';
import { generatePassword, MIN_PASSWORD } from './password';

const NAME_MIN = 2;
const NAME_MAX = 60;
const LOCATION_MAX = 120;
const LOGIN_MAX = 32;

type EditTarget = {
  id: string;
  name: string;
  location: string;
  loginId: string;
  isActive: boolean;
};

type CanteenFormPanelProps = {
  visible: boolean;
  /** Present: edit name and location (login ID read-only). Absent: create. */
  canteen?: EditTarget;
  onClose: () => void;
  /** Create only: the credentials for the "Akun siap" dialog. The password is the one typed or generated. */
  onCreated?: (result: { created: CreatedCanteen; password: string }) => void;
  onSaved?: () => void;
};

type Errors = { name?: string; location?: string; loginId?: string; password?: string };

/** Turns a canteen name into a valid, readable login ID suggestion. */
function suggestLoginId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+/, '')
    .replace(/-+$/g, '')
    .slice(0, LOGIN_MAX);
}

/** Right-hand panel (full screen on phones) to add a canteen with its login, or to edit one. */
export function CanteenFormPanel(props: CanteenFormPanelProps) {
  // Mounted only while open: fresh fields each time, and the password never survives a close.
  return props.visible ? <CanteenFormBody {...props} /> : null;
}

function CanteenFormBody({ visible, canteen, onClose, onCreated, onSaved }: CanteenFormPanelProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const queryClient = useQueryClient();
  const editing = canteen !== undefined;
  const [name, setName] = useState(canteen?.name ?? '');
  const [location, setLocation] = useState(canteen?.location ?? '');
  const [loginId, setLoginId] = useState(canteen?.loginId ?? '');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const create = useMutation({ mutationFn: createCanteen });
  const update = useMutation({ mutationFn: updateCanteen });
  const busy = create.isPending || update.isPending;
  const suggested = suggestLoginId(name);
  const loginValue = editing ? (canteen?.loginId ?? '') : loginId;

  function validate(): Errors {
    const next: Errors = {};
    const n = name.trim();
    if (n.length < NAME_MIN || n.length > NAME_MAX) next.name = t('admin.form.nameInvalid');
    const l = location.trim();
    if (l.length < NAME_MIN || l.length > LOCATION_MAX)
      next.location = t('admin.form.locationInvalid');
    if (!editing) {
      if (!isLoginId(loginId)) next.loginId = t('admin.form.loginInvalid');
      if (password.length < MIN_PASSWORD) next.password = t('admin.form.passwordMin');
    }
    return next;
  }

  async function submit() {
    if (busy) return;
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    try {
      if (canteen) {
        await update.mutateAsync({ id: canteen.id, name: name.trim(), location: location.trim() });
        await queryClient.invalidateQueries({ queryKey: adminKeys.all });
        onSaved?.();
        onClose();
      } else {
        const typed = password;
        const created = await create.mutateAsync({
          name: name.trim(),
          location: location.trim(),
          loginId,
          password: typed,
          isActive: active,
        });
        await queryClient.invalidateQueries({ queryKey: adminKeys.all });
        onCreated?.({ created, password: created.password ?? typed });
        setPassword('');
        onClose();
      }
    } catch (error) {
      if (rpcErrorCode(error) === 'LOGIN_ID_TAKEN') {
        setErrors({ loginId: t('errors.LOGIN_ID_TAKEN') });
      } else if (rpcErrorCode(error) === 'WEAK_PASSWORD') {
        setErrors({ password: t('admin.form.passwordMin') });
      } else {
        setFormError(rpcErrorText(t, error));
      }
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }

  return (
    <SidePanel
      visible={visible}
      title={editing ? t('admin.form.editTitle') : t('admin.form.createTitle')}
      subtitle={editing ? t('admin.form.editSubtitle') : t('admin.form.createSubtitle')}
      eyebrow={t('admin.form.eyebrow')}
      onClose={onClose}
      dismissable={!busy}
      scrollRef={scrollRef}
      footer={
        <View style={styles.footer}>
          <View style={styles.footerSummary}>
            <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.flex}>
              {name.trim() || t('admin.form.previewEmptyName')}
            </AppText>
            <View style={styles.footerDot} />
            <AppText
              variant="labelSm"
              color={loginValue.trim() ? 'text' : 'textMuted'}
              numberOfLines={1}
              style={styles.flex}
            >
              {loginValue.trim() || t('admin.form.previewEmptyLogin')}
            </AppText>
          </View>
          <Button
            label={editing ? t('admin.form.save') : t('admin.form.create')}
            icon={editing ? 'check' : 'store'}
            onPress={() => void submit()}
            loading={busy}
            block
          />
          <Button
            label={t('common.cancel')}
            variant={editing ? 'secondary' : 'ghost'}
            onPress={onClose}
            disabled={busy}
            block
          />
        </View>
      }
    >
      <CanteenPreview
        name={name}
        location={location}
        loginId={editing ? (canteen?.loginId ?? '') : loginId}
        active={editing ? (canteen?.isActive ?? true) : active}
      />

      <View style={styles.form}>
        <FormSection
          step={1}
          title={t('admin.form.sectionIdentity')}
          subtitle={t('admin.form.sectionIdentityHint')}
        />
        <AdminField
          label={t('admin.form.name')}
          placeholder={t('admin.form.namePlaceholder')}
          value={name}
          onChangeText={setName}
          maxLength={NAME_MAX}
          error={errors.name}
          autoFocus
        />
        <AdminField
          label={t('admin.form.location')}
          placeholder={t('admin.form.locationPlaceholder')}
          helper={t('admin.form.locationHint')}
          value={location}
          onChangeText={setLocation}
          maxLength={LOCATION_MAX}
          error={errors.location}
        />
        {!editing ? (
          <View style={styles.switchCard}>
            <View style={styles.switchText}>
              <AppText variant="bodyStrong">{t('admin.form.activeTitle')}</AppText>
              <AppText variant="labelSm" color="textMuted">
                {t('admin.form.activeHelper')}
              </AppText>
            </View>
            <Switch
              label={t('admin.form.activeTitle')}
              labelHidden
              value={active}
              onValueChange={setActive}
            />
          </View>
        ) : null}

        <View style={styles.seam} />

        <FormSection
          step={2}
          title={t('admin.form.sectionAccount')}
          subtitle={
            editing ? t('admin.form.sectionAccountEditHint') : t('admin.form.sectionAccountHint')
          }
        />
        <AdminField
          label={t('admin.form.loginId')}
          placeholder={t('admin.form.loginIdPlaceholder')}
          hint={editing ? undefined : t('admin.form.loginHelper')}
          labelRight={
            editing ? undefined : (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t('admin.form.suggestLogin')}
                disabled={!isLoginId(suggested)}
                onPress={() => setLoginId(suggested)}
                style={styles.suggest}
              >
                <Icon name="sparkles" size="xs" color="primaryText" />
                <AppText variant="labelSm" color="primaryText">
                  {t('admin.form.suggestLogin')}
                </AppText>
              </PressableScale>
            )
          }
          value={loginId}
          onChangeText={(v) => setLoginId(v.toLowerCase())}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={LOGIN_MAX}
          editable={!editing}
          helper={editing ? t('admin.form.loginReadOnly') : undefined}
          error={errors.loginId}
        />
        {!editing ? (
          <>
            <AdminField
              label={t('admin.form.password')}
              placeholder={t('admin.form.passwordPlaceholder')}
              labelRight={
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={t('admin.form.generate')}
                  onPress={() => setPassword(generatePassword())}
                  style={styles.generate}
                >
                  <Icon name="refresh-cw" size="xs" color="primaryText" />
                  <AppText variant="labelSm" color="primaryText">
                    {t('admin.form.generate')}
                  </AppText>
                </PressableScale>
              }
              helper={t('admin.form.passwordHint')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              error={errors.password}
            />
            <PasswordStrength password={password} />
            <View style={styles.note}>
              <View style={styles.noteIcon}>
                <Icon name="users" size="md" color="primaryText" />
              </View>
              <View style={styles.switchText}>
                <AppText variant="labelMd" color="primaryText">
                  {t('admin.form.sharedTitle')}
                </AppText>
                <AppText variant="labelSm" color="textMuted">
                  {t('admin.form.sharedNote')}
                </AppText>
              </View>
            </View>
            <View style={styles.consequences}>
              <AppText variant="labelMd" color="primaryText">
                {t('admin.form.consequencesTitle')}
              </AppText>
              <View style={styles.consequenceRow}>
                <Icon name="store" size="sm" color="textMuted" />
                <AppText variant="labelSm" color="textMuted" style={styles.flex}>
                  {t('admin.form.consequenceVisible')}
                </AppText>
              </View>
              <View style={styles.consequenceRow}>
                <Icon name="shield-check" size="sm" color="textMuted" />
                <AppText variant="labelSm" color="textMuted" style={styles.flex}>
                  {t('admin.form.consequenceReversible')}
                </AppText>
              </View>
            </View>
            <View style={styles.warning}>
              <Icon name="triangle-alert" size="sm" color="urgency" />
              <AppText variant="labelSm" color="text" style={styles.flex}>
                {t('admin.form.oneTimeWarning')}
              </AppText>
            </View>
          </>
        ) : (
          <View style={styles.note}>
            <Icon name="shield-check" size="md" color="primaryText" />
            <AppText variant="labelSm" color="textMuted" style={styles.switchText}>
              {t('admin.form.editNote')}
            </AppText>
          </View>
        )}

        {formError ? (
          <AppText color="dangerText" role="alert" style={styles.error}>
            {formError}
          </AppText>
        ) : null}
      </View>
    </SidePanel>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.lg },
  flex: { flex: 1, minWidth: 0 },
  footer: { gap: t.spacing.sm, width: '100%' },
  footerSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
  },
  footerDot: {
    width: t.spacing.xs,
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.borderInput,
  },
  seam: {
    height: t.layout.hairline,
    backgroundColor: t.colors.border,
    marginVertical: t.spacing.xs,
  },
  generate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.md,
    minHeight: t.layout.chipHeight - t.spacing.sm,
    borderRadius: t.radius.badge,
    backgroundColor: t.colors.primarySoft,
  },
  suggest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.md,
    minHeight: t.layout.chipHeight - t.spacing.sm,
    borderRadius: t.radius.badge,
    backgroundColor: t.colors.primarySoft,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surfaceAlt,
  },
  switchText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.primarySoft,
  },
  noteIcon: {
    width: t.layout.iconTile - t.spacing.xs,
    height: t.layout.iconTile - t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consequences: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.border,
  },
  consequenceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.input,
    backgroundColor: t.colors.urgencySoft,
  },
  error: {
    backgroundColor: t.colors.dangerSoft,
    borderRadius: t.radius.input,
    padding: t.spacing.md,
  },
}));
