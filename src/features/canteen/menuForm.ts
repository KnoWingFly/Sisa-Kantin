import { z } from 'zod';

import type { MenuItemInput } from './api';

export type MenuFormErrorKey = 'menu.errors.name' | 'menu.errors.price' | 'menu.errors.category';

export type MenuFormInput = { name: string; price: string; category: string; isActive: boolean };

// Same character rule as the database CHECK (no control / bidi / zero-width characters).
const UNSAFE_CHARS = /[\p{Cc}​-‏‪-‮⁦-⁩﻿]/u;

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: 'menu.errors.name' })
    .max(120, { message: 'menu.errors.name' })
    .refine((v) => !UNSAFE_CHARS.test(v), { message: 'menu.errors.name' }),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,8}$/, { message: 'menu.errors.price' })
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(1, { message: 'menu.errors.price' })
        .max(10_000_000, { message: 'menu.errors.price' }),
    ),
  category: z
    .string()
    .trim()
    .max(60, { message: 'menu.errors.category' })
    .refine((v) => !UNSAFE_CHARS.test(v), { message: 'menu.errors.category' }),
  isActive: z.boolean(),
});

const KEYS = new Set<string>(['menu.errors.name', 'menu.errors.price', 'menu.errors.category']);

export function parseMenuForm(
  input: MenuFormInput,
):
  | { ok: true; value: MenuItemInput }
  | { ok: false; errors: Partial<Record<'name' | 'price' | 'category', MenuFormErrorKey>> } {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    const { name, price, category, isActive } = parsed.data;
    return { ok: true, value: { name, normal_price: price, category, is_active: isActive } };
  }
  const errors: Partial<Record<'name' | 'price' | 'category', MenuFormErrorKey>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if ((field === 'name' || field === 'price' || field === 'category') && !(field in errors)) {
      errors[field] = KEYS.has(issue.message)
        ? (issue.message as MenuFormErrorKey)
        : `menu.errors.${field}`;
    }
  }
  return { ok: false, errors };
}
