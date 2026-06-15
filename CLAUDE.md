# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **Jupyter Book v2 (MyST)** monograph — a static website built from `.md` and `.ipynb` source files using [mystmd](https://mystmd.org). It serves as a blueprint/template for digital monographs published via a "Digital Publication" platform.

## Commands

```bash
# Fast content preview, live reload — but NOT full fidelity (see below)
npm run dev
# or: myst start

# Full-fidelity LOCAL preview (build without BASE_URL + serve at :4000)
npm run preview            # → http://localhost:4000

# Build static HTML for GitHub Pages deployment (BASE_URL=/monograph-blueprint)
npm run build
# build:html pipeline: sed (iframe paths) → myst build --html → cp assets → node _plugins/inject-subnav.mjs
# build = BASE_URL=/monograph-blueprint npm run build:html

# Initialize GitHub Pages CI (one-time setup)
npm run init-gh-pages
```

### ⚠️ `npm run dev` vs `npm run preview` — what renders where

`myst start` (dev) is fast for editing prose, but it does **not** serve the
`assets/` folder and does **not** run the post-build script. So the following
appear ONLY in `npm run preview` (and the deployed build), never in `npm run dev`:

- **Fonts** (`assets/fonts/*`), **content images** (`assets/images/*`), and
  **iframes** (`assets/04_*/*.html`) — all 404 in dev; dev falls back to system
  fonts and shows broken embeds.
- **Injected features** from `_plugins/inject-subnav.mjs`: the clickable
  breadcrumb (`DGB › … › Publication`), the **"In this chapter"** block, the
  **search pill relocated above Chapter Navigation**, and the JS that **aligns
  the chapter nav to the hero divider**. In dev the breadcrumb shows a
  non-clickable CSS fallback, the nav uses a fixed `margin-top`, and search stays
  in the header.

**Always verify visual/design work with `npm run preview`, not `npm run dev`.**
The reason `npx serve _build/html` (after plain `npm run build`) looks broken
locally is the `BASE_URL=/monograph-blueprint` prefix — `preview` omits it so
root-relative asset paths resolve.

### Sub-navigation injection (`_plugins/inject-subnav.mjs`)

The right-side sidebar has two stacked blocks: a **"Chapter Navigation"** list
(all chapters) and, beneath it, an **"In this chapter"** block listing the
current page's `<h2>`/`<h3>` section headings. MyST sanitizes `<script>` tags
from any markdown content (`parts.footer`, body HTML, `:::{raw}` directives), so
the required JS cannot be authored through the normal content path.

**How it works:** `_plugins/inject-subnav.mjs` runs as the last step of
`npm run build`. For each page it walks `_build/html/`, extracts the shallowest
heading level present in that page's own `<article>` (h2 if any, else h3), and
writes a `<script>` block before `</body>` containing:

1. `window.__DGB_PAGE_HEADINGS = [{ id, text }, ...]` — that page's headings
2. A small runtime that appends a `<nav class="dgb-in-chapter">` block (header
   "In this chapter" + `<a class="dgb-in-chapter-item">` links) into the sidebar
   right after the chapter list (`.myst-primary-sidebar-toc`).

Block styling lives in [styles/main.css](styles/main.css) under `.dgb-in-chapter`.
The "Chapter Navigation" header is the `::before` on `.myst-toc`; the sidebar is
anchored to the chapter-title line via `margin-top` on `.myst-primary-sidebar-pointer`.

**Limitation:** the "In this chapter" block only appears in the **production
build**, not in `npm run dev`. To preview it locally:
```bash
npm run build && npx serve _build/html
```

**Re-running** the script is safe — it strips and replaces any prior injection.

**Note:** The `sed` command in `npm run build` may not work on macOS. Apply the iframe src fix manually if needed:
```bash
ed -i -e 's|src="assets|src="../assets|g' 04_interactivity_in_docx.md
```

**Tested with:** Node.js v20.15.0, mystmd v1.6.7

## Architecture

### Content Structure
All content is in the root directory as numbered files. The table of contents is defined in `myst.yml`:
- `00_index.md` / `00_landing_page.md` — landing/index pages
- `01_general.md` through `07_appendix_manuscript_template.md` — book chapters
- `05_ipynb_guidelines.ipynb` — Jupyter notebook chapter

### Assets
The `assets/` folder mirrors the chapter structure (e.g., `assets/04_interactivity_in_docx/`). It must be manually copied after `myst build` because MyST doesn't auto-copy it:
```bash
cp -r ./assets _build/html/assets
```
The `assets/common/` subfolder holds shared assets (e.g., `uni_logo.png`).

