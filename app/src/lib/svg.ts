const SHAPES = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'])
const ATTRS = new Set(['xmlns', 'width', 'height', 'viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'points', 'transform', 'opacity', 'fill-rule', 'clip-rule', 'stroke-miterlimit', 'stroke-opacity', 'fill-opacity'])

/**
 * Rebuilds an SVG string keeping only plain drawing shapes and presentation attributes. Anything else (scripts, event handlers,
 * links, styles, foreign objects) is dropped, so stored icon text is safe to inject into the page. Returns null if it is not an SVG.
 */
export function cleanSvg(text: string): string | null {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const root = doc.documentElement
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null
  const walk = (el: Element): string => {
    const tag = el.nodeName.toLowerCase()
    if (!SHAPES.has(tag)) return ''
    const attrs = Array.from(el.attributes)
      .filter((a) => ATTRS.has(a.name.toLowerCase()) && !/url\(|javascript:/i.test(a.value))
      .map((a) => ` ${a.name}="${a.value.replace(/"/g, '&quot;')}"`).join('')
    return `<${tag}${attrs}>${Array.from(el.children).map(walk).join('')}</${tag}>`
  }
  return walk(root)
}
