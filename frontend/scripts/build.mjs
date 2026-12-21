import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, loadEnv } from 'vite';
import { isMarketingPath, validPixelId } from '../src/lib/metaPixel.js';

const root = process.cwd();
const env = { ...loadEnv('production', root, 'VITE_'), ...process.env };
const indexable = env.VITE_ALLOW_INDEXING === 'true';
const origin = siteOrigin(env.VITE_SITE_URL);
const apiOrigin = publicApiOrigin(env.VITE_API_BASE_URL);
const output = resolve(root, 'dist');

function siteOrigin(value) {
  if (!value && !indexable) return '';
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_SITE_URL must be the HTTPS origin, without a path.');
  }
  return url.origin;
}

function publicApiOrigin(value) {
  if (!value) return '';
  const url = new URL(value);
  const secure = url.protocol === 'https:' || (
    url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  );
  if (!secure || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_API_BASE_URL must be an HTTPS origin or a local HTTP origin.');
  }
  return url.origin;
}

const pixelConfigured = Boolean(validPixelId(env.VITE_META_PIXEL_ID));
function contentPolicy(path) {
  const marketing = pixelConfigured && isMarketingPath(path);
  return [
  "default-src 'self'", "script-src 'self'" + (marketing ? " https://connect.facebook.net" : ""), "style-src 'self'",
  "img-src 'self'" + (apiOrigin ? " " + apiOrigin : "") + (marketing ? " https://www.facebook.com" : ""), "font-src 'self'", "object-src 'none'",
  "base-uri 'self'", "form-action 'self'", "frame-src https://www.google.com",
  "connect-src 'self'" + (apiOrigin ? ' ' + apiOrigin : '') + (marketing ? " https://www.facebook.com https://connect.facebook.net" : ""),
].join('; ');
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

await build();
const temporary = await mkdtemp(join(root, 'node_modules', '.aurelia-prerender-'));
try {
  await build({
    build: { ssr: 'src/prerender.jsx', outDir: temporary, emptyOutDir: true, copyPublicDir: false },
  });
  const { allPaths, publicPaths, getMetadata, render } = await import(pathToFileURL(join(temporary, 'prerender.js')).href);
  const template = await readFile(join(output, 'index.html'), 'utf8');

  for (const path of [...allPaths, '/404.html']) {
    const page = getMetadata(path);
    const share = page.public && origin;
    const metadata = [
      '<meta http-equiv="Content-Security-Policy" content="' + escape(contentPolicy(path)) + '">',
      '<meta name="referrer" content="no-referrer">',
      '<meta name="description" content="' + escape(page.description) + '">',
      '<meta name="robots" content="' + (indexable && page.public ? 'index,follow' : 'noindex,follow') + '">',
      ...(share ? [
        '<link rel="canonical" href="' + escape(origin + path) + '">',
        '<meta property="og:type" content="website">',
        '<meta property="og:locale" content="en_IN">',
        '<meta property="og:title" content="' + escape(page.title) + '">',
        '<meta property="og:description" content="' + escape(page.description) + '">',
        '<meta property="og:url" content="' + escape(origin + path) + '">',
        '<meta property="og:image" content="' + escape(origin + '/images/share.jpg') + '">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:title" content="' + escape(page.title) + '">',
        '<meta name="twitter:description" content="' + escape(page.description) + '">',
        '<meta name="twitter:image" content="' + escape(origin + '/images/share.jpg') + '">',
      ] : []),
    ];
    const html = template.replace(/<title>[^<]*<\/title>/, () => '<title>' + escape(page.title) + '</title>')
      .replace('<!-- SEO -->', () => metadata.join('\n    '))
      .replace('<div id="root"></div>', () => '<div id="root" data-path="' + path + '">' + render(path) + '</div>');
    const file = join(output, path === '/404.html' ? '404.html' : path.slice(1), path === '/404.html' ? '' : 'index.html');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
  }

  await writeFile(join(output, 'robots.txt'), 'User-agent: *\nAllow: /\n' +
    (indexable ? 'Sitemap: ' + origin + '/sitemap.xml\n' : ''));
  if (indexable) {
    const items = publicPaths.map(path => '<url><loc>' + escape(origin + path) + '</loc></url>');
    await writeFile(join(output, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + items.join('\n') + '\n</urlset>\n');
  }
  console.log('Generated ' + allPaths.length + ' route documents and 404.html.');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
