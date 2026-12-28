import DocsArticle from './DocsArticle'
import { docsContentClassName } from './docsContentClassName'
import { serverPage } from '@/app/ServerPage'
import { docsServerCapabilities } from '@/capabilities/docs/serverCapabilities'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import SiteLink from '@/components/SiteLink/SiteLink'
import { docsHref, docsMarkdownHref } from '@/services/docs/docsHref'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ params: { tab, path = [] } }: PageOperationArgs<{ tab: string, path?: string[] }>) =>
        docsServerCapabilities.read({ params: { path: [tab, ...path] } }),
    metadata: ({ node }) => ({
        title: node.title,
        alternates: node.page && { types: { 'text/markdown': docsMarkdownHref(node.page) } },
    }),
    render: ({ data: { node, html } }) => (
        <ScrollArea className="grow min-w-0 rounded-round bg-base-100" scrollerClassName="p-4">
            {html === null ? (
                <div className={docsContentClassName}>
                    <h1>{node.title}</h1>
                    <ul>
                        {node.children.map(child => (
                            <li key={child.path.join('/')}>
                                <SiteLink href={docsHref(child.path)}>{child.title}</SiteLink>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : (
                <DocsArticle html={html} />
            )}
        </ScrollArea>
    ),
})

export default page
export { generateMetadata }
