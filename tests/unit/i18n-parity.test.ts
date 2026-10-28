import en from '@/i18n/en.json';
import id from '@/i18n/id.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out.set(path, value);
    } else {
      for (const [k, v] of flatten(value, path)) out.set(k, v);
    }
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1] ?? '').sort();
}

const idKeys = flatten(id as Tree);
const enKeys = flatten(en as Tree);

describe('i18n resources', () => {
  it('have exactly the same keys in id and en', () => {
    const missingInEn = [...idKeys.keys()].filter((k) => !enKeys.has(k));
    const missingInId = [...enKeys.keys()].filter((k) => !idKeys.has(k));
    expect(missingInEn).toEqual([]);
    expect(missingInId).toEqual([]);
  });

  it('have no empty values', () => {
    const empty = [...idKeys, ...enKeys].filter(([, v]) => v.trim() === '').map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it('use the same interpolation placeholders in both languages', () => {
    const mismatched = [...idKeys.keys()].filter((k) => {
      const a = placeholders(idKeys.get(k) ?? '');
      const b = placeholders(enKeys.get(k) ?? '');
      return a.join(',') !== b.join(',');
    });
    expect(mismatched).toEqual([]);
  });
});
