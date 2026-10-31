import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { PredictionsScreen } from '@/features/canteen/PredictionsScreen';
import {
  fetchPredictions,
  priceForDiscount,
  type PredictionsResponse,
} from '@/features/canteen/predictions';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/features/canteen/predictions', () => ({
  ...jest.requireActual('@/features/canteen/predictions'),
  fetchPredictions: jest.fn(),
}));

const fetchMock = jest.mocked(fetchPredictions);

const response: PredictionsResponse = {
  targetDate: '2026-10-29',
  modelVersion: 'baseline-v1',
  items: [
    {
      menuItemId: '7f2c1c6e-2b1a-4c3d-8e9f-0a1b2c3d4e5f',
      name: 'Nasi Ayam Geprek',
      normalPrice: 18000,
      prediction: {
        predictedLeftover: 3.75,
        suggestedProduction: 27,
        suggestedDiscountPercent: 30,
        sampleCount: 4,
        usedFallback: false,
        method: 'mean_last4',
        backtestMae: 1.5,
        inputsSimulated: true,
        modelVersion: 'baseline-v1',
      },
    },
    {
      menuItemId: '8f2c1c6e-2b1a-4c3d-8e9f-0a1b2c3d4e5f',
      name: 'Menu Baru',
      normalPrice: 15000,
      prediction: null,
    },
  ],
};

async function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PredictionsScreen />
    </QueryClientProvider>,
  );
}

describe('PredictionsScreen', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
    fetchMock.mockReset();
    jest.mocked(router.push).mockReset();
  });

  it('shows predictions, the simulated badge and an honest insufficient-data state', async () => {
    fetchMock.mockResolvedValue(response);
    await renderScreen();
    expect(await screen.findByText('Nasi Ayam Geprek')).toBeOnTheScreen();
    expect(screen.getByText('sekitar 3,75 porsi')).toBeOnTheScreen();
    expect(screen.getByText('27 porsi')).toBeOnTheScreen();
    expect(screen.getByText('30%')).toBeOnTheScreen();
    expect(screen.getByText('Berdasarkan 4 hari Kamis terakhir.')).toBeOnTheScreen();
    expect(
      screen.queryByText('Datanya masih sedikit, jadi perkiraan ini kurang bisa diandalkan.'),
    ).toBeNull();
    expect(screen.getByText('Data simulasi')).toBeOnTheScreen();
    expect(screen.getByText('Belum cukup data')).toBeOnTheScreen();
    expect(screen.getByText('Untuk Kamis, 29 Oktober')).toBeOnTheScreen();
  });

  it('prefills a listing with the suggested discount but never publishes', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(response);
    await renderScreen();
    await user.press(
      await screen.findByRole('button', {
        name: 'Pakai saran diskon di penawaran untuk Nasi Ayam Geprek',
      }),
    );
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/canteen/listing/new',
      params: { menuItemId: '7f2c1c6e-2b1a-4c3d-8e9f-0a1b2c3d4e5f', discountPercent: '30' },
    });
  });

  it('shows a translated error when the function refuses', async () => {
    fetchMock.mockRejectedValue({ message: 'NOT_ALLOWED' });
    await renderScreen();
    expect(await screen.findByText('Kamu tidak punya akses untuk tindakan ini.')).toBeOnTheScreen();
  });

  it('switches to English', async () => {
    await i18n.changeLanguage('en');
    fetchMock.mockResolvedValue(response);
    await renderScreen();
    expect(await screen.findByText('about 3.75 portions')).toBeOnTheScreen();
    expect(screen.getByText('Based on the last 4 Thursdays.')).toBeOnTheScreen();
    expect(screen.getByText('Not enough data yet')).toBeOnTheScreen();
  });
});

describe('PredictionsScreen with little data', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
  });

  it('warns when the estimate rests on fewer than 3 logs', async () => {
    fetchMock.mockResolvedValue({
      ...response,
      items: [
        {
          menuItemId: '9f2c1c6e-2b1a-4c3d-8e9f-0a1b2c3d4e5f',
          name: 'Soto',
          normalPrice: 17000,
          prediction: {
            predictedLeftover: 1,
            suggestedProduction: 9,
            suggestedDiscountPercent: 20,
            sampleCount: 2,
            usedFallback: true,
            method: 'mean_all',
            backtestMae: null,
            inputsSimulated: false,
            modelVersion: 'baseline-v1',
          },
        },
      ],
    });
    await renderScreen();
    expect(
      await screen.findByText('Datanya masih sedikit, jadi perkiraan ini kurang bisa diandalkan.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Catatan untuk hari Kamis masih kurang, jadi semua 2 catatan dari 12 minggu terakhir dipakai.',
      ),
    ).toBeOnTheScreen();
  });
});

describe('priceForDiscount', () => {
  it.each([
    [18000, 30, 12600],
    [15000, 20, 12000],
    [16500, 50, 8200],
    [100, 20, 0],
  ])('normal %d at %d%% -> %d', (normal, percent, price) => {
    expect(priceForDiscount(normal, percent)).toBe(price);
  });

  it('is always below the normal price', () => {
    for (const normal of [500, 999, 1000, 16000]) {
      for (const percent of [20, 30, 40, 50]) {
        expect(priceForDiscount(normal, percent)).toBeLessThan(normal);
      }
    }
  });
});
