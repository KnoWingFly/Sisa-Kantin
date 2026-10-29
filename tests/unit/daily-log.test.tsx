import { render, screen, userEvent } from '@testing-library/react-native';

import type { MenuItem } from '@/features/canteen/api';
import { DailyLogForm } from '@/features/canteen/DailyLogForm';
import { buildLogBatch, digitsOnly, leftoverOf, rowError } from '@/features/canteen/dailyLogLogic';
import i18n from '@/i18n';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('daily log math and validation', () => {
  it.each([
    ['30', '25', 5],
    ['10', '10', 0],
    ['0', '0', 0],
    ['5', '6', null],
    ['', '3', null],
    ['1.5', '1', null],
    ['-1', '0', null],
  ])('leftoverOf(%s, %s) = %s', (produced, sold, expected) => {
    expect(leftoverOf(produced, sold)).toBe(expected);
  });

  it('accepts empty rows and flags half-filled or invalid ones', () => {
    expect(rowError({ produced: '', sold: '' })).toBeNull();
    expect(rowError({ produced: '5', sold: '' })).toBe('dailyLog.errors.incomplete');
    expect(rowError({ produced: '5', sold: '7' })).toBe('dailyLog.errors.soldGtProduced');
    expect(rowError({ produced: 'abc', sold: '1' })).toBe('dailyLog.errors.notNumber');
    expect(rowError({ produced: '9999999', sold: '1' })).toBe('dailyLog.errors.notNumber');
  });

  it('builds one batch from filled rows only', () => {
    expect(
      buildLogBatch([
        { menuItemId: 'a', produced: '30', sold: '25' },
        { menuItemId: 'b', produced: '', sold: '' },
        { menuItemId: 'c', produced: '12', sold: '12' },
      ]),
    ).toEqual({
      ok: true,
      entries: [
        { menu_item_id: 'a', produced: 30, sold: 25 },
        { menu_item_id: 'c', produced: 12, sold: 12 },
      ],
    });
  });

  it('refuses the whole batch when any row is invalid', () => {
    expect(
      buildLogBatch([
        { menuItemId: 'a', produced: '30', sold: '25' },
        { menuItemId: 'b', produced: '3', sold: '4' },
      ]),
    ).toEqual({ ok: false, errors: { b: 'dailyLog.errors.soldGtProduced' } });
  });

  it('keeps only digits from typed or pasted text', () => {
    expect(digitsOnly(' 1.000 ')).toBe('1000');
    expect(digitsOnly('12abc')).toBe('12');
    expect(digitsOnly('12345678')).toBe('123456');
  });
});

const items: MenuItem[] = [
  {
    id: 'a',
    name: 'Nasi Goreng',
    normal_price: 16000,
    category: 'Nasi',
    is_active: true,
    photo_path: null,
    description: null,
  },
  {
    id: 'b',
    name: 'Mie Ayam',
    normal_price: 15000,
    category: 'Mie',
    is_active: true,
    photo_path: null,
    description: null,
  },
];

describe('DailyLogForm', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
  });

  it('shows the leftover live and saves one batch', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(1);
    await render(<DailyLogForm items={items} existing={[]} onSave={onSave} />);

    await user.type(screen.getByLabelText('Nasi Goreng, jumlah yang dibuat'), '30');
    await user.type(screen.getByLabelText('Nasi Goreng, jumlah yang terjual'), '24');
    expect(screen.getByTestId('log-leftover-a')).toHaveTextContent('6');
    expect(screen.getByTestId('log-leftover-b')).toHaveTextContent('–');

    await user.press(screen.getByTestId('log-save'));
    expect(onSave).toHaveBeenCalledWith([{ menu_item_id: 'a', produced: 30, sold: 24 }]);
    expect(await screen.findByTestId('log-saved')).toHaveTextContent('1 menu tersimpan.');
  });

  it("prefills today's saved values", async () => {
    await render(
      <DailyLogForm
        items={items}
        existing={[{ menu_item_id: 'b', produced: 20, sold: 18, leftover: 2 }]}
        onSave={jest.fn()}
      />,
    );
    expect(screen.getByTestId('log-produced-b')).toHaveDisplayValue('20');
    expect(screen.getByTestId('log-leftover-b')).toHaveTextContent('2');
  });

  it('blocks saving when sold is more than made', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn();
    await render(<DailyLogForm items={items} existing={[]} onSave={onSave} />);
    await user.type(screen.getByTestId('log-produced-a'), '5');
    await user.type(screen.getByTestId('log-sold-a'), '7');
    await user.press(screen.getByTestId('log-save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText('Jumlah terjual tidak boleh lebih dari jumlah yang dibuat.'),
    ).toBeOnTheScreen();
  });

  it('ignores non-digits typed into the fields', async () => {
    const user = userEvent.setup();
    await render(<DailyLogForm items={items} existing={[]} onSave={jest.fn()} />);
    await user.type(screen.getByTestId('log-produced-a'), '1a2');
    expect(screen.getByTestId('log-produced-a')).toHaveDisplayValue('12');
  });

  it('shows a translated server error', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockRejectedValue({ message: 'NOT_ALLOWED' });
    await render(<DailyLogForm items={items} existing={[]} onSave={onSave} />);
    await user.type(screen.getByTestId('log-produced-a'), '3');
    await user.type(screen.getByTestId('log-sold-a'), '1');
    await user.press(screen.getByTestId('log-save'));
    expect(await screen.findByTestId('log-save-error')).toHaveTextContent(
      'Kamu tidak punya akses untuk tindakan ini.',
    );
  });

  it('keeps typed numbers with their item when the menu changes under the form', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(1);
    const view = await render(<DailyLogForm items={items} existing={[]} onSave={onSave} />);
    await user.type(screen.getByTestId('log-produced-b'), '10');
    await user.type(screen.getByTestId('log-sold-b'), '4');

    // A new item appears first (e.g. added in the Menu tab) while this tab stays mounted.
    const added: MenuItem = { ...items[0]!, id: 'c', name: 'Soto Ayam' };
    await view.rerender(<DailyLogForm items={[added, ...items]} existing={[]} onSave={onSave} />);
    expect(screen.getByTestId('log-produced-b')).toHaveDisplayValue('10');
    expect(screen.getByTestId('log-produced-c')).toHaveDisplayValue('');

    await user.type(screen.getByTestId('log-produced-c'), '5');
    await user.type(screen.getByTestId('log-sold-c'), '5');
    await user.press(screen.getByTestId('log-save'));
    expect(onSave).toHaveBeenCalledWith([
      { menu_item_id: 'c', produced: 5, sold: 5 },
      { menu_item_id: 'b', produced: 10, sold: 4 },
    ]);
  });
});
