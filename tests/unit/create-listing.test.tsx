import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';

import { createListing, fetchLogs, fetchMenu, type MenuItem } from '@/features/canteen/api';
import { CreateListingScreen } from '@/features/canteen/CreateListingScreen';
import { fetchPhotoUrl } from '@/features/listings/api';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
    canGoBack: () => true,
  },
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
jest.mock('@/features/listings/api', () => ({
  ...jest.requireActual('@/features/listings/api'),
  fetchPhotoUrl: jest.fn(),
}));

const WITH_PHOTO: MenuItem = {
  id: 'a1000000-0000-4000-8000-000000000004',
  name: 'Gado-gado',
  normal_price: 10000,
  category: 'Sayur',
  category_id: 'a3000000-0000-4000-8000-000000000003',
  shelf_life_hours: 4,
  is_active: true,
  photo_path: 'a0000000-0000-4000-8000-00000000000a/menu/gado.jpg',
  description: 'Sayur rebus dengan bumbu kacang.',
};
const NO_PHOTO: MenuItem = {
  ...WITH_PHOTO,
  id: 'a1000000-0000-4000-8000-000000000005',
  name: 'Mie Ayam',
  photo_path: null,
  description: null,
};

async function openForm(itemId: string) {
  const user = userEvent.setup();
  await render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CreateListingScreen />
    </QueryClientProvider>,
  );
  await user.press(await screen.findByTestId(`listing-item-${itemId}`));
  return user;
}

beforeEach(async () => {
  await i18n.changeLanguage('id');
  jest.clearAllMocks();
  jest.mocked(fetchMenu).mockResolvedValue([WITH_PHOTO, NO_PHOTO]);
  jest.mocked(fetchLogs).mockResolvedValue([]);
  jest.mocked(fetchPhotoUrl).mockResolvedValue(null);
  jest.mocked(createListing).mockResolvedValue('new-listing');
});

describe('Create listing (no photo upload)', () => {
  it('has no photo upload and shows the chosen menu item instead', async () => {
    await openForm(WITH_PHOTO.id);
    expect(screen.queryByTestId('photo-choose')).toBeNull();
    expect(screen.queryByTestId('photo-dropzone')).toBeNull();
    expect(screen.queryByTestId('ai-draft-fill')).toBeNull();
    expect(screen.getByTestId('listing-selected')).toHaveTextContent(
      'Foto diambil dari menu ini.',
      {
        exact: false,
      },
    );
  });

  it('prefills the description from the menu and shows a live "Hemat X%" preview', async () => {
    const user = await openForm(WITH_PHOTO.id);
    expect(screen.getByTestId('listing-description')).toHaveDisplayValue(
      'Sayur rebus dengan bumbu kacang.',
    );
    await user.type(screen.getByTestId('listing-price'), '6000');
    expect(screen.getByTestId('listing-price-preview')).toHaveTextContent('Hemat 40%', {
      exact: false,
    });
  });

  it('publishes with the menu description by default; the photo comes from the item in the database', async () => {
    const user = await openForm(WITH_PHOTO.id);
    await user.type(screen.getByTestId('listing-quantity'), '3');
    await user.type(screen.getByTestId('listing-price'), '6000');
    await user.press(screen.getByTestId('listing-deadline-60'));
    await user.press(screen.getByTestId('listing-submit'));

    expect(createListing).toHaveBeenCalledTimes(1);
    const input = jest.mocked(createListing).mock.calls[0]?.[0];
    expect(input).toMatchObject({
      menuItemId: WITH_PHOTO.id,
      quantity: 3,
      discountPrice: 6000,
      description: 'Sayur rebus dengan bumbu kacang.',
    });
    expect(input).not.toHaveProperty('photoPath');
  });

  it('sends an edited description instead of the menu default', async () => {
    const user = await openForm(WITH_PHOTO.id);
    await user.clear(screen.getByTestId('listing-description'));
    await user.type(screen.getByTestId('listing-description'), 'Tanpa kerupuk');
    await user.type(screen.getByTestId('listing-quantity'), '2');
    await user.type(screen.getByTestId('listing-price'), '6000');
    await user.press(screen.getByTestId('listing-deadline-60'));
    await user.press(screen.getByTestId('listing-submit'));
    expect(jest.mocked(createListing).mock.calls[0]?.[0]).toMatchObject({
      description: 'Tanpa kerupuk',
    });
  });

  it('suggests adding a photo on the Menu page when the item has none', async () => {
    await openForm(NO_PHOTO.id);
    expect(screen.getByTestId('listing-selected')).toHaveTextContent('Menu ini belum punya foto', {
      exact: false,
    });
    expect(screen.getByTestId('listing-selected-photo-placeholder')).toBeOnTheScreen();
  });
});
