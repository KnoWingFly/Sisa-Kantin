// Adds real food photos to the LOCAL demo menu (redesign D3). Local stack only.
//
// Put files in supabase/seed-images/ named after the menu item, e.g.
//   nasi-goreng-spesial.jpg, mie-ayam.png, soto-ayam.webp
// (lowercase name, non-letters/digits as "-"; .jpg .jpeg .png .webp; max 2 MB each).
// For every match the photo is uploaded to "<canteen_id>/menu/<slug>.<ext>" and set as the
// menu item's photo; simulated offers of that item without a photo get it too. Without files
// nothing changes and the app shows its no-photo placeholders. Nothing is downloaded.
//
//   npm run seed:photos          (after npx supabase start / npm run demo:reset)
//
// The service-role key is read from `supabase status` for this run only and never printed.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

const DIR = 'supabase/seed-images';
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function localStack() {
  let status;
  try {
    status = JSON.parse(
      execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    );
  } catch {
    throw new Error('Local Supabase is not running. Start it with: npx supabase start');
  }
  const url = status.API_URL ?? '';
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
    throw new Error('seed:photos only runs against the local stack.');
  }
  const key = status.SERVICE_ROLE_KEY ?? status.SECRET_KEY;
  if (!key) throw new Error('Could not read the local service key from `supabase status`.');
  return { url, key };
}

export function slugOf(name) {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const files = existsSync(DIR)
  ? readdirSync(DIR).filter((name) => Object.hasOwn(TYPES, extname(name).toLowerCase()))
  : [];
if (files.length === 0) {
  console.log(`No photos in ${DIR}/; menu items keep their placeholders.`);
  process.exit(0);
}

const { url, key } = localStack();
const db = createClient(url, key, { auth: { persistSession: false } });
const { data: items, error } = await db.from('menu_items').select('id, canteen_id, name');
if (error) throw new Error(`Could not read menu items: ${error.code ?? 'unknown'}`);

const bySlug = new Map(items.map((item) => [slugOf(item.name), item]));
let done = 0;
for (const file of files) {
  const ext = extname(file).toLowerCase();
  const slug = file.slice(0, -ext.length).toLowerCase();
  const item = bySlug.get(slug);
  if (!item) {
    console.log(`skip ${file}: no menu item named like "${slug}"`);
    continue;
  }
  const full = join(DIR, file);
  if (statSync(full).size > MAX_BYTES) {
    console.log(`skip ${file}: larger than 2 MB (resize it first)`);
    continue;
  }
  const path = `${item.canteen_id}/menu/${slug}${ext === '.jpeg' ? '.jpg' : ext}`;
  const upload = await db.storage
    .from('listing-photos')
    .upload(path, readFileSync(full), { contentType: TYPES[ext], upsert: true });
  if (upload.error) {
    console.log(`skip ${file}: upload failed`);
    continue;
  }
  const menu = await db.from('menu_items').update({ photo_path: path }).eq('id', item.id);
  if (menu.error) {
    console.log(`skip ${file}: could not set the menu photo`);
    continue;
  }
  // Seeded (simulated) offers were created before the photo existed; give them the photo too.
  await db
    .from('listings')
    .update({ photo_path: path })
    .eq('menu_item_id', item.id)
    .eq('is_simulated', true)
    .is('photo_path', null);
  console.log(`ok   ${file} -> ${item.name}`);
  done += 1;
}
console.log(`${done} of ${files.length} photo(s) applied.`);
