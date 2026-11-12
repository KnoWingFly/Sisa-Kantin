import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import type { ReactElement } from 'react';

import { cancelOrder, type MyOrder } from '@/features/orders/api';
import { OrderCard } from '@/features/orders/OrderCard';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('@/features/orders/api', () => ({
  ...jest.requireActual('@/features/orders/api'),
  cancelOrder: jest.fn(),
}));

const mockedCancel = jest.mocked(cancelOrder);

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const base: MyOrder = {
  id: 'o1',
  listing_id: 'l1',
  listing_title: 'Mie Ayam',
  canteen_name: 'Kantin A',
  canteen_id: 'c1',
  canteen_location: 'Gedung A',
  canteen_active: true,
  pickup_deadline: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  consume_by: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
  quantity: 2,
  unit_normal_price: 15000,
  unit_discount_price: 8000,
  pickup_code: 'MV33YT9W',
  status: 'reserved',
  created_at: new Date().toISOString(),
  picked_up_at: null,
  photo_path: null,
  category: 'Mie',
  listing_status: 'closed',
  quantity_available: 0,
};

describe('OrderCard', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
    mockedCancel.mockReset();
  });

  it('shows the pickup code as large grouped text with the total', async () => {
    await renderWithClient(<OrderCard order={base} />);
    expect(screen.getByTestId('pickup-code')).toHaveTextContent('MV33 YT9W');
    expect(screen.getByText('2 porsi · Rp 16.000')).toBeOnTheScreen();
    expect(screen.getByText('Menunggu diambil')).toBeOnTheScreen();
  });

  it('copies the code', async () => {
    const user = userEvent.setup();
    await renderWithClient(<OrderCard order={base} />);
    await user.press(screen.getByRole('button', { name: 'Salin kode' }));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('MV33YT9W');
    expect(await screen.findByText('Kode disalin')).toBeOnTheScreen();
  });

  it('asks for confirmation before cancelling', async () => {
    const user = userEvent.setup();
    mockedCancel.mockResolvedValue(undefined);
    await renderWithClient(<OrderCard order={base} />);

    await user.press(screen.getByRole('button', { name: 'Batalkan pesanan' }));
    expect(mockedCancel).not.toHaveBeenCalled();
    expect(screen.getByText('Yakin mau batalkan pesanan ini?')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Ya, batalkan' }));
    expect(mockedCancel).toHaveBeenCalledWith('o1');
  });

  it('shows a translated error when cancelling fails', async () => {
    const user = userEvent.setup();
    mockedCancel.mockRejectedValue({ message: 'DEADLINE_PASSED' });
    await renderWithClient(<OrderCard order={base} />);
    await user.press(screen.getByRole('button', { name: 'Batalkan pesanan' }));
    await user.press(screen.getByRole('button', { name: 'Ya, batalkan' }));
    expect(await screen.findByText('Batas waktu ambil sudah lewat.')).toBeOnTheScreen();
  });

  it('hides the code and cancel action for finished orders', async () => {
    await renderWithClient(<OrderCard order={{ ...base, status: 'cancelled' }} />);
    expect(screen.getByText('Dibatalkan')).toBeOnTheScreen();
    expect(screen.queryByTestId('pickup-code')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Batalkan pesanan' })).toBeNull();
  });
});
