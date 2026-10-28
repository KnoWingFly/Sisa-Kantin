import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';

import { generateListingDraft } from '@/features/canteen/aiDraft';
import { createListing, fetchLogs, fetchMenu } from '@/features/canteen/api';
import { CreateListingScreen } from '@/features/canteen/CreateListingScreen';
import type { PreparedPhoto } from '@/features/photos/imageProcessing';
import { uploadListingPhoto } from '@/features/photos/imageProcessing';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({ profile: { canteen_id: 'a0000000-0000-4000-8000-00000000000a' } }),
}));
jest.mock('@/features/canteen/api', () => ({
  ...jest.requireActual('@/features/canteen/api'),
  fetchMenu: jest.fn(),
  fetchLogs: jest.fn(),
  createListing: jest.fn(),
}));
jest.mock('@/features/canteen/aiDraft', () => ({ generateListingDraft: jest.fn() }));
jest.mock('@/features/photos/imageProcessing', () => ({
  releasePhoto: jest.fn(),
  removeUploadedPhoto: jest.fn().mockResolvedValue(undefined),
  uploadListingPhoto: jest.fn(),
}));
// The real drop zone needs DOM/file APIs; a button that "picks" a prepared photo is enough here.
jest.mock('@/features/photos/ImageDropzone', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const rn = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ImageDropzone: ({ onChange }: { onChange: (photo: PreparedPhoto) => void }) =>
      createElement(
        rn.Pressable,
        { testID: 'pick-photo', onPress: () => onChange({ uri: 'blob:x', width: 10, height: 10 }) },
        createElement(rn.Text, null, 'pick'),
      ),
  };
});

const ITEM = 'a1000000-0000-4000-8000-000000000004';
const PATH = 'a0000000-0000-4000-8000-00000000000a/photo.jpg';

async function fillForm() {
  const user = userEvent.setup();
  await render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false, gcTime: Infinity },
            mutations: { gcTime: Infinity },
          },
        })
      }
    >
      <CreateListingScreen />
    </QueryClientProvider>,
  );
  await user.press(await screen.findByTestId(`listing-item-${ITEM}`));
  await user.type(screen.getByTestId('listing-quantity'), '3');
  await user.type(screen.getByTestId('listing-price'), '6000');
  await user.press(screen.getByTestId('listing-deadline-60'));
  await user.press(screen.getByTestId('pick-photo'));
  return user;
}

describe('Create offer with the AI draft', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
    jest.clearAllMocks();
    jest
      .mocked(fetchMenu)
      .mockResolvedValue([
        { id: ITEM, name: 'Gado-gado', normal_price: 10000, category: 'Sayur', is_active: true },
      ]);
    jest.mocked(fetchLogs).mockResolvedValue([]);
    jest.mocked(uploadListingPhoto).mockResolvedValue(PATH);
    jest.mocked(createListing).mockResolvedValue('new-listing');
  });

  it('still publishes manually after the AI fails, reusing the one upload', async () => {
    jest.mocked(generateListingDraft).mockRejectedValue({ message: 'AI_UNAVAILABLE' });
    const user = await fillForm();

    await user.press(screen.getByTestId('ai-draft-fill'));
    expect(await screen.findByTestId('ai-draft-error')).toBeOnTheScreen();
    expect(createListing).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Judul (opsional)'), 'Gado-gado sore');
    await user.press(screen.getByTestId('listing-submit'));

    expect(createListing).toHaveBeenCalledTimes(1);
    expect(jest.mocked(createListing).mock.calls[0]?.[0]).toMatchObject({
      menuItemId: ITEM,
      quantity: 3,
      discountPrice: 6000,
      title: 'Gado-gado sore',
      photoPath: PATH,
    });
    expect(uploadListingPhoto).toHaveBeenCalledTimes(1);
  });

  it('fills the fields from a draft but publishes nothing until Publish is pressed', async () => {
    jest.mocked(generateListingDraft).mockResolvedValue({
      name: 'Gado-gado',
      description: '',
      category: 'Sayur',
    });
    const user = await fillForm();
    await user.type(screen.getByLabelText('Keterangan (opsional)'), 'Tanpa kerupuk');

    await user.press(screen.getByTestId('ai-draft-fill'));
    expect(await screen.findByTestId('ai-draft-ready')).toBeOnTheScreen();
    expect(screen.getByLabelText('Judul (opsional)')).toHaveDisplayValue('Gado-gado');
    // An empty AI description does not wipe the canteen's own text.
    expect(screen.getByLabelText('Keterangan (opsional)')).toHaveDisplayValue('Tanpa kerupuk');
    expect(createListing).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('listing-submit'));
    expect(jest.mocked(createListing).mock.calls[0]?.[0]).toMatchObject({
      title: 'Gado-gado',
      description: 'Tanpa kerupuk',
      photoPath: PATH,
    });
  });
});
