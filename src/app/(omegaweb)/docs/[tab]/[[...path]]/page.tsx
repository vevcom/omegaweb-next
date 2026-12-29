import DocsArticle from './DocsArticle'
import { docsContentClassName } from './docsContentClassName'
import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { serverPage } from '@/app/ServerPage'
import { docsServerCapabilities } from '@/capabilities/docs/serverCapabilities'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import SiteLink from '@/components/SiteLink/SiteLink'
import { docsMarkdownHref } from '@/services/docs/docsHref'

const { page, generateMetadata } = serverPage({
    route: docsRoutes.tab.node,
    operation: ({ params: { tab, path } }) => docsServerCapabilities.read({ params: { path: [tab, ...path] } }),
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
                        {node.children.map(({ title, path: [tab, ...path] }) => (
                            <li key={path.join('/')}>
                                <SiteLink to={docsRoutes.tab({ tab }).node({ path })}>{title}</SiteLink>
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
