import { render, screen, userEvent } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import { ImageDropzone } from '@/features/photos/ImageDropzone';
import {
  exceedsPixelLimit,
  fitWithin,
  guessImageType,
  MAX_INPUT_BYTES,
  prepareImage,
  validateImageFile,
} from '@/features/photos/imageProcessing';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('@/features/photos/imageProcessing', () => ({
  ...jest.requireActual('@/features/photos/imageProcessing'),
  prepareImage: jest.fn(),
}));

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

describe('validateImageFile', () => {
  it.each([
    [{ type: 'image/jpeg', size: 1000 }, null],
    [{ type: 'image/png', size: 1000 }, null],
    [{ type: 'image/webp', size: 1000 }, null],
    [{ type: 'image/gif', size: 1000 }, 'photo.errors.type'],
    [{ type: 'application/pdf', size: 1000 }, 'photo.errors.type'],
    [{ type: '', size: 1000 }, 'photo.errors.type'],
    [{ type: 'image/jpeg', size: MAX_INPUT_BYTES + 1 }, 'photo.errors.tooLarge'],
  ])('%j -> %s', (file, error) => {
    expect(validateImageFile(file)).toBe(error);
  });
});

describe('type helpers', () => {
  it('guesses MIME types from names and URIs', () => {
    expect(guessImageType('IMG_1.HEIC')).toBe('image/heic');
    expect(guessImageType('file:///x/photo.jpeg?v=1')).toBe('image/jpeg');
    expect(guessImageType('notes.txt')).toBeNull();
    expect(guessImageType(undefined)).toBeNull();
  });

  it('allows HEIC only where it will be converted (native)', () => {
    expect(validateImageFile({ type: 'image/heic', size: 1000 })).toBe('photo.errors.type');
    expect(validateImageFile({ type: 'image/heic', size: 1000 }, { allowHeic: true })).toBeNull();
  });

  it('flags decompression-bomb dimensions', () => {
    expect(exceedsPixelLimit(8000, 6000)).toBe(true);
    expect(exceedsPixelLimit(4000, 3000)).toBe(false);
  });
});

describe('fitWithin', () => {
  it('scales the long side down to 1280 and keeps the ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(1000, 3000)).toEqual({ width: 427, height: 1280 });
  });

  it('never upscales', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe('ImageDropzone (native picker)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
    pick.mockReset();
    prepare.mockReset();
  });

  it('rejects a non-image file with a translated error', async () => {
    const user = userEvent.setup();
    pick.mockResolvedValue({ canceled: false, assets: [asset({ mimeType: 'image/gif' })] });
    const onChange = jest.fn();
    await render(<ImageDropzone value={null} onChange={onChange} />);
    await user.press(screen.getByTestId('photo-choose'));
    expect(await screen.findByTestId('photo-error')).toHaveTextContent(
      'File harus berupa gambar JPG, PNG, atau WebP.',
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(prepare).not.toHaveBeenCalled();
  });

  it('rejects an oversized photo', async () => {
    const user = userEvent.setup();
    pick.mockResolvedValue({
      canceled: false,
      assets: [asset({ fileSize: MAX_INPUT_BYTES + 1 })],
    });
    await render(<ImageDropzone value={null} onChange={jest.fn()} />);
    await user.press(screen.getByTestId('photo-choose'));
    expect(await screen.findByTestId('photo-error')).toHaveTextContent(
      'Ukuran foto terlalu besar (maks. 10 MB).',
    );
  });

  it('re-encodes a valid photo before handing it to the form', async () => {
    const user = userEvent.setup();
    pick.mockResolvedValue({ canceled: false, assets: [asset({})] });
    prepare.mockResolvedValue({ uri: 'file:///small.jpg', width: 1280, height: 960 });
    const onChange = jest.fn();
    await render(<ImageDropzone value={null} onChange={onChange} />);
    await user.press(screen.getByTestId('photo-choose'));
    expect(prepare).toHaveBeenCalledWith('file:///photo.jpg', 4000, 3000);
    expect(onChange).toHaveBeenCalledWith({ uri: 'file:///small.jpg', width: 1280, height: 960 });
  });

  it('accepts iPhone HEIC photos on native and infers a missing MIME type', async () => {
    const user = userEvent.setup();
    pick.mockResolvedValue({
      canceled: false,
      assets: [
        asset({ mimeType: undefined, fileName: 'IMG_0001.HEIC', uri: 'file:///IMG_0001.HEIC' }),
      ],
    });
    prepare.mockResolvedValue({ uri: 'file:///small.jpg', width: 1280, height: 960 });
    const onChange = jest.fn();
    await render(<ImageDropzone value={null} onChange={onChange} />);
    await user.press(screen.getByTestId('photo-choose'));
    expect(prepare).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith({ uri: 'file:///small.jpg', width: 1280, height: 960 });
  });

  it('reports images with too many pixels as too large', async () => {
    const user = userEvent.setup();
    pick.mockResolvedValue({ canceled: false, assets: [asset({})] });
    prepare.mockRejectedValue(new Error('photo.errors.tooLarge'));
    await render(<ImageDropzone value={null} onChange={jest.fn()} />);
    await user.press(screen.getByTestId('photo-choose'));
    expect(await screen.findByTestId('photo-error')).toHaveTextContent(
      'Ukuran foto terlalu besar (maks. 10 MB).',
    );
  });

  it('does nothing when the picker is cancelled', async () => {
    const user = userEvent.setup();
    pick.mockResolvedValue({ canceled: true, assets: null });
    const onChange = jest.fn();
    await render(<ImageDropzone value={null} onChange={onChange} />);
    await user.press(screen.getByTestId('photo-choose'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('photo-error')).toBeNull();
  });

  it('shows a preview with a remove button once a photo is chosen', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    await render(
      <ImageDropzone
        value={{ uri: 'file:///small.jpg', width: 1280, height: 960 }}
        onChange={onChange}
      />,
    );
    expect(screen.getByTestId('photo-preview')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Hapus foto' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
