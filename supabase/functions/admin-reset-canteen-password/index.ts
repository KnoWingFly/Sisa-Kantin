// admin-reset-canteen-password: sets a new password for a canteen's shared login.
// Admin only. Changing the password invalidates the account's refresh tokens (verified on the
// local stack), so staff must sign in again; an access token that is already issued stays valid
// until it expires (jwt_expiry, 1 hour). The new password is returned only when generated here.
import { z } from 'zod';

import {
  AdminError,
  assertStrongPassword,
  generatePassword,
  isWeakPassword,
  passwordSchema,
  serveAdmin,
} from '../_shared/admin/common.ts';

const bodySchema = z
  .object({ canteenId: z.uuid(), password: passwordSchema.optional() })
  .strict();

serveAdmin(bodySchema, async ({ actorId, service }, body) => {
  const canteen = await service.from('canteens').select('id').eq('id', body.canteenId).maybeSingle();
  if (canteen.error) throw new AdminError('UNKNOWN');
  if (!canteen.data) throw new AdminError('CANTEEN_NOT_FOUND');

  const account = await service
    .from('profiles')
    .select('id')
    .eq('canteen_id', body.canteenId)
    .eq('role', 'canteen')
    .maybeSingle();
  if (account.error) throw new AdminError('UNKNOWN');
  if (!account.data) throw new AdminError('ACCOUNT_NOT_FOUND');

  const generated = body.password === undefined;
  const password = body.password ?? generatePassword();
  assertStrongPassword(password);

  // Audit first: a generated password must never be lost to a failed audit write afterwards.
  const audit = await service.from('admin_audit_log').insert({
    actor_id: actorId,
    action: 'password_reset',
    canteen_id: body.canteenId,
    details: {},
  });
  if (audit.error) throw new AdminError('UNKNOWN');

  const updated = await service.auth.admin.updateUserById(account.data.id, { password });
  if (updated.error) {
    throw new AdminError(isWeakPassword(updated.error) ? 'WEAK_PASSWORD' : 'AUTH_UPDATE_FAILED');
  }

  return { status: 200, body: generated ? { password } : {} };
});
