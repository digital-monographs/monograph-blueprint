// Postbuild step: walks _build/html/, extracts each page's own h2/h3 section
// headings, and injects a <script> that appends an "In this chapter" block
// beneath the "Chapter Navigation" list in the right-side sidebar at runtime.
//
// Why this exists: MyST sanitizes <script> tags from any markdown content
// (parts.footer, body HTML, raw directives), so nav-enhancement JS cannot
// be authored through the normal content path. This postbuild step writes
// the script directly into the static HTML output, bypassing the sanitizer.
//
// Limitation: only runs as part of `npm run build`. The "In this chapter"
// block will NOT appear during `npm run dev`. To preview it, run:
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
  // Real-HTML breadcrumb in the hero: DGB (link) › Digital Monographs … › Publication.
  // (CSS ::before/::after content can't be a clickable link, so it's injected here.)
  function attachBreadcrumb() {
    var fm = document.querySelector('.myst-fm-block');
    if (!fm || fm.querySelector('.dgb-breadcrumb')) return;
    var nav = document.createElement('nav');
    nav.className = 'dgb-breadcrumb';
    nav.setAttribute('aria-label', 'Breadcrumb');
    nav.innerHTML =
      '<a class="dgb-breadcrumb-home" href="https://www.degruyterbrill.com/">DGB</a>' +
      '<span class="dgb-breadcrumb-sep" aria-hidden="true">›</span>' +
      '<span class="dgb-breadcrumb-item">Digital Monographs in Scholarly Publishing</span>' +
      '<span class="dgb-breadcrumb-sep" aria-hidden="true">›</span>' +
      '<span class="dgb-breadcrumb-item">Publication</span>';
    fm.insertBefore(nav, fm.firstChild);
    fm.classList.add('dgb-bc-injected'); // hide the CSS-fallback breadcrumb
  }
  // Relocate the search into the right sidebar, above "Chapter Navigation":
  // render our own pill that opens the real (sr-only) search dialog, so
  // React's DOM is never moved.
  function attachSidebarSearch() {
    var navc = document.querySelector('.myst-primary-sidebar .myst-primary-sidebar-nav');
    var real = document.querySelector('.myst-top-nav .myst-search-bar');
    if (!navc || !real || navc.querySelector('.dgb-sidebar-search')) return;
    var toc = navc.querySelector('.myst-primary-sidebar-toc');
    if (!toc) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dgb-sidebar-search';
    btn.setAttribute('aria-label', 'Search');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3" stroke-linecap="round"/></svg>' +
      '<span>Search</span>';
    btn.addEventListener('click', function () {
      var r = document.querySelector('.myst-top-nav .myst-search-bar');
      if (r) r.click();
    });
    navc.insertBefore(btn, toc); // above the chapter list
    document.body.classList.add('dgb-search-relocated');
  }
  // "In this chapter" block under the chapter list.
  function attachInChapter() {
    var headings = window.__DGB_PAGE_HEADINGS;
    if (!headings || !headings.length) return;
    var nav = document.querySelector('.myst-primary-sidebar .myst-primary-sidebar-nav');
    if (!nav) return;
    var toc = nav.querySelector('.myst-primary-sidebar-toc');
    if (!toc || nav.querySelector('.dgb-in-chapter')) return;
    var block = document.createElement('nav');
    block.className = 'dgb-in-chapter';
    block.setAttribute('aria-label', 'In this chapter');
    var header = document.createElement('div');
    header.className = 'dgb-in-chapter-header';
    header.textContent = 'In this chapter';
    block.appendChild(header);
    headings.forEach(function (h) {
      var a = document.createElement('a');
      a.className = 'dgb-in-chapter-item';
      a.href = '#' + h.id;
      a.textContent = h.text;
      block.appendChild(a);
    });
    toc.parentNode.insertBefore(block, toc.nextSibling);
  }
  // Align the chapter nav's top with the hero's divider line (fm-block bottom),
  // which moves with title length — so measure it rather than guess a margin.
  function alignNav() {
    var outer = document.querySelector('.myst-primary-sidebar');
    var pointer = document.querySelector('.myst-primary-sidebar .myst-primary-sidebar-pointer');
    var fm = document.querySelector('.myst-fm-block');
    if (!outer || !pointer || !fm || outer.offsetParent === null) return;
    var m = fm.getBoundingClientRect().bottom - outer.getBoundingClientRect().top;
    if (m > 0) pointer.style.setProperty('margin-top', m + 'px', 'important');
    // Align the right-side content outline to the same divider line. The outline
    // cell and the sidebar both start ~60px (below the static header), so the
    // same offset aligns them — and reusing m avoids re-measuring a sticky node.
    var outline = document.querySelector('.myst-outline-section');
    if (outline && m > 0) outline.style.setProperty('margin-top', m + 'px', 'important');
  }
  function attach() {
    attachBreadcrumb();
    attachSidebarSearch();
    // attachInChapter();  // left-nav branch: content nav uses the right-side
    //                        built-in outline (hide_outline:false) instead.
    alignNav();
  }
  new MutationObserver(attach).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', alignNav);
  window.addEventListener('load', alignNav);
  attach();
})();
`;

// Strip any prior injection (current or legacy __DGB_SUBNAV) so re-runs replace
// stale data instead of stacking duplicates.
const stripRe = /<script>window\.__DGB_(?:PAGE_HEADINGS|SUBNAV)=[\s\S]*?<\/script><script>[\s\S]*?<\/script>/;

async function run() {
  const files = await findHtmlFiles(ROOT);
  let injected = 0;
  let withHeadings = 0;
  for (const file of files) {
    let html = await fs.readFile(file, 'utf8');
    html = html.replace(stripRe, '');
    if (!html.includes('</body>')) continue;
    const headings = extractHeadings(html);
    if (headings.length) withHeadings += 1;
    const inject =
      `<script>window.__DGB_PAGE_HEADINGS=${JSON.stringify(headings)};</script>` +
      `<script>${RUNTIME}</script>`;
    html = html.replace('</body>', inject + '</body>');
    await fs.writeFile(file, html);
    injected += 1;
  }
  console.log(
    `[dgb-subnav] Injected "In this chapter" runtime into ${injected} of ${files.length} HTML files (${withHeadings} with section headings).`,
  );
}

run().catch((e) => {
  console.error('[dgb-subnav] Failed:', e);
  process.exit(1);
});
