import { initialsOf } from '@/components/ui/Avatar';
import { displayCanteenName, sameText, sortCanteens } from '@/features/canteens/display';

describe('initialsOf', () => {
  it('ignores parenthetical notes', () => {
    expect(initialsOf('Budi (Demo)')).toBe('B');
    expect(initialsOf('Budi Santoso (Demo)')).toBe('BS');
    expect(initialsOf('(Demo)')).toBe('?');
  });

  it('takes the first letter of the first two words and uppercases them', () => {
    expect(initialsOf('budi santoso')).toBe('BS');
    expect(initialsOf('  Siti   Aminah  ')).toBe('SA');
    expect(initialsOf('Budi')).toBe('B');
  });

  it('falls back to a question mark for an empty name', () => {
    expect(initialsOf('')).toBe('?');
    expect(initialsOf('   ')).toBe('?');
  });
});

describe('canteen display helpers', () => {
  it('capitalises names for display without touching the stored value', () => {
    expect(displayCanteenName('kantin bu tini')).toBe('Kantin Bu Tini');
    expect(displayCanteenName('  KANTIN   A ')).toBe('KANTIN A');
    expect(displayCanteenName('')).toBe('');
  });

  it('treats a subtitle equal to the title as the same text', () => {
    expect(sameText(' Kantin A ', 'kantin a')).toBe(true);
    expect(sameText('Kantin A', 'Kantin B')).toBe(false);
    expect(sameText('', '')).toBe(false);
  });

  it('puts canteens with offers first, then sorts alphabetically without mutating', () => {
    const rows = [
      { id: '1', name: 'zeta', openCount: 0 },
      { id: '2', name: 'Alpha', openCount: 0 },
      { id: '3', name: 'beta', openCount: 2 },
    ];
    expect(sortCanteens(rows).map((row) => row.id)).toEqual(['3', '2', '1']);
    expect(rows.map((row) => row.id)).toEqual(['1', '2', '3']);
  });
});