### Interactive Content (iframes)
Chapter 4 (`04_interactivity_in_docx.md`) embeds interactive HTML via `<iframe>` tags. The `src` paths use `../assets/...` when built for deployment (with `BASE_URL`) but `assets/...` during local dev — hence the `sed` transform in the build script.

### Deployment
GitHub Actions (`.github/workflows/`) automatically builds and deploys to GitHub Pages on every push to `main`. The `BASE_URL` is set to `/${{ github.event.repository.name }}` in CI. The built site is served from `_build/html/`.

### MyST Configuration (`myst.yml`)
Controls project metadata (title, authors, banner, thumbnail, copyright) and the table of contents (`toc`). The site uses the `book-theme` template with `folders: true`.

## Active Workstream: Design System Integration

### Context
We want to introduce a custom visual identity based on the De Gruyter Brill design system while keeping the existing MyST `book-theme` as the base.

Current assumptions:
- A Figma design exists and may be implemented later.
- Local font files will be integrated into the repository.
- The MyST/Jupyter Book setup is already working.
- CSS overrides are preferred over deep theme rewrites.
- Minimal template overrides are acceptable when layout changes cannot be achieved safely in CSS.
- Do not introduce Tailwind or any new styling framework unless it is strictly necessary.

### Required Analysis
When working on design-system setup, Claude should analyze the repository before implementing visual changes.

1. Analyze the project structure
- Identify key folders and files.
- Locate the MyST configuration, especially `myst.yml`.
- Locate the build setup in `package.json` and any CI/deployment files under `.github/workflows/`.
- Identify how static assets are stored and copied into `_build/html/`.
- Explain how the site is built and rendered.

2. Analyze the theme system
- Confirm that the default MyST `book-theme` is active.
- Identify where layout and styling originate from.
- Determine how the theme can be overridden safely without rewriting it.

3. Identify styling entry points
- Determine where CSS is currently defined or loaded.
- Explain how custom CSS can be added.
- Identify any existing variables, tokens, or theme-level configuration hooks.

4. Propose a clean design-system structure
- Recommend a styling layer organized like:
- `/assets/fonts/`
- `/styles/fonts.css`
- `/styles/tokens.css`
- `/styles/typography.css`
- `/styles/layout.css`
- `/styles/components.css`
- Explain where these files should live in the repo.
- Explain how they should be loaded into the build.

5. Provide a font integration plan
- Define how local fonts should be added under `/assets/fonts/`.
- Define how to declare them via `@font-face`.
- Define how font weights and styles should be structured.
- Explain how the font stack should be integrated into a global typography system.

6. Analyze layout and template responsibilities
- Identify which templates control page layout, sidebar/navigation, and header behavior.
- Identify where overrides would be needed for layout changes such as moving navigation or adding a global pretext section.
- Explain the override approach, but do not implement full template customizations until requested.

7. Recommend a safe customization strategy
- Distinguish what should be done via CSS.
- Distinguish what requires template overrides.
- Identify what should not be modified directly.

8. Assess risks and constraints
- Identify fragile parts of the MyST/book-theme system.
- Identify changes that could break the build or deployment.
- Identify what requires extra care when introducing styles, fonts, or templates.

### Implementation Constraints
- Do not rewrite the theme.
- Do not introduce Tailwind or any new framework by default.
- Do not implement the full UI unless explicitly requested.
- Focus first on structure, extension points, and setup.
- Be precise and reference file paths in all analysis.

### Expected Output Format
- Use clear sections.
- Use concise bullet points.
- Include file path references.
- End with concrete recommendations.

### Verification Standard
- Separate verified facts from assumptions or inferences.
- For every important claim about build behavior, theme hooks, layout ownership, or deployment, cite the local file path that supports it.
- If a claim cannot be verified from this repository, label it explicitly as an assumption and say what would need to be tested.
- Do not present inferred theme internals as confirmed facts.
- When recommending changes, prioritize repository-safe steps that can be tested locally with the current MyST setup.

### Claude CLI Prompt
Use this command when you want Claude to follow the current project instructions in this file and analyze the design-system setup non-interactively:

```bash
claude -p "Read CLAUDE.md and follow its project instructions. Analyze this repository for the current design-system workstream. Cover project structure, theme system, styling entry points, proposed styles/fonts folder structure, font integration plan, layout/template override points, safe customization strategy, and risks. Separate verified facts from assumptions, reference file paths precisely, and do not implement UI changes yet."
```
