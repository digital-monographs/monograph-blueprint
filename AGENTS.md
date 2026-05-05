# AGENTS.md

## Purpose

This repo uses MyST with the book-theme. Keep theme customization predictable and reviewable.

## Theme Customization Rules

- Put custom CSS in: assets/common/style.css
- Register CSS in myst.yml under:
  - site.options.style: assets/common/style.css
- Do not edit generated files in \_build/

## Required Checks After Theme Changes

1. Run the project build command from package.json.
2. Confirm the stylesheet is loaded in generated HTML.
3. Verify these pages visually:
   - 00_index
   - 02_introduction_to_docx
   - 04_interactivity_in_docx
4. Check mobile and desktop layout.
5. Ensure links/assets still resolve under BASE_URL=/monograph-blueprint.

## Safe Edit Scope

- Allowed:
  - myst.yml
  - assets/common/style.css
  - source .md/.ipynb content files
- Avoid direct edits in:
  - \_build/
  - cache/

## Notes

- Keep selectors specific enough to override theme defaults.
- Prefer variables and grouped sections in CSS for maintainability.
- If changing spacing/typography globally, verify TOC, sidebar, code blocks, and callouts.
