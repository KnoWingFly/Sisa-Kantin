import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { prepareImage } from '@/features/photos/imageProcessing';
import { ImageDropzone } from '@/features/photos/ImageDropzone.web';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('@/features/photos/imageProcessing', () => ({
  ...jest.requireActual('@/features/photos/imageProcessing'),
  prepareImage: jest.fn(),
}));

// Tell React this environment drives updates through act().
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const prepare = jest.mocked(prepareImage);

// jsdom has no image decoder or object URLs; stub just enough for the dropzone.
class FakeImage {
  naturalWidth = 2400;
  naturalHeight = 1800;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    setTimeout(() => this.onload?.(), 0);
  }
}

let container: HTMLDivElement;
let root: Root;

async function mount(node: ReactNode) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(node);
  });
}

function zone(): HTMLElement {
  const el = container.querySelector<HTMLElement>('[data-testid="photo-dropzone"]');
  if (!el) throw new Error('dropzone not rendered');
  return el;
}

/** Dispatches a real DOM drop event carrying `file`. */
async function dropFile(file: File) {
  const event = new Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', { value: { files: [file] } });
  await act(async () => {
    zone().dispatchEvent(event);
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
}

function bigFile(bytes: number, type: string, name: string): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
}

beforeAll(() => {
  Object.defineProperty(window, 'Image', { value: FakeImage, writable: true });
  URL.createObjectURL = jest.fn(() => 'blob:local/test');
  URL.revokeObjectURL = jest.fn();
});

beforeEach(async () => {
  await i18n.changeLanguage('id');
  prepare.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('ImageDropzone (web, real DOM events)', () => {
  it('renders an accessible drop zone with a hidden image-only file input and no camera capture', async () => {
    await mount(<ImageDropzone value={null} onChange={jest.fn()} />);
    expect(zone().getAttribute('role')).toBe('button');
    expect(zone().getAttribute('tabindex')).toBe('0');
    expect(zone().getAttribute('aria-label')).toBe(
      'Unggah foto: seret gambar ke sini atau tekan untuk memilih file',
    );
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(input?.accept).toBe('image/jpeg,image/png,image/webp');
    expect(input?.hasAttribute('capture')).toBe(false);
  });

  it('shows a translated error when a non-image file is dropped', async () => {
    const onChange = jest.fn();
    await mount(<ImageDropzone value={null} onChange={onChange} />);
    await dropFile(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(container.textContent).toContain('File harus berupa gambar JPG, PNG, atau WebP.');
    expect(onChange).not.toHaveBeenCalled();
    expect(prepare).not.toHaveBeenCalled();
  });

  it('shows a translated error when an oversized file is dropped', async () => {
    await mount(<ImageDropzone value={null} onChange={jest.fn()} />);
    await dropFile(bigFile(11 * 1024 * 1024, 'image/jpeg', 'huge.jpg'));
    expect(container.textContent).toContain('Ukuran foto terlalu besar (maks. 10 MB).');
  });

  it('shows the error in English when the UI is English', async () => {
    await i18n.changeLanguage('en');
    await mount(<ImageDropzone value={null} onChange={jest.fn()} />);
    await dropFile(new File(['%PDF'], 'menu.pdf', { type: 'application/pdf' }));
    expect(container.textContent).toContain('The file must be a JPG, PNG or WebP image.');
  });

  it('re-encodes a dropped image and revokes the temporary object URL', async () => {
    prepare.mockResolvedValue({ uri: 'blob:local/small', width: 1280, height: 960 });
    const onChange = jest.fn();
    await mount(<ImageDropzone value={null} onChange={onChange} />);
    await dropFile(new File(['jpeg-bytes'], 'food.jpg', { type: 'image/jpeg' }));
    expect(prepare).toHaveBeenCalledWith('blob:local/test', 2400, 1800);
    expect(onChange).toHaveBeenCalledWith({ uri: 'blob:local/small', width: 1280, height: 960 });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local/test');
  });

  it('opens the file chooser with the keyboard', async () => {
    await mount(<ImageDropzone value={null} onChange={jest.fn()} />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('no input');
    const click = jest.spyOn(input, 'click').mockImplementation(() => undefined);
    await act(async () => {
      zone().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(click).toHaveBeenCalledTimes(1);
  });
});
