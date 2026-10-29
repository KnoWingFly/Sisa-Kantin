import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { fetchCampusImpact, fetchMyImpact, totalsOf } from '@/features/impact/api';
import { CampusImpactScreen } from '@/features/impact/CampusImpactScreen';
import { MyImpactScreen } from '@/features/impact/MyImpactScreen';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('@/features/impact/api', () => ({
  ...jest.requireActual('@/features/impact/api'),
  fetchMyImpact: jest.fn(),
  fetchCampusImpact: jest.fn(),
}));

const myImpact = jest.mocked(fetchMyImpact);
const campus = jest.mocked(fetchCampusImpact);

async function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

// Same fixtures as supabase/tests/database/008_impact.test.sql.
const rows = [
  {
    canteen_id: 'a',
    canteen_name: 'Zz Impact A',
    portions_saved: 5,
    rupiah_saved: 40000,
    picked_up_orders: 2,
  },
  {
    canteen_id: 'b',
    canteen_name: 'Zz Impact B',
    portions_saved: 1,
    rupiah_saved: 6000,
    picked_up_orders: 1,
  },
  {
    canteen_id: 'c',
    canteen_name: 'Zz Impact C',
    portions_saved: 0,
    rupiah_saved: 0,
    picked_up_orders: 0,
  },
];

describe('impact screens', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
    myImpact.mockReset();
    campus.mockReset();
  });

  it('shows a student their own impact', async () => {
    myImpact.mockResolvedValue({ portions_saved: 3, rupiah_saved: 22000, picked_up_orders: 2 });
    await renderWithClient(<MyImpactScreen />);
    // The hero numbers count up from 0, so wait for the final values.
    await waitFor(() =>
      expect(screen.getByTestId('impact-portions')).toHaveTextContent('3', { exact: false }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('impact-rupiah')).toHaveTextContent('Rp 22.000', { exact: false }),
    );
    expect(screen.getByTestId('impact-orders')).toHaveTextContent('2', { exact: false });
  });

  it('shows an encouraging empty state before the first pickup', async () => {
    myImpact.mockResolvedValue({ portions_saved: 0, rupiah_saved: 0, picked_up_orders: 0 });
    await renderWithClient(<MyImpactScreen />);
    expect(await screen.findByText('Belum ada dampak')).toBeOnTheScreen();
  });

  it('shows campus totals that match the per-canteen rows', async () => {
    campus.mockResolvedValue(rows);
    await renderWithClient(<CampusImpactScreen />);
    expect(await screen.findByTestId('campus-portions')).toHaveTextContent('6', { exact: false });
    expect(screen.getByTestId('campus-rupiah')).toHaveTextContent('Rp 46.000', { exact: false });
    expect(screen.getByTestId('campus-orders')).toHaveTextContent('3', { exact: false });
    expect(screen.getByTestId('campus-row-a')).toHaveTextContent(
      '5 porsi · Rp 40.000 · 2 pesanan',
      { exact: false },
    );
  });

  it('uses singular and plural forms per canteen row in English', async () => {
    await i18n.changeLanguage('en');
    campus.mockResolvedValue(rows);
    await renderWithClient(<CampusImpactScreen />);
    expect(await screen.findByTestId('campus-row-b')).toHaveTextContent(
      '1 portion · Rp 6.000 · 1 order',
      { exact: false },
    );
    expect(screen.getByTestId('campus-row-a')).toHaveTextContent(
      '5 portions · Rp 40.000 · 2 orders',
      {
        exact: false,
      },
    );
  });

  it('shows a translated refusal for non-admins', async () => {
    campus.mockRejectedValue({ message: 'NOT_ALLOWED' });
    await renderWithClient(<CampusImpactScreen />);
    expect(await screen.findByText('Kamu tidak punya akses untuk tindakan ini.')).toBeOnTheScreen();
  });

  it('totalsOf sums every canteen', () => {
    expect(totalsOf(rows)).toEqual({ portions_saved: 6, rupiah_saved: 46000, picked_up_orders: 3 });
  });
});
