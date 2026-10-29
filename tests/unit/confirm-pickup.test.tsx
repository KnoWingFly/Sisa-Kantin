import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import type { PickupResult } from '@/features/canteen/api';
import { ConfirmPickupForm } from '@/features/canteen/ConfirmPickupForm';
import { isValidPickupCode, normalizePickupCode } from '@/features/canteen/pickupCode';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));

const result: PickupResult = {
  order_id: 'o1',
  listing_title: 'Mie Ayam',
  quantity: 2,
  unit_discount_price: 8000,
  total_due: 16000,
};

describe('pickup code normalisation', () => {
  it.each([
    ['abcd 2345', 'ABCD2345'],
    ['ABCD-2345', 'ABCD2345'],
    [' ab cd-23 45 ', 'ABCD2345'],
  ])('%s -> %s', (input, code) => {
    expect(normalizePickupCode(input)).toBe(code);
    expect(isValidPickupCode(normalizePickupCode(input))).toBe(true);
  });

  it('rejects ambiguous characters and wrong lengths', () => {
    expect(isValidPickupCode('ABCD2340')).toBe(false);
    expect(isValidPickupCode('ABCDI345')).toBe(false);
    expect(isValidPickupCode('ABC2345')).toBe(false);
  });
});

describe('ConfirmPickupForm', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
  });

  it('sends the normalised code and shows the amount to charge', async () => {
    const user = userEvent.setup();
    const confirm = jest.fn().mockResolvedValue(result);
    await render(<ConfirmPickupForm confirm={confirm} />);
    await user.type(screen.getByTestId('confirm-input'), 'mv33-yt9w');
    expect(screen.getByTestId('confirm-preview')).toHaveTextContent('MV33 YT9W');
    await user.press(screen.getByTestId('confirm-submit'));

    expect(confirm).toHaveBeenCalledWith('MV33YT9W');
    expect(await screen.findByText('Berhasil! Serahkan pesanannya.')).toBeOnTheScreen();
    expect(screen.getByTestId('confirm-due')).toHaveTextContent('Total bayar: Rp 16.000');
  });

  it('checks the format before calling the server', async () => {
    const user = userEvent.setup();
    const confirm = jest.fn();
    await render(<ConfirmPickupForm confirm={confirm} />);
    await user.type(screen.getByTestId('confirm-input'), 'abc');
    await user.press(screen.getByTestId('confirm-submit'));
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.getByTestId('confirm-error')).toHaveTextContent(
      'Kode terdiri dari 8 huruf/angka (tanpa 0, O, 1, atau I). Cek lagi kodenya, ya.',
    );
  });

  it.each([
    ['ALREADY_PICKED_UP', 'Pesanan ini sudah diambil sebelumnya.'],
    ['INVALID_CODE', 'Kode tidak ditemukan untuk kantin ini. Cek lagi kodenya.'],
    ['DEADLINE_PASSED', 'Pesanan ini sudah lewat batas waktu ambil. Jangan diserahkan.'],
    ['INVALID_STATUS', 'Pesanan ini sudah dibatalkan. Jangan diserahkan.'],
  ])('shows a translated message for %s', async (code, text) => {
    const user = userEvent.setup();
    const confirm = jest.fn().mockRejectedValue({ message: code });
    await render(<ConfirmPickupForm confirm={confirm} />);
    await user.type(screen.getByTestId('confirm-input'), 'ABCD2345');
    await user.press(screen.getByTestId('confirm-submit'));
    expect(await screen.findByTestId('confirm-error')).toHaveTextContent(text);
  });

  it('is ready for the next code after a success', async () => {
    const user = userEvent.setup();
    await render(<ConfirmPickupForm confirm={jest.fn().mockResolvedValue(result)} />);
    await user.type(screen.getByTestId('confirm-input'), 'ABCD2345');
    await user.press(screen.getByTestId('confirm-submit'));
    await user.press(await screen.findByTestId('confirm-next'));
    expect(screen.getByTestId('confirm-input')).toHaveDisplayValue('');
  });

  it('sends one request when Enter and the button are pressed together', async () => {
    const user = userEvent.setup();
    let resolve: (value: PickupResult) => void = () => undefined;
    const confirm = jest.fn(
      () =>
        new Promise<PickupResult>((r) => {
          resolve = r;
        }),
    );
    await render(<ConfirmPickupForm confirm={confirm} />);
    const input = screen.getByTestId('confirm-input');
    await user.type(input, 'MV33YT9W');
    // Both events in the same tick, before React re-renders the busy state.
    await act(async () => {
      fireEvent(input, 'submitEditing');
      fireEvent.press(screen.getByTestId('confirm-submit'));
    });
    expect(confirm).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve(result);
    });
    expect(await screen.findByTestId('confirm-success')).toBeOnTheScreen();
  });
});
