import type { MenuItem } from '../api';
import { DEFAULT_CATEGORY_SLUGS } from '../menuForm';

export type MenuStatus = 'all' | 'active' | 'inactive';

export type MenuFilter = {
  status: MenuStatus;
  /** A category text; null means every category. */
  category: string | null;
  search: string;
};

export type MenuStatusCounts = { all: number; active: number; inactive: number };

export type MenuCategoryCount = { category: string; count: number };

export type MenuShelf = { category: string; items: MenuItem[] };

/** The empty category sorts after the five defaults and every custom category. */
function categoryRank(category: string): number {
  const index = (DEFAULT_CATEGORY_SLUGS as readonly string[]).indexOf(category.toLowerCase());
  if (index !== -1) return index;
  return category === '' ? DEFAULT_CATEGORY_SLUGS.length + 1 : DEFAULT_CATEGORY_SLUGS.length;
}

function compareCategories(a: string, b: string): number {
  const byRank = categoryRank(a) - categoryRank(b);
  if (byRank !== 0) return byRank;
  return a.localeCompare(b);
}

function matchesSearch(item: MenuItem, needle: string): boolean {
  return (
    item.name.toLowerCase().includes(needle) ||
    (item.description ?? '').toLowerCase().includes(needle) ||
    item.category.toLowerCase().includes(needle)
  );
}

export function menuStatusCounts(items: MenuItem[]): MenuStatusCounts {
  let active = 0;
  for (const item of items) if (item.is_active) active += 1;
  return { all: items.length, active, inactive: items.length - active };
}

/** Every category the canteen uses, in shelf order, with the number of items in it. */
export function menuCategoryCounts(items: MenuItem[]): MenuCategoryCount[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => compareCategories(a.category, b.category));
}

export function filterMenuItems(items: MenuItem[], filter: MenuFilter): MenuItem[] {
  const needle = filter.search.trim().toLowerCase();
  return items.filter((item) => {
    if (filter.status === 'active' && !item.is_active) return false;
    if (filter.status === 'inactive' && item.is_active) return false;
    if (filter.category !== null && item.category !== filter.category) return false;
    if (needle !== '' && !matchesSearch(item, needle)) return false;
    return true;
  });
}

/**
 * One shelf per category, in the default order (Nasi, Mie, Sayur, Minuman, Camilan), then custom
 * categories alphabetically, then uncategorised items. Inside a shelf the active items come first
 * and each half is alphabetical, so switching one item off moves it to the end of its shelf.
 */
export function groupMenuShelves(items: MenuItem[]): MenuShelf[] {
  const groups = new Map<string, MenuItem[]>();
  for (const item of items) {
    const list = groups.get(item.category) ?? [];
    list.push(item);
    groups.set(item.category, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => compareCategories(a, b))
    .map(([category, list]) => ({
      category,
      items: [...list].sort((a, b) => {
        if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    }));
}
