// admin-set-canteen-active: deactivates or reactivates a canteen and its login.
// Order matters: the database RPC runs first with the CALLER's JWT (it re-checks the admin role,
// closes listings, cancels orders, writes the audit row). That alone already blocks the canteen:
// an inactive canteen has no staff identity in the database. Only then is the auth user banned
// or unbanned with the service role. If that last call fails the function answers
// AUTH_UPDATE_FAILED; the whole operation is idempotent, so the admin can simply retry.
import { z } from 'zod';

import {
  AdminError,
  BAN_FOREVER,
  BAN_NONE,
  rpcFailure,
  serveAdmin,
} from '../_shared/admin/common.ts';

const bodySchema = z.object({ canteenId: z.uuid(), active: z.boolean() }).strict();

serveAdmin(bodySchema, async ({ user, service }, body) => {
  let closedListings = 0;
  let cancelledOrders = 0;

  if (body.active) {
    const { error } = await user.rpc('admin_activate_canteen', { p_canteen_id: body.canteenId });
    if (error) throw rpcFailure(error);
  } else {
    const { data, error } = await user.rpc('admin_deactivate_canteen', {
      p_canteen_id: body.canteenId,
    });
    if (error) throw rpcFailure(error);
    const row = Array.isArray(data) ? data[0] : null;
    closedListings = typeof row?.closed_listings === 'number' ? row.closed_listings : 0;
    cancelledOrders = typeof row?.cancelled_orders === 'number' ? row.cancelled_orders : 0;
  }

  const account = await service
    .from('profiles')
    .select('id')
    .eq('canteen_id', body.canteenId)
    .eq('role', 'canteen')
    .maybeSingle();
  if (account.error) throw new AdminError('AUTH_UPDATE_FAILED');
  if (account.data) {
    const result = await service.auth.admin.updateUserById(account.data.id, {
      ban_duration: body.active ? BAN_NONE : BAN_FOREVER,
    });
    if (result.error) throw new AdminError('AUTH_UPDATE_FAILED', { closedListings, cancelledOrders });
  }

  return { status: 200, body: { active: body.active, closedListings, cancelledOrders } };
});
