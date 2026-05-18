// Postbuild step: walks _build/html/, extracts h2/h3 section headings from
// each chapter's article, and injects a <script> into every page that
// populates the right-side chapter navigation with sub-items at runtime.
//
// Why this exists: MyST sanitizes <script> tags from any markdown content
// (parts.footer, body HTML, raw directives), so nav-enhancement JS cannot
// be authored through the normal content path. This postbuild step writes
// the script directly into the static HTML output, bypassing the sanitizer.
//
// Limitation: only runs as part of `npm run build`. Sub-items will NOT
// appear during `npm run dev` — chapters will still render with #N. styling
// but without nested headings. To preview the full nav, run:
//   npm run build && npx serve _build/html

import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve('_build/html');

function extractHeadings(html) {
  const articleMatch = html.match(/<main[\s\S]*?<article[\s\S]*?>([\s\S]*?)<\/article>/);
  if (!articleMatch) return [];
  const article = articleMatch[1];
  for (const tag of ['h2', 'h3']) {
    const re = new RegExp(
      `<${tag}[^>]*\\sid="([^"]+)"[^>]*>(?:(?!<\\/${tag}>)[\\s\\S])*?<span class="heading-text">([^<]+)<\\/span>`,
      'g',
    );
    const matches = [...article.matchAll(re)];
    if (matches.length) return matches.map((m) => ({ id: m[1], text: m[2].trim() }));
  }
  return [];
}

// Maps a built HTML file path to the URL slug used in TOC hrefs.
// Handles both flat (chapter.html) and folders:true (chapter/index.html) layouts.
function slugFromFile(file) {
  const parts = path.relative(ROOT, file).split(path.sep);
  const last = parts.pop();
  if (last === 'index.html') return parts.length ? parts[parts.length - 1] : '';
  return path.basename(last, '.html');
}

async function findHtmlFiles(dir) {
  const ents = await fs.readdir(dir, { withFileTypes: true });
  const out = [];
  for (const ent of ents) {
    if (ent.name === 'assets') continue; // skip embedded asset HTML (iframes, etc.)
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...(await findHtmlFiles(full)));
    else if (ent.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const RUNTIME = `
(function () {
  if (!window.__DGB_SUBNAV) return;
  // Walk path segments outward so BASE_URL prefixes (e.g. /monograph-blueprint/general)
  // still resolve to the chapter slug ('general') in the map. Falls back to the root
  // entry ('') for the landing page.
  function lookupHeadings(href) {
    var parts = (href || '').replace(/\\/$/, '').split('/');
    while (parts.length) {
      var slug = parts.pop();
      if (Object.prototype.hasOwnProperty.call(window.__DGB_SUBNAV, slug)) {
        return window.__DGB_SUBNAV[slug];
      }
    }
    return window.__DGB_SUBNAV[''] || [];
  }
  function attach() {
    var toc = document.querySelector('.myst-primary-sidebar .myst-toc');
    if (!toc || toc.dataset.dgbSubnavApplied === '1') return;
    var links = toc.querySelectorAll('a.myst-toc-item:not(.dgb-toc-subitem)');
    if (!links.length) return;
    toc.dataset.dgbSubnavApplied = '1';
    links.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var headings = lookupHeadings(href);
      var anchor = link;
      headings.forEach(function (h) {
        var sub = document.createElement('a');
        sub.className = 'myst-toc-item dgb-toc-subitem';
        sub.href = href.replace(/\\/$/, '') + '#' + h.id;
        sub.textContent = h.text;
        anchor.parentNode.insertBefore(sub, anchor.nextSibling);
        anchor = sub;
      });
    });
  }
  new MutationObserver(attach).observe(document.body, { childList: true, subtree: true });
  attach();
})();
`;

async function run() {
  const files = await findHtmlFiles(ROOT);
  const map = {};
  for (const file of files) {
    const html = await fs.readFile(file, 'utf8');
    const headings = extractHeadings(html);
    if (headings.length) map[slugFromFile(file)] = headings;
  }
  const inject =
    `<script>window.__DGB_SUBNAV=${JSON.stringify(map)};</script>` +
    `<script>${RUNTIME}</script>`;
  // Strip any prior injection so re-runs replace stale data instead of skipping.
  const stripRe = /<script>window\.__DGB_SUBNAV=[\s\S]*?<\/script><script>[\s\S]*?<\/script>/;
  let injected = 0;
  for (const file of files) {
    let html = await fs.readFile(file, 'utf8');
    html = html.replace(stripRe, '');
    if (!html.includes('</body>')) continue;
    html = html.replace('</body>', inject + '</body>');
    await fs.writeFile(file, html);
    injected += 1;
  }
  console.log(
    `[dgb-subnav] Indexed ${Object.keys(map).length} chapter${
      Object.keys(map).length === 1 ? '' : 's'
    } with sections; injected runtime into ${injected} of ${files.length} HTML files.`,
  );
}

run().catch((e) => {
  console.error('[dgb-subnav] Failed:', e);
  process.exit(1);
});
