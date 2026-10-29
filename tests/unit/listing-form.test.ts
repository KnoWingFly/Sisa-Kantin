import {
  deadlineFromClock,
  deadlineFromNow,
  listingFormErrors,
  listingFormSchema,
} from '@/features/canteen/listingForm';
import { parseMenuForm } from '@/features/canteen/menuForm';

// 2026-10-28 03:00 UTC = 10:00 WIB
const NOW = new Date('2026-10-28T03:00:00.000Z').getTime();
const ITEM = '7f2c1c6e-2b1a-4c3d-8e9f-0a1b2c3d4e5f';

function base(overrides: Record<string, unknown> = {}) {
  return {
    menuItemId: ITEM,
    quantity: '5',
    discountPrice: '10000',
    deadline: new Date(NOW + 60 * 60_000),
    title: '',
    description: '',
    ...overrides,
  };
}

describe('listing form schema', () => {
  it('accepts a valid listing', () => {
    const parsed = listingFormSchema(18000, NOW).parse(base());
    expect(parsed.quantity).toBe(5);
    expect(parsed.discountPrice).toBe(10000);
  });

  it.each([
    [{ menuItemId: '' }, 'menuItemId', 'createListing.errors.menuItem'],
    [{ quantity: '0' }, 'quantity', 'createListing.errors.quantity'],
    [{ quantity: '' }, 'quantity', 'createListing.errors.quantity'],
    [{ discountPrice: '18000' }, 'discountPrice', 'createListing.errors.priceTooHigh'],
    [{ discountPrice: 'abc' }, 'discountPrice', 'createListing.errors.price'],
    [{ deadline: undefined }, 'deadline', 'createListing.errors.deadline'],
    [{ deadline: new Date(NOW + 5 * 60_000) }, 'deadline', 'createListing.errors.deadlineRange'],
    [
      { deadline: new Date(NOW + 25 * 3_600_000) },
      'deadline',
      'createListing.errors.deadlineRange',
    ],
    [{ title: 'x'.repeat(121) }, 'title', 'createListing.errors.textTooLong'],
  ])('%j -> %s: %s', (overrides, field, key) => {
    const result = listingFormSchema(18000, NOW).safeParse(base(overrides));
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(listingFormErrors(result.error)[field]).toBe(key);
  });
});

describe('deadline helpers (Asia/Jakarta)', () => {
  it('reads a clock time as today in Jakarta', () => {
    expect(deadlineFromClock('17.30', NOW)?.toISOString()).toBe('2026-10-28T10:30:00.000Z');
    expect(deadlineFromClock('17:30', NOW)?.toISOString()).toBe('2026-10-28T10:30:00.000Z');
  });

  it('rolls a time that already passed today over to tomorrow', () => {
    expect(deadlineFromClock('09.00', NOW)?.toISOString()).toBe('2026-10-29T02:00:00.000Z');
  });

  it('rejects malformed times', () => {
    expect(deadlineFromClock('25.00', NOW)).toBeNull();
    expect(deadlineFromClock('7', NOW)).toBeNull();
    expect(deadlineFromClock('12.60', NOW)).toBeNull();
  });

  it('rounds quick picks up to the next 5 minutes', () => {
    const now = new Date('2026-10-28T03:02:10.000Z').getTime();
    expect(deadlineFromNow(30, now).toISOString()).toBe('2026-10-28T03:35:00.000Z');
  });
});

describe('menu form', () => {
  it('parses a valid item', () => {
    expect(
      parseMenuForm({
        name: ' Soto ',
        price: '17000',
        category: 'Kuah',
        description: ' Kuah bening. ',
        isActive: true,
      }),
    ).toEqual({
      ok: true,
      value: {
        name: 'Soto',
        normal_price: 17000,
        category: 'Kuah',
        description: 'Kuah bening.',
        is_active: true,
      },
    });
  });

  it('reports each invalid field', () => {
    expect(
      parseMenuForm({
        name: '',
        price: '0',
        category: 'x'.repeat(61),
        description: 'x'.repeat(201),
        isActive: true,
      }),
    ).toEqual({
      ok: false,
      errors: {
        name: 'menu.errors.name',
        price: 'menu.errors.price',
        category: 'menu.errors.category',
        description: 'menu.errors.description',
      },
    });
  });

  it('keeps line breaks in the description but rejects hidden characters and blank-line runs', () => {
    const base = { name: 'Soto', price: '17000', category: '', isActive: true };
    const ok = parseMenuForm({ ...base, description: 'Kuah bening.\r\nPedas.' });
    expect(ok.ok && ok.value.description).toBe('Kuah bening.\nPedas.');
    expect(parseMenuForm({ ...base, description: 'a\u200Bb' }).ok).toBe(false);
    expect(parseMenuForm({ ...base, description: 'a\n\n\nb' }).ok).toBe(false);
    const empty = parseMenuForm({ ...base, description: '   ' });
    expect(empty.ok && empty.value.description).toBeNull();
  });

  it('rejects hidden bidi characters in names', () => {
    expect(
      parseMenuForm({
        name: 'Nasi‮goreng',
        price: '1000',
        category: '',
        description: '',
        isActive: true,
      }).ok,
    ).toBe(false);
  });
});
