import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const result = await build({
  entryPoints: [resolve(root, 'src/app.js')],
  bundle: true,
  loader: { '.webp': 'dataurl' },
  write: false,
  format: 'iife',
  target: ['chrome109', 'edge109', 'safari16'],
  minify: true,
  legalComments: 'inline',
  charset: 'utf8',
});

const fontRoot = resolve(root, 'node_modules/@fontsource/cormorant-garamond');
const [shell, styles, favicon, cover, guide, titleFont, fontLicense, license] = await Promise.all([
  readFile(resolve(root, 'src/shell.html'), 'utf8'),
  readFile(resolve(root, 'src/styles.css'), 'utf8'),
  readFile(resolve(root, 'src/favicon.svg'), 'utf8'),
  readFile(resolve(root, 'src/art/toy-theatre.webp')),
  readFile(resolve(root, 'src/art/course-guide.webp')),
  readFile(resolve(fontRoot, 'files/cormorant-garamond-latin-600-normal.woff2')),
  readFile(resolve(fontRoot, 'LICENSE'), 'utf8'),
  readFile(resolve(root, 'node_modules/three/LICENSE'), 'utf8'),
]);

const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await writeFile(resolve(root, 'favicon.svg'), favicon);

const html = shell
  .replace('COVER_ART_DATA', () => 'data:image/webp;base64,' + cover.toString('base64'))
  .replace('/* APP_STYLES */', () => styles)
  .replace('GUIDE_ART_DATA', () => 'data:image/webp;base64,' + guide.toString('base64'))
  .replace('TITLE_FONT_DATA', () => 'data:font/woff2;base64,' + titleFont.toString('base64'))
  .replace('/* APP_SCRIPT */', () => js)
  .replace('<!-- THIRD_PARTY_LICENSE -->', () => `<!-- Three.js license\n${license}\n\nCormorant Garamond\n${fontLicense}\n-->`);

await writeFile(resolve(root, 'index.html'), html);
console.log(`Built index.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB). Publish with favicon.svg and audio/ directory.`);
