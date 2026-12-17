// Copies src/verification (without tests) to supabase/functions/_shared/verification,
// so the Edge Functions run exactly the same checks as the app.
//   npm run sync:functions            copy after every change in src/verification
//   node scripts/sync-verification.mjs --check   fail if the copy is out of date (part of npm run check)
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'src/verification');
const to = join(root, 'supabase/functions/_shared/verification');
const tsFiles = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.ts')).sort() : []);

const sources = tsFiles(from);

if (process.argv.includes('--check')) {
  const copies = tsFiles(to);
  const differs =
    copies.join() !== sources.join() ||
    sources.some((f) => readFileSync(join(from, f), 'utf8') !== readFileSync(join(to, f), 'utf8'));
  if (differs) {
    console.error('supabase/functions/_shared/verification is out of date. Run: npm run sync:functions');
    process.exit(1);
  }
  console.log('Edge Function copy of src/verification is up to date.');
} else {
  mkdirSync(to, { recursive: true });
  for (const stale of tsFiles(to).filter((f) => !sources.includes(f))) rmSync(join(to, stale));
  for (const file of sources) copyFileSync(join(from, file), join(to, file));
  console.log(`Copied ${sources.length} files to supabase/functions/_shared/verification`);
}
