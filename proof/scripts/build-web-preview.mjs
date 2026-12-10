#!/usr/bin/env node
// Builds a static web preview of the app that works from any sub-path
// (e.g. inside an artifact viewer), not only from the web server root.
//
// Usage: node scripts/build-web-preview.mjs [outputDir]   (default: dist/preview)
//
// What it does after `expo export --platform web`:
// - moves "_expo/" to "bundle/" (some hosts reserve names starting with "_")
// - makes all bundle/asset URLs relative ("./bundle/...", "./assets/...")
// - adds a <base> for the directory the page was loaded from, then resets the
//   visible path to "/" so Expo Router starts at the root route
// - limits the app to phone width on large screens
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const outDir = resolve(process.argv[2] ?? 'dist/preview');

rmSync(outDir, { recursive: true, force: true });
const result = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', outDir], {
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_PREVIEW: '1' },
});
if (result.status !== 0) process.exit(result.status ?? 1);

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

function rewrite(path, transform) {
  const before = readFileSync(path, 'utf8');
  const after = transform(before);
  if (after !== before) writeFileSync(path, after);
}

const relativeUrls = (text) =>
  text.replaceAll('"/_expo/', '"./bundle/').replaceAll('"/assets/', '"./assets/');

renameSync(join(outDir, '_expo'), join(outDir, 'bundle'));
for (const file of filesIn(join(outDir, 'bundle'))) {
  if (file.endsWith('.js')) rewrite(file, relativeUrls);
}

const bootScript = `<script>
      (function () {
        try {
          var href = location.href.split('#')[0].split('?')[0];
          var base = document.createElement('base');
          base.href = href.slice(0, href.lastIndexOf('/') + 1);
          document.head.appendChild(base);
          if (location.pathname !== '/') history.replaceState(null, '', '/');
        } catch (e) {}
      })();
    </script>`;

const frameStyle = `<style id="preview-frame">
      :root { color-scheme: dark; }
      html, body { background: #000; }
      @media (min-width: 560px) {
        #root { max-width: 430px; margin: 0 auto; box-shadow: 0 0 0 1px #2A2A2E; }
      }
    </style>`;

rewrite(join(outDir, 'index.html'), (html) => {
  const out = relativeUrls(html)
    .replace('<html lang="en">', '<html lang="de">')
    .replace(
      /<title>.*?<\/title>/,
      `<title>Proof – App-Vorschau</title>
    <meta name="claude:search" content="Proof Sport-App Vorschau: Onboarding mit 18+-Prüfung, Testnutzer, Freundes-Feed, Profil mit Streak, Einstellungen" />
    ${bootScript}`,
    )
    .replace('</head>', `${frameStyle}\n  </head>`)
    .replace('href="/favicon.ico"', 'href="./favicon.ico"');
  if (!out.includes('preview-frame') || !out.includes('./bundle/')) {
    throw new Error('index.html did not have the expected shape; preview not patched.');
  }
  return out;
});

rmSync(join(outDir, 'metadata.json'), { force: true });
console.log(`\nWeb preview ready: ${outDir}`);
