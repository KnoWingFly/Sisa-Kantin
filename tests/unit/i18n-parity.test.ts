import { enResource as en, idResource as id } from '@/i18n/resources';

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

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

/** Keys without plural suffixes: "a.b_one" and "a.b_other" both become "a.b". */
function baseKeys(keys: Map<string, string>): Set<string> {
  return new Set([...keys.keys()].map((k) => k.replace(PLURAL_SUFFIX, '')));
}

const idKeys = flatten(id as Tree);
const enKeys = flatten(en as Tree);

describe('i18n resources', () => {
  it('have exactly the same keys in id and en (ignoring plural suffixes)', () => {
    const idBase = baseKeys(idKeys);
    const enBase = baseKeys(enKeys);
    expect([...idBase].filter((k) => !enBase.has(k))).toEqual([]);
    expect([...enBase].filter((k) => !idBase.has(k))).toEqual([]);
  });

  it('give every plural key the forms each language needs', () => {
    const pluralBases = [...idKeys.keys(), ...enKeys.keys()]
      .filter((k) => PLURAL_SUFFIX.test(k))
      .map((k) => k.replace(PLURAL_SUFFIX, ''));
    const missing = [...new Set(pluralBases)].flatMap((base) => [
      ...(idKeys.has(`${base}_other`) ? [] : [`id:${base}_other`]),
      ...(enKeys.has(`${base}_one`) ? [] : [`en:${base}_one`]),
      ...(enKeys.has(`${base}_other`) ? [] : [`en:${base}_other`]),
    ]);
    expect(missing).toEqual([]);
  });

  it('have no empty values', () => {
    const empty = [...idKeys, ...enKeys].filter(([, v]) => v.trim() === '').map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it('use the same interpolation placeholders in both languages', () => {
    // Compare each English key with the Indonesian key of the same base (plural forms share one).
    const idByBase = new Map([...idKeys].map(([k, v]) => [k.replace(PLURAL_SUFFIX, ''), v]));
    const mismatched = [...enKeys.keys()].filter((k) => {
      const a = placeholders(idByBase.get(k.replace(PLURAL_SUFFIX, '')) ?? '');
      const b = placeholders(enKeys.get(k) ?? '');
      return a.join(',') !== b.join(',');
    });
    expect(mismatched).toEqual([]);
  });
});
