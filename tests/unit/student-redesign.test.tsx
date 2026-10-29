import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { PhotoThumb, PriceTag } from '@/components';
import { fetchPhotoUrl, type Listing } from '@/features/listings/api';
import { ListingCard } from '@/features/listings/ListingCard';
import { gridColumns } from '@/features/listings/StudentHomeScreen';
import type { MyOrder } from '@/features/orders/api';
import { splitOrders } from '@/features/orders/MyOrdersScreen';
import i18n from '@/i18n';
import { discountPercent } from '@/lib/format';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
jest.mock('@/features/listings/api', () => ({
  ...jest.requireActual('@/features/listings/api'),
  fetchPhotoUrl: jest.fn(),
}));

const mockedPhotoUrl = jest.mocked(fetchPhotoUrl);

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const listing: Listing = {
  id: 'l1',
  title: 'Mie Ayam',
  description: '',
  photo_path: null,
  quantity_total: 5,
  quantity_available: 3,
  discount_price: 9000,
  pickup_deadline: new Date(Date.now() + 2 * 3_600_000).toISOString(),
  status: 'active',
  is_simulated: false,
  canteen_id: 'c1',
  canteen_name: 'Kantin Demo A',
  normal_price: 15000,
  category: 'Mie',
};

beforeEach(async () => {
  await i18n.changeLanguage('id');
  mockedPhotoUrl.mockReset();
});

describe('PriceTag math (integer IDR)', () => {
  it('rounds the percent saved down to a whole number', () => {
    expect(discountPercent(16000, 9000)).toBe(43); // 43.75 → 43
    expect(discountPercent(15000, 9000)).toBe(40);
    expect(discountPercent(10000, 9999)).toBe(0); // 0.01% → 0
    expect(discountPercent(10000, 1)).toBe(99);
  });

  it('is 0 for no discount or bad input', () => {
    expect(discountPercent(10000, 10000)).toBe(0);
    expect(discountPercent(10000, 12000)).toBe(0);
    expect(discountPercent(0, 0)).toBe(0);
  });

  it('shows the discount price, the struck normal price and "Hemat X%"', async () => {
    await render(<PriceTag normalPrice={16000} discountPrice={9000} />);
    expect(screen.getByText('Rp 9.000')).toBeOnTheScreen();
    expect(screen.getByText('Rp 16.000')).toBeOnTheScreen();
    expect(screen.getByTestId('price-save')).toHaveTextContent('Hemat 43%');
    expect(screen.getByLabelText('Harga Rp 9.000, harga normal Rp 16.000')).toBeOnTheScreen();
  });

  it('hides the badge when there is no saving', async () => {
    await render(<PriceTag normalPrice={9000} discountPrice={9000} />);
    expect(screen.queryByTestId('price-save')).toBeNull();
  });
});

describe('no-photo fallback', () => {
  it('shows the category placeholder, named after the item, when there is no photo', async () => {
    await renderWithClient(<PhotoThumb path={null} label="Mie Ayam" category="Mie" />);
    const placeholder = screen.getByTestId('photo-placeholder');
    expect(placeholder).toHaveProp('accessibilityLabel', 'Mie Ayam');
    expect(mockedPhotoUrl).not.toHaveBeenCalled();
  });

  it('falls back to the placeholder when the signed URL cannot be created', async () => {
    mockedPhotoUrl.mockResolvedValue(null);
    await renderWithClient(<PhotoThumb path="c1/menu/x.jpg" label="Soto" category="Kuah" />);
    expect(await screen.findByTestId('photo-placeholder')).toBeOnTheScreen();
    expect(mockedPhotoUrl).toHaveBeenCalledWith('c1/menu/x.jpg');
  });
});

describe('ListingCard', () => {
  it('leads with the photo (or placeholder) and shows discount, price and stock', async () => {
    await renderWithClient(<ListingCard listing={listing} />);
    expect(screen.getByTestId('photo-placeholder')).toBeOnTheScreen();
    expect(screen.getByText('-40%')).toBeOnTheScreen();
    expect(screen.getByText('Rp 9.000')).toBeOnTheScreen();
    expect(screen.getByTestId('listing-stock-l1')).toHaveTextContent('Sisa 3 porsi', {
      exact: false,
    });
    expect(screen.getByRole('link')).toHaveAccessibleName(/Mie Ayam dari Kantin Demo A/);
  });

  it('says sold out when no stock is left', async () => {
    await renderWithClient(<ListingCard listing={{ ...listing, quantity_available: 0 }} />);
    expect(screen.getByTestId('listing-stock-l1')).toHaveTextContent('Habis', { exact: false });
  });
});

describe('layout helpers', () => {
  it('uses 1 column on phones, 2 on tablets, 3 on desktop (capped)', () => {
    expect(gridColumns(358, 300)).toBe(1);
    expect(gridColumns(700, 300)).toBe(2);
    expect(gridColumns(1008, 300)).toBe(3);
    expect(gridColumns(2000, 300)).toBe(3);
    expect(gridColumns(0, 300)).toBe(1);
  });

  it('splits orders into active and history, keeping their order', () => {
    const order = (id: string, status: MyOrder['status']) => ({ id, status }) as MyOrder;
    const { active, history } = splitOrders([
      order('a', 'reserved'),
      order('b', 'picked_up'),
      order('c', 'reserved'),
      order('d', 'cancelled'),
    ]);
    expect(active.map((o) => o.id)).toEqual(['a', 'c']);
    expect(history.map((o) => o.id)).toEqual(['b', 'd']);
  });
});
