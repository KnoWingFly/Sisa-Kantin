import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, Button, Sheet, Switch, TextField } from '@/components';
import {
  releasePhoto,
  uploadMenuPhoto,
  type PreparedPhoto,
} from '@/features/photos/imageProcessing';
import { rpcErrorText } from '@/lib/rpcErrors';

import { AiDraftPanel } from './AiDraftPanel';
import { generateListingDraft, type ListingDraft } from './aiDraft';
import { createMenuItem, updateMenuItem, type MenuItem, type MenuItemInput } from './api';
import { MenuPhotoField } from './MenuPhotoField';
import {
  MENU_DESCRIPTION_MAX,
  parseMenuForm,
  type MenuFormErrorKey,
  type MenuFormField,
  type MenuFormInput,
} from './menuForm';

type PhotoErrorText = 'photo.errors.upload' | 'photo.errors.tooLarge';
function isPhotoError(error: unknown): error is Error & { message: PhotoErrorText } {
  return (
    error instanceof Error &&
    (error.message === 'photo.errors.upload' || error.message === 'photo.errors.tooLarge')
  );
}

type MenuFormSheetProps = {
  /** The item being edited, or null to add a new one. */
  item: MenuItem | null;
  canteenId: string;
  onClose: () => void;
  onSaved: () => void;
  /** Injected for tests; default to the real upload, Edge Function and table writes. */
  upload?: (canteenId: string, photo: PreparedPhoto) => Promise<string>;
  generate?: (photoPath: string) => Promise<ListingDraft>;
  save?: (item: MenuItem | null, canteenId: string, input: MenuItemInput) => Promise<void>;
};

async function saveMenuItem(item: MenuItem | null, canteenId: string, input: MenuItemInput) {
  if (item) await updateMenuItem(item.id, input);
  else await createMenuItem(canteenId, input);
}

/**
 * Tambah menu / Ubah menu (DESIGN.md section 11): photo first with "Isi dari foto", then name,
 * price, category, description and active. The AI only fills fields; nothing is stored until
 * Save. Old photo objects are never deleted (listings may still use them).
 */
export function MenuFormSheet({
  item,
  canteenId,
  onClose,
  onSaved,
  upload = uploadMenuPhoto,
  generate = generateListingDraft,
  save = saveMenuItem,
}: MenuFormSheetProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<MenuFormInput>({
    name: item?.name ?? '',
    price: item ? String(item.normal_price) : '',
    category: item?.category ?? '',
    description: item?.description ?? '',
    isActive: item?.is_active ?? true,
  });
  const [errors, setErrors] = useState<Partial<Record<MenuFormField, MenuFormErrorKey>>>({});
  const [savedPath, setSavedPath] = useState<string | null>(item?.photo_path ?? null);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  // Replace shows the drop zone but keeps the saved photo until a new one is chosen.
  const [replacing, setReplacing] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  // The new photo is uploaded at most once (for the AI draft or on Save).
  const uploaded = useRef<{ photo: PreparedPhoto; path: string } | null>(null);

  function changePhoto(next: PreparedPhoto | null) {
    if (photo && photo !== next) releasePhoto(photo);
    setPhoto(next);
  }

  async function ensureUploaded(): Promise<string> {
    if (!photo) {
      if (savedPath) return savedPath;
      throw new Error('photo.errors.upload');
    }
    if (uploaded.current?.photo === photo) return uploaded.current.path;
    const path = await upload(canteenId, photo);
    uploaded.current = { photo, path };
    return path;
  }

  function applyDraft(draft: ListingDraft) {
    setForm((f) => ({
      ...f,
      name: draft.name.slice(0, 120),
      category: draft.category.slice(0, 60),
      description: draft.description.slice(0, MENU_DESCRIPTION_MAX),
    }));
  }

  const submit = useMutation({
    mutationFn: async () => {
      const parsed = parseMenuForm(form);
      if (!parsed.ok) {
        setErrors(parsed.errors);
        return false;
      }
      setErrors({});
      const photoPath = photo ? await ensureUploaded() : savedPath;
      await save(item, canteenId, { ...parsed.value, photo_path: photoPath });
      return true;
    },
    onSuccess: (done) => {
      if (!done) return;
      releasePhoto(photo);
      onSaved();
    },
  });

  const busy = submit.isPending || aiBusy;
  const saveError = submit.error
    ? isPhotoError(submit.error)
      ? t(submit.error.message)
      : rpcErrorText(t, submit.error)
    : null;

  return (
    <Sheet
      visible
      title={item ? t('menu.editTitle') : t('menu.addTitle')}
      onClose={onClose}
      testID="menu-form"
      footer={
        <>
          {saveError ? (
            <AppText color="danger" role="alert" testID="menu-save-error">
              {saveError}
            </AppText>
          ) : null}
          <Button
            label={item ? t('menu.saveChanges') : t('menu.add')}
            icon="check"
            onPress={() => submit.mutate()}
            loading={submit.isPending}
            disabled={aiBusy}
            block
            testID="menu-save"
          />
        </>
      }
    >
      <MenuPhotoField
        savedPath={savedPath}
        photo={photo}
        onPhotoChange={changePhoto}
        replacing={replacing}
        onReplaceSaved={() => setReplacing(true)}
        onCancelReplace={() => setReplacing(false)}
        onRemoveSaved={() => {
          setReplacing(false);
          setSavedPath(null);
        }}
        itemName={form.name}
        category={form.category}
        disabled={busy}
      />
      {photo || savedPath ? (
        <AiDraftPanel
          ensureUploaded={ensureUploaded}
          generate={generate}
          onDraft={applyDraft}
          onBusyChange={setAiBusy}
          disabled={submit.isPending}
        />
      ) : null}
      <TextField
        label={t('menu.name')}
        value={form.name}
        onChangeText={(name) => setForm((f) => ({ ...f, name }))}
        maxLength={120}
        error={errors.name ? t(errors.name, { max: 120 }) : undefined}
        testID="menu-name"
      />
      <TextField
        label={t('menu.price')}
        value={form.price}
        onChangeText={(price) => setForm((f) => ({ ...f, price: price.replace(/\D/g, '') }))}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={8}
        error={errors.price ? t(errors.price) : undefined}
        testID="menu-price"
      />
      <TextField
        label={t('menu.category')}
        value={form.category}
        onChangeText={(category) => setForm((f) => ({ ...f, category }))}
        maxLength={60}
        error={errors.category ? t(errors.category, { max: 60 }) : undefined}
        testID="menu-category"
      />
      <TextField
        label={t('menu.description')}
        value={form.description}
        onChangeText={(description) => setForm((f) => ({ ...f, description }))}
        multiline
        maxLength={MENU_DESCRIPTION_MAX}
        helper={t('menu.descriptionHint', {
          count: form.description.length,
          max: MENU_DESCRIPTION_MAX,
        })}
        error={
          errors.description ? t(errors.description, { max: MENU_DESCRIPTION_MAX }) : undefined
        }
        testID="menu-description"
      />
      <Switch
        label={t('menu.active')}
        stateLabel={form.isActive ? t('menu.activeOn') : t('menu.inactive')}
        value={form.isActive}
        onValueChange={(isActive) => setForm((f) => ({ ...f, isActive }))}
        testID="menu-active"
      />
    </Sheet>
  );
}
