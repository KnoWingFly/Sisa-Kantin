import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import type { MenuItem } from '@/features/canteen/api';
import { MenuFormSheet } from '@/features/canteen/MenuFormSheet';
import { fetchPhotoUrl } from '@/features/listings/api';
import { MAX_INPUT_BYTES, prepareImage } from '@/features/photos/imageProcessing';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('@/features/photos/imageProcessing', () => ({
  ...jest.requireActual('@/features/photos/imageProcessing'),
  prepareImage: jest.fn(),
  releasePhoto: jest.fn(),
}));
jest.mock('@/features/listings/api', () => ({
  ...jest.requireActual('@/features/listings/api'),
  fetchPhotoUrl: jest.fn(),
}));

const CANTEEN = 'a0000000-0000-4000-8000-00000000000a';
const NEW_PATH = `${CANTEEN}/menu/new.jpg`;
const pick = jest.mocked(ImagePicker.launchImageLibraryAsync);
const prepare = jest.mocked(prepareImage);

function asset(overrides: Partial<ImagePicker.ImagePickerAsset>): ImagePicker.ImagePickerAsset {
  return {
    uri: 'file:///photo.jpg',
    width: 4000,
    height: 3000,
    mimeType: 'image/jpeg',
    fileSize: 3_000_000,
    ...overrides,
  } as ImagePicker.ImagePickerAsset;
}

const saved: MenuItem = {
  id: 'm1',
  name: 'Soto Ayam',
  normal_price: 17000,
  category: 'Kuah',
  is_active: true,
  photo_path: `${CANTEEN}/menu/old.jpg`,
  description: 'Kuah bening.',
};

async function open(item: MenuItem | null) {
  const upload = jest.fn().mockResolvedValue(NEW_PATH);
  const generate = jest.fn();
  const save = jest.fn().mockResolvedValue(undefined);
  const onSaved = jest.fn();
  const user = userEvent.setup();
  await render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MenuFormSheet
        item={item}
        canteenId={CANTEEN}
        onClose={jest.fn()}
        onSaved={onSaved}
        upload={upload}
        generate={generate}
        save={save}
      />
    </QueryClientProvider>,
  );
  return { user, upload, generate, save, onSaved };
}

async function choosePhoto(user: ReturnType<typeof userEvent.setup>) {
  pick.mockResolvedValue({ canceled: false, assets: [asset({})] });
  prepare.mockResolvedValue({ uri: 'file:///small.jpg', width: 1280, height: 960 });
  await user.press(screen.getByTestId('photo-choose'));
  expect(await screen.findByTestId('photo-preview')).toBeOnTheScreen();
}

beforeEach(async () => {
  await i18n.changeLanguage('id');
  jest.clearAllMocks();
  jest.mocked(fetchPhotoUrl).mockResolvedValue(null);
});

