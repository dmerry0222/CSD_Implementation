// Writes app/src/data/lucide-index.json: every Lucide icon name with a few search tags, plus the lucide-static version.
// Only names and tags (no artwork). The icon picker loads this when its dialog opens; one icon's SVG is fetched only when an admin adds it.
// Run from the project root after upgrading lucide-static:  node scripts/build-icon-index.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'app')
const pkgDir = join(root, 'node_modules', 'lucide-static')
const tags = JSON.parse(readFileSync(join(pkgDir, 'tags.json'), 'utf8'))
const version = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')).version

const icons = Object.keys(tags).sort().map((name) => [name, tags[name].slice(0, 6).join(' ')])
mkdirSync(join(root, 'src', 'data'), { recursive: true })
writeFileSync(join(root, 'src', 'data', 'lucide-index.json'), JSON.stringify({ version, icons }))
console.log(`${icons.length} icons, lucide-static ${version}`)
