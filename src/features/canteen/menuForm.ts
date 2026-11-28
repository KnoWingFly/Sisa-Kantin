import { z } from 'zod';

import type { MenuItemInput } from './api';

export type MenuFormErrorKey =
  'menu.errors.name' | 'menu.errors.price' | 'menu.errors.category' | 'menu.errors.description';

export type MenuFormField = 'name' | 'price' | 'category' | 'description';

export type MenuFormInput = {
  name: string;
  price: string;
  /** menu_categories.id */
  category: string;
  /** "Tahan sampai (jam)", 1 to 24. */
  shelfLifeHours: number;
  description: string;
  isActive: boolean;
};

/** Same range as the database CHECK on menu_items.shelf_life_hours. */
export const SHELF_LIFE_MIN = 1;
export const SHELF_LIFE_MAX = 24;
export const SHELF_LIFE_DEFAULT = 4;
/** Same rules as add_menu_category. */
export const CATEGORY_NAME_MIN = 2;
export const CATEGORY_NAME_MAX = 24;

/** Same cap as the database CHECK on menu_items.description. */
export const MENU_DESCRIPTION_MAX = 200;

/** Default category slugs (seeded for every canteen); labels are i18n keys menu.categories.<slug>. */
export const DEFAULT_CATEGORY_SLUGS = ['nasi', 'mie', 'sayur', 'minuman', 'camilan'] as const;
export type DefaultCategorySlug = (typeof DEFAULT_CATEGORY_SLUGS)[number];

export function isDefaultSlug(slug: string | null | undefined): slug is DefaultCategorySlug {
  return (DEFAULT_CATEGORY_SLUGS as readonly string[]).includes(slug ?? '');
}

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
  category: z.uuid({ message: 'menu.errors.category' }),
  shelfLifeHours: z.number().int().min(SHELF_LIFE_MIN).max(SHELF_LIFE_MAX),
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

/** Lowercases and collapses whitespace so " Nasi  Goreng " matches "Nasi Goreng". */
function normalizeCategoryText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

type CategoryLike = { id: string; name: string; slug?: string | null };

/**
 * Matches the category text of an AI draft against the canteen's existing categories
 * (stored name, slug and the current language's label). Returns null when nothing matches:
 * the form then leaves the category unselected and never creates one.
 */
export function matchCategoryId(
  categories: readonly CategoryLike[],
  text: string,
  label?: (category: CategoryLike) => string,
): string | null {
  const wanted = normalizeCategoryText(text);
  if (wanted === '') return null;
  const match = categories.find((category) => {
    const candidates = [category.name, category.slug ?? '', label?.(category) ?? ''];
    return candidates.some((candidate) => normalizeCategoryText(candidate) === wanted);
  });
  return match?.id ?? null;
}

/** The photo is handled by the form (upload first); this validates the text fields. */
export function parseMenuForm(
  input: MenuFormInput,
):
  | { ok: true; value: Omit<MenuItemInput, 'photo_path'> }
  | { ok: false; errors: Partial<Record<MenuFormField, MenuFormErrorKey>> } {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    const { name, price, category, shelfLifeHours, description, isActive } = parsed.data;
    return {
      ok: true,
      value: {
        name,
        normal_price: price,
        category_id: category,
        shelf_life_hours: shelfLifeHours,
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