describe('menu form photo (Tambah menu)', () => {
  it('shows the drop zone first and rejects a non-image file with a translated error', async () => {
    const { user } = await open(null);
    pick.mockResolvedValue({ canceled: false, assets: [asset({ mimeType: 'image/gif' })] });
    await user.press(screen.getByTestId('photo-choose'));
    expect(await screen.findByTestId('photo-error')).toHaveTextContent(
      'File harus berupa gambar JPG, PNG, atau WebP.',
    );
    expect(screen.queryByTestId('ai-draft-fill')).toBeNull();
  });

  it('rejects an oversized photo with a translated error', async () => {
    const { user } = await open(null);
    pick.mockResolvedValue({ canceled: false, assets: [asset({ fileSize: MAX_INPUT_BYTES + 1 })] });
    await user.press(screen.getByTestId('photo-choose'));
    expect(await screen.findByTestId('photo-error')).toHaveTextContent(
      'Ukuran foto terlalu besar (maks. 10 MB).',
    );
  });

  it('fills name, category and description from the AI draft but saves nothing until Save', async () => {
    const { user, upload, generate, save } = await open(null);
    generate.mockResolvedValue({
      name: 'Nasi Goreng Telur',
      description: 'Nasi goreng dengan telur mata sapi.',
      category: 'Nasi',
    });
    await choosePhoto(user);
    await user.press(screen.getByTestId('ai-draft-fill'));

    expect(await screen.findByTestId('ai-draft-ready')).toBeOnTheScreen();
    expect(generate).toHaveBeenCalledWith(NEW_PATH);
    expect(screen.getByTestId('menu-name')).toHaveDisplayValue('Nasi Goreng Telur');
    expect(screen.getByTestId('menu-category')).toHaveDisplayValue('Nasi');
    expect(screen.getByTestId('menu-description')).toHaveDisplayValue(
      'Nasi goreng dengan telur mata sapi.',
    );
    expect(save).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('menu-price'), '16000');
    await user.press(screen.getByTestId('menu-save'));
    expect(save).toHaveBeenCalledWith(null, CANTEEN, {
      name: 'Nasi Goreng Telur',
      normal_price: 16000,
      category: 'Nasi',
      description: 'Nasi goreng dengan telur mata sapi.',
      is_active: true,
      photo_path: NEW_PATH,
    });
    // The photo was uploaded once, for the draft, and reused on Save.
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('keeps manual entry working when the AI fails', async () => {
    const { user, generate, save } = await open(null);
    generate.mockRejectedValue({ message: 'AI_UNAVAILABLE' });
    await choosePhoto(user);
    await user.press(screen.getByTestId('ai-draft-fill'));
    expect(await screen.findByTestId('ai-draft-error')).toHaveTextContent(
      'Kamu tetap bisa mengisi formulir secara manual.',
      { exact: false },
    );

    await user.type(screen.getByTestId('menu-name'), 'Gado-gado');
    await user.type(screen.getByTestId('menu-price'), '14000');
    await user.press(screen.getByTestId('menu-save'));
    expect(save).toHaveBeenCalledWith(
      null,
      CANTEEN,
      expect.objectContaining({ name: 'Gado-gado', normal_price: 14000, photo_path: NEW_PATH }),
    );
  });

  it('shows a translated error when the photo upload fails on Save', async () => {
    const { user, upload, save } = await open(null);
    upload.mockRejectedValue(new Error('photo.errors.upload'));
    await choosePhoto(user);
    await user.type(screen.getByTestId('menu-name'), 'Gado-gado');
    await user.type(screen.getByTestId('menu-price'), '14000');
    await user.press(screen.getByTestId('menu-save'));
    expect(await screen.findByTestId('menu-save-error')).toHaveTextContent(
      'Foto gagal diunggah. Coba lagi, ya.',
    );
    expect(save).not.toHaveBeenCalled();
  });
});

describe('menu form photo (Ubah menu)', () => {
  it('keeps the saved photo when nothing changes', async () => {
    const { user, upload, save } = await open(saved);
    expect(screen.getByTestId('menu-photo-saved')).toBeOnTheScreen();
    expect(screen.getByTestId('menu-description')).toHaveDisplayValue('Kuah bening.');
    await user.press(screen.getByTestId('menu-save'));
    expect(save).toHaveBeenCalledWith(
      saved,
      CANTEEN,
      expect.objectContaining({ photo_path: saved.photo_path, description: 'Kuah bening.' }),
    );
    expect(upload).not.toHaveBeenCalled();
  });

  it('removes the photo from the item (the stored object is left alone)', async () => {
    const { user, save } = await open(saved);
    await user.press(screen.getByTestId('menu-photo-remove'));
    expect(screen.getByTestId('photo-choose')).toBeOnTheScreen();
    await user.press(screen.getByTestId('menu-save'));
    expect(save).toHaveBeenCalledWith(
      saved,
      CANTEEN,
      expect.objectContaining({ photo_path: null }),
    );
  });

  it('keeps the saved photo when Replace is started but no new photo is chosen', async () => {
    const { user, upload, save } = await open(saved);
    await user.press(screen.getByTestId('menu-photo-replace'));
    expect(screen.getByTestId('photo-choose')).toBeOnTheScreen();
    await user.press(screen.getByTestId('menu-save'));
    expect(save).toHaveBeenCalledWith(
      saved,
      CANTEEN,
      expect.objectContaining({ photo_path: saved.photo_path }),
    );
    expect(upload).not.toHaveBeenCalled();
  });

  it('replaces the photo with a new upload', async () => {
    const { user, upload, save } = await open(saved);
    await user.press(screen.getByTestId('menu-photo-replace'));
    await choosePhoto(user);
    await user.press(screen.getByTestId('menu-save'));
    expect(upload).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(
      saved,
      CANTEEN,
      expect.objectContaining({ photo_path: NEW_PATH }),
    );
  });
});
