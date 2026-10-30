// admin-create-canteen: creates a canteen and its single shared staff login in one call.
// Admin only (JWT + profile role). Uses the service-role key to create the auth user.
// Any failure after the first insert removes what was created, so no orphan canteen or
// login is left behind. The password is returned only when it was generated here.
import { z } from 'zod';

import {
  AdminError,
  assertStrongPassword,
  generatePassword,
  internalEmail,
  isWeakPassword,
  LOGIN_ID_PATTERN,
  passwordSchema,
  serveAdmin,
  BAN_FOREVER,
} from '../_shared/admin/common.ts';

const bodySchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    location: z.string().trim().min(2).max(120),
    loginId: z.string().regex(LOGIN_ID_PATTERN),
    password: passwordSchema.optional(),
    isActive: z.boolean(),
  })
  .strict();

serveAdmin(bodySchema, async ({ actorId, service }, body) => {
  // Same cleaning as the database (no control or invisible characters).
  const clean = (v: string) => v.replace(/[\p{Cc}​-‏‪-‮⁦-⁩﻿]/gu, '').trim();
  const name = clean(body.name);
  const location = clean(body.location);
  if (name.length < 2 || location.length < 2) throw new AdminError('VALIDATION_ERROR');

  const generated = body.password === undefined;
  const password = body.password ?? generatePassword();
  assertStrongPassword(password);

  const taken = await service.from('canteens').select('id').eq('login_id', body.loginId).maybeSingle();
  if (taken.error) throw new AdminError('UNKNOWN');
  if (taken.data) throw new AdminError('LOGIN_ID_TAKEN');

  const inserted = await service
    .from('canteens')
    .insert({ name, location, login_id: body.loginId, is_active: body.isActive })
    .select('id, name, location, login_id, is_active')
    .single();
  if (inserted.error || !inserted.data) {
    throw new AdminError(inserted.error?.code === '23505' ? 'LOGIN_ID_TAKEN' : 'UNKNOWN');
  }
  const canteen = inserted.data;

  let userId: string | null = null;
  const cleanup = async () => {
    // The user first: profiles reference canteens with ON DELETE RESTRICT.
    if (userId) {
      const removed = await service.auth.admin.deleteUser(userId);
      if (removed.error) console.error('admin-create-canteen: cleanup of the auth user failed');
    }
    const gone = await service.from('canteens').delete().eq('id', canteen.id);
    if (gone.error) console.error('admin-create-canteen: cleanup of the canteen failed');
  };

  try {
    const email = internalEmail(body.loginId);
    const make = () =>
      service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: name },
      });
    let created = await make();
    if (created.error?.code === 'email_exists') {
      // Public sign-up may have squatted the internal address: reclaim it only from a plain
      // student account without orders.
      const squatter = await service.rpc('admin_find_unused_student_by_email', { p_email: email });
      if (typeof squatter.data === 'string') {
        const removed = await service.auth.admin.deleteUser(squatter.data);
        if (!removed.error) created = await make();
      }
    }
    if (created.error || !created.data.user) {
      if (isWeakPassword(created.error)) throw new AdminError('WEAK_PASSWORD');
      if (created.error?.code === 'email_exists') throw new AdminError('LOGIN_ID_TAKEN');
      throw new AdminError('AUTH_CREATE_FAILED');
    }
    userId = created.data.user.id;

    // The new-user trigger made a student profile; this server path (service role) may promote
    // it. API users cannot: the privilege trigger blocks authenticated and anon.
    const promoted = await service
      .from('profiles')
      .update({ role: 'canteen', canteen_id: canteen.id })
      .eq('id', userId);
    if (promoted.error) throw new AdminError('AUTH_CREATE_FAILED');

    if (!body.isActive) {
      const banned = await service.auth.admin.updateUserById(userId, { ban_duration: BAN_FOREVER });
      if (banned.error) throw new AdminError('AUTH_CREATE_FAILED');
    }

    const audit = await service.from('admin_audit_log').insert({
      actor_id: actorId,
      action: 'canteen_created',
      canteen_id: canteen.id,
      details: { name, location, login_id: body.loginId, is_active: body.isActive },
    });
    if (audit.error) throw new AdminError('AUTH_CREATE_FAILED');
  } catch (e) {
    await cleanup();
    throw e;
  }

  return {
    status: 201,
    body: {
      canteen: {
        id: canteen.id,
        name: canteen.name,
        location: canteen.location,
        loginId: canteen.login_id,
        isActive: canteen.is_active,
      },
      loginId: canteen.login_id,
      ...(generated ? { password } : {}),
    },
  };
});
