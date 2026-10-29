import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// CLAUDE.md / DESIGN.md: colors and font names live only in src/theme. This scans every
// source file in app/ and src/ (except src/theme) for raw colors and hardcoded fonts.
const ROOT = join(__dirname, '..', '..');
const SCAN = ['app', 'src'];
const ALLOWED_DIR = join(ROOT, 'src', 'theme');

const RULES: [name: string, pattern: RegExp][] = [
  ['hex color', /#[0-9a-fA-F]{3,8}\b(?![-\w])/],
  ['rgb()/hsl() color', /\b(rgba?|hsla?)\s*\(/],
  ['fontFamily literal', /fontFamily\s*:\s*['"`]/],
  [
    'font name',
    /\b(PlusJakartaSans|Plus Jakarta Sans|Inter_\d|Helvetica|Arial|Roboto|San Francisco)\b/,
  ],
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (path.startsWith(ALLOWED_DIR)) return [];
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const files = SCAN.flatMap((dir) => sourceFiles(join(ROOT, dir)));

it('finds source files to scan', () => {
  expect(files.length).toBeGreaterThan(20);
});

it('has no raw colors or font names outside src/theme', () => {
  const problems: string[] = [];
  for (const file of files) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        for (const [name, pattern] of RULES) {
          if (pattern.test(line)) {
            problems.push(`${relative(ROOT, file)}:${index + 1} ${name}: ${line.trim()}`);
          }
        }
      });
  }
  expect(problems).toEqual([]);
});
