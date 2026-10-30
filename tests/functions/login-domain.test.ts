import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CANTEEN_LOGIN_DOMAIN, LOGIN_ID_PATTERN } from '../../src/config/auth';

// The client and the admin Edge Functions must agree on the internal login domain and ID format.
describe('login domain', () => {
  const source = readFileSync(
    join(__dirname, '../../supabase/functions/_shared/admin/common.ts'),
    'utf8',
  );

  it('is the same in the client config and the Edge Functions', () => {
    const match = /export const CANTEEN_LOGIN_DOMAIN = '([^']+)'/.exec(source);
    expect(match?.[1]).toBe(CANTEEN_LOGIN_DOMAIN);
  });

  it('uses the same ID login pattern', () => {
    const match = /export const LOGIN_ID_PATTERN = (\/.+\/);/.exec(source);
    expect(match?.[1]).toBe(String(LOGIN_ID_PATTERN));
  });
});
