import {
  countdown,
  discountPercent,
  formatDateTime,
  formatPickupCode,
  formatPortions,
  formatRupiah,
  formatTime,
} from '@/lib/format';
import { rpcErrorCode, rpcErrorKey } from '@/lib/rpcErrors';

describe('formatRupiah', () => {
  it.each([
    [0, 'Rp 0'],
    [500, 'Rp 500'],
    [12000, 'Rp 12.000'],
    [1250000, 'Rp 1.250.000'],
    [-3000, '-Rp 3.000'],
  ])('%d -> %s', (amount, text) => {
    // A non-breaking space keeps "Rp" next to the amount.
    expect(formatRupiah(amount)).toBe(text.replace(' ', '\u00A0'));
  });
});

describe('countdown', () => {
  const deadline = '2026-10-28T10:00:00.000Z';
  const at = (iso: string) => new Date(iso).getTime();

  it('splits the remaining time', () => {
    expect(countdown(deadline, at('2026-10-28T08:28:55.000Z'))).toEqual({
      expired: false,
      totalSeconds: 5465,
      hours: 1,
      minutes: 31,
      seconds: 5,
    });
  });

  it('is expired at and after the deadline, never negative', () => {
    expect(countdown(deadline, at(deadline)).expired).toBe(true);
    expect(countdown(deadline, at('2026-10-28T11:00:00.000Z'))).toEqual({
      expired: true,
      totalSeconds: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
  });

  it('rounds partial seconds up so it is not expired before the deadline', () => {
    expect(countdown(deadline, at('2026-10-28T09:59:59.400Z'))).toMatchObject({
      expired: false,
      totalSeconds: 1,
    });
    expect(countdown(deadline, at('2026-10-28T09:59:58.900Z')).totalSeconds).toBe(2);
  });
});

describe('time formatting in Asia/Jakarta', () => {
  // 07:30 UTC = 14:30 WIB (UTC+7, no DST).
  const iso = '2026-10-28T07:30:00.000Z';

  it('shows Jakarta clock time regardless of the device time zone', () => {
    expect(formatTime(iso, 'id')).toMatch(/^14[.:]30$/);
    expect(formatTime(iso, 'en')).toBe('14:30');
  });

  it('includes the Jakarta date', () => {
    // 20:00 UTC on the 28th is already the 29th in Jakarta.
    expect(formatDateTime('2026-10-28T20:00:00.000Z', 'en')).toMatch(/29 Oct/);
  });
});

describe('discountPercent', () => {
  it.each([
    [20000, 12000, 40],
    [18000, 10000, 44],
    [10000, 10000, 0],
    [0, 0, 0],
  ])('%d -> %d = %d%%', (normal, discount, percent) => {
    expect(discountPercent(normal, discount)).toBe(percent);
  });
});

describe('formatPickupCode', () => {
  it('groups 8-char codes as 4+4', () => {
    expect(formatPickupCode('ABCD2345')).toBe('ABCD 2345');
    expect(formatPickupCode('ABC')).toBe('ABC');
  });
});

describe('formatPortions', () => {
  it.each([
    [0.4, '0'],
    [0.5, '1'],
    [7.47, '7'],
    [5.59, '6'],
    [12.5, '13'],
  ])('%d -> %s', (value, text) => {
    expect(formatPortions(value)).toBe(text);
  });

  it('never uses decimals or grouping', () => {
    expect(formatPortions(1234.6)).toBe('1235');
    expect(formatPortions(0)).toBe('0');
  });
});

describe('rpc error mapping', () => {
  it('maps stable codes to i18n keys', () => {
    expect(rpcErrorKey({ message: 'INSUFFICIENT_STOCK', code: 'P0001' })).toBe(
      'errors.INSUFFICIENT_STOCK',
    );
    expect(rpcErrorCode({ message: 'LIMIT_REACHED' })).toBe('LIMIT_REACHED');
  });

  it('tells the two reservation limits apart via the hint', () => {
    expect(rpcErrorKey({ message: 'LIMIT_REACHED', hint: 'ACTIVE_ORDERS' })).toBe(
      'errors.LIMIT_REACHED_ACTIVE_ORDERS',
    );
    expect(rpcErrorKey({ message: 'LIMIT_REACHED', hint: 'PORTIONS_PER_ORDER' })).toBe(
      'errors.LIMIT_REACHED_PORTIONS_PER_ORDER',
    );
    expect(rpcErrorKey({ message: 'LIMIT_REACHED' })).toBe('errors.LIMIT_REACHED');
    expect(rpcErrorKey({ message: 'LIMIT_REACHED', hint: 'SOMETHING_NEW' })).toBe(
      'errors.LIMIT_REACHED',
    );
    expect(rpcErrorKey({ message: 'INVALID_INPUT', hint: 'DEADLINE_TOO_SOON' })).toBe(
      'errors.INVALID_INPUT_DEADLINE_TOO_SOON',
    );
  });

  it('never exposes unknown server messages', () => {
    expect(rpcErrorKey({ message: 'duplicate key value violates unique constraint' })).toBe(
      'errors.UNKNOWN',
    );
    expect(rpcErrorKey(new TypeError('Network request failed'))).toBe('errors.NETWORK');
    expect(rpcErrorKey(null)).toBe('errors.UNKNOWN');
  });
});
