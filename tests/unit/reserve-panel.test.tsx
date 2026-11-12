import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ReservePanel } from '@/features/orders/ReservePanel';
import type { ReserveResult } from '@/features/orders/api';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const ok: ReserveResult = {
  order_id: 'o1',
  pickup_code: 'ABCD2345',
  quantity: 2,
  unit_discount_price: 10000,
};

describe('ReservePanel', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
  });

  it('caps the quantity at 3 per order even when more stock is left', async () => {
    const user = userEvent.setup();
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={10}
        discountPrice={10000}
        unavailable={false}
        reserve={jest.fn()}
      />,
    );
    const plus = screen.getByRole('button', { name: 'Tambah porsi' });
    await user.press(plus);
    await user.press(plus);
    await user.press(plus);
    expect(screen.getByTestId('reserve-quantity')).toHaveTextContent('3');
    expect(plus).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pesan 3 porsi · Rp 30.000' })).toBeEnabled();
  });

  it('caps the quantity at the remaining stock', async () => {
    const user = userEvent.setup();
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={2}
        discountPrice={8000}
        unavailable={false}
        reserve={jest.fn()}
      />,
    );
    const plus = screen.getByRole('button', { name: 'Tambah porsi' });
    await user.press(plus);
    await user.press(plus);
    expect(screen.getByTestId('reserve-quantity')).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: 'Kurangi porsi' })).toBeEnabled();
  });

  it('shows the pickup code after a successful reservation', async () => {
    const user = userEvent.setup();
    const reserve = jest.fn().mockResolvedValue(ok);
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={5}
        discountPrice={10000}
        unavailable={false}
        reserve={reserve}
      />,
    );
    await user.press(screen.getByRole('button', { name: 'Tambah porsi' }));
    await user.press(screen.getByTestId('reserve-submit'));
    await user.press(screen.getByTestId('reserve-confirm'));

    expect(reserve).toHaveBeenCalledWith('l1', 2);
    expect(await screen.findByText('Pesanan berhasil dibuat!')).toBeOnTheScreen();
    expect(screen.getByTestId('pickup-code')).toHaveTextContent('ABCD 2345');
  });

  it('shows a translated message for a stable RPC error code', async () => {
    const user = userEvent.setup();
    const reserve = jest.fn().mockRejectedValue({
      message: 'INSUFFICIENT_STOCK',
      code: 'P0001',
      details: null,
      hint: null,
    });
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={1}
        discountPrice={10000}
        unavailable={false}
        reserve={reserve}
      />,
    );
    await user.press(screen.getByTestId('reserve-submit'));
    await user.press(screen.getByTestId('reserve-confirm'));
    expect(await screen.findByTestId('reserve-error')).toHaveTextContent(
      'Stok tidak cukup. Coba kurangi jumlah porsi.',
    );
  });

  it('switches the message language with the UI language', async () => {
    await i18n.changeLanguage('en');
    const user = userEvent.setup();
    const reserve = jest.fn().mockRejectedValue({ message: 'DEADLINE_PASSED' });
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={1}
        discountPrice={10000}
        unavailable={false}
        reserve={reserve}
      />,
    );
    await user.press(screen.getByTestId('reserve-submit'));
    await user.press(screen.getByTestId('reserve-confirm'));
    expect(await screen.findByTestId('reserve-error')).toHaveTextContent(
      'The pickup deadline has passed.',
    );
  });

  it('explains the per-order / active-order limit', async () => {
    const user = userEvent.setup();
    const reserve = jest
      .fn()
      .mockRejectedValue({ message: 'LIMIT_REACHED', code: 'P0001', hint: 'ACTIVE_ORDERS' });
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={5}
        discountPrice={10000}
        unavailable={false}
        reserve={reserve}
      />,
    );
    await user.press(screen.getByTestId('reserve-submit'));
    await user.press(screen.getByTestId('reserve-confirm'));
    expect(await screen.findByTestId('reserve-error')).toHaveTextContent(
      'Kamu sudah punya 3 pesanan aktif. Ambil atau batalkan salah satu dulu, ya.',
    );
  });

  it('shows a busy state while the request is pending', async () => {
    const user = userEvent.setup();
    const reserve = jest.fn(() => new Promise<ReserveResult>(() => undefined));
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={5}
        discountPrice={10000}
        unavailable={false}
        reserve={reserve}
      />,
    );
    await user.press(screen.getByTestId('reserve-submit'));
    await user.press(screen.getByTestId('reserve-confirm'));
    const submit = screen.getByTestId('reserve-submit');
    expect(submit).toBeBusy();
    expect(submit).toBeDisabled();
  });

  it('is disabled when the listing is unavailable or sold out', async () => {
    const reserve = jest.fn();
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={0}
        discountPrice={10000}
        unavailable={false}
        reserve={reserve}
      />,
    );
    expect(screen.getByRole('button', { name: 'Habis' })).toBeDisabled();
  });

  it('sends only one request on a double tap', async () => {
    const user = userEvent.setup();
    let resolve: (value: ReserveResult) => void = () => undefined;
    const reserve = jest.fn(
      () =>
        new Promise<ReserveResult>((r) => {
          resolve = r;
        }),
    );
    await renderWithClient(
      <ReservePanel
        listingId="l1"
        available={3}
        discountPrice={10000}
        unavailable={false}
        reserve={reserve}
      />,
    );
    await user.press(screen.getByTestId('reserve-submit'));
    const confirm = screen.getByTestId('reserve-confirm');
    await user.press(confirm);
    await user.press(confirm);
    expect(reserve).toHaveBeenCalledTimes(1);
    resolve(ok);
    expect(await screen.findByTestId('pickup-code')).toBeOnTheScreen();
  });
});
