import '@ow-server-only'
import { docsTabTitles } from './constants'
import { docsMarkdownHref } from './docsHref'
import { toMarkdown } from 'mdast-util-to-markdown'
import type { DocsNode } from './types'
import type { Heading, List, Paragraph, PhrasingContent } from 'mdast'

/**
 * The pages of the given tabs as an `llms.txt`, https://llmstxt.org: a section for each source, and in it a link to the
 * markdown of each page. What is in a folder is indented below it. The links are to the given origin.
 */
export function docsList(tabs: DocsNode[], { whole, origin }: { whole: boolean, origin: string }): string {
    return toMarkdown({
        type: 'root',
        children: [
            heading(1, 'The documentation of Sanctus Omega Broderskab'),
            {
                type: 'blockquote',
                children: [
                    paragraph('Guides for those who use Omega\'s website, and documentation for those who develop it.'),
                ],
            },
            paragraph(
                `Each link leads to a page as markdown, and the same pages are at ${origin}/docs as html. `
                + `Those under ${docsTabTitles.users} are for users, in Norwegian, and those under `
                + `${docsTabTitles.developers} are for developers, in English.`
            ),
            ...(whole ? [] : [
                paragraph('Some of the documentation could not be read, so pages may be missing from this list.'),
            ]),
            ...tabs.flatMap(tab => tab.children.flatMap(source => [
                heading(2, `${tab.title}: ${source.title}`),
                list([{ ...source, children: [] }, ...source.children], origin),
            ])),
        ],
    }, { bullet: '-' })
}

function list(nodes: DocsNode[], origin: string): List {
    return {
        type: 'list',
        spread: false,
        children: nodes.map(node => ({
            type: 'listItem',
            spread: false,
            children: [
                { type: 'paragraph', children: [entry(node, origin)] },
                ...(node.children.length ? [list(node.children, origin)] : []),
            ],
        })),
    }
}

/** A link to the page, or the title alone of a folder without one. */
function entry({ title, page }: DocsNode, origin: string): PhrasingContent {
    const text = { type: 'text', value: title } as const
    return page ? { type: 'link', url: `${origin}${docsMarkdownHref(page)}`, children: [text] } : text
}

function heading(depth: Heading['depth'], value: string): Heading {
    return { type: 'heading', depth, children: [{ type: 'text', value }] }
}

function paragraph(value: string): Paragraph {
    return { type: 'paragraph', children: [{ type: 'text', value }] }
}
