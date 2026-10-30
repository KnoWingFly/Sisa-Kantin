import { z } from 'zod';

import type { MenuItemInput } from './api';

export type MenuFormErrorKey =
  'menu.errors.name' | 'menu.errors.price' | 'menu.errors.category' | 'menu.errors.description';

export type MenuFormField = 'name' | 'price' | 'category' | 'description';

export type MenuFormInput = {
  name: string;
  price: string;
  category: string;
  description: string;
  isActive: boolean;
};

/** Same cap as the database CHECK on menu_items.description. */
export const MENU_DESCRIPTION_MAX = 200;

/** Category chips of the menu form. `value` is what is stored (data), `key` the i18n label. */
export const MENU_CATEGORIES = [
  { value: 'Nasi', key: 'nasi' },
  { value: 'Mie', key: 'mie' },
  { value: 'Sayur', key: 'sayur' },
  { value: 'Minuman', key: 'minuman' },
  { value: 'Camilan', key: 'camilan' },
] as const;

// Descriptions may contain line breaks, but no other control characters and no runs of blank lines.
const UNSAFE_MULTILINE =
  /[\u0001-\u0009\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/u;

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
  description: z
    .string()
    .transform((v) => v.replace(/\r\n?/g, '\n').trim())
    .pipe(
      z
        .string()
        .max(MENU_DESCRIPTION_MAX, { message: 'menu.errors.description' })
        .refine((v) => !UNSAFE_MULTILINE.test(v) && !/\n{3,}/.test(v), {
          message: 'menu.errors.description',
        }),
    ),
  isActive: z.boolean(),
});

const KEYS = new Set<string>([
  'menu.errors.name',
  'menu.errors.price',
  'menu.errors.category',
  'menu.errors.description',
]);

/** The photo is handled by the form (upload first); this validates the text fields. */
export function parseMenuForm(
  input: MenuFormInput,
):
  | { ok: true; value: Omit<MenuItemInput, 'photo_path'> }
  | { ok: false; errors: Partial<Record<MenuFormField, MenuFormErrorKey>> } {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    const { name, price, category, description, isActive } = parsed.data;
    return {
      ok: true,
      value: {
        name,
        normal_price: price,
        category,
        description: description === '' ? null : description,
        is_active: isActive,
      },
    };
  }
  const errors: Partial<Record<MenuFormField, MenuFormErrorKey>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (
      (field === 'name' || field === 'price' || field === 'category' || field === 'description') &&
      !(field in errors)
    ) {
      errors[field] = KEYS.has(issue.message)
        ? (issue.message as MenuFormErrorKey)
        : `menu.errors.${field}`;
    }
  }
  return { ok: false, errors };
}
