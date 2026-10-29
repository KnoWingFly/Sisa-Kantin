import type { IconName } from './Icon';

const RULES: [RegExp, IconName][] = [
  [/mie|mi\b|noodle|bakmi|kwetiau/i, 'soup'],
  [/kuah|soto|bakso|sop|sup|soup/i, 'soup'],
  [/sayur|salad|gado|pecel|vegetable|veggie/i, 'salad'],
  [/minum|kopi|teh|es\b|jus|drink|coffee|tea|juice/i, 'coffee'],
  [/kue|cake|snack|camilan|dessert|manis/i, 'cake-slice'],
  [/roti|bread|sandwich|burger/i, 'sandwich'],
  [/nasi|rice/i, 'cooking-pot'],
];

/** Placeholder icon for a menu category (free text); falls back to utensils. */
export function categoryIcon(category: string | null | undefined): IconName {
  if (!category) return 'utensils';
  return RULES.find(([pattern]) => pattern.test(category))?.[1] ?? 'utensils';
}
