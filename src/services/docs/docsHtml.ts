import '@ow-server-only'
import { docsHtmlMaxLength, docsIndexMaxLength } from './constants'
import { docsHref } from './docsHref'
import { docsPathSchema } from './schemas'
import { markdownToSafeHtml } from '@/lib/html/safeHtml'
import { fromHtml } from 'hast-util-from-html'
import { toHtml } from 'hast-util-to-html'
import { fromMarkdown } from 'mdast-util-from-markdown'
import type { DocsPath } from './types'

type HtmlNode = ReturnType<typeof fromHtml> | ReturnType<typeof fromHtml>['children'][number]
type HtmlElement = Extract<HtmlNode, { type: 'element' }>
type MarkdownNode = ReturnType<typeof fromMarkdown> | ReturnType<typeof fromMarkdown>['children'][number]

// Not a literal, since the compiler refuses the u flag for the target of tsconfig.json.
const notInIds = new RegExp('[^\\p{Alphabetic}\\p{N}_\\s-]', 'gu')

/**
 * The html of a page, its title included, with ids on its headings and its links to pages leading
 * to them on the site. Both are put on after the sanitizing, which would prefix the ids. An image is its
 * alt text, since the docs hold no images. Throws on a page too long or too deeply nested to render.
 */
export async function docsHtml(markdown: string, page: DocsPath): Promise<string> {
    const html = fromHtml(await markdownToSafeHtml(markdown, {
        gfm: true,
        maxLength: docsHtmlMaxLength,
    }), { fragment: true })
    const idOf = headingIds()
    for (const element of elementsOf(html)) {
        if (/^h[1-6]$/.test(element.tagName)) {
            const id = idOf(textOf(element))
            if (id) element.properties.id = id
        }
        if (element.tagName === 'img') {
            element.tagName = 'span'
            element.children = [{ type: 'text', value: String(element.properties.alt ?? '') }]
            element.properties = {}
        }
        if (element.tagName === 'a') {
            const { href } = element.properties
            const siteHref = typeof href === 'string' ? siteHrefOf(href, page) : null
            if (siteHref) {
                element.properties.href = siteHref
            } else {
                element.tagName = 'span'
                element.properties = {}
            }
        }
    }
    return toHtml(html)
}

/** The text of the `# ` heading a page starts with, or null where it starts with something else. */
export function docsTitle(markdown: string): string | null {
    const firstLine = markdown.trimStart().split('\n', 1)[0]
    const heading = fromMarkdown(firstLine).children.at(0)
    return heading?.type === 'heading' && heading.depth === 1 ? textOf(heading) : null
}

/**
 * The addresses an `index.md` links to, in the order of its links and without their anchors. Throws on one too long or
 * too deeply nested to read.
 */
export function docsLinks(markdown: string, page: DocsPath): string[] {
    if (markdown.length > docsIndexMaxLength) throw new Error(`it is longer than ${docsIndexMaxLength} characters`)
    return linksOf(fromMarkdown(markdown)).flatMap(link => siteHrefOf(link, page)?.replace(/#.*/, '') ?? [])
}

/**
 * The ids of a page's headings, given in order, by GitHub's rules as lychee reads them. The docs
 * check holds the authors' anchors to those. A heading with no text for an id has none.
 */
function headingIds() {
    const used = new Map<string, number>()
    return (heading: string) => {
        const id = heading.trim().toLowerCase().replace(notInIds, '').replace(/\s/g, '-')
        if (!id) return null
        let count = used.get(id) ?? 0
        let unique = count ? `${id}-${count}` : id
        while (used.has(unique)) unique = `${id}-${++count}`
        used.set(id, count + 1)
        if (unique !== id) used.set(unique, 1)
        return unique
    }
}

/**
 * Where a link of a page leads on the site, or null for one that leads to no page. A link to a heading of the page
 * itself has the page's address too, so that it is followed as every link of the app.
 */
function siteHrefOf(href: string, page: DocsPath): string | null {
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return href
    if (href.startsWith('#')) return hrefOfFile(page) + href
    const [, file, anchor = ''] = /^([^#?]+)\.md(#.*)?$/.exec(href) ?? []
    if (!file) return null

    // An author links between the tabs as they lie in the repository, where the source is no folder.
    const [tab, source, ...names] = page
    const target: string[] = [tab, ...names.slice(0, -1)]
    for (const name of file.split('/')) {
        if (name === '.') continue
        if (name !== '..') target.push(name)
        else if (!target.pop()) return null
    }
    const [targetTab, ...targetNames] = target
    if (!targetNames.length) return null
    const path = docsPathSchema.safeParse([targetTab, source, ...targetNames])
    return path.success ? hrefOfFile(path.data) + anchor : null
}

/** The address of the page in a file, where an `index` is its folder. */
function hrefOfFile([tab, ...names]: DocsPath) {
    return docsHref([tab, ...(names.at(-1) === 'index' ? names.slice(0, -1) : names)])
}

function elementsOf(node: HtmlNode): HtmlElement[] {
    const below = 'children' in node ? node.children.flatMap(elementsOf) : []
    return node.type === 'element' ? [node, ...below] : below
}

function linksOf(node: MarkdownNode): string[] {
    if (node.type === 'link') return [node.url]
    return 'children' in node ? node.children.flatMap(linksOf) : []
}

type TextTree = { type: string, value?: string, children?: TextTree[] }

function textOf(node: TextTree): string {
    return node.value ?? node.children?.map(textOf).join('') ?? ''
}
