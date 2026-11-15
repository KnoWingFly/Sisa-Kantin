import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, BottomSheet, Button, TextField } from '@/components';
import { updateDisplayName } from '@/features/profile/api';

/** Longest display name the profiles table and the UI accept. */
export const DISPLAY_NAME_MAX = 80;

type EditNameSheetProps = {
  visible: boolean;
  userId: string;
  currentName: string;
  onClose: () => void;
  /** Called after the profile was saved and refetched. */
  onSaved: () => void;
};

/**
 * Rename sheet, opened from the identity card. The profile row already grants owners update on
 * display_name, so this needs no new policy or migration. Saving the same name (or only whitespace)
 * closes without a request. The caller keys this component per opening, so the field always starts
 * from the current name.
 */
export function EditNameSheet({
  visible,
  userId,
  currentName,
  onClose,
  onSaved,
}: EditNameSheetProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState(currentName);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    const name = value.trim();
    if (!name) {
      setError(t('settings.nameRequired'));
      return;
    }
    if (name.length > DISPLAY_NAME_MAX) {
      setError(t('settings.nameTooLong'));
      return;
    }
    if (name === currentName.trim()) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateDisplayName(userId, name);
      onSaved();
      onClose();
    } catch {
      setError(t('settings.nameSaveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      visible={visible}
      title={t('settings.editNameTitle')}
      onClose={() => {
        if (!saving) onClose();
      }}
      testID="edit-name-dialog"
      footer={
        <Button
          label={t('settings.save')}
          block
          loading={saving}
          onPress={() => void save()}
          testID="edit-name-save"
        />
      }
    >
      <AppText variant="body" color="textMuted">
        {t('settings.editNameBody')}
      </AppText>
      <TextField
        label={t('settings.nameLabel')}
        value={value}
        onChangeText={(next) => {
          setValue(next);
          if (error) setError(null);
        }}
        placeholder={t('settings.namePlaceholder')}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={DISPLAY_NAME_MAX}
        labelAccessory={`${value.trim().length}/${DISPLAY_NAME_MAX}`}
        error={error ?? undefined}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        testID="edit-name-input"
      />
    </BottomSheet>
  );
}
