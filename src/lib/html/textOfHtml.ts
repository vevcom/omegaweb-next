import { sanitizeHtml } from './sanitizeHtml'
import { fromHtml } from 'hast-util-from-html'

type Root = ReturnType<typeof fromHtml>

const inlineTags = new Set(['a', 'b', 'code', 'del', 'em', 'i', 's', 'span', 'strong', 'sub', 'sup', 'u'])

/** The text of html as one line, with the words of two blocks apart and those of inline tags as they stand. */
export function textOfHtml(html: string): string {
    return textOf(fromHtml(sanitizeHtml(html), { fragment: true })).replace(/\s+/g, ' ').trim()
}

function textOf(node: Root | Root['children'][number]): string {
    if (node.type === 'text') return node.value
    if (!('children' in node)) return ''
    const text = node.children.map(textOf).join('')
    return node.type === 'element' && !inlineTags.has(node.tagName) ? ` ${text} ` : text
}
