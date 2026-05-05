/**
 * MyST plugin: copy-fonts
 *
 * Copies assets/fonts → _build/site/public/fonts on every build and
 * during `myst start` (runs once per project-level transform pass).
 *
 * Register in myst.yml:
 *   project:
 *     plugins:
 *       - copy-fonts.mjs
 */

import fs from 'fs'
import path from 'path'

// ---------------------------------------------------------------------------
// Configuration – adjust these paths to match your project layout
// ---------------------------------------------------------------------------
const SOURCE_DIR = 'assets/fonts'
const DEST_DIR = '_build/templates/site/myst/book-theme/public/fonts'
// ---------------------------------------------------------------------------

function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[copy-fonts] Source directory not found: ${src}`)
    return
  }
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

let copied = false

const copyFontsTransform = {
  name: 'copy-fonts-transform',
  doc: 'Copies font files into _build/site/public/fonts so they are served in dev and build.',
  stage: 'project',
  plugin: () => (tree) => {
    if (copied) return tree
    copied = true
    try {
      copyDirSync(SOURCE_DIR, DEST_DIR)
      console.log(`[copy-fonts] ✔ Copied ${SOURCE_DIR} → ${DEST_DIR}`)
    } catch (err) {
      console.error(`[copy-fonts] ✘ Failed to copy fonts: ${err.message}`)
    }
    return tree
  },
}

const plugin = {
  name: 'Copy Fonts',
  transforms: [copyFontsTransform],
}

export default plugin
