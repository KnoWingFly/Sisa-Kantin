import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Icon, PressableScale, SidePanel, Switch } from '@/components';
import { isLoginId } from '@/config/auth';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { AdminField } from './AdminField';
import { adminKeys, createCanteen, updateCanteen, type CreatedCanteen } from './api';
import { generatePassword, MIN_PASSWORD } from './password';

const NAME_MIN = 2;
const NAME_MAX = 60;
const LOCATION_MAX = 120;

type EditTarget = { id: string; name: string; location: string; loginId: string };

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

/** Right-hand panel (full screen on phones) to add a canteen with its login, or to edit one. */
export function CanteenFormPanel(props: CanteenFormPanelProps) {
  // Mounted only while open: fresh fields each time, and the password never survives a close.
  return props.visible ? <CanteenFormBody {...props} /> : null;
}

function CanteenFormBody({ visible, canteen, onClose, onCreated, onSaved }: CanteenFormPanelProps) {
  const { t } = useTranslation();
  const styles = useStyles();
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
    if (Object.keys(found).length > 0) return;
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
    }
  }

  const required = (
    <AppText variant="labelSm" color="primaryText">
      {t('admin.form.required')}
    </AppText>
  );

  return (
    <SidePanel
      visible={visible}
      title={editing ? t('admin.form.editTitle') : t('admin.form.createTitle')}
      subtitle={editing ? t('admin.form.editSubtitle') : t('admin.form.createSubtitle')}
      eyebrow={editing ? t('admin.form.editEyebrow') : undefined}
      onClose={onClose}
      dismissable={!busy}
      footer={
        <View style={styles.footer}>
          <Button
            label={editing ? t('admin.form.save') : t('admin.form.create')}
            icon={editing ? 'check' : undefined}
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
      <View style={styles.form}>
        <AdminField
          label={t('admin.form.name')}
          placeholder={t('admin.form.namePlaceholder')}
          labelRight={editing ? required : undefined}
          icon={editing ? 'store' : undefined}
          value={name}
          onChangeText={setName}
          maxLength={NAME_MAX}
          error={errors.name}
          autoFocus
        />
        <AdminField
          label={t('admin.form.location')}
          placeholder={t('admin.form.locationPlaceholder')}
          labelRight={editing ? required : undefined}
          icon={editing ? 'map-pin' : undefined}
          helper={editing ? t('admin.form.locationHint') : undefined}
          value={location}
          onChangeText={setLocation}
          maxLength={LOCATION_MAX}
          error={errors.location}
        />
        {editing ? (
          <AdminField
            label={t('admin.form.loginId')}
            placeholder={t('admin.form.loginIdPlaceholder')}
            icon="lock"
            value={loginId}
            editable={false}
            helper={t('admin.form.loginReadOnly')}
          />
        ) : (
          <>
            <AdminField
              label={t('admin.form.loginId')}
              placeholder={t('admin.form.loginIdPlaceholder')}
              hint={t('admin.form.loginHelper')}
              value={loginId}
              onChangeText={(v) => setLoginId(v.toLowerCase())}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={32}
              error={errors.loginId}
            />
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
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              error={errors.password}
            />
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
          </>
        )}
        {editing ? (
          <View style={styles.note}>
            <Icon name="shield-check" size="md" color="primaryText" />
            <AppText variant="labelSm" color="textMuted" style={styles.switchText}>
              {t('admin.form.editNote')}
            </AppText>
          </View>
        ) : null}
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
  footer: { gap: t.spacing.sm, width: '100%' },
  generate: {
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
  error: {
    backgroundColor: t.colors.dangerSoft,
    borderRadius: t.radius.input,
    padding: t.spacing.md,
  },
}));
